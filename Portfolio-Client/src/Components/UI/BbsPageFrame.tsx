import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { STILL_TICK, styleInk, TICK_MS } from "../Portfolio/asciiFrames";
import AnsiBorder from "./AnsiBorder";
import usePrefersReducedMotion from "./usePrefersReducedMotion";

type BorderTheme = { style: number; tick: number; reducedMotion: boolean };
type BorderReport = (theme: BorderTheme | null) => void;

const BorderReportContext = createContext<BorderReport | null>(null);
const BorderContext = createContext<{ style: number; tick: number } | null>(null);

export function useBbsBorderReport() {
  return useContext(BorderReportContext);
}

/** The page frame's current border, drawn around another screen inside the frame. */
export function BbsBorder() {
  const border = useContext(BorderContext);
  return border && <AnsiBorder {...border} />;
}

export default function BbsPageFrame({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<BorderTheme & { bannerActive: boolean }>({
    style: 0, tick: 0, reducedMotion: false, bannerActive: false,
  });
  const prefersReducedMotion = usePrefersReducedMotion();

  const report = useCallback<BorderReport>((next) => {
    setTheme((current) => next
      ? { ...next, bannerActive: true }
      : { ...current, bannerActive: false });
  }, []);

  // While no banner is reporting, the border keeps its own time.
  useEffect(() => {
    if (theme.bannerActive || prefersReducedMotion) return;
    const animation = window.setInterval(() => setTheme((current) => ({ ...current, tick: current.tick + 1 })), TICK_MS);
    return () => window.clearInterval(animation);
  }, [theme.bannerActive, prefersReducedMotion]);

  const still = theme.reducedMotion || (!theme.bannerActive && prefersReducedMotion);
  const tick = still ? STILL_TICK : theme.tick;
  const border = useMemo(() => ({ style: theme.style, tick }), [theme.style, tick]);

  return (
    <BorderReportContext.Provider value={report}>
      <BorderContext.Provider value={border}>
        <div className="bbs-screen bbs-page-frame" style={{ "--bbs-ink": styleInk(theme.style) } as React.CSSProperties}>
          <div className="bbs-page-frame__content">{children}</div>
          <BbsBorder />
        </div>
      </BorderContext.Provider>
    </BorderReportContext.Provider>
  );
}
