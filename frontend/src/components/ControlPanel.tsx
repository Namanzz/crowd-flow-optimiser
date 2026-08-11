import { useState } from "react";
import type { EventSchedule, VenueLayout } from "../types";

interface ControlPanelProps {
  layout: VenueLayout;
  onRunSimulation: (crowdSize: number, schedule: EventSchedule[]) => void;
  isRunning?: boolean;
}

export function ControlPanel({
  layout,
  onRunSimulation,
  isRunning = false,
}: ControlPanelProps) {
  const [crowdSize, setCrowdSize] = useState(100);
  const [schedule, setSchedule] = useState<EventSchedule[]>([
    { time: 0, arrival_rate: 20 },
  ]);

  const handleAddScheduleRow = () => {
    const lastTime = schedule.length > 0 ? schedule[schedule.length - 1].time : 0;
    setSchedule([
      ...schedule,
      { time: lastTime + 1, arrival_rate: 10 },
    ]);
  };

  const handleRemoveScheduleRow = (index: number) => {
    setSchedule(schedule.filter((_, i) => i !== index));
  };

  const handleScheduleChange = (
    index: number,
    field: keyof EventSchedule,
    value: string
  ) => {
    const updated = [...schedule];
    updated[index] = {
      ...updated[index],
      [field]: parseFloat(value) || 0,
    };
    setSchedule(updated);
  };

  const handleRunSimulation = () => {
    onRunSimulation(crowdSize, schedule);
  };

  return (
    <section
      aria-label="Simulation controls"
      className="bg-white rounded border border-gray-300 p-4 space-y-4"
    >
      <h2 className="text-lg font-semibold">Simulation Config</h2>

      {/* Expected Crowd Size */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Expected Crowd Size
        </label>
        <input
          type="number"
          value={crowdSize}
          onChange={(e) => setCrowdSize(Math.max(1, parseInt(e.target.value) || 1))}
          min="1"
          className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Event Schedule */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-sm font-medium text-gray-700">
            Event Schedule
          </label>
          <button
            onClick={handleAddScheduleRow}
            className="text-xs px-2 py-1 bg-blue-500 text-white rounded hover:bg-blue-600"
            disabled={isRunning}
          >
            + Add Row
          </button>
        </div>

        <div className="space-y-2 max-h-40 overflow-y-auto">
          {schedule.map((row, index) => (
            <div key={index} className="flex gap-2 items-center">
              <div className="flex-1">
                <input
                  type="number"
                  placeholder="Time (s)"
                  value={row.time}
                  onChange={(e) =>
                    handleScheduleChange(index, "time", e.target.value)
                  }
                  className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex-1">
                <input
                  type="number"
                  placeholder="Arrival Rate"
                  value={row.arrival_rate}
                  onChange={(e) =>
                    handleScheduleChange(index, "arrival_rate", e.target.value)
                  }
                  className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <button
                onClick={() => handleRemoveScheduleRow(index)}
                className="text-xs px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600 disabled:opacity-50"
                disabled={schedule.length === 1 || isRunning}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Run Button */}
      <button
        onClick={handleRunSimulation}
        disabled={isRunning || !layout.nodes.length}
        className="w-full px-4 py-2 bg-green-600 text-white font-medium rounded hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
      >
        {isRunning ? "Running..." : "Run Simulation"}
      </button>
    </section>
  );
}
