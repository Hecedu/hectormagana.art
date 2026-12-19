import React from "react";
import { AnsiCell, ansiColor, AnsiFrame, sameCell } from "./asciiFrames";

type Run = { text: string; fg: number; bg: number; href?: string; emphasis?: boolean };

/** Groups neighbouring cells that look alike, so a row needs a handful of elements instead of one per cell. */
function colorRuns(row: AnsiCell[]) {
  const runs: Run[] = [];
  let last: Run | undefined;
  for (const { char, fg, bg, href, emphasis } of row) {
    if (last && last.fg === fg && last.bg === bg && last.href === href && last.emphasis === emphasis) {
      last.text += char;
    } else {
      last = { text: char, fg, bg, href, emphasis };
      runs.push(last);
    }
  }
  return runs;
}

function sameRow(a: AnsiCell[], b: AnsiCell[]) {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index += 1) {
    if (!sameCell(a[index], b[index])) return false;
  }
  return true;
}

type RowProps = { row: AnsiCell[]; lineBreak: boolean };

// Most rows are identical from one tick to the next, so skipping them keeps the
// 20-frames-a-second animation from re-rendering the whole grid.
const AnsiRow = React.memo(function AnsiRow({ row, lineBreak }: RowProps) {
  return (
    <>
      {colorRuns(row).map((run, index) => (
        run.href
          ? <a key={index} href={run.href} style={{ color: "var(--bbs-ink)", backgroundColor: ansiColor(run.bg) }}>{run.text}</a>
          : <span key={index} aria-hidden="true" style={{ color: ansiColor(run.fg), backgroundColor: ansiColor(run.bg), fontWeight: run.emphasis ? 700 : undefined }}>{run.text}</span>
      ))}
      {lineBreak ? <span aria-hidden="true">{"\n"}</span> : null}
    </>
  );
}, (previous, next) => previous.lineBreak === next.lineBreak && sameRow(previous.row, next.row));

/** The contents of a `<pre>` showing `frame`: colored text runs, with profile links as real anchors. */
export default function AnsiFrameRows({ frame }: { frame: AnsiFrame }) {
  return <>{frame.map((row, index) => <AnsiRow key={index} row={row} lineBreak={index < frame.length - 1} />)}</>;
}
