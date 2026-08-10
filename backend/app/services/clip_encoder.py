from __future__ import annotations

import logging
import threading

import numpy as np
import torch
from transformers import CLIPModel, CLIPProcessor

from app.config import settings

logger = logging.getLogger(__name__)


class ClipTextEncoder:
    """Lazy-loaded CLIP text encoder for semantic search queries."""

    def __init__(self) -> None:
        self._model: CLIPModel | None = None
        self._processor: CLIPProcessor | None = None
        self._device: torch.device | None = None
        self._lock = threading.Lock()

    def _ensure_loaded(self) -> None:
        if self._model is not None:
            return

        with self._lock:
            if self._model is not None:
                return

            logger.info("Loading CLIP model: %s", settings.clip_model_name)
            self._device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

            load_kwargs = {"local_files_only": True}
            try:
                self._processor = CLIPProcessor.from_pretrained(
                    settings.clip_model_name,
                    **load_kwargs,
                )
                self._model = CLIPModel.from_pretrained(
                    settings.clip_model_name,
                    **load_kwargs,
                )
            except OSError:
                logger.info("CLIP not found in local cache, downloading from Hugging Face...")
                self._processor = CLIPProcessor.from_pretrained(settings.clip_model_name)
                self._model = CLIPModel.from_pretrained(settings.clip_model_name)

            self._model.eval()
            self._model.to(self._device)
            logger.info("CLIP model ready on %s", self._device)

    def preload(self) -> None:
        """Load the model at startup to avoid first-search latency and race conditions."""
        self._ensure_loaded()

    def encode(self, text: str) -> np.ndarray:
        self._ensure_loaded()
        assert self._processor is not None
        assert self._model is not None
        assert self._device is not None

        inputs = self._processor(text=[text], return_tensors="pt", padding=True)
        inputs = {key: value.to(self._device) for key, value in inputs.items()}

        with torch.no_grad():
            text_features = self._model.get_text_features(**inputs)
            if not isinstance(text_features, torch.Tensor):
                text_features = text_features.pooler_output
            text_features = text_features / text_features.norm(dim=-1, keepdim=True)

        return text_features[0].cpu().numpy().astype(np.float32)


clip_text_encoder = ClipTextEncoder()
