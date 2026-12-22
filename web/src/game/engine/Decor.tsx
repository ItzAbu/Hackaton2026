import { B, C, FakeShadow, Plant } from "./props";
import { isOfficeKind, isSiteKind, itemSize, NO_COLLIDE, type Item, type Palette } from "./layouts";
import { SiteBody } from "./cantiere/SiteDecor";
import { OfficeBody } from "./ufficio/OfficeDecor";

const LED = ["#5be08a", "#ffb84a", "#4af0ff", "#5be08a"];
const BOOKS = ["#8a2a2a", "#2a4a7a", "#3a6a3a", "#c9a24a", "#5a3a6a", "#d8d0b8"];

function Chair({ pal, big }: { pal: Palette; big?: boolean }) {
  const s = big ? 1.5 : 1;
  return (
    <group>
      <B p={[0, 0.03, 0]} s={[0.4 * s, 0.05, 0.4 * s]} c={pal.metal} />
      <B p={[0, 0.22, 0]} s={[0.06, 0.4, 0.06]} c={pal.metal} />
      <B p={[0, 0.45, 0]} s={[0.46 * s, 0.07, 0.46 * s]} c={pal.fabric} />
      <B p={[0, 0.78, -0.21 * s]} s={[0.46 * s, 0.5, 0.06]} c={pal.fabric} />
      {big && (
        <>
          <B p={[-0.36, 0.62, 0]} s={[0.08, 0.3, 0.6]} c={pal.fabric} />
          <B p={[0.36, 0.62, 0]} s={[0.08, 0.3, 0.6]} c={pal.fabric} />
        </>
      )}
    </group>
  );
}

function Monitor({ x = 0, z = -0.1, y = 0.76 }: { x?: number; z?: number; y?: number }) {
  return (
    <group position={[x, y, z]}>
      <B p={[0, 0.22, 0]} s={[0.5, 0.4, 0.4]} c={C.ivory} />
      <B p={[0, 0.22, 0.21]} s={[0.38, 0.28, 0.02]} c={C.screen} e={C.screen} ei={0.5} />
      <B p={[0, 0.04, 0.3]} s={[0.4, 0.03, 0.14]} c={C.greyLight} />
    </group>
  );
}

function Body({ it, pal, height }: { it: Item; pal: Palette; height: number }) {
  if (isSiteKind(it.k)) return <SiteBody it={it} kind={it.k} pal={pal} height={height} />;
  if (isOfficeKind(it.k)) return <OfficeBody it={it} kind={it.k} pal={pal} />;
  const [w, d, h] = itemSize(it);
  switch (it.k) {
    case "counter":
      return (
        <group>
          <B p={[0, h / 2, 0]} s={[w, h, d]} c={pal.wood} />
          <B p={[0, h + 0.03, 0.05]} s={[w + 0.1, 0.06, d + 0.2]} c={pal.top} />
          <B p={[w / 2 - 0.5, h + 0.28, -0.1]} s={[0.4, 0.4, 0.4]} c={C.ivory} />
          <B p={[w / 2 - 0.5, h + 0.28, 0.11]} s={[0.3, 0.28, 0.02]} c={C.screen} e={C.screen} ei={0.5} />
          <B p={[-0.6, h + 0.09, 0.2]} s={[0.12, 0.1, 0.12]} c={pal.accent} />
        </group>
      );
    case "chair":
      return <Chair pal={pal} />;
    case "armchair":
      return <Chair pal={pal} big />;
    case "plant":
      return <Plant />;
    case "desk":
      return (
        <group>
          <B p={[0, 0.73, 0]} s={[w, 0.05, d]} c={pal.top} />
          <B p={[-w / 2 + 0.03, 0.36, 0]} s={[0.05, 0.72, d - 0.05]} c={pal.metal} />
          <B p={[w / 2 - 0.03, 0.36, 0]} s={[0.05, 0.72, d - 0.05]} c={pal.metal} />
          <Monitor x={-0.3} />
          <B p={[0.4, 0.755, 0.1]} s={[0.35, 0.012, 0.25]} c={C.white} r={[0, 0.2, 0]} />
        </group>
      );
    case "divider":
      return <B p={[0, h / 2, 0]} s={[w, h, d]} c={pal.fabric} />;
    case "cabinet":
      return (
        <group>
          <B p={[0, h / 2, 0]} s={[w, h, d]} c={C.grey} />
          {[0.25, 0.6, 0.95, 1.25].map((y) => (
            <group key={y}>
              <B p={[0, y, d / 2 + 0.01]} s={[w - 0.1, 0.28, 0.02]} c={C.greyLight} />
              <B p={[0, y + 0.05, d / 2 + 0.03]} s={[0.22, 0.04, 0.03]} c={C.dark} />
            </group>
          ))}
        </group>
      );
    case "table":
      return (
        <group>
          <B p={[0, h, 0]} s={[w, 0.07, d]} c={pal.top} />
          <B p={[-w / 2 + 0.3, h / 2, 0]} s={[0.08, h, d - 0.3]} c={pal.metal} />
          <B p={[w / 2 - 0.3, h / 2, 0]} s={[0.08, h, d - 0.3]} c={pal.metal} />
          <B p={[0, 0.78, 0.2]} s={[0.3, 0.02, 0.3]} c={C.dark} />
        </group>
      );
    case "screen":
      return (
        <group position={[0, it.y ?? 1.9, 0]}>
          <B p={[0, 0, 0.03]} s={[w + 0.15, h + 0.1, 0.04]} c={C.dark} />
          <B p={[0, 0, 0.06]} s={[w, h, 0.02]} c="#eef4ff" e="#cfe0ff" ei={0.5} />
          <B p={[0, h * 0.05, 0.08]} s={[w * 0.6, 0.05, 0.01]} c={pal.accent} />
          <B p={[-w * 0.1, -h * 0.1, 0.08]} s={[w * 0.4, 0.05, 0.01]} c={pal.fabric} />
        </group>
      );
    case "rack":
      return (
        <group>
          <B p={[0, h / 2, 0]} s={[w, h, d]} c="#20272d" />
          <B p={[0, h / 2, d / 2 + 0.01]} s={[w - 0.12, h - 0.2, 0.02]} c="#2e373f" />
          {Array.from({ length: 9 }, (_, i) => (
            <group key={i} position={[0, 0.2 + i * 0.2, d / 2 + 0.03]}>
              <B p={[0, 0, 0]} s={[w - 0.2, 0.12, 0.01]} c="#171c21" />
              <B p={[0.25, 0, 0.01]} s={[0.05, 0.04, 0.01]} c={LED[i % 4]} e={LED[i % 4]} ei={1.3} />
              <B p={[0.15, 0, 0.01]} s={[0.05, 0.04, 0.01]} c={LED[(i + 1) % 4]} e={LED[(i + 1) % 4]} ei={1.1} />
            </group>
          ))}
        </group>
      );
    case "bigdesk":
      return (
        <group>
          <B p={[0, h, 0]} s={[w, 0.07, d]} c={pal.top} />
          <B p={[-w / 2 + 0.3, h / 2, 0]} s={[0.5, h, d - 0.1]} c={pal.wood} />
          <B p={[w / 2 - 0.3, h / 2, 0]} s={[0.5, h, d - 0.1]} c={pal.wood} />
          <B p={[0, h / 2 + 0.1, -d / 2 + 0.08]} s={[w - 1.1, h - 0.2, 0.04]} c={pal.wood} />
          <Monitor x={-0.4} z={-0.1} y={h + 0.035} />
          <B p={[0.5, h + 0.05, 0.1]} s={[0.4, 0.02, 0.3]} c={C.white} r={[0, 0.2, 0]} />
          <B p={[0.9, h + 0.15, -0.25]} s={[0.12, 0.2, 0.12]} c={pal.accent} />
        </group>
      );
    case "shelf":
      return (
        <group>
          <B p={[0, h / 2, -d / 2 + 0.02]} s={[w, h, 0.04]} c={pal.wood} />
          <B p={[-w / 2 + 0.02, h / 2, 0]} s={[0.04, h, d]} c={pal.wood} />
          <B p={[w / 2 - 0.02, h / 2, 0]} s={[0.04, h, d]} c={pal.wood} />
          {[0.04, 0.5, 0.95, 1.4, 1.85, h - 0.02].map((y, r) => (
            <group key={y}>
              <B p={[0, y, 0]} s={[w, 0.04, d]} c={pal.wood} />
              {r < 5 &&
                Array.from({ length: 9 }, (_, i) => (
                  <B
                    key={i}
                    p={[-w / 2 + 0.2 + i * ((w - 0.4) / 8), y + 0.2, 0]}
                    s={[0.1, 0.3 + ((i * 3 + r) % 3) * 0.04, 0.24]}
                    c={BOOKS[(i + r * 2) % BOOKS.length]}
                  />
                ))}
            </group>
          ))}
        </group>
      );
    case "rug":
      return (
        <group>
          <B p={[0, 0.01, 0]} s={[w, 0.02, d]} c={it.c ?? "#7a2a2a"} />
          <B p={[0, 0.022, 0]} s={[w - 0.4, 0.02, d - 0.4]} c={pal.accent} />
          <B p={[0, 0.034, 0]} s={[w - 0.8, 0.02, d - 0.8]} c={it.c ?? "#7a2a2a"} />
        </group>
      );
    case "frame":
      return (
        <group position={[0, it.y ?? 1.8, 0]}>
          <B p={[0, 0, 0]} s={[w, h, 0.05]} c={C.dark} />
          <B p={[0, 0, 0.03]} s={[w - 0.12, h - 0.12, 0.01]} c={pal.accent} />
          <B p={[-w * 0.15, -h * 0.1, 0.04]} s={[w * 0.3, h * 0.3, 0.01]} c={pal.fabric} />
        </group>
      );
    case "window":
      return (
        <group position={[0, it.y ?? 1.8, 0]}>
          <B p={[0, 0, 0]} s={[w + 0.2, h + 0.2, 0.05]} c={C.dark} />
          <B p={[0, 0, 0.03]} s={[w, h, 0.02]} c="#eaf6ff" e="#dff0ff" ei={1.6} />
          <B p={[0, 0, 0.05]} s={[0.05, h, 0.02]} c={C.dark} />
          <B p={[0, 0, 0.05]} s={[w, 0.05, 0.02]} c={C.dark} />
        </group>
      );
    case "tray":
      return (
        <group position={[0, it.y ?? 2.9, 0]}>
          <B p={[0, 0, 0]} s={[w, 0.08, d]} c={pal.metal} />
          <B p={[0, 0.06, 0]} s={[w - 0.04, 0.04, d - 0.3]} c={pal.accent} e={pal.accent} ei={0.3} />
        </group>
      );
  }
}

/** Mobili decorativi del layout (non interattivi, nessun testo). */
export function Decor({ items, pal, height = 3 }: { items: Item[]; pal: Palette; height?: number }) {
  return (
    <>
      {items.map((it, i) => (
        <group key={i} position={[it.x, 0, it.z]} rotation={[0, it.ry ?? 0, 0]}>
          {!NO_COLLIDE.has(it.k) && it.k !== "divider" && <FakeShadow w={itemSize(it)[0]} d={itemSize(it)[1]} />}
          <Body it={it} pal={pal} height={height} />
        </group>
      ))}
    </>
  );
}
