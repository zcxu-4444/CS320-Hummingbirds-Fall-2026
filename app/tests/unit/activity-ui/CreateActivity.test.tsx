
// @vitest-environment jsdom

import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

// We only want to test the Create Activity form.
vi.mock("../../../app/components/ActivityCard", () => ({
  default: () => null,
}));

// The page's server loader is not needed for these tests.
vi.mock("../../../app/auth.server", () => ({
  requireFullProfile: vi.fn(),
}));

import CreateActivity from "../../../app/routes/create-activity";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

// Start with no previously created activities.
function renderPage() {
  render(
    <CreateActivity
      loaderData={{ activities: [] } as any}
      {...({} as any)}
    />,
  );
}

function openForm() {
  fireEvent.click(
    screen.getByRole("button", { name: "Add an activity" }),
  );
  return screen.getByRole("dialog");
}

describe("Create Activity form", () => {
  it("shows the custom activity type field only for Other", async () => {
    renderPage();
    const dialog = openForm();

    expect(
      within(dialog).queryByRole("textbox", {
        name: /What kind of activity/i,
      }),
    ).not.toBeInTheDocument();

    const category = within(dialog).getByRole("combobox", {
      name: /Category/i,
    });

    fireEvent.mouseDown(category);

    fireEvent.click(
      await screen.findByRole("option", { name: "Other" }),
    );

    expect(
      within(dialog).getByRole("textbox", {
        name: /What kind of activity/i,
      }),
    ).toBeRequired();

    fireEvent.mouseDown(
      within(dialog).getByRole("combobox", {
        name: /Category/i,
      }),
    );

    fireEvent.click(
      await screen.findByRole("option", { name: "Study" }),
    );

    expect(
      within(dialog).queryByRole("textbox", {
        name: /What kind of activity/i,
      }),
    ).not.toBeInTheDocument();
  });

  it("prevents submitting an empty required form", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    renderPage();
    const dialog = openForm();

    const nameInput = within(dialog).getByRole("textbox", {
      name: /Activity name/i,
    });

    expect(nameInput).toBeRequired();
    expect(nameInput).toBeInvalid();

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Add activity" }),
    );

    // Browser-required validation should stop submission.
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
