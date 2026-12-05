import { randomUUID } from "node:crypto";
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

import { createUserWithProfile } from "../helpers/fixtures";
import { apiRequest } from "../helpers/api";
import {
  createRestaurant,
  deleteRestaurants,
} from "../helpers/food";

describe("Restaurant integration", () => {
  const users: TestUser[] = [];
  const restaurantIds: string[] = [];

  async function newUser() {
    const user = await createUserWithProfile();
    users.push(user);
    return user;
  }

  afterEach(async () => {
    while (users.length > 0) {
      await deleteTestUser(users.pop()!.id);
    }
    await deleteRestaurants(restaurantIds.splice(0));
  });

  // Creates restaurants whose names all contain the same unique tag,
  // so searching for the tag only returns this test's restaurants.
  async function taggedRestaurants(
    list: { name: string; cuisine: string; price_tier: number }[]
  ) {
    const tag = randomUUID().slice(0, 8);
    const created = [];
    for (const item of list) {
      const restaurant = await createRestaurant({
        ...item,
        name: `${item.name} ${tag}`,
      });
      restaurantIds.push(restaurant.id);
      created.push(restaurant);
    }
    return { tag, created };
  }

  function listRestaurants(user: TestUser, query = "") {
    return apiRequest(`/api/restaurants${query}`, {
      token: user.token,
    });
  }

  it("requires sign in", async () => {
    const response = await apiRequest("/api/restaurants");

    expect(response.status).toBe(401);
  });

  it("searches restaurants by name", async () => {
    const user = await newUser();
    const { tag, created } = await taggedRestaurants([
      { name: "Antonio's", cuisine: "pizza", price_tier: 1 },
      { name: "Miss Saigon", cuisine: "vietnamese", price_tier: 2 },
    ]);

    const response = await listRestaurants(user, `?search=${tag}`);

    expect(response.status).toBe(200);
    expect(response.body.restaurants).toHaveLength(2);
    expect(
      response.body.restaurants.map((r: { id: string }) => r.id).sort()
    ).toEqual(created.map((r) => r.id).sort());
  });

  it("returns restaurants sorted by name", async () => {
    const user = await newUser();
    const { tag } = await taggedRestaurants([
      { name: "Zaz", cuisine: "thai", price_tier: 2 },
      { name: "Antonio's", cuisine: "pizza", price_tier: 1 },
      { name: "Miss Saigon", cuisine: "vietnamese", price_tier: 2 },
    ]);

    const response = await listRestaurants(user, `?search=${tag}`);

    const names = response.body.restaurants.map(
      (r: { name: string }) => r.name
    );
    expect(names).toEqual([...names].sort());
  });

  it("filters by cuisine", async () => {
    const user = await newUser();
    const { tag, created } = await taggedRestaurants([
      { name: "Antonio's", cuisine: "pizza", price_tier: 1 },
      { name: "Miss Saigon", cuisine: "vietnamese", price_tier: 2 },
    ]);

    const response = await listRestaurants(
      user,
      `?search=${tag}&cuisine=vietnamese`
    );

    expect(response.status).toBe(200);
    expect(response.body.restaurants).toHaveLength(1);
    expect(response.body.restaurants[0].id).toBe(created[1].id);
  });

  it("filters by price tier", async () => {
    const user = await newUser();
    const { tag, created } = await taggedRestaurants([
      { name: "Antonio's", cuisine: "pizza", price_tier: 1 },
      { name: "Miss Saigon", cuisine: "vietnamese", price_tier: 2 },
    ]);

    const response = await listRestaurants(
      user,
      `?search=${tag}&price_tier=1`
    );

    expect(response.status).toBe(200);
    expect(response.body.restaurants).toHaveLength(1);
    expect(response.body.restaurants[0].id).toBe(created[0].id);
  });

  it("rejects an invalid price tier", async () => {
    const user = await newUser();

    const response = await listRestaurants(user, "?price_tier=5");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_INPUT");
  });

  it("returns an empty list when nothing matches", async () => {
    const user = await newUser();

    const response = await listRestaurants(
      user,
      `?search=${randomUUID()}`
    );

    expect(response.status).toBe(200);
    expect(response.body.restaurants).toEqual([]);
  });
});
