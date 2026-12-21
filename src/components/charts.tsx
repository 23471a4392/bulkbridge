"use client";

import { useId, useMemo } from "react";
import { cn } from "@/lib/utils";

export type Point = { label: string; value: number };

/** Compact SVG area/line chart — no external chart dependency. */
export function LineChart({
  data,
  height = 180,
  color = "#18A875",
  prefix = "",
}: {
  data: Point[];
  height?: number;
  color?: string;
  prefix?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const gradId = `grad-${color.replace("#", "")}-${uid}`;
  const { path, area, points, max, min } = useMemo(() => {
    const values = data.map((d) => d.value);
    const maxV = values.length ? Math.max(...values) : 0;
    const minV = values.length ? Math.min(...values) : 0;
    const range = maxV - minV || 1;
    const w = 100;
    const pts = data.map((d, i) => {
      const x = data.length === 1 ? w / 2 : (i / (data.length - 1)) * w;
      const y = 100 - ((d.value - minV) / range) * 82 - 9;
      return { x, y, ...d };
    });
    const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
    const areaPath = pts.length
      ? `${line} L${pts[pts.length - 1].x.toFixed(2)},100 L${pts[0].x.toFixed(2)},100 Z`
      : "";
    return { path: line, area: areaPath, points: pts, max: maxV, min: minV };
  }, [data]);

  if (!data.length)
    return <div className="grid h-[180px] place-items-center text-sm text-ivory-mute">No data yet</div>;

  return (
    <div>
      <svg
        role="img"
        aria-label={`Trend chart showing values between ${prefix}${Math.round(min).toLocaleString("en-IN")} and ${prefix}${Math.round(max).toLocaleString("en-IN")}`}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{ height }}
        className="w-full"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.45" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 25, 50, 75, 100].map((y) => (
          <line key={y} x1="0" y1={y} x2="100" y2={y} stroke="#2c3330" strokeWidth="0.3" vectorEffect="non-scaling-stroke" />
        ))}
        <path d={area} fill={`url(#${gradId})`} />
        <path d={path} fill="none" stroke={color} strokeWidth="1.2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      <div className="mt-2 flex flex-wrap justify-between gap-1 text-[11px] text-ivory-mute">
        {points.map((p) => (
          <span key={p.label} title={`${prefix}${Math.round(p.value).toLocaleString("en-IN")}`}>
            {p.label}
          </span>
        ))}
      </div>
      <p className="mt-1 text-[11px] text-ivory-mute">
        Peak {prefix}
        {Math.round(max).toLocaleString("en-IN")} · Low {prefix}
        {Math.round(min).toLocaleString("en-IN")}
      </p>
    </div>
  );
}

export function BarChart({
  data,
  height = 200,
  color = "#18A875",
  prefix = "",
}: {
  data: Point[];
  height?: number;
  color?: string;
  prefix?: string;
}) {
  const safeData = data.map((d) => ({
    label: d.label,
    value: Number.isFinite(d.value) && d.value > 0 ? d.value : 0,
  }));
  const max = Math.max(1, ...safeData.map((d) => d.value));
  if (!safeData.length)
    return <div className="grid h-[200px] place-items-center text-sm text-ivory-mute">No data yet</div>;
  return (
    <div role="img" aria-label={`Bar chart across ${safeData.length} items`} className="flex items-end gap-2" style={{ height }}>
      {safeData.map((d) => (
        <div key={d.label} className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-2">
          <span className="text-[11px] font-semibold text-ivory-dim opacity-0 transition group-hover:opacity-100">
            {prefix}
            {Math.round(d.value).toLocaleString("en-IN")}
          </span>
          <div
            className="w-full rounded-t-md transition-all duration-300 group-hover:brightness-125"
            style={{
              height: `${Math.max(2, (d.value / max) * 100)}%`,
              background: `linear-gradient(180deg, ${color}, ${color}55)`,
            }}
            title={`${d.label}: ${prefix}${Math.round(d.value).toLocaleString("en-IN")}`}
          />
          <span className="w-full truncate text-center text-[10px] text-ivory-mute">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function DonutChart({
  data,
  size = 168,
}: {
  data: Array<{ label: string; value: number; color?: string }>;
  size?: number;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const palette = ["#18A875", "#D6AD63", "#4E9C81", "#B4884A", "#2C3330", "#7FA99A", "#8C7340", "#5A6360"];
  const radius = 42;
  const circumference = 2 * Math.PI * radius;

  const segments = total
    ? data.reduce<
        Array<{ label: string; dash: number; offset: number; stroke: string }>
      >((acc, d, i) => {
        const dash = (d.value / total) * circumference;
        const prev = acc[acc.length - 1];
        const offset = prev ? prev.offset + prev.dash : 0;
        acc.push({
          label: d.label,
          dash,
          offset,
          stroke: d.color ?? palette[i % palette.length],
        });
        return acc;
      }, [])
    : [];

  if (!total)
    return <div className="grid place-items-center text-sm text-ivory-mute" style={{ height: size }}>No data yet</div>;

  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg
        role="img"
        aria-label={`Donut breakdown across ${data.length} segments summing to ${total}`}
        width={size}
        height={size}
        viewBox="0 0 100 100"
        className="shrink-0 -rotate-90"
      >
        <circle cx="50" cy="50" r={radius} fill="none" stroke="#222725" strokeWidth="14" />
        {segments.map((seg) => (
          <circle
            key={seg.label}
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={seg.stroke}
            strokeWidth="14"
            strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
            strokeDashoffset={-seg.offset}
            className="transition-all duration-500"
          />
        ))}
      </svg>
      <ul className="min-w-0 flex-1 space-y-1.5">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2 text-xs">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: d.color ?? palette[i % palette.length] }}
            />
            <span className="min-w-0 flex-1 truncate text-ivory-dim">{d.label}</span>
            <span className="font-semibold text-ivory">
              {d.value} <span className="text-ivory-mute">({Math.round((d.value / total) * 100)}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProgressBar({
  value,
  max,
  tone = "emerald",
  label,
}: {
  value: number;
  max: number;
  tone?: "emerald" | "gold" | "danger";
  label?: string;
}) {
  const safeVal = Number.isFinite(value) && value > 0 ? value : 0;
  const pct = max > 0 && Number.isFinite(max) ? Math.max(0, Math.min(100, (safeVal / max) * 100)) : 0;
  const tones = { emerald: "bg-emerald", gold: "bg-gold", danger: "bg-danger" };
  return (
    <div>
      {label && (
        <div className="mb-1 flex justify-between text-[11px] text-ivory-mute">
          <span className="truncate">{label}</span>
          <span>{Math.round(pct)}%</span>
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label ?? "Progress"}
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 w-full overflow-hidden rounded-full bg-graphite-2"
      >
        <div className={cn("h-full rounded-full transition-all duration-500", tones[tone])} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
