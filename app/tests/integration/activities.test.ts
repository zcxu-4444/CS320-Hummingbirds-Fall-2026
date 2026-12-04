import {
  describe,
  it,
  expect,
  afterEach,
} from "vitest";

import {
  deleteTestUser,
  type TestUser,
} from "../helpers/auth";

import {
  createUserWithProfile,
  createActivity,
  activityPayload,
} from "../helpers/fixtures";

import { apiRequest } from "../helpers/api";
import { userDb } from "../helpers/database";

describe("Activity integration", () => {
  const users: TestUser[] = [];

  async function newUser() {
    const user = await createUserWithProfile();
    users.push(user);
    return user;
  }

  afterEach(async () => {
    while (users.length > 0) {
      await deleteTestUser(users.pop()!.id);
    }
  });

  it("creates an activity and persists it in the database", async () => {
    const host = await newUser();
    const activity = await createActivity(host);

    const { data, error } = await userDb(host)
      .from("activities")
      .select("*")
      .eq("id", activity.id)
      .single();

    expect(error).toBeNull();
    expect(data?.host_id).toBe(host.id);
    expect(data?.title).toBe("Integration Test Activity");
    expect(data?.status).toBe("open");
    expect(data?.capacity).toBe(10);
  });

  it("automatically adds the host as a member", async () => {
    const host = await newUser();
    const activity = await createActivity(host);

    const { data, error } = await userDb(host)
      .from("activity_members")
      .select("*")
      .eq("activity_id", activity.id);

    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data?.[0].user_id).toBe(host.id);
  });

  it("retrieves an activity by ID", async () => {
    const host = await newUser();
    const activity = await createActivity(host);

    const response = await apiRequest(
      `/api/activities/${activity.id}`,
      { token: host.token }
    );

    expect(response.status).toBe(200);
    expect(response.body.activity.id).toBe(activity.id);
    expect(response.body.activity.is_host).toBe(true);
    expect(response.body.activity.is_joined).toBe(true);
    expect(response.body.activity.member_count).toBe(1);
  });

  it("lists public upcoming activities", async () => {
    const host = await newUser();
    const activity = await createActivity(host);

    const response = await apiRequest("/api/activities", {
      token: host.token,
    });

    expect(response.status).toBe(200);
    expect(response.body.activities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: activity.id }),
      ])
    );
  });

  it("excludes private activities from discovery", async () => {
    const host = await newUser();
    const activity = await createActivity(host, {
      is_private: true,
    });

    const response = await apiRequest("/api/activities", {
      token: host.token,
    });

    expect(response.status).toBe(200);
    expect(response.body.activities).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: activity.id }),
      ])
    );
  });

  it("filters activities by category", async () => {
    const host = await newUser();

    const food = await createActivity(host, {
      category: "food",
    });

    const sports = await createActivity(host, {
      category: "sports",
    });

    const response = await apiRequest(
      "/api/activities?category=food",
      { token: host.token }
    );

    expect(response.status).toBe(200);

    const ids = response.body.activities.map(
      (activity: { id: string }) => activity.id
    );

    expect(ids).toContain(food.id);
    expect(ids).not.toContain(sports.id);
  });

  it("searches activities by title", async () => {
    const host = await newUser();

    const activity = await createActivity(host, {
      title: "Unique Basketball Session",
    });

    const response = await apiRequest(
      "/api/activities?search=Basketball",
      { token: host.token }
    );

    expect(response.status).toBe(200);
    expect(response.body.activities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: activity.id }),
      ])
    );
  });

  it("allows the host to edit an activity", async () => {
    const host = await newUser();
    const activity = await createActivity(host);

    const response = await apiRequest(
      `/api/activities/${activity.id}`,
      {
        method: "PATCH",
        token: host.token,
        body: {
          title: "Updated Activity",
          capacity: 15,
        },
      }
    );

    expect(response.status).toBe(200);

    const { data, error } = await userDb(host)
      .from("activities")
      .select("*")
      .eq("id", activity.id)
      .single();

    expect(error).toBeNull();
    expect(data?.title).toBe("Updated Activity");
    expect(data?.capacity).toBe(15);
  });

  it("prevents non-hosts from editing activities", async () => {
    const host = await newUser();
    const other = await newUser();
    const activity = await createActivity(host);

    const response = await apiRequest(
      `/api/activities/${activity.id}`,
      {
        method: "PATCH",
        token: other.token,
        body: { title: "Unauthorized Edit" },
      }
    );

    expect(response.status).toBe(403);
  });

  it("allows the host to cancel an activity", async () => {
    const host = await newUser();
    const activity = await createActivity(host);

    const response = await apiRequest(
      `/api/activities/${activity.id}/cancel`,
      {
        method: "POST",
        token: host.token,
      }
    );

    expect(response.status).toBe(200);

    const { data, error } = await userDb(host)
      .from("activities")
      .select("status")
      .eq("id", activity.id)
      .single();

    expect(error).toBeNull();
    expect(data?.status).toBe("cancelled");
  });

  it("excludes cancelled activities from discovery", async () => {
    const host = await newUser();
    const activity = await createActivity(host);

    const cancellation = await apiRequest(
      `/api/activities/${activity.id}/cancel`,
      {
        method: "POST",
        token: host.token,
      }
    );

    expect(cancellation.status).toBe(200);

    const response = await apiRequest("/api/activities", {
      token: host.token,
    });

    expect(response.status).toBe(200);
    expect(response.body.activities).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: activity.id }),
      ])
    );
  });

  it("prevents non-hosts from cancelling activities", async () => {
    const host = await newUser();
    const other = await newUser();
    const activity = await createActivity(host);

    const response = await apiRequest(
      `/api/activities/${activity.id}/cancel`,
      {
        method: "POST",
        token: other.token,
      }
    );

    expect(response.status).toBe(403);
  });

  it("rejects invalid activity data", async () => {
    const host = await newUser();

    const response = await apiRequest("/api/activities", {
      method: "POST",
      token: host.token,
      body: activityPayload({ title: "" }),
    });

    expect(response.status).toBe(400);
  });

  it("rejects activities with past start times", async () => {
    const host = await newUser();

    const response = await apiRequest("/api/activities", {
      method: "POST",
      token: host.token,
      body: activityPayload({
        start_time: new Date(Date.now() - 3600000).toISOString(),
      }),
    });

    expect(response.status).toBe(400);
  });
});