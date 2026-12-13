import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  loadUpcomingActivities,
  isMine,
} from "../../../app/lib/activities.server";

import { ActivityAndMembers } from "../../../app/lib/schema";

const ACTIVITY_ID = "00000000-0000-4000-8000-000000000001";
const HOST_ID = "00000000-0000-4000-8000-000000000002";
const MEMBER_ID = "00000000-0000-4000-8000-000000000003";
const OTHER_USER_ID = "00000000-0000-4000-8000-000000000004";

const NOW = "2026-12-08T12:00:00.000Z";
const START_TIME = "2026-12-09T12:00:00.000Z";

function makeActivity(overrides: Record<string, unknown> = {}) {
  return {
    id: ACTIVITY_ID,
    host_id: HOST_ID,
    title: "Study Group",
    description: "Study together",
    category: "study",
    custom_category: null,
    location_name: "Library",
    start_time: START_TIME,
    capacity: 10,
    is_private: false,
    created_at: NOW,
    status: "open",
    activity_members: [
      {
        activity_id: ACTIVITY_ID,
        user_id: MEMBER_ID,
        joined_at: NOW,
        profile: { full_name: "Test Member" },
      },
    ],
    ...overrides,
  };
}

function mockSupabase(data: unknown, error: unknown = null) {
  const order = vi.fn().mockResolvedValue({
    data,
    error,
  });

  const gte = vi.fn().mockReturnValue({ order });
  const eq = vi.fn().mockReturnValue({ gte });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });

  return {
    client: { from } as unknown as SupabaseClient,
    from,
    select,
    eq,
    gte,
    order,
  };
}

describe("loadUpcomingActivities", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(NOW));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("queries the activities table", async () => {
    const mock = mockSupabase([]);

    await loadUpcomingActivities(mock.client);

    expect(mock.from).toHaveBeenCalledWith("activities");
  });

  it("selects activity and membership fields", async () => {
    const mock = mockSupabase([]);

    await loadUpcomingActivities(mock.client);

    const fields = mock.select.mock.calls[0][0];

    expect(fields).toContain("id");
    expect(fields).toContain("host_id");
    expect(fields).toContain("title");
    expect(fields).toContain("description");
    expect(fields).toContain("category");
    expect(fields).toContain("custom_category");
    expect(fields).toContain("location_name");
    expect(fields).toContain("start_time");
    expect(fields).toContain("capacity");
    expect(fields).toContain("is_private");
    expect(fields).toContain("created_at");
    expect(fields).toContain("status");

    expect(fields).toContain(
      "activity_members(activity_id, user_id, joined_at, profile:profiles(full_name))",
    );
  });

  it("filters for open activities", async () => {
    const mock = mockSupabase([]);

    await loadUpcomingActivities(mock.client);

    expect(mock.eq).toHaveBeenCalledWith("status", "open");
  });

  it("requests only upcoming activities", async () => {
    const mock = mockSupabase([]);

    await loadUpcomingActivities(mock.client);

    expect(mock.gte).toHaveBeenCalledWith("start_time", NOW);
  });

  it("requests activities in ascending start time order", async () => {
    const mock = mockSupabase([]);

    await loadUpcomingActivities(mock.client);

    expect(mock.order).toHaveBeenCalledWith("start_time", { ascending: true });
  });

  it("returns parsed activity and membership data", async () => {
    const activity = makeActivity();
    const mock = mockSupabase([activity]);

    const result = await loadUpcomingActivities(mock.client);

    expect(result).toEqual([ActivityAndMembers.parse(activity)]);

    expect(result[0].start_time).toEqual(new Date(START_TIME));

    expect(result[0].created_at).toEqual(new Date(NOW));

    expect(result[0].activity_members[0].joined_at).toEqual(new Date(NOW));
  });

  it("preserves custom activity categories", async () => {
    const mock = mockSupabase([
      makeActivity({
        category: "other",
        custom_category: "Movie Night",
      }),
    ]);

    const result = await loadUpcomingActivities(mock.client);

    expect(result[0].category).toBe("other");
    expect(result[0].custom_category).toBe("Movie Night");
  });

  it("returns an empty array when no activities exist", async () => {
    const mock = mockSupabase([]);

    const result = await loadUpcomingActivities(mock.client);

    expect(result).toEqual([]);
  });

  it("returns an empty array and logs database errors", async () => {
    const error = { message: "Database unavailable" };
    const mock = mockSupabase(null, error);

    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await loadUpcomingActivities(mock.client);

    expect(result).toEqual([]);

    expect(consoleSpy).toHaveBeenCalledWith(
      "Loading activities failed:",
      error,
    );
  });

  it("rejects malformed activity data", async () => {
    const mock = mockSupabase([makeActivity({ capacity: -1 })]);

    await expect(loadUpcomingActivities(mock.client)).rejects.toThrow();
  });

  it("rejects malformed membership data", async () => {
    const mock = mockSupabase([
      makeActivity({
        activity_members: [
          {
            activity_id: ACTIVITY_ID,
            user_id: "invalid-uuid",
            joined_at: NOW,
            profile: { full_name: "Test Member" },
          },
        ],
      }),
    ]);

    await expect(loadUpcomingActivities(mock.client)).rejects.toThrow();
  });
});

describe("isMine", () => {
  it("returns true when the user is the host", () => {
    const activity = ActivityAndMembers.parse(
      makeActivity({ activity_members: [] }),
    );

    expect(isMine(activity, HOST_ID)).toBe(true);
  });

  it("returns true when the user is a member", () => {
    const activity = ActivityAndMembers.parse(makeActivity());

    expect(isMine(activity, MEMBER_ID)).toBe(true);
  });

  it("returns false when the user is neither host nor member", () => {
    const activity = ActivityAndMembers.parse(makeActivity());

    expect(isMine(activity, OTHER_USER_ID)).toBe(false);
  });

  it("returns false for a non-host when there are no members", () => {
    const activity = ActivityAndMembers.parse(
      makeActivity({ activity_members: [] }),
    );

    expect(isMine(activity, OTHER_USER_ID)).toBe(false);
  });

  it("finds the user even when they are not the first member", () => {
    const activity = ActivityAndMembers.parse(
      makeActivity({
        activity_members: [
          {
            activity_id: ACTIVITY_ID,
            user_id: OTHER_USER_ID,
            joined_at: NOW,
            profile: { full_name: "Test Member" },
          },
          {
            activity_id: ACTIVITY_ID,
            user_id: MEMBER_ID,
            joined_at: NOW,
            profile: { full_name: "Test Member" },
          },
        ],
      }),
    );

    expect(isMine(activity, MEMBER_ID)).toBe(true);
  });
});
