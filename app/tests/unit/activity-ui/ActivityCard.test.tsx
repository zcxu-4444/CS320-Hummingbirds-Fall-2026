
// @vitest-environment jsdom

import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

import ActivityCard from "../../../app/components/ActivityCard";

// Mock React Router so tests don't need a running website.
const revalidate = vi.fn();

vi.mock("react-router", () => ({
  useRevalidator: () => ({
    revalidate,
  }),
}));

// Avoid loading unrelated buttons and API components.
vi.mock("../../../app/components/ReportButton", () => ({
  default: () => null,
}));

vi.mock("../../../app/components/FoodPoll", () => ({
  default: () => null,
}));

// A fake activity used only for testing.
const activity = {
  id: "11111111-1111-4111-8111-111111111111",
  host_id: "22222222-2222-4222-8222-222222222222",
  title: "Study Group",
  description: "Let's study together",
  category: "study" as const,
  location_name: "Library",
  start_time: new Date("2099-12-13T18:00:00Z"),
  capacity: 3,
  is_private: false,
  join_code: null,
  created_at: new Date("2026-12-01T12:00:00Z"),
  status: "open" as const,
  activity_members: [],
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("ActivityCard", () => {
  it("opens the details popup when the card is clicked", () => {
    render(<ActivityCard activity={activity} joined={false} />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Show details for Study Group",
      }),
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/Library/)).toBeInTheDocument();
  });

  it("does not open the popup when Join is clicked", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<ActivityCard activity={activity} joined={false} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Join" }),
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/activities/${activity.id}/members`,
        { method: "POST" },
      );
    });
  });

  it("shows Full and disables joining at capacity", () => {
    const fullActivity = {
      ...activity,
      activity_members: [
        {
          activity_id: activity.id,
          user_id: "33333333-3333-4333-8333-333333333333",
          joined_at: new Date(),
          profile: { full_name: "Test Member" },
        },
        {
          activity_id: activity.id,
          user_id: "44444444-4444-4444-8444-444444444444",
          joined_at: new Date(),
          profile: { full_name: "Test Member" },
        },
        {
          activity_id: activity.id,
          user_id: "55555555-5555-4555-8555-555555555555",
          joined_at: new Date(),
          profile: { full_name: "Test Member" },
        },
      ],
    };

    render(
      <ActivityCard activity={fullActivity} joined={false} />,
    );

    expect(
      screen.getByRole("button", { name: "Full" }),
    ).toBeDisabled();

    expect(screen.getAllByText("Full")).toHaveLength(2);
  });
});
