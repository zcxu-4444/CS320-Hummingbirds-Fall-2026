import { describe, it, expect } from "vitest";
import {
  createTestUser,
  deleteTestUser,
} from "../helpers/auth";
import { apiRequest } from "../helpers/api";

describe("Authentication integration", () => {
  it("rejects requests without a token", async () => {
    const response = await apiRequest("/api/activities");

    expect(response.status).toBe(401);
  });

  it("rejects invalid authentication tokens", async () => {
    const response = await apiRequest("/api/activities", {
      token: "invalid-token",
    });

    expect(response.status).toBe(401);
  });

  it("rejects authenticated non-UMass users", async () => {
    const user = await createTestUser("example.com");

    try {
      const response = await apiRequest("/api/activities", {
        token: user.token,
      });

      expect(response.status).toBe(401);
    } finally {
      await deleteTestUser(user.id);
    }
  });

  it("accepts authenticated UMass users", async () => {
    const user = await createTestUser();

    try {
      const response = await apiRequest("/api/activities", {
        token: user.token,
      });

      expect(response.status).toBe(200);
    } finally {
      await deleteTestUser(user.id);
    }
  });
});