from __future__ import annotations

from uuid import uuid4

from fastapi import APIRouter, HTTPException, Request, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.ai.predictor import HF_MODEL_CARD_URL, HF_MODEL_ID, HF_MODEL_NOTE, forecast_node_density
from app.models import Layout, SimRequest
from app.routing.reroute import suggest_reroutes
from app.simulation.bottleneck import find_bottlenecks
from app.simulation.engine import run_simulation

router = APIRouter()
limiter = Limiter(key_func=get_remote_address)

LAYOUT_STORE: dict[str, Layout] = {}
SIMULATION_STORE: dict[str, dict] = {}


class PredictionRequest(BaseModel):
    snapshots: list[dict]
    node_id: str
    history_length: int = Field(default=12, ge=1)
    prediction_length: int = Field(default=5, ge=1)
    force_fallback: bool = False


class LayoutResponse(BaseModel):
    layout_id: str
    layout: Layout


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.post("/layout")
def save_layout(layout: Layout) -> dict:
    layout_id = str(uuid4())
    LAYOUT_STORE[layout_id] = layout
    return {"layout_id": layout_id, "layout": layout.model_dump()}


@router.post("/simulate")
@limiter.limit("5/minute")
def simulate(request: Request, simulation_request: SimRequest) -> dict:
    simulation_id = str(uuid4())
    result = _run_enriched_simulation(simulation_id, simulation_request)
    SIMULATION_STORE[simulation_id] = result
    return result


@router.get("/simulate/{simulation_id}/status")
def simulation_status(simulation_id: str) -> dict:
    result = SIMULATION_STORE.get(simulation_id)
    if result is None:
        raise HTTPException(status_code=404, detail="simulation not found")
    return {
        "simulation_id": simulation_id,
        "status": result["status"],
        "frames_total": len(result["snapshots"]),
        "frames_available": len(result["snapshots"]),
        "bottlenecks": result["bottlenecks"],
        "reroutes": result["reroutes"],
    }


@router.get("/ai/model")
def ai_model() -> dict[str, str]:
    return {
        "model_id": HF_MODEL_ID,
        "model_card_url": HF_MODEL_CARD_URL,
        "note": HF_MODEL_NOTE,
    }


@router.post("/predict")
def predict(request: PredictionRequest) -> dict:
    return forecast_node_density(
        snapshots=request.snapshots,
        node_id=request.node_id,
        history_length=request.history_length,
        prediction_length=request.prediction_length,
        force_fallback=request.force_fallback,
    )


@router.websocket("/ws/simulate/{simulation_id}")
async def simulation_socket(websocket: WebSocket, simulation_id: str) -> None:
    await websocket.accept()
    result = SIMULATION_STORE.get(simulation_id)
    if result is None:
        await websocket.send_json({"simulation_id": simulation_id, "status": "not_found"})
        await websocket.close(code=1008)
        return
    try:
        for snapshot in result["snapshots"]:
            timestep = snapshot["timestep"]
            await websocket.send_json(
                {
                    "simulation_id": simulation_id,
                    "status": "streaming",
                    "timestep": timestep,
                    "snapshot": snapshot,
                    "bottlenecks": [item for item in result["bottlenecks"] if item["timestep"] <= timestep],
                    "reroutes": result["reroutes"],
                }
            )
        await websocket.send_json({"simulation_id": simulation_id, "status": "completed"})
    except WebSocketDisconnect:
        pass


def _run_enriched_simulation(simulation_id: str, simulation_request: SimRequest) -> dict:
    simulation = run_simulation(simulation_request)
    bottlenecks = find_bottlenecks(simulation["snapshots"])
    reroutes = _build_reroute_suggestions(simulation_request.layout, bottlenecks)
    return {
        "simulation_id": simulation_id,
        "status": "completed",
        **simulation,
        "bottlenecks": bottlenecks,
        "reroutes": reroutes,
    }


def _build_reroute_suggestions(layout: Layout, bottlenecks: list[dict]) -> list[dict]:
    suggestions: list[dict] = []
    seen: set[tuple] = set()
    for bottleneck in bottlenecks:
        for suggestion in suggest_reroutes(layout, bottleneck, top_k=2):
            key = (
                bottleneck["kind"],
                bottleneck["id"],
                suggestion["gate_id"],
                tuple(suggestion["path"]),
            )
            if key in seen:
                continue
            seen.add(key)
            suggestions.append({"bottleneck": bottleneck, **suggestion})
    return suggestions
