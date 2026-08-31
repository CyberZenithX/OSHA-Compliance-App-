"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ReadingRow } from "@/lib/db/types";

export default function TemperatureChart({ readings }: { readings: ReadingRow[] }) {
  const data = readings
    .filter((r) => r.temperatureF !== null)
    .map((r) => ({
      t: new Date(r.observedAt).getTime(),
      temp: Math.round((r.temperatureF as number) * 10) / 10,
      heat: r.heatIndexF === null ? null : Math.round(r.heatIndexF * 10) / 10,
    }));

  if (data.length < 2) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted">
        Not enough readings yet to plot a trend.
      </div>
    );
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
          <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
          <XAxis
            dataKey="t"
            type="number"
            domain={["dataMin", "dataMax"]}
            scale="time"
            tickFormatter={(v) => new Date(v).toLocaleDateString([], { month: "short", day: "numeric" })}
            stroke="var(--color-muted)"
            fontSize={11}
          />
          <YAxis
            stroke="var(--color-muted)"
            fontSize={11}
            unit="°"
            domain={["dataMin - 4", "dataMax + 4"]}
          />
          <Tooltip
            labelFormatter={(v) => new Date(v as number).toLocaleString()}
            formatter={(value, name) => [`${value as number}°F`, name === "temp" ? "Air temp" : "Heat index"]}
            contentStyle={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-border)",
              borderRadius: 8,
              fontSize: 12,
            }}
          />
          <Line type="monotone" dataKey="temp" stroke="var(--color-brand)" strokeWidth={2} dot={false} />
          <Line
            type="monotone"
            dataKey="heat"
            stroke="var(--color-status-warning)"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            dot={false}
            connectNulls
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
