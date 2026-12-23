/** Clockwise from the top centre: eight cells, one byte, cycling. */
const RING = [
  [1, 0],
  [2, 0],
  [2, 1],
  [2, 2],
  [1, 2],
  [0, 2],
  [0, 1],
  [0, 0],
] as const;
const TRAIL = [1, 0.12, 0.2, 0.3, 0.42, 0.55, 0.7, 0.85];

export function Mark({ size = 24, spinning = false }: { size?: number; spinning?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={spinning ? "ring-spin" : undefined}
    >
      {RING.map(([x, y], i) => (
        <rect
          key={i}
          x={x * 6}
          y={y * 6}
          width={4}
          height={4}
          className={i === 0 || spinning ? "fill-accent" : "fill-ink"}
          opacity={TRAIL[i]}
          style={spinning ? { animationDelay: `${(i * 1.2) / 8 - 1.2}s` } : undefined}
        />
      ))}
    </svg>
  );
}
