import { describe, it, expect, vi } from "vitest";

describe("Unit testing setup", () => {
  it("supports assertions", () => {
    expect(2 + 2).toBe(4);
  });

  it("supports mocking", () => {
    const mock = vi.fn().mockReturnValue("success");

    expect(mock()).toBe("success");
    expect(mock).toHaveBeenCalledTimes(1);
  });
});
