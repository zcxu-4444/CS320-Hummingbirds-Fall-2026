import { describe, it, expect } from "vitest";
import {
  createTestUser,
  deleteTestUser,
} from "../helpers/auth";
import { apiRequest } from "../helpers/api";

describe("Integration testing infrastructure", () => {
  it("creates and authenticates a local test user", async () => {
    const user = await createTestUser();

    try {
      expect(user.id).toBeTruthy();
      expect(user.email).toMatch(/@umass\.edu$/);
      expect(user.token).toBeTruthy();
    } finally {
      await deleteTestUser(user.id);
    }
  });

  it("rejects unauthenticated API requests", async () => {
    const response = await apiRequest("/api/activities");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("NOT_AUTHENTICATED");
  });

  it("accepts authenticated API requests", async () => {
    const user = await createTestUser();

    try {
      const response = await apiRequest("/api/activities", {
        token: user.token,
      });

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.activities)).toBe(true);
    } finally {
      await deleteTestUser(user.id);
    }
  });
});