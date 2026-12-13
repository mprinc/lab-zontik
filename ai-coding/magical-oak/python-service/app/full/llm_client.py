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
) -> List[str]:
    """@brief Send a batch of segments with context to LLM proxy.

    @param segments All segments from manifest
    @param start_idx Index of first segment to process
    @param batch_size Number of segments to process
    @param context_size Number of context segments before/after
    @param provider LLM provider (ollama, mlx, openai)
    @param model Model name
    @param system_prompt System prompt for the LLM
    @param text_field Which segment field to read text from
    @returns List of processed text strings
    """
    context_before = max(0, start_idx - context_size)
    end_idx = min(start_idx + batch_size, len(segments))
    context_after = min(end_idx + context_size, len(segments))

    lines = []
    for i in range(context_before, context_after):
        text = segments[i].get(text_field) or segments[i]["text"]
        if start_idx <= i < end_idx:
            lines.append(f">>> {text} <<<")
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

    expected = end_idx - start_idx
    if len(result_lines) < expected:
        result_lines.extend([""] * (expected - len(result_lines)))

    return result_lines[:expected]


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

        # Count batches that actually need work
        batches_to_process = 0
        for batch_start in range(0, total, req.batch_size):
            batch_end = min(batch_start + req.batch_size, total)
            if not all(target_field in segments[i] for i in range(batch_start, batch_end)):
                batches_to_process += 1

        yield json.dumps({"event": "start", "total_segments": total,
                          "already_done": already_done,
                          "remaining_segments": remaining_segments,
                          "batches_to_process": batches_to_process}) + "\n"

        batches_done = 0
        segments_processed = already_done
        for batch_start in range(0, total, req.batch_size):
            batch_end = min(batch_start + req.batch_size, total)

            # Skip batch if ALL segments already have target field
            if all(target_field in segments[i] for i in range(batch_start, batch_end)):
                continue

            try:
                results = llm_batch(
                    segments, batch_start, req.batch_size, req.context_size,
                    req.provider, req.model, system_prompt, text_field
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
                batches_done += 1
                yield json.dumps({
                    "event": "error",
                    "batch_start": batch_start,
                    "message": str(exc),
                }) + "\n"

        manifest_path.write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        yield json.dumps({
            "event": "done",
            label: sum(1 for s in segments if target_field in s),
            "elapsed_sec": round(time.time() - t0, 1),
        }) + "\n"

    return StreamingResponse(_stream(), media_type="application/x-ndjson")
