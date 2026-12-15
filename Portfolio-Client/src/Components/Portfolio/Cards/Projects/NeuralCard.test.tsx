import React from "react";
import { render, screen } from "@testing-library/react";
import NeuralCard, { NEURAL_URL } from "./NeuralCard";

test("links to the Neural site", () => {
  render(<NeuralCard />);
  const link = screen.getByRole("link", { name: "Start Learning" });
  expect(link).toHaveAttribute("href", "https://neural.hectormagana.art");
  expect(NEURAL_URL).toBe("https://neural.hectormagana.art");
});

test("shows the Neural lockup and description", () => {
  render(<NeuralCard />);
  expect(screen.getByRole("img", { name: "Neural" })).toBeInTheDocument();
  expect(screen.getByText("Interactive lessons on how neural networks work")).toBeInTheDocument();
});

test("draws the 3-5-5-2 network with travelling signals as decoration", () => {
  const { container } = render(<NeuralCard />);
  const network = container.querySelector(".neural-card__network");
  expect(network).toHaveAttribute("aria-hidden", "true");
  expect(network?.querySelectorAll("rect")).toHaveLength(3);
  expect(network?.querySelectorAll("circle")).toHaveLength(12);
  expect(network?.querySelectorAll("line")).toHaveLength(3 * 5 + 5 * 5 + 5 * 2);
  expect(network?.querySelectorAll(".neural-card__flow")).toHaveLength(6);
});
