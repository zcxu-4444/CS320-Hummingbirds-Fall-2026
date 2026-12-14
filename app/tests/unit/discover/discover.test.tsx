// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { Discover } from "~/discover/discover";
import type { ActivityAndMembers, Category } from "~/lib/schema";

//These tests only check which activities the filter lets through
vi.mock("~/components/ActivityCard", () => ({
  default: ({ activity }: { activity: ActivityAndMembers }) => (
    <div data-testid="card">{activity.title}</div>
  ),
}));

afterEach(cleanup);

let nextId = 0;
function activity(
  title: string,
  category: Category,
  custom_category: string | null = null,
): ActivityAndMembers {
  nextId++;
  return {
    id: `00000000-0000-4000-8000-${String(nextId).padStart(12, "0")}`,
    host_id: "00000000-0000-4000-8000-999999999999",
    title,
    description: "",
    category,
    custom_category,
    location_name: "Campus",
    start_time: new Date("2026-12-20T18:00:00Z"),
    capacity: 10,
    is_private: false,
    created_at: new Date("2026-12-01T12:00:00Z"),
    status: "open",
    image_url: null,
    activity_members: [],
  };
}

const ACTIVITIES = [
  activity("Pickup basketball", "sports"),
  activity("Morning run", "fitness"),
  activity("Pizza night", "food"),
  activity("Basketball watch party", "social"),
  activity("Friday hangout", "other", "Movie night"),
];

// The titles of the cards currently on screen, in order.
function shownTitles() {
  return screen.queryAllByTestId("card").map((card) => card.textContent);
}

// Opens the dropdown, ticks the named category, then closes it again.
async function pickCategory(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
) {
  await user.click(screen.getByRole("combobox"));
  await user.click(screen.getByRole("option", { name }));
  await user.keyboard("{Escape}");
}

describe("Discover filters", () => {
  // 1
  it("shows every activity when no filters are used", () => {
    render(<Discover activities={ACTIVITIES} />);

    expect(shownTitles()).toEqual(ACTIVITIES.map((a) => a.title));
    expect(screen.getByRole("combobox")).toHaveTextContent("All categories");
  });

  // 2
  it("shows only the picked category", async () => {
    const user = userEvent.setup();
    render(<Discover activities={ACTIVITIES} />);

    await pickCategory(user, "Sports");

    expect(shownTitles()).toEqual(["Pickup basketball"]);
  });

  // 3
  it("only shows activities that match both the category and the search", async () => {
    const user = userEvent.setup();
    render(<Discover activities={ACTIVITIES} />);

    await pickCategory(user, "Sports");
    await user.type(
      screen.getByRole("textbox", { name: "Search activities" }),
      "basketball",
    );

    // "Basketball watch party" matches the search but is Social, not Sports
    expect(shownTitles()).toEqual(["Pickup basketball"]);
  });

  // 4
  it("shows Other activities, whatever type the host typed", async () => {
    const user = userEvent.setup();
    render(<Discover activities={ACTIVITIES} />);

    await pickCategory(user, "Other");

    expect(shownTitles()).toEqual(["Friday hangout"]);
  });

  // 5
  it("shows a message and a Clear filters button when nothing matches", async () => {
    const user = userEvent.setup();
    render(<Discover activities={ACTIVITIES} />);
    const searchBox = screen.getByRole("textbox", {
      name: "Search activities",
    });

    await pickCategory(user, "Sports");
    await user.type(searchBox, "tennis");

    expect(shownTitles()).toEqual([]);
    expect(
      screen.getByText('No Sports activities match "tennis"'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(searchBox).toHaveValue("");
    expect(shownTitles()).toEqual(ACTIVITIES.map((a) => a.title));
  });
});
