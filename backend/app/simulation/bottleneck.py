"""Bottleneck detection for simulation density snapshots."""


def find_bottlenecks(time_series: list[dict], threshold: float = 0.8, consecutive_steps: int = 2) -> list[dict]:
    """Flag nodes and edges whose density stays over the threshold long enough."""
    runs: dict[tuple[str, str], int] = {}
    findings: list[dict] = []
    for snapshot in time_series:
        timestep = snapshot["timestep"]
        for node in snapshot.get("nodes", []):
            key = ("node", node["node_id"])
            runs[key] = runs.get(key, 0) + 1 if node["density"] > threshold else 0
            if runs[key] >= consecutive_steps:
                findings.append({"kind": "node", "id": node["node_id"], "timestep": timestep, "severity": node["density"]})
        for edge in snapshot.get("edges", []):
            edge_id = f"{edge['from_node']}->{edge['to_node']}"
            key = ("edge", edge_id)
            runs[key] = runs.get(key, 0) + 1 if edge["density"] > threshold else 0
            if runs[key] >= consecutive_steps:
                findings.append({"kind": "edge", "id": edge_id, "timestep": timestep, "severity": edge["density"]})
    return findings
