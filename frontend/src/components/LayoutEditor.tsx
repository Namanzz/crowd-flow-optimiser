import { useState, useRef, MouseEvent } from "react";
import type { VenueLayout, Node, Edge } from "../types";

const NODE_RADIUS = 12;
const TYPE_COLORS: Record<string, string> = {
  gate: "#3b82f6",
  exit: "#10b981",
  concession: "#f97316",
  walkway: "#9ca3af",
};

interface LayoutEditorProps {
  layout: VenueLayout;
  onLayoutChange: (layout: VenueLayout) => void;
}

export function LayoutEditor({ layout, onLayoutChange }: LayoutEditorProps) {
  const [nodeType, setNodeType] = useState<
    "gate" | "walkway" | "concession" | "exit"
  >("gate");
  const [selectedNodeIds, setSelectedNodeIds] = useState<Set<string>>(
    new Set()
  );
  const [connectingFrom, setConnectingFrom] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const calculateBounds = () => {
    if (!layout.nodes.length)
      return { minX: 0, maxX: 100, minY: 0, maxY: 100, width: 400, height: 300 };
    const xs = layout.nodes.map((n) => n.x);
    const ys = layout.nodes.map((n) => n.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const padding = 40;
    const width = Math.max(maxX - minX + padding * 2, 400);
    const height = Math.max(maxY - minY + padding * 2, 300);
    return { minX, maxX, minY, maxY, width, height };
  };

  const bounds = calculateBounds();

  const scale = (coord: number, min: number, total: number) =>
    ((coord - min) / (total || 1)) * Math.min(bounds.width - 80, bounds.height - 80) + 40;

  const scaleX = (x: number) => scale(x, bounds.minX, bounds.maxX - bounds.minX);
  const scaleY = (y: number) => scale(y, bounds.minY, bounds.maxY - bounds.minY);

  const unscaleX = (x: number) => ((x - 40) / Math.min(bounds.width - 80, bounds.height - 80)) * (bounds.maxX - bounds.minX) + bounds.minX;
  const unscaleY = (y: number) => ((y - 40) / Math.min(bounds.width - 80, bounds.height - 80)) * (bounds.maxY - bounds.minY) + bounds.minY;

  const handleSvgClick = (e: MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = unscaleX(e.clientX - rect.left);
    const y = unscaleY(e.clientY - rect.top);

    const newNode: Node = {
      id: `node_${Date.now()}`,
      type: nodeType,
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      capacity: 100,
    };

    onLayoutChange({
      ...layout,
      nodes: [...layout.nodes, newNode],
    });
  };

  const handleNodeClick = (nodeId: string, e: MouseEvent) => {
    e.stopPropagation();
    if (connectingFrom) {
      if (connectingFrom === nodeId) {
        setConnectingFrom(null);
        return;
      }
      const newEdge: Edge = {
        from_node: connectingFrom,
        to_node: nodeId,
        width: 2,
        max_flow_rate: 20,
      };
      onLayoutChange({
        ...layout,
        edges: [...layout.edges, newEdge],
      });
      setConnectingFrom(null);
    } else {
      setConnectingFrom(nodeId);
    }
  };

  const handleDeleteNode = (nodeId: string) => {
    const updatedLayout = {
      ...layout,
      nodes: layout.nodes.filter((n) => n.id !== nodeId),
      edges: layout.edges.filter((e) => e.from_node !== nodeId && e.to_node !== nodeId),
    };
    onLayoutChange(updatedLayout);
  };

  const handleDeleteEdge = (fromNode: string, toNode: string) => {
    onLayoutChange({
      ...layout,
      edges: layout.edges.filter(
        (e) => !(e.from_node === fromNode && e.to_node === toNode)
      ),
    });
  };

  const handleClearLayout = () => {
    if (confirm("Clear entire layout?")) {
      onLayoutChange({ nodes: [], edges: [] });
      setConnectingFrom(null);
    }
  };

  return (
    <section aria-label="Layout editor" className="bg-white rounded border border-gray-300 p-4 space-y-3">
      <h2 className="text-lg font-semibold">Layout Editor</h2>

      {/* Toolbar */}
      <div className="flex gap-2 items-center flex-wrap">
        <label className="text-sm font-medium text-gray-700">Node Type:</label>
        <select
          value={nodeType}
          onChange={(e) =>
            setNodeType(e.target.value as "gate" | "walkway" | "concession" | "exit")
          }
          className="px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="gate">Gate</option>
          <option value="walkway">Walkway</option>
          <option value="concession">Concession</option>
          <option value="exit">Exit</option>
        </select>
        <button
          onClick={handleClearLayout}
          className="ml-auto text-sm px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600"
        >
          Clear Layout
        </button>
      </div>

      {/* Instructions */}
      <div className="text-xs text-gray-600 bg-blue-50 p-2 rounded">
        <p>
          <strong>Click</strong> on canvas to place {nodeType} nodes.{" "}
          <strong>Click</strong> a node, then click another to create edge.
        </p>
      </div>

      {/* SVG Canvas */}
      <div className="rounded border border-gray-300 bg-gray-50 overflow-auto">
        <svg
          ref={svgRef}
          width={bounds.width}
          height={bounds.height}
          onClick={handleSvgClick}
          className="cursor-crosshair"
        >
          {/* Grid background */}
          <defs>
            <pattern
              id="grid"
              width="20"
              height="20"
              patternUnits="userSpaceOnUse"
            >
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#f0f0f0" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width={bounds.width} height={bounds.height} fill="url(#grid)" />

          {/* Edges */}
          {layout.edges.map((edge) => {
            const fromNode = layout.nodes.find((n) => n.id === edge.from_node);
            const toNode = layout.nodes.find((n) => n.id === edge.to_node);
            if (!fromNode || !toNode) return null;

            const x1 = scaleX(fromNode.x);
            const y1 = scaleY(fromNode.y);
            const x2 = scaleX(toNode.x);
            const y2 = scaleY(toNode.y);

            return (
              <g key={`edge-${edge.from_node}-${edge.to_node}`}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#9ca3af"
                  strokeWidth={1.5}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteEdge(edge.from_node, edge.to_node);
                  }}
                  className="cursor-pointer hover:stroke-red-500"
                  style={{ transition: "stroke 0.2s" }}
                />
              </g>
            );
          })}

          {/* Nodes */}
          {layout.nodes.map((node) => {
            const x = scaleX(node.x);
            const y = scaleY(node.y);
            const isConnecting = connectingFrom === node.id;

            return (
              <g key={node.id}>
                <circle
                  cx={x}
                  cy={y}
                  r={NODE_RADIUS}
                  fill={TYPE_COLORS[node.type]}
                  stroke={isConnecting ? "#dc2626" : "#000"}
                  strokeWidth={isConnecting ? 3 : 2}
                  onClick={(e) => handleNodeClick(node.id, e)}
                  className="cursor-pointer hover:opacity-70"
                  style={{ transition: "opacity 0.2s" }}
                  opacity={0.8}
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
                  {node.id.slice(0, 3)}
                </text>
                <circle
                  cx={x}
                  cy={y}
                  r={NODE_RADIUS + 6}
                  fill="none"
                  stroke="transparent"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteNode(node.id);
                  }}
                  className="cursor-pointer group"
                  onContextMenu={(e) => {
                    e.preventDefault();
                    handleDeleteNode(node.id);
                  }}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* JSON Export */}
      <div className="text-xs">
        <button
          onClick={() => {
            const json = JSON.stringify(layout, null, 2);
            navigator.clipboard.writeText(json);
            alert("Layout JSON copied to clipboard!");
          }}
          className="text-blue-600 hover:underline"
        >
          Copy Layout as JSON
        </button>
      </div>
    </section>
  );
}
