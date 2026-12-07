import {
  createTestUser,
  deleteTestUser,
  type TestUser,
} from "./auth";
import { apiRequest } from "./api";

export function activityPayload(
  overrides: Record<string, unknown> = {}
) {
  return {
    title: "Integration Test Activity",
    description: "Created during integration testing",
    category: "social",
    location_name: "UMass Amherst",
    start_time: new Date(
      Date.now() + 24 * 60 * 60 * 1000
    ).toISOString(),
    capacity: 10,
    is_private: false,
    ...overrides,
  };
}

export async function createProfile(user: TestUser) {
  const response = await apiRequest("/api/profiles", {
    method: "POST",
    token: user.token,
    body: {
      full_name: "Integration Test User",
      bio: "Test profile",
      interests: ["social", "food"],
    },
  });

  if (response.status !== 201) {
    throw new Error(
      `Profile creation failed: ${JSON.stringify(response)}`
    );
  }

  return response.body.profile;
}

export async function createUserWithProfile() {
  const user = await createTestUser();

  try {
    await createProfile(user);
    return user;
  } catch (error) {
    await deleteTestUser(user.id);
    throw error;
  }
}

export async function createActivity(
  user: TestUser,
  overrides: Record<string, unknown> = {}
) {
  const response = await apiRequest("/api/activities", {
    method: "POST",
    token: user.token,
    body: activityPayload(overrides),
  });

  if (response.status !== 201) {
    throw new Error(
      `Activity creation failed: ${JSON.stringify(response)}`
    );
  }

  return response.body.activity;
}