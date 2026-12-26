import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import InnerSpace from "./InnerSpace";

test("shows the InnerSpace scene and teaser copy", () => {
  render(<MemoryRouter><InnerSpace /></MemoryRouter>);

  expect(screen.getByRole("img", { name: /moonlit river/ })).toBeInTheDocument();
  expect(screen.getByText("Water from the heavens always makes it to the sea—will you be able to make it there too?")).toBeInTheDocument();
});

test("the close button returns to the home page", () => {
  render(
    <MemoryRouter initialEntries={["/innerspace"]}>
      <Routes>
        <Route path="/" element={<p>Home page</p>} />
        <Route path="/innerspace" element={<InnerSpace />} />
      </Routes>
    </MemoryRouter>
  );

  fireEvent.click(screen.getByRole("link", { name: "Close and return home" }));
  expect(screen.getByText("Home page")).toBeInTheDocument();
});
