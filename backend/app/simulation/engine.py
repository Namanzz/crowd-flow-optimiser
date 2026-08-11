"""Discrete-time, congestion-aware graph flow simulation."""

from __future__ import annotations

import heapq
import math
from collections import defaultdict

from app.models import SimulationRequest


def _base_weight(edge, nodes_by_id: dict[str, object]) -> float:
    start, end = nodes_by_id[edge.from_node], nodes_by_id[edge.to_node]
    return max(math.hypot(start.x - end.x, start.y - end.y), 1.0) / edge.width


def _shortest_next_edges(layout, nodes_by_id, edge_loads: dict[int, float]) -> dict[str, int]:
    """Return the first edge on the cheapest currently-congested path to an exit."""
    reverse: dict[str, list[tuple[str, int]]] = defaultdict(list)
    for index, edge in enumerate(layout.edges):
        reverse[edge.to_node].append((edge.from_node, index))
    distances = {node.id: math.inf for node in layout.nodes}
    next_edge: dict[str, int] = {}
    queue: list[tuple[float, str]] = []
    for node in layout.nodes:
        if node.type == "exit":
            distances[node.id] = 0.0
            heapq.heappush(queue, (0.0, node.id))
    while queue:
        distance, current = heapq.heappop(queue)
        if distance != distances[current]:
            continue
        for previous, edge_index in reverse[current]:
            edge = layout.edges[edge_index]
            load_ratio = edge_loads[edge_index] / edge.max_flow_rate
            candidate = distance + _base_weight(edge, nodes_by_id) * (1 + load_ratio) ** 2
            if candidate < distances[previous]:
                distances[previous] = candidate
                next_edge[previous] = edge_index
                heapq.heappush(queue, (candidate, previous))
    return next_edge


def _arrival_rate_at(timestep: int, schedule) -> float:
    """Schedule entries are rate change-points, persisting until the next entry."""
    applicable = [entry for entry in schedule if entry.time <= timestep]
    return applicable[-1].arrival_rate if applicable else 0.0


def run_simulation(request: SimulationRequest) -> dict:
    """Run a queue-based crowd simulation and return node/edge density snapshots."""
    layout = request.layout
    nodes_by_id = {node.id: node for node in layout.nodes}
    gates = [node.id for node in layout.nodes if node.type == "gate"]
    horizon = request.duration_seconds or (max((s.time for s in request.event_schedule), default=0) + 1)
    node_occupancy = {node.id: 0.0 for node in layout.nodes}
    edge_loads = {index: 0.0 for index in range(len(layout.edges))}
    injected = 0.0
    snapshots: list[dict] = []
    for timestep in range(horizon):
        next_edge_loads = {index: 0.0 for index in range(len(layout.edges))}
        for index, load in edge_loads.items():
            node_occupancy[layout.edges[index].to_node] += load
        remaining = request.expected_crowd_size - injected
        arrivals = min(_arrival_rate_at(timestep, request.event_schedule), max(remaining, 0.0))
        if gates and arrivals:
            for gate_id in gates:
                node_occupancy[gate_id] += arrivals / len(gates)
            injected += arrivals
        next_edges = _shortest_next_edges(layout, nodes_by_id, edge_loads)
        for node in layout.nodes:
            if node.type == "exit":
                node_occupancy[node.id] = 0.0
                continue
            edge_index = next_edges.get(node.id)
            if edge_index is None:
                continue
            edge = layout.edges[edge_index]
            moved = min(node_occupancy[node.id], edge.max_flow_rate)
            node_occupancy[node.id] -= moved
            next_edge_loads[edge_index] += moved
        edge_loads = next_edge_loads
        snapshots.append({"timestep": timestep,
            "nodes": [{"node_id": n.id, "occupancy": node_occupancy[n.id], "capacity": n.capacity, "density": node_occupancy[n.id] / n.capacity} for n in layout.nodes],
            "edges": [{"from_node": e.from_node, "to_node": e.to_node, "occupancy": edge_loads[i], "capacity": e.max_flow_rate, "density": edge_loads[i] / e.max_flow_rate} for i, e in enumerate(layout.edges)]})
    return {"duration_seconds": horizon, "expected_crowd_size": request.expected_crowd_size, "injected_crowd_size": injected, "snapshots": snapshots}
