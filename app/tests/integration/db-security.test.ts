// These tests skip our API and go straight to the database as a signed-in
// user, the same way someone could with the publishable key and their own
// login. They check that the row-level security policies still block
// anything the API would block.
import { createClient } from "@supabase/supabase-js";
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

import {
  createUserWithProfile,
  createActivity,
  activityPayload,
} from "../helpers/fixtures";

import { adminDb, userDb } from "../helpers/database";
import { testEnv } from "../helpers/env";
import {
  addOption,
  createPoll,
  createRestaurant,
  deleteRestaurants,
  joinActivity,
  resolvePoll,
} from "../helpers/food";

describe("Database security (row-level security)", () => {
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
    while (users.length > 0) {
      await deleteTestUser(users.pop()!.id);
    }
    await deleteRestaurants(restaurantIds.splice(0));
  });

  // A food activity with a poll and one restaurant option.
  async function foodPollSetup() {
    const host = await newUser();
    const activity = await createActivity(host, { category: "food" });
    const poll = await createPoll(activity.id, host);
    expect(poll.status).toBe(201);
    const restaurant = await newRestaurant();
    const option = await addOption(poll.body.poll.id, host, restaurant.id);
    expect(option.status).toBe(201);
    return {
      host,
      activity,
      pollId: poll.body.poll.id as string,
      optionId: option.body.option.id as string,
      restaurant,
    };
  }

  describe("signed-out users", () => {
    const anonDb = createClient(testEnv.supabaseUrl, testEnv.publishableKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    it("can't read activities", async () => {
      const host = await newUser();
      await createActivity(host);

      const { data } = await anonDb.from("activities").select("id");

      expect(data ?? []).toHaveLength(0);
    });

    it("can't read profiles", async () => {
      await newUser();

      const { data } = await anonDb.from("profiles").select("id");

      expect(data ?? []).toHaveLength(0);
    });

    it("can't create an activity", async () => {
      const host = await newUser();

      const { error } = await anonDb
        .from("activities")
        .insert({ ...activityPayload(), host_id: host.id });

      expect(error).not.toBeNull();
    });
  });

  describe("profiles", () => {
    it("can't edit someone else's profile", async () => {
      const owner = await newUser();
      const attacker = await newUser();

      const { data } = await userDb(attacker)
        .from("profiles")
        .update({ bio: "hacked" })
        .eq("id", owner.id)
        .select();

      expect(data ?? []).toHaveLength(0);

      const { data: profile } = await adminDb
        .from("profiles")
        .select("bio")
        .eq("id", owner.id)
        .single();
      expect(profile?.bio).toBe("Test profile");
    });

    it("can't change your own email", async () => {
      const user = await newUser();

      const { error } = await userDb(user)
        .from("profiles")
        .update({ email: `changed-${user.id}@umass.edu` })
        .eq("id", user.id);

      expect(error).not.toBeNull();

      const { data: profile } = await adminDb
        .from("profiles")
        .select("email")
        .eq("id", user.id)
        .single();
      expect(profile?.email).toBe(user.email);
    });

    it("can still edit your own bio and interests", async () => {
      const user = await newUser();

      const { data, error } = await userDb(user)
        .from("profiles")
        .update({ bio: "updated bio", interests: ["games"] })
        .eq("id", user.id)
        .select("bio, interests");

      expect(error).toBeNull();
      expect(data).toEqual([{ bio: "updated bio", interests: ["games"] }]);
    });

    it("can't create your profile with someone else's email", async () => {
      const victim = await createTestUser();
      users.push(victim);

      const attacker = await createTestUser();
      users.push(attacker);

      const { error } = await userDb(attacker).from("profiles").insert({
        id: attacker.id,
        email: victim.email,
        full_name: "Fake",
        bio: "",
      });

      expect(error?.code).toBe("42501");
    });

    it("can create your profile with your own email", async () => {
      const user = await createTestUser();
      users.push(user);

      const { error } = await userDb(user).from("profiles").insert({
        id: user.id,
        email: user.email,
        full_name: "Real",
        bio: "",
      });

      expect(error).toBeNull();
    });

    it("can't create a profile for someone else", async () => {
      const attacker = await newUser();
      const victim = await newUser();
      await adminDb.from("profiles").delete().eq("id", victim.id);

      const { error } = await userDb(attacker).from("profiles").insert({
        id: victim.id,
        email: victim.email,
        full_name: "Fake",
        bio: "",
      });

      expect(error).not.toBeNull();
    });
  });

  describe("activities", () => {
    it("can't create an activity hosted by someone else", async () => {
      const attacker = await newUser();
      const victim = await newUser();

      const { error } = await userDb(attacker)
        .from("activities")
        .insert({ ...activityPayload(), host_id: victim.id });

      expect(error).not.toBeNull();
    });

    it("can't edit someone else's activity", async () => {
      const host = await newUser();
      const attacker = await newUser();
      const activity = await createActivity(host);

      const { data } = await userDb(attacker)
        .from("activities")
        .update({ title: "hacked" })
        .eq("id", activity.id)
        .select();

      expect(data ?? []).toHaveLength(0);

      const { data: row } = await adminDb
        .from("activities")
        .select("title")
        .eq("id", activity.id)
        .single();
      expect(row?.title).toBe(activity.title);
    });

    it("can't take over an activity by changing its host", async () => {
      const host = await newUser();
      const attacker = await newUser();
      const activity = await createActivity(attacker);

      // the attacker owns this activity, but can't hand it to someone else
      const { error } = await userDb(attacker)
        .from("activities")
        .update({ host_id: host.id })
        .eq("id", activity.id);

      expect(error).not.toBeNull();
    });

    it("can't delete someone else's activity", async () => {
      const host = await newUser();
      const attacker = await newUser();
      const activity = await createActivity(host);

      await userDb(attacker).from("activities").delete().eq("id", activity.id);

      const { data } = await adminDb
        .from("activities")
        .select("id")
        .eq("id", activity.id);
      expect(data).toHaveLength(1);
    });

    it("hides private activities from people who didn't join", async () => {
      const host = await newUser();
      const outsider = await newUser();
      const activity = await createActivity(host, { is_private: true });

      const { data: asOutsider } = await userDb(outsider)
        .from("activities")
        .select("id")
        .eq("id", activity.id);
      expect(asOutsider ?? []).toHaveLength(0);

      const { data: asHost } = await userDb(host)
        .from("activities")
        .select("id, join_code")
        .eq("id", activity.id);
      expect(asHost).toHaveLength(1);
      expect(asHost?.[0].join_code).toBeTruthy();
    });
  });

  describe("memberships", () => {
    it("hides who joined a private activity from outsiders", async () => {
      const host = await newUser();
      const member = await newUser();
      const outsider = await newUser();
      const activity = await createActivity(host, { is_private: true });

      const { data: codeRow } = await userDb(host)
        .from("activities")
        .select("join_code")
        .eq("id", activity.id)
        .single();
      const { error: joinError } = await userDb(member).rpc(
        "join_activity_by_code",
        { code: codeRow?.join_code }
      );
      expect(joinError).toBeNull();

      const { data: asOutsider } = await userDb(outsider)
        .from("activity_members")
        .select("user_id")
        .eq("activity_id", activity.id);
      expect(asOutsider ?? []).toHaveLength(0);

      const { data: asMember } = await userDb(member)
        .from("activity_members")
        .select("user_id")
        .eq("activity_id", activity.id);
      expect(asMember).toHaveLength(2);
    });

    it("still shows who joined a public activity", async () => {
      const host = await newUser();
      const outsider = await newUser();
      const activity = await createActivity(host);

      const { data } = await userDb(outsider)
        .from("activity_members")
        .select("user_id")
        .eq("activity_id", activity.id);
      expect(data?.map((m) => m.user_id)).toEqual([host.id]);
    });

    it("can't add someone else to an activity", async () => {
      const host = await newUser();
      const attacker = await newUser();
      const victim = await newUser();
      const activity = await createActivity(host);

      const { error } = await userDb(attacker)
        .from("activity_members")
        .insert({ activity_id: activity.id, user_id: victim.id });

      expect(error).not.toBeNull();
    });

    it("can't join a private activity without the code", async () => {
      const host = await newUser();
      const attacker = await newUser();
      const activity = await createActivity(host, { is_private: true });

      const { error } = await userDb(attacker)
        .from("activity_members")
        .insert({ activity_id: activity.id, user_id: attacker.id });

      expect(error).not.toBeNull();
    });

    it("can't remove someone else from an activity", async () => {
      const host = await newUser();
      const member = await newUser();
      const attacker = await newUser();
      const activity = await createActivity(host);
      expect((await joinActivity(activity.id, member)).status).toBe(201);

      await userDb(attacker)
        .from("activity_members")
        .delete()
        .eq("activity_id", activity.id)
        .eq("user_id", member.id);

      const { data } = await adminDb
        .from("activity_members")
        .select("user_id")
        .eq("activity_id", activity.id)
        .eq("user_id", member.id);
      expect(data).toHaveLength(1);
    });

    it("doesn't let the host leave their own activity", async () => {
      const host = await newUser();
      const activity = await createActivity(host);

      await userDb(host)
        .from("activity_members")
        .delete()
        .eq("activity_id", activity.id)
        .eq("user_id", host.id);

      const { data } = await adminDb
        .from("activity_members")
        .select("user_id")
        .eq("activity_id", activity.id)
        .eq("user_id", host.id);
      expect(data).toHaveLength(1);
    });
  });

  describe("food polls", () => {
    it("can't create a poll for someone else's activity", async () => {
      const host = await newUser();
      const attacker = await newUser();
      const activity = await createActivity(host, { category: "food" });

      const { error } = await userDb(attacker)
        .from("food_polls")
        .insert({ activity_id: activity.id });

      expect(error).not.toBeNull();
    });

    it("can't add restaurants to someone else's poll", async () => {
      const { pollId } = await foodPollSetup();
      const attacker = await newUser();
      const restaurant = await newRestaurant();

      const { error } = await userDb(attacker)
        .from("poll_options")
        .insert({ poll_id: pollId, restaurant_id: restaurant.id });

      expect(error).not.toBeNull();
    });

    it("can't pick the winner of someone else's poll", async () => {
      const { pollId, restaurant } = await foodPollSetup();
      const attacker = await newUser();

      await userDb(attacker)
        .from("food_polls")
        .update({ winning_restaurant_id: restaurant.id })
        .eq("id", pollId);

      const { data } = await adminDb
        .from("food_polls")
        .select("winning_restaurant_id")
        .eq("id", pollId)
        .single();
      expect(data?.winning_restaurant_id).toBeNull();
    });

    it("can't vote as someone else", async () => {
      const { activity, optionId } = await foodPollSetup();
      const attacker = await newUser();
      const victim = await newUser();
      await joinActivity(activity.id, attacker);
      await joinActivity(activity.id, victim);

      const { error } = await userDb(attacker)
        .from("poll_votes")
        .insert({ option_id: optionId, profile_id: victim.id });

      expect(error).not.toBeNull();
    });

    it("can't vote without joining the activity", async () => {
      const { optionId } = await foodPollSetup();
      const outsider = await newUser();

      const { error } = await userDb(outsider)
        .from("poll_votes")
        .insert({ option_id: optionId, profile_id: outsider.id });

      expect(error).not.toBeNull();
    });

    it("can't vote after the poll is resolved", async () => {
      const { host, activity, pollId, optionId } = await foodPollSetup();
      const member = await newUser();
      await joinActivity(activity.id, member);
      expect((await resolvePoll(pollId, host)).status).toBe(200);

      const { error } = await userDb(member)
        .from("poll_votes")
        .insert({ option_id: optionId, profile_id: member.id });

      expect(error).not.toBeNull();
    });

    it("can't have two votes in the same poll", async () => {
      const { host, activity, pollId, optionId } = await foodPollSetup();
      const member = await newUser();
      await joinActivity(activity.id, member);
      const other = await addOption(pollId, host, (await newRestaurant()).id);
      expect(other.status).toBe(201);
      const otherOptionId = other.body.option.id as string;

      await userDb(member)
        .from("poll_votes")
        .insert({ option_id: optionId, profile_id: member.id });
      const { error } = await userDb(member)
        .from("poll_votes")
        .insert({ option_id: otherOptionId, profile_id: member.id });

      expect(error).not.toBeNull();
    });

    it("can't delete someone else's vote", async () => {
      const { activity, optionId } = await foodPollSetup();
      const voter = await newUser();
      const attacker = await newUser();
      await joinActivity(activity.id, voter);
      await joinActivity(activity.id, attacker);
      await userDb(voter)
        .from("poll_votes")
        .insert({ option_id: optionId, profile_id: voter.id });

      await userDb(attacker)
        .from("poll_votes")
        .delete()
        .eq("option_id", optionId)
        .eq("profile_id", voter.id);

      const { data } = await adminDb
        .from("poll_votes")
        .select("id")
        .eq("option_id", optionId)
        .eq("profile_id", voter.id);
      expect(data).toHaveLength(1);
    });
  });

  describe("restaurants", () => {
    it("can't be added by regular users", async () => {
      const user = await newUser();

      const { error } = await userDb(user)
        .from("restaurants")
        .insert({ name: "Fake Restaurant" });

      expect(error).not.toBeNull();
    });
  });
});
