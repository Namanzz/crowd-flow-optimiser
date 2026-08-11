import type { NodeSnapshot, EdgeSnapshot, VenueLayout } from "../types";

interface HeatmapOverlayProps {
  layout: VenueLayout;
  nodeSnapshots: NodeSnapshot[];
  edgeSnapshots: EdgeSnapshot[];
  timestep: number;
}

export function HeatmapOverlay({
  layout,
  nodeSnapshots,
  edgeSnapshots,
  timestep,
}: HeatmapOverlayProps) {
  const densityToColor = (density: number): string => {
    if (density > 0.9) return "#7f1d1d"; // dark red
    if (density > 0.8) return "#dc2626"; // red
    if (density > 0.6) return "#f97316"; // orange
    if (density > 0.4) return "#fbbf24"; // amber
    if (density > 0.2) return "#86efac"; // light green
    return "#10b981"; // green
  };

  // Calculate bounds
  const xs = layout.nodes.map((n) => n.x);
  const ys = layout.nodes.map((n) => n.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const padding = 40;
  const width = Math.max(maxX - minX + padding * 2, 400);
  const height = Math.max(maxY - minY + padding * 2, 300);

  const scale = (coord: number, min: number, total: number) =>
    ((coord - min) / (total || 1)) * Math.min(width - padding * 2, height - padding * 2) +
    padding;

  const scaleX = (x: number) => scale(x, minX, maxX - minX);
  const scaleY = (y: number) => scale(y, minY, maxY - minY);

  // Create lookup for snapshots
  const nodeSnapshotMap = new Map(nodeSnapshots.map((n) => [n.node_id, n]));
  const edgeSnapshotMap = new Map(
    edgeSnapshots.map((e) => [`${e.from_node}->${e.to_node}`, e])
  );

  return (
    <div className="rounded border border-gray-300 bg-white overflow-auto">
      <svg width={width} height={height} className="bg-gray-50">
        {/* Edges with density coloring */}
        {layout.edges.map((edge, i) => {
          const fromNode = layout.nodes.find((n) => n.id === edge.from_node);
          const toNode = layout.nodes.find((n) => n.id === edge.to_node);
          if (!fromNode || !toNode) return null;

          const x1 = scaleX(fromNode.x);
          const y1 = scaleY(fromNode.y);
          const x2 = scaleX(toNode.x);
          const y2 = scaleY(toNode.y);

          const snapshot = edgeSnapshotMap.get(`${edge.from_node}->${edge.to_node}`);
          const strokeWidth = Math.max(2, Math.min(8, edge.width * 0.7));
          const density = snapshot?.density ?? 0;
          const stroke = densityToColor(density);

          return (
            <line
              key={`edge-${i}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={stroke}
              strokeWidth={strokeWidth}
              opacity={0.7}
              strokeLinecap="round"
            />
          );
        })}

        {/* Nodes with density coloring */}
        {layout.nodes.map((node) => {
          const x = scaleX(node.x);
          const y = scaleY(node.y);
          const snapshot = nodeSnapshotMap.get(node.id);
          const density = snapshot?.density ?? 0;
          const fill = densityToColor(density);

          return (
            <g key={node.id}>
              <circle
                cx={x}
                cy={y}
                r={14}
                fill={fill}
                stroke="#000"
                strokeWidth={1.5}
                opacity={0.85}
              />
              <text
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="9"
                fontWeight="bold"
                fill="white"
                pointerEvents="none"
              >
                {Math.round(density * 100)}%
              </text>
            </g>
          );
        })}
      </svg>

      {/* Info Bar */}
      <div className="p-3 bg-white border-t border-gray-300 text-sm space-y-2">
        <div className="font-semibold">Timestep: {timestep}s</div>
        <div className="text-xs text-gray-600">
          <div className="font-medium mb-1">Density Scale:</div>
          <div className="grid grid-cols-3 gap-2">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: "#10b981" }}></div>
              <span>&lt;20%</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: "#fbbf24" }}></div>
              <span>40-60%</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: "#dc2626" }}></div>
              <span>&gt;80%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
