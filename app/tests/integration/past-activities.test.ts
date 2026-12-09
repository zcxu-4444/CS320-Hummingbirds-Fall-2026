import { describe, it, expect, afterEach } from "vitest";

import { deleteTestUser, type TestUser } from "../helpers/auth";
import { createUserWithProfile, createActivity } from "../helpers/fixtures";
import { apiRequest } from "../helpers/api";
import { adminDb, userDb } from "../helpers/database";
import {
  loadPastActivities,
  loadUpcomingActivities,
} from "~/lib/activities.server";

const DAY = 24 * 60 * 60 * 1000;

// Activities that already started still show under "Past activities" on
// My activities.
describe("Past activities", () => {
  const users: TestUser[] = [];

  async function newUser() {
    const user = await createUserWithProfile();
    users.push(user);
    return user;
  }

  // The API only takes future start times, so move it into the past directly.
  async function moveStartTime(activityId: string, msAgo: number) {
    const { error } = await adminDb
      .from("activities")
      .update({ start_time: new Date(Date.now() - msAgo).toISOString() })
      .eq("id", activityId);
    if (error) throw error;
  }

  afterEach(async () => {
    while (users.length > 0) {
      await deleteTestUser(users.pop()!.id);
    }
  });

  it("shows a started activity to its host and members as past", async () => {
    const host = await newUser();
    const member = await newUser();
    const activity = await createActivity(host);

    const join = await apiRequest(`/api/activities/${activity.id}/members`, {
      method: "POST",
      token: member.token,
    });
    expect(join.status).toBeLessThan(300);

    await moveStartTime(activity.id, 2 * 60 * 60 * 1000);

    for (const user of [host, member]) {
      const past = await loadPastActivities(userDb(user));
      const upcoming = await loadUpcomingActivities(userDb(user));
      expect(past.map((a) => a.id)).toContain(activity.id);
      expect(upcoming.map((a) => a.id)).not.toContain(activity.id);
    }
  });

  it("keeps old activities too, newest first", async () => {
    const host = await newUser();
    const older = await createActivity(host);
    const newer = await createActivity(host);
    await moveStartTime(older.id, 90 * DAY);
    await moveStartTime(newer.id, DAY);

    const ids = (await loadPastActivities(userDb(host))).map((a) => a.id);
    expect(ids).toContain(older.id);
    expect(ids).toContain(newer.id);
    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id));
  });

  it("leaves out cancelled activities", async () => {
    const host = await newUser();
    const activity = await createActivity(host);
    await moveStartTime(activity.id, DAY);
    await adminDb
      .from("activities")
      .update({ status: "cancelled" })
      .eq("id", activity.id);

    const past = await loadPastActivities(userDb(host));
    expect(past.map((a) => a.id)).not.toContain(activity.id);
  });
});
