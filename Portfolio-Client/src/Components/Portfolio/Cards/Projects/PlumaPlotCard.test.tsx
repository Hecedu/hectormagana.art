import React from "react";
import { render, screen } from "@testing-library/react";
import PlumaPlotCard, { PLUMA_PLOT_URL, plotPath } from "./PlumaPlotCard";

test("links to the PlumaPlot site", () => {
  render(<PlumaPlotCard />);
  const link = screen.getByRole("link", { name: "Get PlumaPlot" });
  expect(link).toHaveAttribute("href", "https://plumaplot.hectormagana.art");
  expect(PLUMA_PLOT_URL).toBe("https://plumaplot.hectormagana.art");
});

test("shows the name and description", () => {
  render(<PlumaPlotCard />);
  expect(screen.getByRole("heading", { name: "PlumaPlot" })).toBeInTheDocument();
  expect(screen.getByText("A graphing calculator for Mac, in 2D, 3D and fractals")).toBeInTheDocument();
});

test("draws every listed equation in the color of its row, as decoration", () => {
  const { container } = render(<PlumaPlotCard />);
  const plane = container.querySelector(".pluma-plot-card__plane");
  const list = container.querySelector(".pluma-plot-card__equations");
  expect(plane).toHaveAttribute("aria-hidden", "true");
  expect(list).toHaveAttribute("aria-hidden", "true");

  const plotted = Array.from(plane?.querySelectorAll("[data-equation]") ?? []).map((line) =>
    line.getAttribute("stroke")
  );
  const listed = Array.from(list?.querySelectorAll("[data-color]") ?? []).map((row) =>
    row.getAttribute("data-color")
  );
  expect(plotted).toHaveLength(3);
  expect(plotted).toEqual(listed);
});

test("plots a function with y pointing up", () => {
  expect(plotPath((x) => x * x, -1, 1, 1)).toBe("M-1 -1L0 0L1 -1");
});
