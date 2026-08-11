"""Density forecasting for early bottleneck warnings.

The demo path uses Amazon's Chronos-T5 tiny model when the optional Hugging
Face dependencies and model weights are available. A deterministic fallback is
kept in the same interface so local simulations still run without network or
GPU access.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable


HF_MODEL_ID = "amazon/chronos-t5-tiny"
HF_MODEL_CARD_URL = "https://huggingface.co/amazon/chronos-t5-tiny"
HF_MODEL_NOTE = (
    "Chronos-T5 tiny is an 8M-parameter pretrained time-series forecasting "
    "model released on Hugging Face under Apache-2.0."
)


@dataclass(frozen=True)
class ForecastResult:
    node_id: str
    history: list[float]
    forecast: list[float]
    model_id: str
    model_card_url: str
    used_fallback: bool
    reason: str | None = None

    def as_dict(self) -> dict:
        return {
            "node_id": self.node_id,
            "history": self.history,
            "forecast": self.forecast,
            "model_id": self.model_id,
            "model_card_url": self.model_card_url,
            "used_fallback": self.used_fallback,
            "reason": self.reason,
        }


def extract_node_density_history(
    snapshots: Iterable[dict],
    node_id: str,
    history_length: int = 12,
) -> list[float]:
    """Pull the last K density readings for one node from simulation output."""
    readings: list[float] = []
    for snapshot in snapshots:
        for node in snapshot.get("nodes", []):
            if node.get("node_id") == node_id:
                readings.append(float(node.get("density", 0.0)))
                break
    return readings[-history_length:]


def linear_extrapolation_forecast(history: Iterable[float], prediction_length: int) -> list[float]:
    """Small, dependency-free fallback forecast based on the recent slope."""
    values = [float(value) for value in history]
    if prediction_length <= 0:
        return []
    if not values:
        return [0.0] * prediction_length
    if len(values) == 1:
        return [max(values[-1], 0.0)] * prediction_length

    window = values[-min(5, len(values)) :]
    slope = (window[-1] - window[0]) / max(len(window) - 1, 1)
    return [max(window[-1] + slope * step, 0.0) for step in range(1, prediction_length + 1)]


class DensityForecaster:
    """Lazy wrapper around Chronos with a demo-safe fallback."""

    def __init__(self, model_id: str = HF_MODEL_ID) -> None:
        self.model_id = model_id
        self._pipeline = None
        self._load_error: str | None = None

    def forecast(
        self,
        history: Iterable[float],
        prediction_length: int = 5,
        node_id: str = "unknown",
        force_fallback: bool = False,
    ) -> ForecastResult:
        values = [float(value) for value in history]
        if force_fallback:
            return self._fallback(values, prediction_length, node_id, "fallback forced")

        try:
            forecast = self._forecast_with_chronos(values, prediction_length)
        except Exception as exc:  # pragma: no cover - exercised via fallback tests
            return self._fallback(values, prediction_length, node_id, str(exc))

        return ForecastResult(
            node_id=node_id,
            history=values,
            forecast=forecast,
            model_id=self.model_id,
            model_card_url=HF_MODEL_CARD_URL,
            used_fallback=False,
        )

    def _forecast_with_chronos(self, history: list[float], prediction_length: int) -> list[float]:
        if prediction_length <= 0:
            return []
        if not history:
            raise ValueError("Chronos forecast requires at least one history value")

        pipeline = self._load_pipeline()
        import numpy as np
        import torch

        context = torch.tensor(history, dtype=torch.float32)
        raw_forecast = pipeline.predict(context, prediction_length)
        samples = raw_forecast[0].detach().cpu().numpy()
        median = np.quantile(samples, 0.5, axis=0)
        return [max(float(value), 0.0) for value in median.tolist()]

    def _load_pipeline(self):
        if self._pipeline is not None:
            return self._pipeline
        if self._load_error is not None:
            raise RuntimeError(self._load_error)

        try:
            import torch
            from chronos import ChronosPipeline

            dtype = torch.bfloat16 if torch.cuda.is_available() else torch.float32
            device_map = "cuda" if torch.cuda.is_available() else "cpu"
            self._pipeline = ChronosPipeline.from_pretrained(
                self.model_id,
                device_map=device_map,
                torch_dtype=dtype,
            )
        except Exception as exc:
            self._load_error = f"Unable to load Hugging Face Chronos model {self.model_id}: {exc}"
            raise RuntimeError(self._load_error) from exc
        return self._pipeline

    def _fallback(
        self,
        history: list[float],
        prediction_length: int,
        node_id: str,
        reason: str,
    ) -> ForecastResult:
        return ForecastResult(
            node_id=node_id,
            history=history,
            forecast=linear_extrapolation_forecast(history, prediction_length),
            model_id=self.model_id,
            model_card_url=HF_MODEL_CARD_URL,
            used_fallback=True,
            reason=reason,
        )


def forecast_node_density(
    snapshots: Iterable[dict],
    node_id: str,
    history_length: int = 12,
    prediction_length: int = 5,
    force_fallback: bool = False,
) -> dict:
    """Forecast one node's density trajectory from simulation snapshots."""
    history = extract_node_density_history(snapshots, node_id, history_length)
    result = DensityForecaster().forecast(
        history=history,
        prediction_length=prediction_length,
        node_id=node_id,
        force_fallback=force_fallback,
    )
    return result.as_dict()
