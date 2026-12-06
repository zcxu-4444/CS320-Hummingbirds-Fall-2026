import {
  describe,
  it,
  expect,
  afterEach,
} from "vitest";

import {
  createTestUser,
  deleteTestUser,
  type TestUser,
} from "../helpers/auth";

import { apiRequest } from "../helpers/api";
import { createProfile } from "../helpers/fixtures";
import { userDb } from "../helpers/database";

describe("Profile integration", () => {
  const users: TestUser[] = [];

  async function newUser() {
    const user = await createTestUser();
    users.push(user);
    return user;
  }

  afterEach(async () => {
    while (users.length > 0) {
      await deleteTestUser(users.pop()!.id);
    }
  });

  it("creates a profile and persists it in the database", async () => {
    const user = await newUser();
    const profile = await createProfile(user);

    expect(profile.id).toBe(user.id);
    expect(profile.email).toBe(user.email);

    const { data, error } = await userDb(user)
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    expect(error).toBeNull();
    expect(data?.email).toBe(user.email);
    expect(data?.full_name).toBe("Integration Test User");
    expect(data?.bio).toBe("Test profile");
    expect(data?.interests).toEqual(["social", "food"]);
  });

  it("retrieves an existing profile", async () => {
    const user = await newUser();
    await createProfile(user);

    const response = await apiRequest(
      `/api/profiles/${user.id}`,
      { token: user.token }
    );

    expect(response.status).toBe(200);
    expect(response.body.profile.id).toBe(user.id);
  });

  it("updates a profile and persists the changes", async () => {
    const user = await newUser();
    await createProfile(user);

    const response = await apiRequest("/api/profiles", {
      method: "PATCH",
      token: user.token,
      body: {
        full_name: "Updated Name",
        bio: "Updated biography",
        interests: ["sports"],
      },
    });

    expect(response.status).toBe(200);

    const { data, error } = await userDb(user)
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    expect(error).toBeNull();
    expect(data?.full_name).toBe("Updated Name");
    expect(data?.bio).toBe("Updated biography");
    expect(data?.interests).toEqual(["sports"]);
  });

  it("rejects duplicate profile creation", async () => {
    const user = await newUser();
    await createProfile(user);

    const response = await apiRequest("/api/profiles", {
      method: "POST",
      token: user.token,
      body: {
        full_name: "Duplicate User",
        bio: "Duplicate profile",
        interests: [],
      },
    });

    expect(response.status).toBe(409);
  });

  it("rejects invalid profile data", async () => {
    const user = await newUser();

    const response = await apiRequest("/api/profiles", {
      method: "POST",
      token: user.token,
      body: {
        full_name: "",
        bio: "",
        interests: [],
      },
    });

    expect(response.status).toBe(400);
  });
});