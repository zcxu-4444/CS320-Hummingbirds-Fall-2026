import { it, expect, vi } from "vitest";
import { useRouteLoaderData } from "react-router";
import { currentUser, isLoggedIn } from "../../../app/logic";
vi.mock("react-router", () => ({ useRouteLoaderData: vi.fn() }));
it("returns root user", () => {
  const user = { id: "student" };
  vi.mocked(useRouteLoaderData).mockReturnValue({ user });
  expect(currentUser()).toBe(user);
  expect(isLoggedIn()).toBe(true);
  expect(useRouteLoaderData).toHaveBeenCalledWith("root");
});
it.each([undefined, {}, { user: null }])("handles missing user %#", (data) => {
  vi.mocked(useRouteLoaderData).mockReturnValue(data);
  expect(currentUser()).toBeNull();
  expect(isLoggedIn()).toBe(false);
});
