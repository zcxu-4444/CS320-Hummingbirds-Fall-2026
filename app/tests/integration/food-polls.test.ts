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
} from "../helpers/fixtures";

import {
  addOption,
  createPoll,
  createRestaurant,
  deleteRestaurants,
  getPoll,
  joinActivity,
  resolvePoll,
  unvote,
  vote,
  type TestRestaurant,
} from "../helpers/food";

describe("Food poll integration", () => {
  const users: TestUser[] = [];
  const restaurantIds: string[] = [];

  async function newUser() {
    const user = await createUserWithProfile();
    users.push(user);
    return user;
  }

  async function newRestaurant() {
    const restaurant = await createRestaurant();
    restaurantIds.push(restaurant.id);
    return restaurant;
  }

  afterEach(async () => {
    // Deleting the users cascades to their activities, polls, options and votes,
    // so the restaurants can be deleted after.
    while (users.length > 0) {
      await deleteTestUser(users.pop()!.id);
    }
    await deleteRestaurants(restaurantIds.splice(0));
  });

  // A food activity with a host and members who joined, plus an open poll.
  async function foodActivityWithPoll(memberCount = 0) {
    const host = await newUser();
    const activity = await createActivity(host, { category: "food" });

    const members: TestUser[] = [];
    for (let i = 0; i < memberCount; i++) {
      const member = await newUser();
      expect((await joinActivity(activity.id, member)).status).toBe(201);
      members.push(member);
    }

    const created = await createPoll(activity.id, host);
    expect(created.status).toBe(201);

    return { host, members, activity, pollId: created.body.poll.id as string };
  }

  // Adds restaurants to the poll and returns their option ids, in order.
  async function addOptions(
    pollId: string,
    host: TestUser,
    restaurants: TestRestaurant[]
  ) {
    const optionIds: string[] = [];
    for (const restaurant of restaurants) {
      const response = await addOption(pollId, host, restaurant.id);
      expect(response.status).toBe(201);
      optionIds.push(response.body.option.id);
    }
    return optionIds;
  }

  describe("creating a poll", () => {
    it("lets the host create a poll for a food activity", async () => {
      const { host, activity } = await foodActivityWithPoll();

      const response = await getPoll(activity.id, host);

      expect(response.status).toBe(200);
      expect(response.body.poll.activity_id).toBe(activity.id);
      expect(response.body.poll.is_resolved).toBe(false);
      expect(response.body.poll.winner).toBeNull();
      expect(response.body.poll.options).toEqual([]);
    });

    it("returns 404 when the activity has no poll", async () => {
      const host = await newUser();
      const activity = await createActivity(host, { category: "food" });

      const response = await getPoll(activity.id, host);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("POLL_NOT_FOUND");
    });

    it("only allows polls on food activities", async () => {
      const host = await newUser();
      const activity = await createActivity(host, { category: "sports" });

      const response = await createPoll(activity.id, host);

      expect(response.status).toBe(400);
    });

    it("blocks non-hosts from creating a poll", async () => {
      const host = await newUser();
      const member = await newUser();
      const activity = await createActivity(host, { category: "food" });
      await joinActivity(activity.id, member);

      const response = await createPoll(activity.id, member);

      expect(response.status).toBe(403);
    });

    it("only allows one poll per activity", async () => {
      const { host, activity } = await foodActivityWithPoll();

      const response = await createPoll(activity.id, host);

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe("POLL_ALREADY_EXISTS");
    });

    it("requires sign in", async () => {
      const { activity } = await foodActivityWithPoll();

      const response = await getPoll(activity.id, {
        id: "",
        email: "",
        token: "",
      });

      expect(response.status).toBe(401);
    });
  });

  describe("adding restaurants", () => {
    it("lets the host add a restaurant", async () => {
      const { host, activity, pollId } = await foodActivityWithPoll();
      const restaurant = await newRestaurant();

      const response = await addOption(pollId, host, restaurant.id);

      expect(response.status).toBe(201);

      const poll = await getPoll(activity.id, host);
      expect(poll.body.poll.options).toHaveLength(1);
      expect(poll.body.poll.options[0].restaurant.id).toBe(restaurant.id);
      expect(poll.body.poll.options[0].vote_count).toBe(0);
    });

    it("rejects the same restaurant twice", async () => {
      const { host, pollId } = await foodActivityWithPoll();
      const restaurant = await newRestaurant();
      await addOption(pollId, host, restaurant.id);

      const response = await addOption(pollId, host, restaurant.id);

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe("DUPLICATE_OPTION");
    });

    it("blocks members who aren't the host", async () => {
      const { members, pollId } = await foodActivityWithPoll(1);
      const restaurant = await newRestaurant();

      const response = await addOption(pollId, members[0], restaurant.id);

      expect(response.status).toBe(403);
    });

    it("rejects a restaurant that doesn't exist", async () => {
      const { host, pollId } = await foodActivityWithPoll();

      const response = await addOption(
        pollId,
        host,
        "00000000-0000-4000-8000-000000000000"
      );

      expect(response.status).toBe(400);
    });
  });

  describe("voting", () => {
    it("lets a member vote and shows it in the poll", async () => {
      const { host, members, activity, pollId } = await foodActivityWithPoll(1);
      const [optionId] = await addOptions(pollId, host, [await newRestaurant()]);

      expect((await vote(optionId, members[0])).status).toBe(201);

      const asMember = await getPoll(activity.id, members[0]);
      expect(asMember.body.poll.options[0].vote_count).toBe(1);
      expect(asMember.body.poll.options[0].voted_by_me).toBe(true);
      expect(asMember.body.poll.my_votes).toEqual([optionId]);

      const asHost = await getPoll(activity.id, host);
      expect(asHost.body.poll.options[0].voted_by_me).toBe(false);
    });

    it("moves a member's vote when they vote for another restaurant", async () => {
      const { host, members, activity, pollId } = await foodActivityWithPoll(1);
      const optionIds = await addOptions(pollId, host, [
        await newRestaurant(),
        await newRestaurant(),
      ]);

      expect((await vote(optionIds[0], members[0])).status).toBe(201);
      const second = await vote(optionIds[1], members[0]);
      expect(second.status).toBe(201);
      expect(second.body.moved).toBe(true);

      const poll = await getPoll(activity.id, members[0]);
      expect(poll.body.poll.my_votes).toEqual([optionIds[1]]);
      const first = poll.body.poll.options.find(
        (option: { id: string }) => option.id === optionIds[0],
      );
      expect(first.vote_count).toBe(0);
    });

    it("rejects voting for the same restaurant twice", async () => {
      const { host, members, pollId } = await foodActivityWithPoll(1);
      const [optionId] = await addOptions(pollId, host, [await newRestaurant()]);
      await vote(optionId, members[0]);

      const response = await vote(optionId, members[0]);

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe("ALREADY_VOTED");
    });

    it("lets a member remove their vote", async () => {
      const { host, members, activity, pollId } = await foodActivityWithPoll(1);
      const [optionId] = await addOptions(pollId, host, [await newRestaurant()]);
      await vote(optionId, members[0]);

      expect((await unvote(optionId, members[0])).status).toBe(200);

      const poll = await getPoll(activity.id, members[0]);
      expect(poll.body.poll.options[0].vote_count).toBe(0);
    });

    it("returns 404 when removing a vote that doesn't exist", async () => {
      const { host, members, pollId } = await foodActivityWithPoll(1);
      const [optionId] = await addOptions(pollId, host, [await newRestaurant()]);

      const response = await unvote(optionId, members[0]);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("VOTE_NOT_FOUND");
    });

    it("blocks people who didn't join the activity", async () => {
      const { host, pollId } = await foodActivityWithPoll();
      const [optionId] = await addOptions(pollId, host, [await newRestaurant()]);
      const outsider = await newUser();

      const response = await vote(optionId, outsider);

      expect(response.status).toBe(403);
    });
  });

  describe("picking the winner", () => {
    it("picks the restaurant with the most votes", async () => {
      const { host, members, activity, pollId } = await foodActivityWithPoll(2);
      const [winner, loser] = [await newRestaurant(), await newRestaurant()];
      const [winnerOption, loserOption] = await addOptions(pollId, host, [
        winner,
        loser,
      ]);

      // 3 of 3 members vote, 2 for the winner
      await vote(winnerOption, host);
      await vote(winnerOption, members[0]);
      await vote(loserOption, members[1]);

      const response = await resolvePoll(pollId, host);

      expect(response.status).toBe(200);
      expect(response.body.resolved_by).toBe("vote");
      expect(response.body.winner.id).toBe(winner.id);

      const poll = await getPoll(activity.id, members[0]);
      expect(poll.body.poll.is_resolved).toBe(true);
      expect(poll.body.poll.winner.id).toBe(winner.id);
      expect(poll.body.poll.resolved_by).toBe("vote");
    });

    it("spins between the tied restaurants on a tie", async () => {
      const { host, members, pollId } = await foodActivityWithPoll(2);
      const [first, second, third] = [
        await newRestaurant(),
        await newRestaurant(),
        await newRestaurant(),
      ];
      const optionIds = await addOptions(pollId, host, [first, second, third]);

      // 2 of 3 members vote, one each for the first two
      await vote(optionIds[0], members[0]);
      await vote(optionIds[1], members[1]);

      const response = await resolvePoll(pollId, host);

      expect(response.status).toBe(200);
      expect(response.body.resolved_by).toBe("tie_roulette");
      expect([first.id, second.id]).toContain(response.body.winner.id);
    });

    it("spins between every restaurant when too few people vote", async () => {
      const { host, members, pollId } = await foodActivityWithPoll(2);
      const restaurants = [await newRestaurant(), await newRestaurant()];
      const optionIds = await addOptions(pollId, host, restaurants);

      // only 1 of 3 members votes
      await vote(optionIds[0], members[0]);

      const response = await resolvePoll(pollId, host);

      expect(response.status).toBe(200);
      expect(response.body.resolved_by).toBe("fail_roulette");
      expect(restaurants.map((r) => r.id)).toContain(response.body.winner.id);
    });

    it("lets the host pick the winner directly", async () => {
      const { host, pollId } = await foodActivityWithPoll();
      const [first, second] = [await newRestaurant(), await newRestaurant()];
      await addOptions(pollId, host, [first, second]);

      const response = await resolvePoll(pollId, host, {
        restaurant_id: second.id,
      });

      expect(response.status).toBe(200);
      expect(response.body.resolved_by).toBe("host_override");
      expect(response.body.winner.id).toBe(second.id);
    });

    it("rejects a host pick that isn't in the poll", async () => {
      const { host, pollId } = await foodActivityWithPoll();
      await addOptions(pollId, host, [await newRestaurant()]);
      const notInPoll = await newRestaurant();

      const response = await resolvePoll(pollId, host, {
        restaurant_id: notInPoll.id,
      });

      expect(response.status).toBe(400);
    });

    it("requires at least one restaurant", async () => {
      const { host, pollId } = await foodActivityWithPoll();

      const response = await resolvePoll(pollId, host);

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe("NO_OPTIONS");
    });

    it("blocks members who aren't the host", async () => {
      const { host, members, pollId } = await foodActivityWithPoll(1);
      await addOptions(pollId, host, [await newRestaurant()]);

      const response = await resolvePoll(pollId, members[0]);

      expect(response.status).toBe(403);
    });

    it("can't be resolved twice", async () => {
      const { host, pollId } = await foodActivityWithPoll();
      await addOptions(pollId, host, [await newRestaurant()]);
      expect((await resolvePoll(pollId, host)).status).toBe(200);

      const response = await resolvePoll(pollId, host);

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe("POLL_ALREADY_RESOLVED");
    });

    it("closes voting and adding restaurants once resolved", async () => {
      const { host, members, pollId } = await foodActivityWithPoll(1);
      const [optionId] = await addOptions(pollId, host, [await newRestaurant()]);
      expect((await resolvePoll(pollId, host)).status).toBe(200);

      const voteResponse = await vote(optionId, members[0]);
      expect(voteResponse.status).toBe(409);
      expect(voteResponse.body.error.code).toBe("POLL_CLOSED");

      const addResponse = await addOption(pollId, host, (await newRestaurant()).id);
      expect(addResponse.status).toBe(409);
      expect(addResponse.body.error.code).toBe("POLL_CLOSED");
    });
  });
});
