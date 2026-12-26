import React, { useLayoutEffect, useRef, useState } from "react";
import { ansiColor, renderAnsiBorderCell } from "../Portfolio/asciiFrames";

/** Size of one border character relative to the border's font size (`--ansi-font` in App.css). */
const CELL_WIDTH_EM = 0.6;
const CELL_HEIGHT_EM = 1.05;

type RailProps = {
  side: "top" | "bottom" | "left" | "right";
  style: number;
  tick: number;
  columns: number;
  rows: number;
};

/** One side of the border: a grid of glyphs stretched along that edge of the frame. */
function BorderRail({ side, style, tick, columns, rows }: RailProps) {
  const horizontal = side === "top" || side === "bottom";
  const length = horizontal ? columns : rows;
  const track = `repeat(${length}, minmax(0, 1fr))`;
  return (
    <div
      className={`bbs-page-frame__${horizontal ? "horizontal" : "vertical"} bbs-page-frame__${side}`}
      style={horizontal ? { gridTemplateColumns: track } : { gridTemplateRows: track }}
    >
      {Array.from({ length }, (_, index) => {
        const x = horizontal ? index : side === "left" ? 0 : columns - 1;
        const y = horizontal ? (side === "top" ? 0 : rows - 1) : index;
        const cell = renderAnsiBorderCell(style, x, y, columns, rows, tick);
        return <span key={index} style={{ color: ansiColor(cell.fg), backgroundColor: ansiColor(cell.bg) }}>{cell.char}</span>;
      })}
    </div>
  );
}

type Props = {
  /** Index into STYLE_NAMES. */
  style: number;
  tick: number;
};

/**
 * ANSI border drawn around the edge of its parent, which must be positioned.
 * Memoized so that content re-renders do not repaint it; only a new tick, style, or size does.
 */
function AnsiBorder({ style, tick }: Props) {
  const borderRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0, fontSize: 16 });

  useLayoutEffect(() => {
    const border = borderRef.current;
    const frame = border?.parentElement;
    if (!border || !frame) return;
    const measure = () => {
      const bounds = frame.getBoundingClientRect();
      const fontSize = parseFloat(window.getComputedStyle(border).fontSize) || 16;
      setSize((current) => current.width === bounds.width && current.height === bounds.height && current.fontSize === fontSize
        ? current : { width: bounds.width, height: bounds.height, fontSize });
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(frame);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const rail = {
    style,
    tick,
    columns: Math.max(4, Math.round(size.width / (size.fontSize * CELL_WIDTH_EM))),
    rows: Math.max(3, Math.round(size.height / (size.fontSize * CELL_HEIGHT_EM))),
  };
  return (
    <div ref={borderRef} className="bbs-page-frame__border" aria-hidden="true">
      {size.width > 0 && size.height > 0 && <>
        <BorderRail side="top" {...rail} />
        <BorderRail side="left" {...rail} />
        <BorderRail side="right" {...rail} />
        <BorderRail side="bottom" {...rail} />
      </>}
    </div>
  );
}

export default React.memo(AnsiBorder);
