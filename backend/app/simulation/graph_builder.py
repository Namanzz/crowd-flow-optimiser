from app.models import Layout


def build_adjacency_list(layout: Layout) -> dict[str, list[str]]:
    graph = {node.id: [] for node in layout.nodes}
    for edge in layout.edges:
        graph.setdefault(edge.from_node, []).append(edge.to_node)
        graph.setdefault(edge.to_node, []).append(edge.from_node)
    return graph
