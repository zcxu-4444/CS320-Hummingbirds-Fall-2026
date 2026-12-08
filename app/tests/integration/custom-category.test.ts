import { describe, it, expect, afterEach } from "vitest";

import { deleteTestUser, type TestUser } from "../helpers/auth";
import {
  createUserWithProfile,
  createActivity,
  activityPayload,
} from "../helpers/fixtures";
import { apiRequest } from "../helpers/api";
import { userDb } from "../helpers/database";

// The typed-in type for "Other" activities (activities.custom_category).
describe("Other activity type (custom_category)", () => {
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

  it("requires a type when the category is Other", async () => {
    const host = await newUser();

    const response = await apiRequest("/api/activities", {
      method: "POST",
      token: host.token,
      body: activityPayload({ category: "other" }),
    });

    expect(response.status).toBe(400);
    expect(response.body.error.fields.custom_category).toBeTruthy();
  });

  it("rejects a type longer than 40 characters", async () => {
    const host = await newUser();

    const response = await apiRequest("/api/activities", {
      method: "POST",
      token: host.token,
      body: activityPayload({
        category: "other",
        custom_category: "x".repeat(41),
      }),
    });

    expect(response.status).toBe(400);
  });

  it("saves the type for Other and drops it for other categories", async () => {
    const host = await newUser();

    const other = await createActivity(host, {
      category: "other",
      custom_category: "  Movie night ",
    });
    const food = await createActivity(host, {
      category: "food",
      custom_category: "Should not be saved",
    });

    expect(other.custom_category).toBe("Movie night");
    expect(food.custom_category).toBeNull();
  });

  it("keeps the type when editing other fields", async () => {
    const host = await newUser();
    const activity = await createActivity(host, {
      category: "other",
      custom_category: "Movie night",
    });

    const response = await apiRequest(`/api/activities/${activity.id}`, {
      method: "PATCH",
      token: host.token,
      body: { title: "Movie night at Hayden's", custom_category: "Movie night" },
    });
    expect(response.status).toBe(200);

    const titleOnly = await apiRequest(`/api/activities/${activity.id}`, {
      method: "PATCH",
      token: host.token,
      body: { title: "Movie night v2" },
    });
    expect(titleOnly.status).toBe(200);

    const { data } = await userDb(host)
      .from("activities")
      .select("title, custom_category")
      .eq("id", activity.id)
      .single();

    expect(data).toEqual({
      title: "Movie night v2",
      custom_category: "Movie night",
    });
  });

  it("updates the type, and clears it when switching away from Other", async () => {
    const host = await newUser();
    const activity = await createActivity(host, {
      category: "other",
      custom_category: "Movie night",
    });

    const changed = await apiRequest(`/api/activities/${activity.id}`, {
      method: "PATCH",
      token: host.token,
      body: { custom_category: "Hackathon" },
    });
    expect(changed.status).toBe(200);
    expect(changed.body.activity.custom_category).toBe("Hackathon");

    const switched = await apiRequest(`/api/activities/${activity.id}`, {
      method: "PATCH",
      token: host.token,
      body: { category: "food" },
    });
    expect(switched.status).toBe(200);
    expect(switched.body.activity.custom_category).toBeNull();
  });

  it("rejects switching to Other without a type", async () => {
    const host = await newUser();
    const activity = await createActivity(host, { category: "social" });

    const response = await apiRequest(`/api/activities/${activity.id}`, {
      method: "PATCH",
      token: host.token,
      body: { category: "other" },
    });

    expect(response.status).toBe(400);
  });

  it("finds Other activities by their type in search", async () => {
    const host = await newUser();
    const activity = await createActivity(host, {
      title: "Friday plans",
      category: "other",
      custom_category: "Zorbing",
    });

    const response = await apiRequest("/api/activities?search=zorb", {
      token: host.token,
    });

    expect(response.status).toBe(200);
    expect(
      response.body.activities.map((a: { id: string }) => a.id)
    ).toContain(activity.id);
  });

  it("includes custom types when filtering by category=other", async () => {
    const host = await newUser();
    const activity = await createActivity(host, {
      category: "other",
      custom_category: "Thrifting",
    });

    const response = await apiRequest("/api/activities?category=other", {
      token: host.token,
    });

    expect(response.status).toBe(200);
    expect(
      response.body.activities.map((a: { id: string }) => a.id)
    ).toContain(activity.id);
  });
});
