import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';

interface RadarChartProps {
  data: {
    label: string;
    value: number; // 0-100
  }[];
  size?: number;
  className?: string;
}

export function RadarChart({ data, size = 280, className }: RadarChartProps) {
  const center = size / 2;
  const radius = size * 0.38;
  const levels = 5;

  const points = useMemo(() => {
    const angleStep = (2 * Math.PI) / data.length;
    return data.map((d, i) => {
      const angle = angleStep * i - Math.PI / 2;
      const r = (d.value / 100) * radius;
      return {
        x: center + r * Math.cos(angle),
        y: center + r * Math.sin(angle),
        labelX: center + (radius + 28) * Math.cos(angle),
        labelY: center + (radius + 28) * Math.sin(angle),
        axisX: center + radius * Math.cos(angle),
        axisY: center + radius * Math.sin(angle),
        ...d,
      };
    });
  }, [data, center, radius]);

  const polygonPath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x},${p.y}`).join(' ') + ' Z';

  const gridPolygons = useMemo(() => {
    return Array.from({ length: levels }, (_, level) => {
      const r = (radius * (level + 1)) / levels;
      const angleStep = (2 * Math.PI) / data.length;
      return data
        .map((_, i) => {
          const angle = angleStep * i - Math.PI / 2;
          return `${i === 0 ? 'M' : 'L'} ${center + r * Math.cos(angle)},${center + r * Math.sin(angle)}`;
        })
        .join(' ') + ' Z';
    });
  }, [data.length, center, radius, levels]);

  return (
    <div className={cn('relative', className)}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label="Skills radar chart">
        {/* Grid lines */}
        {gridPolygons.map((path, i) => (
          <path
            key={i}
            d={path}
            fill="none"
            stroke="currentColor"
            strokeWidth="0.5"
            className="text-surface-700"
            opacity={0.5}
          />
        ))}

        {/* Axis lines */}
        {points.map((p, i) => (
          <line
            key={i}
            x1={center}
            y1={center}
            x2={p.axisX}
            y2={p.axisY}
            stroke="currentColor"
            strokeWidth="0.5"
            className="text-surface-700"
            opacity={0.3}
          />
        ))}

        {/* Data polygon */}
        <motion.path
          d={polygonPath}
          fill="rgba(99, 102, 241, 0.2)"
          stroke="#6366f1"
          strokeWidth="2"
          strokeLinejoin="round"
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          style={{ transformOrigin: `${center}px ${center}px` }}
        />

        {/* Data points */}
        {points.map((p, i) => (
          <motion.circle
            key={i}
            cx={p.x}
            cy={p.y}
            r="4"
            fill="#6366f1"
            stroke="white"
            strokeWidth="2"
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3 + i * 0.1 }}
          />
        ))}

        {/* Labels */}
        {points.map((p, i) => (
          <text
            key={i}
            x={p.labelX}
            y={p.labelY}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-surface-300 text-[10px] font-medium"
          >
            {p.label}
          </text>
        ))}

        {/* Value labels */}
        {points.map((p, i) => (
          <text
            key={`val-${i}`}
            x={p.x}
            y={p.y - 12}
            textAnchor="middle"
            className="fill-accent-300 text-[9px] font-bold"
          >
            {Math.round(p.value)}%
          </text>
        ))}
      </svg>
    </div>
  );
}
