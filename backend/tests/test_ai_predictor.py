from app.ai.predictor import (
    HF_MODEL_CARD_URL,
    HF_MODEL_ID,
    extract_node_density_history,
    forecast_node_density,
    linear_extrapolation_forecast,
)
from app.main import app
from fastapi.testclient import TestClient
from pytest import approx


def test_linear_fallback_extrapolates_recent_trend() -> None:
    forecast = linear_extrapolation_forecast([0.1, 0.2, 0.4], prediction_length=3)

    assert forecast == approx([0.55, 0.7, 0.85])


def test_forecast_node_density_uses_fallback_when_forced() -> None:
    snapshots = [
        {"nodes": [{"node_id": "pinch", "density": 0.2}]},
        {"nodes": [{"node_id": "pinch", "density": 0.5}]},
        {"nodes": [{"node_id": "pinch", "density": 0.8}]},
    ]

    result = forecast_node_density(
        snapshots,
        "pinch",
        history_length=3,
        prediction_length=2,
        force_fallback=True,
    )

    assert result["node_id"] == "pinch"
    assert result["model_id"] == HF_MODEL_ID
    assert result["model_card_url"] == HF_MODEL_CARD_URL
    assert result["used_fallback"] is True
    assert result["forecast"] == approx([1.1, 1.4])


def test_extract_node_density_history_keeps_last_k_values() -> None:
    snapshots = [
        {"nodes": [{"node_id": "pinch", "density": 0.1}]},
        {"nodes": [{"node_id": "pinch", "density": 0.2}]},
        {"nodes": [{"node_id": "pinch", "density": 0.3}]},
    ]

    assert extract_node_density_history(snapshots, "pinch", history_length=2) == [0.2, 0.3]


def test_predict_endpoint_returns_forecast_and_model_card() -> None:
    response = TestClient(app).post(
        "/predict",
        json={
            "node_id": "pinch",
            "prediction_length": 2,
            "force_fallback": True,
            "snapshots": [
                {"nodes": [{"node_id": "pinch", "density": 0.25}]},
                {"nodes": [{"node_id": "pinch", "density": 0.5}]},
            ],
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["node_id"] == "pinch"
    assert payload["model_id"] == HF_MODEL_ID
    assert payload["model_card_url"] == HF_MODEL_CARD_URL
    assert payload["used_fallback"] is True
    assert payload["forecast"] == approx([0.75, 1.0])
