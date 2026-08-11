import type { VenueLayout, NodeSnapshot, EdgeSnapshot } from "../types";

const NODE_RADIUS = 12;
const TYPE_COLORS: Record<string, string> = {
  gate: "#3b82f6",      // blue
  exit: "#10b981",      // green
  concession: "#f97316", // orange
  walkway: "#9ca3af",   // gray
};

interface VenueMapProps {
  layout: VenueLayout;
  nodeSnapshots?: NodeSnapshot[];
  edgeSnapshots?: EdgeSnapshot[];
  highlightedBottlenecks?: Set<string>;
}

export function VenueMap({
  layout,
  nodeSnapshots,
  edgeSnapshots,
  highlightedBottlenecks,
}: VenueMapProps) {
  if (!layout.nodes.length) {
    return (
      <div className="flex items-center justify-center h-96 bg-gray-50 rounded border border-gray-300">
        <p className="text-gray-500">No venue layout loaded</p>
      </div>
    );
  }

  // Calculate bounds with padding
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
  const nodeSnapshotMap = new Map(nodeSnapshots?.map((n) => [n.node_id, n]) ?? []);
  const edgeSnapshotMap = new Map(
    edgeSnapshots?.map((e) => [`${e.from_node}->${e.to_node}`, e]) ?? []
  );

  return (
    <div className="rounded border border-gray-300 bg-white overflow-auto">
      <svg width={width} height={height} className="bg-gray-50">
        {/* Edges */}
        {layout.edges.map((edge, i) => {
          const fromNode = layout.nodes.find((n) => n.id === edge.from_node);
          const toNode = layout.nodes.find((n) => n.id === edge.to_node);
          if (!fromNode || !toNode) return null;

          const x1 = scaleX(fromNode.x);
          const y1 = scaleY(fromNode.y);
          const x2 = scaleX(toNode.x);
          const y2 = scaleY(toNode.y);

          const snapshot = edgeSnapshotMap.get(`${edge.from_node}->${edge.to_node}`);
          const strokeWidth = Math.max(1, Math.min(6, edge.width * 0.5));
          const isBottleneck =
            highlightedBottlenecks?.has(`${edge.from_node}->${edge.to_node}`) ?? false;

          // Determine color based on density
          let stroke = "#d1d5db"; // gray by default
          if (snapshot) {
            const density = snapshot.density;
            if (density > 0.8) stroke = "#dc2626"; // red
            else if (density > 0.5) stroke = "#f97316"; // orange
            else stroke = "#10b981"; // green
          }

          if (isBottleneck) stroke = "#dc2626";

          return (
            <line
              key={`edge-${i}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={stroke}
              strokeWidth={strokeWidth}
              opacity={0.6}
            />
          );
        })}

        {/* Nodes */}
        {layout.nodes.map((node) => {
          const x = scaleX(node.x);
          const y = scaleY(node.y);
          const snapshot = nodeSnapshotMap.get(node.id);
          const isBottleneck = highlightedBottlenecks?.has(node.id) ?? false;

          let fill = TYPE_COLORS[node.type] ?? "#9ca3af";

          // Override with density color if snapshot exists
          if (snapshot) {
            const density = snapshot.density;
            if (density > 0.8) fill = "#dc2626"; // red
            else if (density > 0.5) fill = "#f97316"; // orange
            else if (density > 0.2) fill = "#fbbf24"; // amber
            else fill = "#10b981"; // green
          }

          const strokeWidth = isBottleneck ? 3 : 2;
          const stroke = isBottleneck ? "#dc2626" : "#000";

          return (
            <g key={node.id}>
              <circle
                cx={x}
                cy={y}
                r={NODE_RADIUS}
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                opacity={0.8}
              />
              <text
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="10"
                fontWeight="bold"
                fill="white"
                pointerEvents="none"
              >
                {node.id.slice(0, 3)}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="p-3 bg-white border-t border-gray-300 text-xs">
        <div className="font-semibold mb-2">Legend</div>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(TYPE_COLORS).map(([type, color]) => (
            <div key={type} className="flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: color }}
              ></div>
              <span className="capitalize">{type}</span>
            </div>
          ))}
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-600"></div>
            <span>High density</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-orange-500"></div>
            <span>Medium density</span>
          </div>
        </div>
      </div>
    </div>
  );
}
