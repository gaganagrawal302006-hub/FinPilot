import { useState } from "react";
import type { TrendPoint } from "../../lib/calculations";
import { formatShortMonthLabel } from "../../lib/dates";
import { formatMoney } from "../../lib/formatters";

interface SpendingTrendChartProps {
  points: TrendPoint[];
}

export function SpendingTrendChart({ points }: SpendingTrendChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const maxMinor = Math.max(
    100000, // minimum ₹1,000 scale
    ...points.map((p) => Math.max(p.spentMinor, p.receivedMinor))
  );

  const chartHeight = 176;
  const chartWidth = 480;
  const padLeft = 56;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const innerWidth = chartWidth - padLeft - padRight;
  const innerHeight = chartHeight - padTop - padBottom;

  const stepWidth = points.length > 0 ? innerWidth / points.length : innerWidth;
  const barWidth = Math.min(28, Math.max(14, stepWidth * 0.24));

  const yTicks = [0, 0.5, 1].map((ratio) => {
    const val = Math.round(maxMinor * ratio);
    const y = padTop + innerHeight - ratio * innerHeight;
    return { val, y };
  });

  const hovered = hoveredIndex !== null ? points[hoveredIndex] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--primary)]" />
            Money spent
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--info)]/70" />
            Money received
          </span>
        </div>
        <span className="min-h-[18px] text-[var(--text-primary)] font-medium tabular-nums">
          {hovered
            ? `${formatShortMonthLabel(hovered.monthKey)}: Spent ${formatMoney(
                hovered.spentMinor
              )} · Received ${formatMoney(hovered.receivedMinor)}`
            : "Hover or tap a month bar to inspect"}
        </span>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="animate-chart-reveal h-auto w-full"
          role="img"
          aria-label="Monthly spending and money received trend chart"
        >
          {yTicks.map((tick) => (
            <g key={tick.val}>
              <line
                x1={padLeft}
                x2={chartWidth - padRight}
                y1={tick.y}
                y2={tick.y}
                stroke="var(--border)"
                strokeDasharray={tick.val === 0 ? undefined : "3 3"}
              />
              <text
                x={padLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                fill="var(--text-muted)"
                fontSize="10"
              >
                {formatMoney(tick.val, { compact: true })}
              </text>
            </g>
          ))}

          {points.map((point, idx) => {
            const centerX = padLeft + idx * stepWidth + stepWidth / 2;
            const spentH = Math.max(
              point.spentMinor > 0 ? 4 : 0,
              (point.spentMinor / maxMinor) * innerHeight
            );
            const recH = Math.max(
              point.receivedMinor > 0 ? 4 : 0,
              (point.receivedMinor / maxMinor) * innerHeight
            );
            const spentY = padTop + innerHeight - spentH;
            const recY = padTop + innerHeight - recH;
            const isHovered = hoveredIndex === idx;

            return (
              <g
                key={point.monthKey}
                tabIndex={0}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                onFocus={() => setHoveredIndex(idx)}
                onBlur={() => setHoveredIndex(null)}
                onClick={() => setHoveredIndex(idx)}
                className="cursor-pointer outline-none"
                aria-label={`${formatShortMonthLabel(
                  point.monthKey
                )}: Spent ${formatMoney(point.spentMinor)}, Received ${formatMoney(
                  point.receivedMinor
                )}`}
              >
                <rect
                  x={padLeft + idx * stepWidth + 2}
                  y={padTop}
                  width={Math.max(10, stepWidth - 4)}
                  height={innerHeight}
                  rx="8"
                  fill={isHovered ? "var(--surface-hover)" : "transparent"}
                />
                <rect
                  x={centerX - barWidth - 2}
                  y={spentY}
                  width={barWidth}
                  height={spentH}
                  rx="5"
                  fill="var(--primary)"
                  opacity={hoveredIndex === null || isHovered ? 1 : 0.65}
                />
                <rect
                  x={centerX + 2}
                  y={recY}
                  width={barWidth}
                  height={recH}
                  rx="5"
                  fill="var(--info)"
                  opacity={hoveredIndex === null || isHovered ? 0.8 : 0.45}
                />
                <text
                  x={centerX}
                  y={chartHeight - 8}
                  textAnchor="middle"
                  fill={isHovered ? "var(--text-primary)" : "var(--text-muted)"}
                  fontSize="11"
                  fontWeight={isHovered ? "600" : "500"}
                >
                  {formatShortMonthLabel(point.monthKey)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
