import type { Reroute, VenueLayout } from "../types";

interface RouteOverlayProps {
  layout: VenueLayout;
  reroutes: Reroute[];
  animate?: boolean;
}

export function RouteOverlay({
  layout,
  reroutes,
  animate = true,
}: RouteOverlayProps) {
  if (!reroutes.length) {
    return null;
  }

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

  // Create node lookup
  const nodeMap = new Map(layout.nodes.map((n) => [n.id, n]));

  const colors = ["#7c3aed", "#06b6d4", "#d946ef"]; // purple, cyan, pink

  return (
    <div className="rounded border border-gray-300 bg-white overflow-auto">
      <style>{`
        @keyframes dashAnimation {
          to {
            stroke-dashoffset: -20px;
          }
        }
        .animated-dash {
          animation: ${animate ? "dashAnimation 0.5s linear infinite" : "none"};
        }
      `}</style>

      <svg width={width} height={height} className="bg-gray-50">
        {/* Reroute paths */}
        {reroutes.map((reroute, routeIdx) => {
          const color = colors[routeIdx % colors.length];
          const path = reroute.path;

          if (path.length < 2) return null;

          return (
            <g key={`route-${routeIdx}`}>
              {/* Draw path segments */}
              {path.slice(0, -1).map((nodeId, segIdx) => {
                const fromNode = nodeMap.get(nodeId);
                const toNode = nodeMap.get(path[segIdx + 1]);

                if (!fromNode || !toNode) return null;

                const x1 = scaleX(fromNode.x);
                const y1 = scaleY(fromNode.y);
                const x2 = scaleX(toNode.x);
                const y2 = scaleY(toNode.y);

                return (
                  <line
                    key={`segment-${routeIdx}-${segIdx}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={color}
                    strokeWidth={2.5}
                    strokeDasharray={animate ? "10, 5" : "none"}
                    className={animate ? "animated-dash" : ""}
                    opacity={0.7}
                  />
                );
              })}

              {/* Label on first segment */}
              {path.length >= 2 && (() => {
                const fromNode = nodeMap.get(path[0]);
                const toNode = nodeMap.get(path[1]);
                if (!fromNode || !toNode) return null;

                const midX = (scaleX(fromNode.x) + scaleX(toNode.x)) / 2;
                const midY = (scaleY(fromNode.y) + scaleY(toNode.y)) / 2;

                return (
                  <g key={`label-${routeIdx}`}>
                    <rect
                      x={midX - 25}
                      y={midY - 10}
                      width={50}
                      height={20}
                      fill={color}
                      rx={3}
                      opacity={0.9}
                    />
                    <text
                      x={midX}
                      y={midY}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize="10"
                      fontWeight="bold"
                      fill="white"
                      pointerEvents="none"
                    >
                      Alt {routeIdx + 1}
                    </text>
                  </g>
                );
              })()}
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="p-3 bg-white border-t border-gray-300 text-xs space-y-2">
        <div className="font-semibold">Reroute Suggestions</div>
        <div className="space-y-1 max-h-40 overflow-y-auto">
          {reroutes.map((reroute, idx) => {
            const color = colors[idx % colors.length];
            const timeSaved = Math.round(reroute.estimated_time_saved);
            return (
              <div key={idx} className="flex items-start gap-2 text-xs">
                <div
                  className="w-3 h-3 rounded mt-0.5 flex-shrink-0"
                  style={{ backgroundColor: color }}
                ></div>
                <div>
                  <div className="font-medium">
                    {reroute.gate_id} → {reroute.destination_id}
                  </div>
                  <div className="text-gray-600">
                    Saves ~{timeSaved}s, Avoids: {reroute.avoids}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
