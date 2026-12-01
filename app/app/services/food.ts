

import {
  FoodPoll,
  Restaurant,
  type FoodPoll as FoodPollType,
  type Restaurant as RestaurantType,
} from "../lib/schema";

// Re-export types so existing components can still import
// Restaurant, PollOption, and FoodPoll from services/food.
export type {
  Restaurant,
  PollOption,
  FoodPoll,
} from "../lib/schema";

type ApiError = {
  error?: {
    code?: string;
    message?: string;
  };
};

// Shared helper for calling the backend API.
// Authentication is handled by the sign-in cookie.
async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: "same-origin",
    headers: {
      ...(options.body
        ? { "Content-Type": "application/json" }
        : {}),
      ...options.headers,
    },
  });

  if (!response.ok) {
    const data: ApiError = await response
      .json()
      .catch(() => ({}));

    throw new Error(
      data.error?.message ||
        `Request failed (${response.status})`
    );
  }

  // Some successful requests may return no response body.
  if (response.status === 204) {
    return undefined as T;
  }

  const responseText = await response.text();

  if (!responseText) {
    return undefined as T;
  }

  return JSON.parse(responseText) as T;
}

// GET: Load Food Poll for an activity.
export async function getFoodPoll(
  activityId: string
): Promise<FoodPollType> {
  const data = await apiRequest<{ poll: unknown }>(
    `/api/activities/${encodeURIComponent(activityId)}/poll`
  );

  // Validate backend response with Zod.
  return FoodPoll.parse(data.poll);
}

// POST: Host creates a Food Poll.
export async function createFoodPoll(
  activityId: string,
  deadline?: string
): Promise<void> {
  await apiRequest(
    `/api/activities/${encodeURIComponent(activityId)}/poll`,
    {
      method: "POST",
      body: JSON.stringify(
        deadline ? { deadline } : {}
      ),
    }
  );
}

// GET: Search restaurants in the catalog.
// An empty search returns the available restaurants.
export async function searchRestaurants(
  search: string
): Promise<RestaurantType[]> {
  const params = new URLSearchParams({ search });

  const data = await apiRequest<{
    restaurants: unknown;
  }>(
    `/api/restaurants?${params.toString()}`
  );

  // Validate all returned restaurants with Zod.
  return Restaurant.array().parse(data.restaurants);
}

// POST: Host adds an existing catalog restaurant
// as an option in the Food Poll.
export async function addPollOption(
  pollId: string,
  restaurantId: string
): Promise<void> {
  await apiRequest(
    `/api/polls/${encodeURIComponent(pollId)}/options`,
    {
      method: "POST",
      body: JSON.stringify({
        restaurant_id: restaurantId,
      }),
    }
  );
}

// POST: Activity member votes for a restaurant.
export async function voteForOption(
  optionId: string
): Promise<void> {
  await apiRequest(
    `/api/poll-options/${encodeURIComponent(optionId)}/vote`,
    {
      method: "POST",
    }
  );
}

// DELETE: Activity member removes their vote.
export async function unvoteForOption(
  optionId: string
): Promise<void> {
  await apiRequest(
    `/api/poll-options/${encodeURIComponent(optionId)}/vote`,
    {
      method: "DELETE",
    }
  );
}

// Find restaurants tied for the highest vote count.
// Return an empty array if there is no tie.
export function getTiedRestaurants(
  poll: FoodPollType
): string[] {
  if (poll.options.length < 2) {
    return [];
  }

  const highestVotes = Math.max(
    ...poll.options.map(
      (option) => option.vote_count
    )
  );

  const tiedOptions = poll.options.filter(
    (option) =>
      option.vote_count === highestVotes
  );

  if (tiedOptions.length < 2) {
    return [];
  }

  return tiedOptions.map(
    (option) => option.restaurant.name
  );
}

export type PollResolution = {
  winner: RestaurantType;
  resolved_by: string;
  vote_counts: {
    restaurant_id: string;
    votes: number;
  }[];
};

// Ask the backend to choose and save the official winner.
// Only the activity host is allowed to call this endpoint.
export async function resolveFoodPoll(
  pollId: string
): Promise<PollResolution> {
  const data = await apiRequest<{
    winner: unknown;
    resolved_by: string;
    vote_counts: {
      restaurant_id: string;
      votes: number;
    }[];
  }>(
    `/api/polls/${encodeURIComponent(pollId)}/resolve`,
    {
      method: "POST",
    }
  );

  return {
    winner: Restaurant.parse(data.winner),
    resolved_by: data.resolved_by,
    vote_counts: data.vote_counts,
  };
}
