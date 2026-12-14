"""@file LLM client — batch processing, streaming, prompts for annotation/normalization.

Communicates with LLM Proxy to process transcript segments.
@see app.core.config for LLM_PROXY_URL, LLM_DEFAULT_PROVIDER, LLM_DEFAULT_MODEL
"""

import json
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from fastapi.responses import StreamingResponse

from app.core.config import OUTPUT_DIR, LLM_PROXY_URL, LLM_DEFAULT_PROVIDER, LLM_DEFAULT_MODEL
from app.core.models import LLMBatchRequest


ANNOTATE_SYSTEM_PROMPT = """You annotate meeting transcript sentences in Serbian using inline Markdown.

EVERY sentence has a main topic/focus — always highlight it. Use these markers:

- **bold** = PRIMARY topic/focus of the sentence (the main thing being discussed — EVERY sentence has one)
- *italic* = secondary topic, supporting detail, or elaboration
- `backticks` = names, numbers, dates, specific terms
- <u>underline</u> = action items, tasks, obligations

Rules:
1. EVERY sentence MUST have at least one **bold** section (the primary topic)
2. Most sentences also have *italic* (secondary details)
3. Leave filler words (ево, значи, мислим, дакле, просто) unmarked
4. Return ONLY the annotated sentences, one per line, same order
5. Annotate ONLY the lines between >>> and <<<. Other lines are context — do NOT output them.

Example input:
Context before.
>>> Ево је само што кажем, да додам, и школа ће још додатно, причали смо да иде додатно, <<<
>>> Марко треба да пошаље извјештај до петка. <<<
>>> Одлучили смо да повећамо буџет за 20 процената. <<<
>>> Хвала вам свима на доласку, цијенимо вашу посвећеност. <<<
Context after.

Example output:
Ево је само што кажем, да додам, и **школа** ће још *додатно*, причали смо да иде *додатно*,
`Марко` <u>треба да пошаље извјештај</u> до `петка`.
**Одлучили смо да повећамо буџет** за `20 процената`.
Хвала вам свима на **доласку**, цијенимо вашу *посвећеност*."""


NORMALIZE_SYSTEM_PROMPT = """You fix speech-to-text transcription errors in Serbian sentences.

The input is automatic speech recognition output — it contains misheard words, wrong endings, merged/split words, and other ASR artifacts. Fix them using context, grammar, and common sense.

Rules:
1. Fix misheard words (e.g. "устече" → "усече", "ставла" → "стабла", "аутоматично" → "аутоматски")
2. Fix wrong word boundaries (merged or split words)
3. Fix grammatical endings and cases
4. Keep the SAME meaning — do NOT rephrase, summarize, or add content
5. Keep filler words if they sound natural (ево, значи, мислим) — only fix if clearly wrong
6. Return ONLY the corrected sentences, one per line, same order
7. Fix ONLY the lines between >>> and <<<. Other lines are context — do NOT output them.
8. If a sentence is already correct, return it unchanged.

Example input:
Context before.
>>> устече, ставла, крошње, <<<
>>> Аутоматично ћемо бити и за то. <<<
Context after.

Example output:
сече, стабла, крошње,
Аутоматски ће он бити изабран за то."""


def llm_batch(
    segments: List[Dict[str, Any]],
    start_idx: int,
    batch_size: int,
    context_size: int,
    provider: Optional[str],
    model: Optional[str],
    system_prompt: str,
    text_field: str = "text",
    target_field: Optional[str] = None,
) -> List[str]:
    """@brief Send a batch of segments with context to LLM proxy.

    Only segments without target_field are marked for processing (>>>).
    Already-processed segments in the batch range serve as context.

    @param segments All segments from manifest
    @param start_idx Index of first segment to process
    @param batch_size Number of segments to process
    @param context_size Number of context segments before/after
    @param provider LLM provider (ollama, mlx, openai)
    @param model Model name
    @param system_prompt System prompt for the LLM
    @param text_field Which segment field to read text from
    @param target_field If set, only mark segments missing this field with >>>
    @returns List of processed text strings (only for segments that were marked)
    """
    context_before = max(0, start_idx - context_size)
    end_idx = min(start_idx + batch_size, len(segments))
    context_after = min(end_idx + context_size, len(segments))

    lines = []
    target_indices = []
    for i in range(context_before, context_after):
        text = segments[i].get(text_field) or segments[i]["text"]
        in_batch = start_idx <= i < end_idx
        needs_processing = in_batch and (target_field is None or target_field not in segments[i])
        if needs_processing:
            lines.append(f">>> {text} <<<")
            target_indices.append(i)
        else:
            lines.append(text)

    user_content = "\n".join(lines)

    payload: Dict[str, Any] = {
        "provider": provider or LLM_DEFAULT_PROVIDER,
        "model": model or LLM_DEFAULT_MODEL,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
        ],
        "temperature": 0.1,
    }

    resp = httpx.post(
        f"{LLM_PROXY_URL}/api/completion",
        json=payload,
        timeout=600.0,
    )
    resp.raise_for_status()
    data = resp.json()
    result_text = data.get("content") or data.get("choices", [{}])[0].get("message", {}).get("content", "")
    result_lines = [l.strip() for l in result_text.strip().split("\n") if l.strip()]

    expected = len(target_indices)
    if len(result_lines) < expected:
        result_lines.extend([""] * (expected - len(result_lines)))

    # Map results back to segment indices
    result_map: Dict[int, str] = {}
    for j, idx in enumerate(target_indices):
        if j < len(result_lines):
            result_map[idx] = result_lines[j]

    # Return list aligned to batch range (empty for already-processed)
    return [(result_map.get(i, "") if i in result_map else "") for i in range(start_idx, end_idx)]


def llm_stream(file_id: str, req: LLMBatchRequest, system_prompt: str,
               target_field: str, text_field: str = "text", label: str = "processed"):
    """@brief Generic streaming LLM batch processor with resume and checkpoint.

    @param file_id Transcription ID
    @param req Batch request parameters
    @param system_prompt System prompt for LLM
    @param target_field Manifest segment field to write results into
    @param text_field Manifest segment field to read source text from
    @param label Label for the done event count
    """
    out_dir = OUTPUT_DIR / file_id
    manifest_path = out_dir / "manifest.json"
    if not manifest_path.exists():
        return {"error": "Not found"}

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    segments = manifest.get("segments", [])

    if req.force:
        for s in segments:
            s.pop(target_field, None)

    def _stream():
        t0 = time.time()
        total = len(segments)
        already_done = sum(1 for s in segments if target_field in s)
        remaining_segments = total - already_done

        # Group consecutive unprocessed segments into batches
        todo_indices = [i for i in range(total) if target_field not in segments[i]]

        # Split into groups of consecutive indices (gap > 1 = new group)
        consecutive_groups: List[List[int]] = []
        for idx in todo_indices:
            if consecutive_groups and idx == consecutive_groups[-1][-1] + 1:
                consecutive_groups[-1].append(idx)
            else:
                consecutive_groups.append([idx])

        # Further split large groups into batch_size chunks
        batches: List[List[int]] = []
        for group in consecutive_groups:
            for i in range(0, len(group), req.batch_size):
                batches.append(group[i:i + req.batch_size])

        batches_to_process = len(batches)

        yield json.dumps({"event": "start", "total_segments": total,
                          "already_done": already_done,
                          "remaining_segments": remaining_segments,
                          "batches_to_process": batches_to_process}) + "\n"

        batches_done = 0
        segments_processed = already_done

        for batch_indices in batches:
            batch_start = batch_indices[0]
            batch_end = batch_indices[-1] + 1
            batch_size_actual = batch_end - batch_start

            try:
                results = llm_batch(
                    segments, batch_start, batch_size_actual, req.context_size,
                    req.provider, req.model, system_prompt, text_field,
                    target_field=target_field
                )
                newly_done = 0
                for i, result_text in enumerate(results):
                    idx = batch_start + i
                    if result_text and target_field not in segments[idx]:
                        segments[idx][target_field] = result_text
                        newly_done += 1
                segments_processed += newly_done
                batches_done += 1
                elapsed = time.time() - t0
                avg_per_batch = elapsed / batches_done
                remaining_batches = batches_to_process - batches_done
                eta_sec = avg_per_batch * remaining_batches
                percent = round(segments_processed / total * 100, 1)
                yield json.dumps({
                    "event": "progress",
                    "done": segments_processed,
                    "total": total,
                    "percent": percent,
                    "batch": batches_done,
                    "batches_to_process": batches_to_process,
                    "elapsed_sec": round(elapsed, 1),
                    "avg_batch_sec": round(avg_per_batch, 1),
                    "eta_min": round(eta_sec / 60, 1),
                    "total_est_min": round(avg_per_batch * batches_to_process / 60, 1),
                }) + "\n"

                manifest_path.write_text(
                    json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
                )
            except Exception as exc:
                retries = 2
                success = False
                for attempt in range(1, retries + 1):
                    yield json.dumps({
                        "event": "retry",
                        "batch_start": batch_start,
                        "attempt": attempt,
                        "message": str(exc),
                    }) + "\n"
                    try:
                        results = llm_batch(
                            segments, batch_start, req.batch_size, req.context_size,
                            req.provider, req.model, system_prompt, text_field,
                            target_field=target_field
                        )
                        newly_done = 0
                        for i, result_text in enumerate(results):
                            idx = batch_start + i
                            if result_text and target_field not in segments[idx]:
                                segments[idx][target_field] = result_text
                                newly_done += 1
                        segments_processed += newly_done
                        batches_done += 1
                        manifest_path.write_text(
                            json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
                        )
                        success = True
                        break
                    except Exception as retry_exc:
                        exc = retry_exc

                if not success:
                    # Save progress and stop — LLM is down, no point continuing
                    manifest_path.write_text(
                        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
                    )
                    yield json.dumps({
                        "event": "error",
                        "batch_start": batch_start,
                        "message": str(exc),
                        "stopping": True,
                    }) + "\n"
                    yield json.dumps({
                        "event": "stopped",
                        "done": segments_processed,
                        "total": total,
                        "percent": round(segments_processed / total * 100, 1),
                        "elapsed_sec": round(time.time() - t0, 1),
                        "message": "LLM unavailable — progress saved, restart to resume",
                    }) + "\n"
                    return

        manifest_path.write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        yield json.dumps({
            "event": "done",
            label: sum(1 for s in segments if target_field in s),
            "elapsed_sec": round(time.time() - t0, 1),
        }) + "\n"

    return StreamingResponse(_stream(), media_type="application/x-ndjson")
