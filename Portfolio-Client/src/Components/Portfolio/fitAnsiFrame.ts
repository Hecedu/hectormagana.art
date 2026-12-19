/** Viewports narrower than this use the 40-column grid and are fitted by height as well as width. */
export const MOBILE_BREAKPOINT = 600;
/** Line height as a multiple of font size; matches `.ascii-banner__frame` in AsciiBanner.css. */
const LINE_HEIGHT_RATIO = 1.05;
const FALLBACK_FONT_SIZE = 24;
/** Space kept between a mobile frame and the bottom of the visible viewport. */
const MOBILE_BOTTOM_MARGIN = 24;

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
 * Shrinks the frame's font until the whole grid fits its container, and on mobile
 * until it also fits above the bottom of the visible viewport. Then reserves the
 * frame's full height so the page below never jumps.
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

  if (window.innerWidth < MOBILE_BREAKPOINT) {
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    const frameTop = frame.getBoundingClientRect().top + window.scrollY;
    const availableHeight = viewportHeight - frameTop - MOBILE_BOTTOM_MARGIN;
    if (availableHeight > 0) {
      const { fontSize, lineHeight } = fontMetrics(frame);
      frame.style.fontSize = `${Math.min(fontSize, availableHeight / (rows * (lineHeight / fontSize)))}px`;
    }
  }

  const minHeight = `${Math.ceil(rows * fontMetrics(frame).lineHeight)}px`;
  if (frame.style.minHeight !== minHeight) frame.style.minHeight = minHeight;
}
