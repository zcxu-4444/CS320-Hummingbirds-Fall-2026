import { action, loader } from "../../../app/routes/api.activities.$id.members";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getSupabaseForRequest } from "~/lib/supabase.server";
import {
  db,
  args,
  check,
  activity,
  ID,
  USER,
  OTHER,
  NOW,
  FUTURE,
} from "./helpers";
vi.mock("~/lib/supabase.server", () => ({ getSupabaseForRequest: vi.fn() }));
const auth = vi.mocked(getSupabaseForRequest);
function setup(...results: any[]) {
  const d = db(...results);
  auth.mockResolvedValue(d as any);
  return d;
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(NOW));
  auth.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.useRealTimers());

const row = { ...activity, host_id: OTHER, activity_members: [{ count: 1 }] };
it("rejects GET and PATCH", async () => {
  await check(await loader(), 405, "METHOD_NOT_ALLOWED");
  await check(await action(args("PATCH")), 405, "METHOD_NOT_ALLOWED");
});
it("requires auth", async () => {
  auth.mockResolvedValue(null);
  await check(await action(args("POST")), 401, "NOT_AUTHENTICATED");
});
it("validates ID", async () => {
  setup();
  await check(
    await action(args("POST", undefined, "bad")),
    400,
    "INVALID_INPUT",
  );
});
it.each([
  [{ error: { message: "failure" } }, 500, "SERVER_ERROR"],
  [{ data: null }, 404, "ACTIVITY_NOT_FOUND"],
  [{ data: activity }, 409, "IS_HOST"],
  [{ data: { ...row, status: "cancelled" } }, 409, "ACTIVITY_CLOSED"],
  [{ data: { ...row, start_time: NOW } }, 409, "ACTIVITY_CLOSED"],
  [{ data: { ...row, is_private: true } }, 403, "PRIVATE_ACTIVITY"],
  [{ data: { ...row, capacity: 1 } }, 409, "ACTIVITY_FULL"],
] as const)("rejects join %#", async (result, status, code) => {
  setup(result);
  await check(await action(args("POST")), status, code);
});
it.each([row, { ...row, activity_members: null }])("joins %#", async (data) => {
  const d = setup({ data }, { error: null });
  expect(await check(await action(args("POST")), 201)).toEqual({
    joined: true,
  });
  expect(d.queries[1].insert).toHaveBeenCalledWith({
    activity_id: ID,
    user_id: USER,
  });
});
it.each([
  ["23505", "duplicate", 409, "ALREADY_JOINED"],
  ["P0001", "Already joined", 409, "ALREADY_JOINED"],
  ["P0001", "Activity is full", 409, "ACTIVITY_FULL"],
  ["P0001", "Activity has already started", 409, "ACTIVITY_CLOSED"],
  ["P0001", "Activity is cancelled", 409, "ACTIVITY_CLOSED"],
  ["XX", "failure", 500, "SERVER_ERROR"],
] as const)("maps insert error %#", async (code, message, status, result) => {
  setup({ data: row }, { error: { code, message } });
  await check(await action(args("POST")), status, result);
});
it("leaves", async () => {
  const d = setup({ data: row }, { data: [{ activity_id: ID }] });
  expect(await check(await action(args("DELETE")), 200)).toEqual({
    left: true,
  });
  expect(d.queries[1].eq).toHaveBeenCalledWith("user_id", USER);
});
it.each([
  [{ data: [] }, 404, "NOT_A_MEMBER"],
  [{ data: null }, 404, "NOT_A_MEMBER"],
  [{ error: { message: "failure" } }, 500, "SERVER_ERROR"],
] as const)("handles leave failure %#", async (result, status, code) => {
  setup({ data: row }, result);
  await check(await action(args("DELETE")), status, code);
});
