"""@file Shared Pydantic models for viewer API."""

from typing import Optional
from pydantic import BaseModel


class PrepareRequest(BaseModel):
    """@brief Request body for POST /viewer/prepare."""
    file_path: str
    language: str = "sr"
    model: Optional[str] = None
    name: Optional[str] = None
    start_sec: Optional[float] = None
    end_sec: Optional[float] = None
    peaks_per_second: int = 100
    force: bool = False


class PrepareResponse(BaseModel):
    """@brief Response for POST /viewer/prepare."""
    id: str
    status: str
    output_dir: str
    manifest_url: str


class LLMBatchRequest(BaseModel):
    """@brief Request body for POST /viewer/annotate and /viewer/normalize."""
    provider: Optional[str] = None
    model: Optional[str] = None
    batch_size: int = 10
    context_size: int = 5
    force: bool = False
