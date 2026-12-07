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

import { apiRequest } from "../helpers/api";
import { userDb } from "../helpers/database";

describe("Membership integration", () => {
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

  async function join(activityId: string, user: TestUser) {
    return apiRequest(
      `/api/activities/${activityId}/members`,
      {
        method: "POST",
        token: user.token,
      }
    );
  }

  async function leave(activityId: string, user: TestUser) {
    return apiRequest(
      `/api/activities/${activityId}/members`,
      {
        method: "DELETE",
        token: user.token,
      }
    );
  }

  async function getMembers(
    activityId: string,
    user: TestUser
  ) {
    const { data, error } = await userDb(user)
      .from("activity_members")
      .select("*")
      .eq("activity_id", activityId);

    expect(error).toBeNull();

    return data ?? [];
  }

  it("allows a user to join a public activity", async () => {
    const host = await newUser();
    const member = await newUser();
    const activity = await createActivity(host);

    const response = await join(activity.id, member);

    expect(response.status).toBe(201);

    const members = await getMembers(activity.id, host);

    expect(members).toHaveLength(2);
    expect(members.map((m) => m.user_id)).toContain(member.id);
  });

  it("allows a member to leave an activity", async () => {
    const host = await newUser();
    const member = await newUser();
    const activity = await createActivity(host);

    expect((await join(activity.id, member)).status).toBe(201);

    const response = await leave(activity.id, member);

    expect(response.status).toBe(200);

    const members = await getMembers(activity.id, host);

    expect(members).toHaveLength(1);
    expect(members[0].user_id).toBe(host.id);
  });

  it("updates membership information in activity details", async () => {
    const host = await newUser();
    const member = await newUser();
    const activity = await createActivity(host);

    expect((await join(activity.id, member)).status).toBe(201);

    const response = await apiRequest(
      `/api/activities/${activity.id}`,
      { token: member.token }
    );

    expect(response.status).toBe(200);
    expect(response.body.activity.member_count).toBe(2);
    expect(response.body.activity.is_joined).toBe(true);
    expect(response.body.activity.is_host).toBe(false);

    expect((await leave(activity.id, member)).status).toBe(200);

    const updated = await apiRequest(
      `/api/activities/${activity.id}`,
      { token: member.token }
    );

    expect(updated.status).toBe(200);
    expect(updated.body.activity.member_count).toBe(1);
    expect(updated.body.activity.is_joined).toBe(false);
  });

  it("prevents duplicate membership", async () => {
    const host = await newUser();
    const member = await newUser();
    const activity = await createActivity(host);

    expect((await join(activity.id, member)).status).toBe(201);

    const response = await join(activity.id, member);

    const members = await getMembers(activity.id, host);

    expect(members).toHaveLength(2);
    expect(
    members.filter((m) => m.user_id === member.id)
    ).toHaveLength(1);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("ALREADY_JOINED");
  });

  it("prevents users from joining full activities", async () => {
    const host = await newUser();
    const first = await newUser();
    const second = await newUser();

    const activity = await createActivity(host, {
      capacity: 2,
    });

    expect((await join(activity.id, first)).status).toBe(201);

    const response = await join(activity.id, second);

    expect(response.status).toBe(409);

    const members = await getMembers(activity.id, host);

    expect(members).toHaveLength(2);
    expect(members.map((m) => m.user_id)).not.toContain(second.id);
  });

  it("prevents users from joining cancelled activities", async () => {
    const host = await newUser();
    const member = await newUser();
    const activity = await createActivity(host);

    const cancellation = await apiRequest(
      `/api/activities/${activity.id}/cancel`,
      {
        method: "POST",
        token: host.token,
      }
    );

    expect(cancellation.status).toBe(200);

    const response = await join(activity.id, member);

    expect(response.status).toBe(409);

    const members = await getMembers(activity.id, host);

    expect(members).toHaveLength(1);
  });

  it("prevents hosts from joining their own activity again", async () => {
    const host = await newUser();
    const activity = await createActivity(host);

    const response = await join(activity.id, host);

    expect(response.status).toBe(409);

    const members = await getMembers(activity.id, host);

    expect(members).toHaveLength(1);
  });

  it("prevents hosts from leaving their own activity", async () => {
    const host = await newUser();
    const activity = await createActivity(host);

    const response = await leave(activity.id, host);

    expect(response.status).toBe(409);

    const members = await getMembers(activity.id, host);

    expect(members).toHaveLength(1);
    expect(members[0].user_id).toBe(host.id);
  });

  it("prevents unauthorized joining of private activities", async () => {
    const host = await newUser();
    const member = await newUser();

    const activity = await createActivity(host, {
      is_private: true,
    });

    const response = await join(activity.id, member);

    expect([403, 404]).toContain(response.status);

    const members = await getMembers(activity.id, host);

    expect(members).toHaveLength(1);
  });

  it("prevents overbooking during concurrent join requests", async () => {
    const host = await newUser();
    const first = await newUser();
    const second = await newUser();

    const activity = await createActivity(host, {
      capacity: 2,
    });

    const responses = await Promise.all([
      join(activity.id, first),
      join(activity.id, second),
    ]);

    const successful = responses.filter(
      (response) => response.status === 201
    );

    expect(successful).toHaveLength(1);

    const rejected = responses.filter(
    (response) => response.status !== 201
    );

    expect(rejected).toHaveLength(1);
    expect(rejected[0].status).toBe(409);
    expect(rejected[0].body.error.code).toBe("ACTIVITY_FULL");

    const members = await getMembers(activity.id, host);

    expect(members).toHaveLength(2);
    expect(
      members.filter((m) => m.user_id !== host.id)
    ).toHaveLength(1);
  });
});