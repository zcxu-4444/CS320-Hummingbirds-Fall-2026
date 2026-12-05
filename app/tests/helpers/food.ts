import { randomUUID } from "node:crypto";
import { apiRequest } from "./api";
import { adminDb } from "./database";
import type { TestUser } from "./auth";

export interface TestRestaurant {
  id: string;
  name: string;
  cuisine: string | null;
  price_tier: number | null;
}

// Restaurants aren't in the migration, so each test inserts its own.
// The tag in the name keeps tests from seeing each other's restaurants.
export async function createRestaurant(
  overrides: Partial<Omit<TestRestaurant, "id">> = {}
): Promise<TestRestaurant> {
  const { data, error } = await adminDb
    .from("restaurants")
    .insert({
      name: `Test Restaurant ${randomUUID()}`,
      cuisine: "pizza",
      price_tier: 1,
      address: "1 Test St, Amherst, MA",
      ...overrides,
    })
    .select("id, name, cuisine, price_tier")
    .single();

  if (error || !data) {
    throw new Error(
      `Failed to create test restaurant: ${error?.message}`
    );
  }

  return data;
}

export async function deleteRestaurants(ids: string[]) {
  if (ids.length === 0) return;

  const { error } = await adminDb
    .from("restaurants")
    .delete()
    .in("id", ids);

  if (error) {
    throw new Error(
      `Failed to delete test restaurants: ${error.message}`
    );
  }
}

export function getPoll(activityId: string, user: TestUser) {
  return apiRequest(`/api/activities/${activityId}/poll`, {
    token: user.token,
  });
}

export function createPoll(
  activityId: string,
  user: TestUser,
  body: Record<string, unknown> = {}
) {
  return apiRequest(`/api/activities/${activityId}/poll`, {
    method: "POST",
    token: user.token,
    body,
  });
}

export function addOption(
  pollId: string,
  user: TestUser,
  restaurantId: string
) {
  return apiRequest(`/api/polls/${pollId}/options`, {
    method: "POST",
    token: user.token,
    body: { restaurant_id: restaurantId },
  });
}

export function vote(optionId: string, user: TestUser) {
  return apiRequest(`/api/poll-options/${optionId}/vote`, {
    method: "POST",
    token: user.token,
  });
}

export function unvote(optionId: string, user: TestUser) {
  return apiRequest(`/api/poll-options/${optionId}/vote`, {
    method: "DELETE",
    token: user.token,
  });
}

export function resolvePoll(
  pollId: string,
  user: TestUser,
  body: Record<string, unknown> = {}
) {
  return apiRequest(`/api/polls/${pollId}/resolve`, {
    method: "POST",
    token: user.token,
    body,
  });
}

export function joinActivity(activityId: string, user: TestUser) {
  return apiRequest(`/api/activities/${activityId}/members`, {
    method: "POST",
    token: user.token,
  });
}
