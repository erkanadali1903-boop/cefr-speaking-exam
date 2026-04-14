import { useEffect, useRef } from 'react';
import { cn } from '@/utils/cn';

interface WaveformVisualizerProps {
  analyserNode: AnalyserNode | null;
  isActive: boolean;
  className?: string;
  barCount?: number;
  color?: string;
}

export function WaveformVisualizer({
  analyserNode,
  isActive,
  className,
  barCount = 32,
  color,
}: WaveformVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !analyserNode || !isActive) {
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      }
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dataArray = new Uint8Array(analyserNode.frequencyBinCount);
    const dpr = window.devicePixelRatio || 1;

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx!.scale(dpr, dpr);
    }

    resize();

    function draw() {
      if (!canvas || !ctx || !analyserNode) return;

      analyserNode.getByteFrequencyData(dataArray);

      const { width, height } = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, width, height);

      const barWidth = width / barCount;
      const gap = 2;
      const step = Math.floor(dataArray.length / barCount);

      for (let i = 0; i < barCount; i++) {
        const dataIndex = i * step;
        const value = dataArray[dataIndex] ?? 0;
        const barHeight = Math.max(3, (value / 255) * height * 0.85);

        const x = i * barWidth + gap / 2;
        const y = (height - barHeight) / 2;

        const hue = color ? 0 : 240 + (i / barCount) * 60;
        ctx.fillStyle = color || `hsl(${hue}, 80%, 65%)`;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(x, y, barWidth - gap, barHeight, 2);
        } else {
          ctx.rect(x, y, barWidth - gap, barHeight);
        }
        ctx.fill();
      }

      animFrameRef.current = requestAnimationFrame(draw);
    }

    draw();

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [analyserNode, isActive, barCount, color]);

  return (
    <canvas
      ref={canvasRef}
      className={cn('h-16 w-full', className)}
      aria-label="Audio waveform visualization"
      role="img"
    />
  );
}
