import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ansiColor, renderAnsiBorderCell, STILL_TICK, TICK_MS } from "../Portfolio/asciiFrames";
import usePrefersReducedMotion from "./usePrefersReducedMotion";

type BorderTheme = { style: number; tick: number; reducedMotion: boolean };
type BorderReport = (theme: BorderTheme | null) => void;

const BorderReportContext = createContext<BorderReport | null>(null);

export function useBbsBorderReport() {
  return useContext(BorderReportContext);
}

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

export default function BbsPageFrame({ children }: { children: React.ReactNode }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0, fontSize: 16 });
  const [theme, setTheme] = useState<BorderTheme & { bannerActive: boolean }>({
    style: 0, tick: 0, reducedMotion: false, bannerActive: false,
  });
  const prefersReducedMotion = usePrefersReducedMotion();

  const report = useCallback<BorderReport>((next) => {
    setTheme((current) => next
      ? { ...next, bannerActive: true }
      : { ...current, bannerActive: false });
  }, []);

  // Without a banner on the page the border keeps its own time.
  useEffect(() => {
    if (theme.bannerActive || prefersReducedMotion) return;
    const animation = window.setInterval(() => setTheme((current) => ({ ...current, tick: current.tick + 1 })), TICK_MS);
    return () => window.clearInterval(animation);
  }, [theme.bannerActive, prefersReducedMotion]);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const measure = () => {
      const border = frame.querySelector<HTMLElement>(".bbs-page-frame__border");
      const bounds = frame.getBoundingClientRect();
      const fontSize = border ? parseFloat(window.getComputedStyle(border).fontSize) || 16 : 16;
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

  const columns = Math.max(4, Math.round(size.width / (size.fontSize * CELL_WIDTH_EM)));
  const rows = Math.max(3, Math.round(size.height / (size.fontSize * CELL_HEIGHT_EM)));
  const still = theme.reducedMotion || (!theme.bannerActive && prefersReducedMotion);
  const tick = still ? STILL_TICK : theme.tick;
  const visible = size.width > 0 && size.height > 0;
  // Page content re-renders must not repaint the border; only a new tick, style, or size does.
  const border = useMemo(() => {
    if (!visible) return null;
    const rail = { style: theme.style, tick, columns, rows };
    return <>
      <BorderRail side="top" {...rail} />
      <BorderRail side="left" {...rail} />
      <BorderRail side="right" {...rail} />
      <BorderRail side="bottom" {...rail} />
    </>;
  }, [visible, theme.style, tick, columns, rows]);

  return (
    <BorderReportContext.Provider value={report}>
      <div ref={frameRef} className="bbs-page-frame">
        <div className="bbs-page-frame__content">{children}</div>
        <div className="bbs-page-frame__border" aria-hidden="true">{border}</div>
      </div>
    </BorderReportContext.Provider>
  );
}
