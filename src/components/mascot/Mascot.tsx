import { useMemo } from "react";
import { useTicks } from "../../hooks/useTicks";
import { type Color, draw, HEIGHT, type SceneName, WIDTH } from "./scenes";

const PIXEL = 3;
const FILLS: Record<Color, string> = {
  f: "fill-muted",
  w: "fill-ink",
  k: "fill-[#45444a]",
  g: "fill-accent",
  m: "fill-line-strong",
  y: "fill-warn",
  r: "fill-danger",
};

interface MascotProps {
  scene: SceneName;
  /** Works faster while the app does. */
  busy?: boolean;
}

/** Decoration only: nothing it shows is news to the user. */
export function Mascot({ scene, busy = false }: MascotProps) {
  const frames = useMemo(() => draw(scene), [scene]);
  const picture = frames[useTicks(busy ? 180 : 600) % frames.length]!;
  return (
    <svg
      aria-hidden="true"
      width={WIDTH * PIXEL}
      height={HEIGHT * PIXEL}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      shapeRendering="crispEdges"
      className="relative block"
    >
      {(Object.keys(picture) as Color[]).map((color) => (
        <path key={color} d={picture[color]} className={FILLS[color]} />
      ))}
    </svg>
  );
}
