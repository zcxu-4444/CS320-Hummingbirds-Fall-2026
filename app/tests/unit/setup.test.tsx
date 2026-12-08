// @vitest-environment jsdom

import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";

afterEach(cleanup);

describe("Frontend testing setup", () => {
  it("renders a React component", () => {
    render(<button>Join Activity</button>);

    expect(
      screen.getByRole("button", { name: "Join Activity" })
    ).toBeInTheDocument();
  });

  it("supports user interactions", async () => {
    const handleClick = vi.fn();
    const user = userEvent.setup();

    render(
      <button onClick={handleClick}>Join Activity</button>
    );

    await user.click(
      screen.getByRole("button", { name: "Join Activity" })
    );

    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});