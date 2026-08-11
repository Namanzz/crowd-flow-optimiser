import { useState, useEffect } from "react";
import { ControlPanel } from "./components/ControlPanel";
import { VenueMap } from "./components/VenueMap";
import { LayoutEditor } from "./components/LayoutEditor";
import { HeatmapOverlay } from "./components/HeatmapOverlay";
import { RouteOverlay } from "./components/RouteOverlay";
import { useSimulationSocket } from "./hooks/useSimulationSocket";
import { runSimulation } from "./api/client";
import { DEMO_STADIUM_LAYOUT } from "./demoData";
import type {
  VenueLayout,
  EventSchedule,
  SimulationResponse,
  NodeSnapshot,
  EdgeSnapshot,
  Bottleneck,
  Reroute,
  Snapshot,
} from "./types";

type View = "layout" | "simulate" | "results";

export default function App() {
  const [view, setView] = useState<View>("layout");
  const [layout, setLayout] = useState<VenueLayout>(DEMO_STADIUM_LAYOUT);
  const [isSimulationRunning, setIsSimulationRunning] = useState(false);
  const [simulationResult, setSimulationResult] = useState<SimulationResponse | null>(null);
  const [simulationId, setSimulationId] = useState<string | null>(null);
  const [currentSnapshot, setCurrentSnapshot] = useState<Snapshot | null>(null);
  const [currentTimestep, setCurrentTimestep] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Bottleneck tracking for highlighting
  const [bottleneckSet, setBottleneckSet] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (simulationResult?.bottlenecks) {
      const set = new Set<string>();
      simulationResult.bottlenecks.forEach((b) => {
        if (b.kind === "node") {
          set.add(b.id);
        } else if (b.kind === "edge") {
          set.add(b.id);
        }
      });
      setBottleneckSet(set);
    }
  }, [simulationResult]);

  // WebSocket listener
  useSimulationSocket({
    simulationId: simulationId || "",
    onSnapshot: (snapshot, timestep) => {
      setCurrentSnapshot(snapshot);
      setCurrentTimestep(timestep);
    },
    onCompleted: () => {
      setIsSimulationRunning(false);
      setView("results");
    },
    onError: (msg) => {
      setError(msg);
      setIsSimulationRunning(false);
    },
  });

  const handleRunSimulation = async (
    crowdSize: number,
    schedule: EventSchedule[]
  ) => {
    setError(null);
    setIsSimulationRunning(true);
    setView("simulate");
    setCurrentSnapshot(null);
    setCurrentTimestep(0);

    try {
      const request = {
        layout,
        expected_crowd_size: crowdSize,
        event_schedule: schedule,
        duration_seconds: 20,
      };

      const result = await runSimulation(request);
      setSimulationResult(result);
      setSimulationId(result.simulation_id);
    } catch (err) {
      setError(`Failed to run simulation: ${err}`);
      setIsSimulationRunning(false);
    }
  };

  const handleLoadDemo = () => {
    setLayout(DEMO_STADIUM_LAYOUT);
    setView("layout");
    setSimulationResult(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 text-gray-100">
      {/* Header */}
      <header className="bg-slate-950 border-b border-slate-700 px-6 py-4 shadow-lg">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white">Crowd Flow Optimiser</h1>
            <p className="text-sm text-gray-400 mt-1">
              Simulate crowd dynamics, detect bottlenecks, predict density, suggest reroutes
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setView("layout")}
              className={`px-4 py-2 rounded font-medium transition-colors ${
                view === "layout"
                  ? "bg-blue-600 text-white"
                  : "bg-slate-700 hover:bg-slate-600 text-gray-200"
              }`}
            >
              Layout
            </button>
            <button
              onClick={handleLoadDemo}
              className="px-4 py-2 rounded font-medium bg-green-700 hover:bg-green-600 text-white transition-colors"
            >
              Demo Stadium
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Error Alert */}
        {error && (
          <div className="mb-6 p-4 bg-red-900/30 border border-red-700 rounded text-red-200 text-sm">
            <strong>Error:</strong> {error}
            <button
              onClick={() => setError(null)}
              className="ml-auto block text-red-300 hover:text-red-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {view === "layout" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Editor */}
              <div className="lg:col-span-2">
                <LayoutEditor layout={layout} onLayoutChange={setLayout} />
              </div>

              {/* Control Panel */}
              <div>
                <ControlPanel
                  layout={layout}
                  onRunSimulation={handleRunSimulation}
                  isRunning={isSimulationRunning}
                />
              </div>
            </div>

            {/* Preview */}
            <div className="bg-white rounded border border-gray-300 p-4">
              <h3 className="text-lg font-semibold mb-4 text-gray-900">Venue Preview</h3>
              <div className="h-96">
                <VenueMap layout={layout} />
              </div>
            </div>
          </div>
        )}

        {view === "simulate" && (
          <div className="space-y-6">
            <div className="bg-blue-900/20 border border-blue-700 rounded p-4">
              <h2 className="text-xl font-semibold mb-2">Simulation in Progress...</h2>
              <p className="text-sm text-gray-300">
                Streaming density snapshots from the backend. Timestep: {currentTimestep}s
              </p>
              <div className="mt-4 w-full bg-slate-700 rounded h-2 overflow-hidden">
                <div
                  className="bg-blue-500 h-full transition-all"
                  style={{
                    width: `${Math.min(100, (currentTimestep / 20) * 100)}%`,
                  }}
                ></div>
              </div>
            </div>

            {currentSnapshot && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Heatmap */}
                <div className="bg-white rounded border border-gray-300 overflow-hidden">
                  <h3 className="bg-gray-100 text-gray-900 font-semibold px-4 py-3">
                    Density Heatmap
                  </h3>
                  <div className="p-4 h-96">
                    <HeatmapOverlay
                      layout={layout}
                      nodeSnapshots={currentSnapshot.nodes}
                      edgeSnapshots={currentSnapshot.edges}
                      timestep={currentTimestep}
                    />
                  </div>
                </div>

                {/* Reroutes */}
                {simulationResult?.reroutes && simulationResult.reroutes.length > 0 && (
                  <div className="bg-white rounded border border-gray-300 overflow-hidden">
                    <h3 className="bg-gray-100 text-gray-900 font-semibold px-4 py-3">
                      Suggested Reroutes
                    </h3>
                    <div className="p-4 h-96">
                      <RouteOverlay
                        layout={layout}
                        reroutes={simulationResult.reroutes}
                        animate={true}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              onClick={() => setView("results")}
              className="px-6 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded font-medium transition-colors"
            >
              Skip to Results
            </button>
          </div>
        )}

        {view === "results" && simulationResult && (
          <div className="space-y-6">
            <div className="bg-green-900/20 border border-green-700 rounded p-4">
              <h2 className="text-xl font-semibold mb-2">Simulation Complete</h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                <div>
                  <div className="text-gray-400">Duration</div>
                  <div className="font-semibold text-lg">
                    {simulationResult.duration_seconds}s
                  </div>
                </div>
                <div>
                  <div className="text-gray-400">Expected Crowd</div>
                  <div className="font-semibold text-lg">
                    {simulationResult.expected_crowd_size}
                  </div>
                </div>
                <div>
                  <div className="text-gray-400">Injected</div>
                  <div className="font-semibold text-lg">
                    {simulationResult.injected_crowd_size}
                  </div>
                </div>
                <div>
                  <div className="text-gray-400">Bottlenecks</div>
                  <div className="font-semibold text-lg">
                    {simulationResult.bottlenecks.length}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Final Heatmap */}
              <div className="lg:col-span-2 bg-white rounded border border-gray-300 overflow-hidden">
                <h3 className="bg-gray-100 text-gray-900 font-semibold px-4 py-3">
                  Final Density State
                </h3>
                <div className="p-4 h-96">
                  {simulationResult.snapshots.length > 0 && (
                    <HeatmapOverlay
                      layout={layout}
                      nodeSnapshots={
                        simulationResult.snapshots[simulationResult.snapshots.length - 1].nodes
                      }
                      edgeSnapshots={
                        simulationResult.snapshots[simulationResult.snapshots.length - 1].edges
                      }
                      timestep={simulationResult.snapshots.length - 1}
                    />
                  )}
                </div>
              </div>

              {/* Reroutes Panel */}
              <div className="bg-white rounded border border-gray-300 overflow-hidden">
                <h3 className="bg-gray-100 text-gray-900 font-semibold px-4 py-3">
                  Suggested Reroutes ({simulationResult.reroutes.length})
                </h3>
                <div className="p-4 h-96 overflow-y-auto space-y-3">
                  {simulationResult.reroutes.length > 0 ? (
                    simulationResult.reroutes.map((reroute, idx) => (
                      <div
                        key={idx}
                        className="p-3 bg-gray-50 rounded border border-gray-200 text-sm text-gray-900 space-y-1"
                      >
                        <div className="font-semibold">
                          {reroute.gate_id} → {reroute.destination_id}
                        </div>
                        <div className="text-xs text-gray-600">
                          <div>
                            <strong>Time saved:</strong> ~{Math.round(reroute.estimated_time_saved)}s
                          </div>
                          <div>
                            <strong>Avoids:</strong> {reroute.avoids}
                          </div>
                          <div>
                            <strong>Path:</strong> {reroute.path.join(" → ")}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-500 text-xs">No reroutes suggested.</p>
                  )}
                </div>
              </div>
            </div>

            {/* Bottlenecks Table */}
            {simulationResult.bottlenecks.length > 0 && (
              <div className="bg-white rounded border border-gray-300 overflow-hidden">
                <h3 className="bg-gray-100 text-gray-900 font-semibold px-4 py-3">
                  Bottleneck Timeline
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-gray-900">
                    <thead className="bg-gray-50 border-b border-gray-300">
                      <tr>
                        <th className="px-4 py-2 text-left font-semibold">Kind</th>
                        <th className="px-4 py-2 text-left font-semibold">ID</th>
                        <th className="px-4 py-2 text-left font-semibold">Timestep</th>
                        <th className="px-4 py-2 text-left font-semibold">Severity</th>
                      </tr>
                    </thead>
                    <tbody>
                      {simulationResult.bottlenecks.map((bn, idx) => (
                        <tr
                          key={idx}
                          className={
                            idx % 2 === 0
                              ? "bg-white border-b border-gray-200"
                              : "bg-gray-50 border-b border-gray-200"
                          }
                        >
                          <td className="px-4 py-2 font-medium">
                            <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs">
                              {bn.kind}
                            </span>
                          </td>
                          <td className="px-4 py-2">{bn.id}</td>
                          <td className="px-4 py-2">{bn.timestep}s</td>
                          <td className="px-4 py-2">
                            <div className="w-20 bg-gray-200 rounded h-2">
                              <div
                                className="bg-red-600 h-2 rounded"
                                style={{ width: `${Math.min(100, bn.severity * 100)}%` }}
                              ></div>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => setView("layout")}
                className="flex-1 px-6 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded font-medium transition-colors"
              >
                Edit Layout
              </button>
              <button
                onClick={() => {
                  setSimulationResult(null);
                  setView("layout");
                }}
                className="flex-1 px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded font-medium transition-colors"
              >
                New Simulation
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-slate-950 border-t border-slate-700 mt-12 py-6 text-center text-xs text-gray-500">
        <p>Crowd Flow Optimiser MVP • Built for hackathon</p>
      </footer>
    </div>
  );
}
