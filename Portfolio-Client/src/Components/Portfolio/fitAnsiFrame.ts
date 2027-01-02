/** Viewports narrower than this use the 40-column grid and are fitted by height as well as width. */
export const MOBILE_BREAKPOINT = 600;
/** Line height as a multiple of font size; matches `.ascii-banner__frame` in AsciiBanner.css. */
const LINE_HEIGHT_RATIO = 1.05;
const FALLBACK_FONT_SIZE = 24;
/** Space kept between a mobile frame and the bottom of the visible viewport. */
const MOBILE_BOTTOM_MARGIN = 24;
/** Draws the frame at `--ansi-scale` of its size; see AsciiBanner.css. */
const SCALED_CLASS = "ascii-banner__frame--scaled";

/** The frame's computed font size and line height, both in pixels. */
function fontMetrics(frame: HTMLElement) {
  const styles = window.getComputedStyle(frame);
  const fontSize = parseFloat(styles.fontSize) || FALLBACK_FONT_SIZE;
  const lineHeight = parseFloat(styles.lineHeight);
  // A computed line height of "normal" parses to NaN; fall back to the stylesheet's ratio.
  const usable = Number.isFinite(lineHeight) && lineHeight >= fontSize;
  return { fontSize, lineHeight: usable ? lineHeight : fontSize * LINE_HEIGHT_RATIO };
}

/**
 * Draws the frame smaller than it is laid out, and pulls the page below up by the difference.
 * A scale of 1 or more puts the frame back to normal.
 */
function scaleFrame(frame: HTMLElement, scale: number, height: number) {
  const scaled = scale < 1;
  if (frame.classList.contains(SCALED_CLASS) !== scaled) frame.classList.toggle(SCALED_CLASS, scaled);
  if (scaled) {
    frame.style.setProperty("--ansi-scale", scale.toFixed(4));
    frame.style.setProperty("margin-bottom", `${-Math.floor(height * (1 - scale))}px`);
  } else {
    frame.style.removeProperty("--ansi-scale");
    frame.style.removeProperty("margin-bottom");
  }
}

/**
 * Shrinks the frame's font until the whole grid fits its container, and on mobile
 * until it also fits above the bottom of the visible viewport. Then reserves the
 * frame's full height so the page below never jumps.
 *
 * Browsers can be set to never draw text below a minimum size, and then ignore a smaller
 * font. Whatever the font could not give is made up by scaling the whole frame instead,
 * so the banner is never cut off.
 *
 * The font only ever shrinks unless `reset` first restores the stylesheet's size,
 * so call with `reset` whenever the grid or the available space changes.
 */
export function fitAnsiFrame(frame: HTMLPreElement, container: HTMLElement, rows: number, reset = false) {
  if (reset) frame.style.fontSize = "";

  const containerStyles = window.getComputedStyle(container);
  const availableWidth = container.clientWidth - parseFloat(containerStyles.paddingLeft) - parseFloat(containerStyles.paddingRight) - 2;
  const contentWidth = frame.scrollWidth;
  if (contentWidth > availableWidth && availableWidth > 0) {
    frame.style.fontSize = `${fontMetrics(frame).fontSize * availableWidth / contentWidth}px`;
  }

  let availableHeight = Infinity;
  if (window.innerWidth < MOBILE_BREAKPOINT) {
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    const frameTop = frame.getBoundingClientRect().top + window.scrollY;
    availableHeight = viewportHeight - frameTop - MOBILE_BOTTOM_MARGIN;
    if (availableHeight > 0) {
      const { fontSize, lineHeight } = fontMetrics(frame);
      frame.style.fontSize = `${Math.min(fontSize, availableHeight / (rows * (lineHeight / fontSize)))}px`;
    }
  }

  const height = Math.ceil(rows * fontMetrics(frame).lineHeight);
  const minHeight = `${height}px`;
  if (frame.style.minHeight !== minHeight) frame.style.minHeight = minHeight;

  // Measured again, because the browser may not have applied the font sizes asked for above.
  // A pixel over is only rounding, and fits in the slack left in `availableWidth`.
  const fittedWidth = frame.scrollWidth;
  const widthScale = availableWidth > 0 && fittedWidth > availableWidth + 1 ? availableWidth / fittedWidth : 1;
  const heightScale = availableHeight > 0 && height > availableHeight + 1 ? availableHeight / height : 1;
  scaleFrame(frame, Math.min(widthScale, heightScale), height);
}
