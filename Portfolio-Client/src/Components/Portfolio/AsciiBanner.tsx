import React, { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import AnsiFrameRows from "./AnsiFrameRows";
import AsciiBannerNameDialog from "./AsciiBannerNameDialog";
import { renderAnsiFrame, STYLE_NAMES, STYLE_TICKS, TICK_MS } from "./asciiFrames";
import { fitAnsiFrame, MOBILE_BREAKPOINT } from "./fitAnsiFrame";
import { useBbsBorderReport } from "../UI/BbsPageFrame";
import usePrefersReducedMotion from "../UI/usePrefersReducedMotion";
import "./AsciiBanner.css";

const DEFAULT_NAME = "Héctor Magaña";

/** Every style index once, in a random order (Fisher–Yates). */
function shuffledStyles() {
  const order = STYLE_NAMES.map((_, index) => index);
  for (let index = order.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [order[index], order[swapIndex]] = [order[swapIndex], order[index]];
  }
  return order;
}

/** Width of the character grid for the current viewport. */
function terminalColumns() {
  if (window.innerWidth < MOBILE_BREAKPOINT) return 40;
  if (window.innerWidth < 1200) return 72;
  return 120;
}

/** Where the show is: which entry of the shuffled style order is playing, and how far into it. */
type Playback = { position: number; tick: number };
type PlaybackAction = { type: "tick" } | { type: "show"; position: number };

/** Advances one tick at a time and moves on to the next style when the current one has played through. */
function playbackReducer(state: Playback, action: PlaybackAction): Playback {
  if (action.type === "show") return { position: action.position, tick: 0 };
  if (state.tick + 1 < STYLE_TICKS) return { position: state.position, tick: state.tick + 1 };
  return { position: (state.position + 1) % STYLE_NAMES.length, tick: 0 };
}

export default function AsciiBanner() {
  const [name, setName] = useState(DEFAULT_NAME);
  const [styleOrder] = useState(shuffledStyles);
  const [{ position, tick }, dispatch] = useReducer(playbackReducer, { position: 0, tick: 0 });
  const styleIndex = styleOrder[position];
  const [paused, setPaused] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [columns, setColumns] = useState(terminalColumns);
  const reducedMotion = usePrefersReducedMotion();
  const bannerRef = useRef<HTMLElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const previousControlsOpenRef = useRef(false);
  const innerRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLPreElement>(null);
  const reportBorder = useBbsBorderReport();
  const ansiFrame = useMemo(
    () => renderAnsiFrame(styleIndex, name, tick, columns, reducedMotion),
    [styleIndex, name, tick, columns, reducedMotion],
  );
  const rows = ansiFrame.length;
  const playing = !paused && !reducedMotion && !dialogOpen;

  // The animation clock.
  useEffect(() => {
    if (!playing) return;
    const clock = window.setInterval(() => dispatch({ type: "tick" }), TICK_MS);
    return () => window.clearInterval(clock);
  }, [playing]);

  // Keep the page border in step with the banner. The banner holds still behind the name prompt,
  // so the frame's own clock carries the border on meanwhile, unless the visitor paused it.
  const handOffBorder = dialogOpen && !paused;
  useEffect(() => {
    reportBorder?.(handOffBorder ? null : { style: styleIndex, tick, reducedMotion });
  }, [reportBorder, handOffBorder, styleIndex, tick, reducedMotion]);

  useEffect(() => () => reportBorder?.(null), [reportBorder]);

  // Ctrl/Cmd+Shift+B shows or hides the style controls.
  useEffect(() => {
    const toggleControls = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || !event.shiftKey || event.altKey || event.repeat ||
        (event.code !== "KeyB" && event.key.toLowerCase() !== "b")) return;
      event.preventDefault();
      setControlsOpen((current) => {
        if (!current) previousFocusRef.current = document.activeElement as HTMLElement;
        return !current;
      });
    };
    window.addEventListener("keydown", toggleControls);
    return () => window.removeEventListener("keydown", toggleControls);
  }, []);

  // Opening the controls focuses the active style; closing them returns focus to where it was.
  useEffect(() => {
    if (previousControlsOpenRef.current === controlsOpen) return;
    previousControlsOpenRef.current = controlsOpen;
    if (dialogOpen) return;
    if (controlsOpen) {
      const selected = controlsRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      selected?.focus();
      selected?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    } else if (previousFocusRef.current?.isConnected) {
      previousFocusRef.current.focus();
    }
  }, [controlsOpen, dialogOpen]);

  useEffect(() => {
    const update = () => setColumns(terminalColumns());
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  // Refit from the stylesheet's font size whenever the grid, the available space, or the loaded font changes.
  useLayoutEffect(() => {
    const inner = innerRef.current;
    const frame = frameRef.current;
    if (!inner || !frame) return;
    const fit = () => fitAnsiFrame(frame, inner, rows, true);
    fit();
    window.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("resize", fit);
    document.fonts?.addEventListener("loadingdone", fit);
    return () => {
      window.removeEventListener("resize", fit);
      window.visualViewport?.removeEventListener("resize", fit);
      document.fonts?.removeEventListener("loadingdone", fit);
    };
  }, [columns, name, styleIndex, rows]);

  // Scene glyphs can render wider than a cell in fallback fonts, so every painted
  // frame is checked and the font shrinks further if a row now overflows.
  useLayoutEffect(() => {
    if (innerRef.current && frameRef.current) fitAnsiFrame(frameRef.current, innerRef.current, rows);
  });

  // The dialog takes focus when it opens; hand focus back to the banner when it closes.
  useEffect(() => {
    if (!dialogOpen) return;
    const banner = bannerRef.current;
    return () => banner?.focus();
  }, [dialogOpen]);

  const closeDialog = () => setDialogOpen(false);

  const applyName = (nextName: string) => {
    setName(nextName);
    closeDialog();
  };

  // Only the upper half of the banner opens the prompt, so the links and controls stay easy to hit.
  const handleBannerClick = (event: React.MouseEvent<HTMLElement>) => {
    if ((event.target as Element).closest("a, button")) return;
    const { top, height } = event.currentTarget.getBoundingClientRect();
    if (event.clientY < top || event.clientY >= top + height / 2) return;
    setDialogOpen(true);
  };

  const handleBannerKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    setDialogOpen(true);
  };

  return (
    <>
      <section
        ref={bannerRef}
        className="ascii-banner"
        aria-label="Animated ANSI name banner"
        aria-describedby="ascii-banner-instructions"
        tabIndex={0}
        onClick={handleBannerClick}
        onKeyDown={handleBannerKeyDown}
      >
        <div ref={innerRef} className="container ascii-banner__inner">
          <h2 className="ascii-banner__sr-only">{name}</h2>
          <span id="ascii-banner-instructions" className="ascii-banner__sr-only">Press Enter or Space to type your name.</span>
          <pre ref={frameRef} className="ascii-banner__frame" data-testid="ansi-frame"><AnsiFrameRows frame={ansiFrame} /></pre>
          {controlsOpen && <div ref={controlsRef} className="ascii-banner__controls" aria-label="ANSI animation controls">
            <div className="ascii-banner__styles" role="group" aria-label="Animation style">
              {styleOrder.map((index, orderPosition) => (
                <button
                  key={index}
                  type="button"
                  className="ascii-banner__style-button"
                  aria-pressed={styleIndex === index}
                  onClick={() => dispatch({ type: "show", position: orderPosition })}
                >{STYLE_NAMES[index]}</button>
              ))}
            </div>
            <button
              type="button"
              className="ascii-banner__pause-button"
              onClick={() => setPaused((current) => !current)}
              disabled={reducedMotion}
              aria-label={reducedMotion ? "Animation paused for reduced motion" : paused ? "Play animations" : "Pause animations"}
            >{paused || reducedMotion ? "Play" : "Pause"}</button>
          </div>}
        </div>
      </section>

      {dialogOpen && (
        <AsciiBannerNameDialog
          name={name}
          onSubmit={applyName}
          onReset={() => applyName(DEFAULT_NAME)}
          onClose={closeDialog}
        />
      )}
    </>
  );
}
