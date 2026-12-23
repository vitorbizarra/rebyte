import { useTicks } from "../../hooks/useTicks";
import { COLUMNS, drawRaccoon, STILL } from "../../lib/raccoon";

const FRAME_MS = 150;

/** The mascot up close, in text. */
export function Portrait() {
  const { tail, accent } = drawRaccoon((useTicks(FRAME_MS) * FRAME_MS) / 1000);
  return (
    <div
      role="img"
      aria-label="A raccoon holding a green block of ones and zeros"
      className="relative contain-content text-[7px] leading-[1.2]"
      style={{ width: `${COLUMNS}ch` }}
    >
      <pre>{STILL}</pre>
      <pre className="absolute inset-0">{tail}</pre>
      <pre className="absolute inset-0 text-accent">{accent}</pre>
    </div>
  );
}
