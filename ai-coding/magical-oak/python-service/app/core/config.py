"""@file Shared configuration for viewer services.

Central config: output directory, LLM proxy URL, default models.
"""

import hashlib
import os
from pathlib import Path

OUTPUT_DIR = Path(__file__).resolve().parent.parent.parent / "viewer_data"

LLM_PROXY_URL = os.environ.get("LLM_PROXY_URL", "http://localhost:5054")
LLM_DEFAULT_PROVIDER = os.environ.get("LLM_PROVIDER", "ollama")
LLM_DEFAULT_MODEL = os.environ.get("LLM_MODEL", "llama3:70b")


def make_id(file_path: str, model: str = "") -> str:
    """@brief Generate a 12-char deterministic ID from file path and model.

    @param file_path Audio file path
    @param model Optional model name to include in hash
    @returns 12-character hex string
    """
    key = f"{file_path}::{model}" if model else file_path
    return hashlib.sha256(key.encode()).hexdigest()[:12]
