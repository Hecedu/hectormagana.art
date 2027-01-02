import React from "react";
import { containerStyleGraphic } from "../../../../Styles/LayoutStyles";

export const PLUMA_PLOT_URL = "https://plumaplot.hectormagana.art";

// PlumaPlot's first three curve colors, as the app draws them in dark mode.
const BLUE = "#4a83e3";
const ORANGE = "#cd612f";
const GREEN = "#499b7d";

/** How far the plane is drawn from the origin. It reaches past the view box, to fill a pane of any shape. */
const REACH = 24;
const LINES = Array.from({ length: 2 * REACH + 1 }, (_, i) => i - REACH);
const X_TICKS = [-2, 2, 4];
const Y_TICKS = [-4, -2, 2, 4];

/** The graph of a function as SVG path data. One unit is one unit of the plane, and y points up. */
export function plotPath(f: (x: number) => number, from: number, to: number, step: number) {
  const count = Math.round((to - from) / step);
  return Array.from({ length: count + 1 }, (_, i) => {
    const x = from + i * step;
    return `${i ? "L" : "M"}${+x.toFixed(3)} ${+(-f(x)).toFixed(3)}`;
  }).join("");
}

const halfPlaneEdge = (x: number) => -x / 2 - 3;
const edgePath = plotPath(halfPlaneEdge, -REACH, REACH, 2 * REACH);

/** What the plane shows, numbered in this order like the rows of the app's sidebar. */
const EQUATIONS = [
  {
    color: BLUE,
    path: plotPath((x) => 3 * Math.cos(x), -REACH, REACH, 0.1),
    text: <><i>y</i> = 3 cos(<i>x</i>)</>,
  },
  {
    color: ORANGE,
    path: plotPath((x) => (x - 1) ** 2 / 2 - 2, -7, 9, 0.1),
    text: <><i>y</i> = ½(<i>x</i> − 1)<sup>2</sup> − 2</>,
  },
  {
    color: GREEN,
    path: edgePath,
    isHalfPlane: true,
    text: <><i>y</i> &lt; −½<i>x</i> − 3</>,
  },
];

function Plane() {
  return (
    <svg className="pluma-plot-card__plane" viewBox="-4 -4.2 9 8" aria-hidden="true">
      {LINES.map((n) => (
        <path
          key={n}
          className={n % 2 ? "pluma-plot-card__grid" : "pluma-plot-card__grid pluma-plot-card__grid--major"}
          d={`M${n} ${-REACH}V${REACH}M${-REACH} ${n}H${REACH}`}
        />
      ))}
      <path className="pluma-plot-card__axes" d={`M0 ${-REACH}V${REACH}M${-REACH} 0H${REACH}`} />
      <path d={`${edgePath}V${REACH}H${-REACH}Z`} fill={GREEN} fillOpacity={0.2} />
      {EQUATIONS.map(({ color, path, isHalfPlane }) => (
        <path
          key={color}
          data-equation
          className="pluma-plot-card__curve"
          d={path}
          stroke={color}
          strokeDasharray={isHalfPlane ? "6 4" : undefined}
        />
      ))}
      <g className="pluma-plot-card__ticks">
        {X_TICKS.map((n) => (
          <text key={`x${n}`} x={n} y={0.55} textAnchor="middle">{n}</text>
        ))}
        {Y_TICKS.map((n) => (
          <text key={`y${n}`} x={-0.2} y={-n + 0.14} textAnchor="end">{n}</text>
        ))}
      </g>
    </svg>
  );
}

export default function PlumaPlotCard() {
  return (
    <div className={`${containerStyleGraphic} pluma-plot-card`}>
      <div className="pluma-plot-card__window">
        <Plane />
        <div className="pluma-plot-card__sidebar">
          <div className="pluma-plot-card__lockup user-select-none">
            <img src={require("../../../../Assets/PlumaPlot.png")} alt="" />
            <h2>PlumaPlot</h2>
          </div>
          <div className="pluma-plot-card__equations user-select-none" aria-hidden="true">
            {EQUATIONS.map(({ color, text }, i) => (
              <div key={color} data-color={color} className="pluma-plot-card__equation">
                <span style={{ backgroundColor: color }}>{i + 1}</span>
                <span>{text}</span>
              </div>
            ))}
          </div>
          <div className="pluma-plot-card__about">
            <p className="pluma-plot-card__description">A graphing calculator for Mac, in 2D, 3D and fractals</p>
            <p className="lead mb-0">
              <a className="btn btn-success btn-lg shadow zoom border border-4 border-white" href={PLUMA_PLOT_URL}>
                Get PlumaPlot
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
