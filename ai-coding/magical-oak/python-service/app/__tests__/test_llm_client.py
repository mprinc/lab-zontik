"""Tests for full/llm_client.py — llm_batch direct tests."""

from unittest.mock import patch, MagicMock

import pytest

from app.full.llm_client import llm_batch, ANNOTATE_SYSTEM_PROMPT, NORMALIZE_SYSTEM_PROMPT


class TestLlmBatch:
    def _make_segments(self, n):
        return [{"id": f"s{i+1:03d}", "text": f"Sentence {i+1}."} for i in range(n)]

    def test_sends_correct_context(self):
        segments = self._make_segments(20)
        mock_resp = MagicMock()
        mock_resp.json.return_value = {"content": "result1\nresult2\nresult3"}
        mock_resp.raise_for_status = MagicMock()

        with patch("app.full.llm_client.httpx.post", return_value=mock_resp) as mock_post:
            results = llm_batch(segments, 5, 3, 2, "ollama", "llama3", "prompt", "text")
            call_payload = mock_post.call_args[1]["json"]
            user_content = call_payload["messages"][1]["content"]
            # Context: 2 before (idx 3,4), 3 target (idx 5,6,7), 2 after (idx 8,9)
            assert ">>> Sentence 6. <<<" in user_content
            assert "Sentence 4." in user_content  # context, no >>>
            assert ">>> Sentence 4. <<<" not in user_content

    def test_pads_short_response(self):
        segments = self._make_segments(5)
        mock_resp = MagicMock()
        mock_resp.json.return_value = {"content": "only one line"}
        mock_resp.raise_for_status = MagicMock()

        with patch("app.full.llm_client.httpx.post", return_value=mock_resp):
            results = llm_batch(segments, 0, 5, 0, None, None, "p", "text")
            assert len(results) == 5
            assert results[0] == "only one line"
            assert results[4] == ""

    def test_truncates_long_response(self):
        segments = self._make_segments(3)
        mock_resp = MagicMock()
        mock_resp.json.return_value = {"content": "a\nb\nc\nd\ne"}
        mock_resp.raise_for_status = MagicMock()

        with patch("app.full.llm_client.httpx.post", return_value=mock_resp):
            results = llm_batch(segments, 0, 3, 0, None, None, "p", "text")
            assert len(results) == 3

    def test_uses_text_field(self):
        segments = [
            {"id": "s001", "text": "original", "normalized_text": "normalized"},
        ]
        mock_resp = MagicMock()
        mock_resp.json.return_value = {"content": "result"}
        mock_resp.raise_for_status = MagicMock()

        with patch("app.full.llm_client.httpx.post", return_value=mock_resp) as mock_post:
            llm_batch(segments, 0, 1, 0, None, None, "p", "normalized_text")
            user_content = mock_post.call_args[1]["json"]["messages"][1]["content"]
            assert "normalized" in user_content

    def test_falls_back_to_text_field(self):
        segments = [{"id": "s001", "text": "fallback"}]
        mock_resp = MagicMock()
        mock_resp.json.return_value = {"content": "result"}
        mock_resp.raise_for_status = MagicMock()

        with patch("app.full.llm_client.httpx.post", return_value=mock_resp) as mock_post:
            llm_batch(segments, 0, 1, 0, None, None, "p", "normalized_text")
            user_content = mock_post.call_args[1]["json"]["messages"][1]["content"]
            assert "fallback" in user_content

    def test_uses_provider_and_model(self):
        segments = self._make_segments(1)
        mock_resp = MagicMock()
        mock_resp.json.return_value = {"content": "r"}
        mock_resp.raise_for_status = MagicMock()

        with patch("app.full.llm_client.httpx.post", return_value=mock_resp) as mock_post:
            llm_batch(segments, 0, 1, 0, "mlx", "llama3.3", "p", "text")
            payload = mock_post.call_args[1]["json"]
            assert payload["provider"] == "mlx"
            assert payload["model"] == "llama3.3"

    def test_openai_format_response(self):
        segments = self._make_segments(2)
        mock_resp = MagicMock()
        mock_resp.json.return_value = {
            "choices": [{"message": {"content": "line1\nline2"}}]
        }
        mock_resp.raise_for_status = MagicMock()

        with patch("app.full.llm_client.httpx.post", return_value=mock_resp):
            results = llm_batch(segments, 0, 2, 0, None, None, "p", "text")
            assert results == ["line1", "line2"]


class TestPrompts:
    def test_annotate_prompt_has_examples(self):
        assert "**bold**" in ANNOTATE_SYSTEM_PROMPT
        assert ">>>" in ANNOTATE_SYSTEM_PROMPT

    def test_normalize_prompt_has_examples(self):
        assert "устече" in NORMALIZE_SYSTEM_PROMPT
        assert "стабла" in NORMALIZE_SYSTEM_PROMPT
