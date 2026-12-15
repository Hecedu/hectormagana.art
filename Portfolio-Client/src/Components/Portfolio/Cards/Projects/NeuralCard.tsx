import React from "react";
import { containerStyleGraphic } from "../../../../Styles/LayoutStyles";

export const NEURAL_URL = "https://neural.hectormagana.art";

// Neural's dark-scheme brand colours (Ink, Indigo, Slate, Mist) and its orange data colour.
const INK = "#12142b";
const PANEL = "#1b1e3a";
const LINE = "#33365a";
const MUTED = "#a9acc4";
const ACCENT = "#9a90ff";
const ORANGE = "#ffa35c";

// The Neural mark for dark backgrounds, as drawn in the Neural brand kit.
const MARK_PATH = "M22 74 L22 22 L74 74 L74 22";
const MARK_NODES: readonly (readonly [number, number])[] = [
  [22, 74],
  [22, 22],
  [74, 74],
];

/** x position and neuron count of each layer, matching the network on Neural's front page. */
const LAYERS = [
  { x: 28, n: 3 },
  { x: 118, n: 5 },
  { x: 202, n: 5 },
  { x: 292, n: 2 },
];
const CENTER_Y = 62;
const GAP = 24;
const nodeY = (index: number, count: number) => CENTER_Y + (index - (count - 1) / 2) * GAP;

/** Connections drawn as travelling signals: [layer, from neuron, to neuron]. */
const LIT: readonly (readonly [number, number, number])[] = [
  [0, 0, 1],
  [1, 1, 3],
  [2, 3, 0],
  [0, 2, 3],
  [1, 3, 1],
  [2, 1, 0],
];
const isLit = (layer: number, from: number, to: number) =>
  LIT.some(([l, a, b]) => l === layer && a === from && b === to);

function NetworkPicture() {
  const wires = LAYERS.slice(0, -1).flatMap((layer, l) => {
    const next = LAYERS[l + 1];
    return Array.from({ length: layer.n }, (_, a) =>
      Array.from({ length: next.n }, (_, b) => ({
        key: `${l}-${a}-${b}`,
        x1: layer.x,
        y1: nodeY(a, layer.n),
        x2: next.x,
        y2: nodeY(b, next.n),
        lit: isLit(l, a, b),
      }))
    ).flat();
  });

  return (
    <svg className="neural-card__network" viewBox="0 0 320 124" aria-hidden="true">
      {wires
        .filter((wire) => !wire.lit)
        .map(({ key, lit, ...line }) => (
          <line key={key} {...line} stroke={LINE} strokeWidth={1} />
        ))}
      {wires
        .filter((wire) => wire.lit)
        .map(({ key, lit, ...line }) => (
          <line
            key={key}
            {...line}
            className="neural-card__flow"
            stroke={ACCENT}
            strokeWidth={2}
            strokeLinecap="round"
          />
        ))}
      {LAYERS.flatMap((layer, l) =>
        Array.from({ length: layer.n }, (_, i) => {
          const y = nodeY(i, layer.n);
          const key = `${l}-${i}`;
          if (l === 0) {
            return (
              <rect
                key={key}
                x={layer.x - 7}
                y={y - 7}
                width={14}
                height={14}
                rx={3}
                fill={PANEL}
                stroke={MUTED}
                strokeWidth={1.5}
              />
            );
          }
          if (l === LAYERS.length - 1) {
            const on = i === 0;
            return (
              <circle
                key={key}
                cx={layer.x}
                cy={y}
                r={9}
                fill={on ? ORANGE : PANEL}
                stroke={on ? ORANGE : MUTED}
                strokeWidth={1.5}
              />
            );
          }
          return <circle key={key} cx={layer.x} cy={y} r={7} fill={PANEL} stroke={ACCENT} strokeWidth={1.5} />;
        })
      )}
    </svg>
  );
}

export default function NeuralCard() {
  return (
    <div className={`${containerStyleGraphic} neural-card`} style={{ backgroundColor: INK }}>
      <div className="neural-card__body">
        <svg className="neural-card__lockup user-select-none" viewBox="0 0 340 96" role="img" aria-label="Neural">
          <path
            d={MARK_PATH}
            fill="none"
            stroke="#ffffff"
            strokeWidth={8.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {MARK_NODES.map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={11.5} fill={ACCENT} />
          ))}
          <circle cx={74} cy={22} r={11.5} fill={ORANGE} />
          <text x={116} y={70} fontSize={64} fontWeight={700} letterSpacing={-1.5} fill="#f2f2f8">
            Neural
          </text>
        </svg>
        <NetworkPicture />
        <hr />
        <p>Interactive lessons on how neural networks work</p>
        <p className="lead mb-0">
          <a className="btn btn-lg shadow zoom neural-card__cta border border-4 border-white" href={NEURAL_URL}>
            Start Learning
          </a>
        </p>
      </div>
    </div>
  );
}
