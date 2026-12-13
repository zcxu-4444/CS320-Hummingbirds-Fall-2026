import { action } from "../../../app/routes/api.activities.$id.cancel";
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

it("rejects method", async () => {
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
  [{ data: { ...activity, host_id: OTHER } }, 403, "ACCESS_DENIED"],
  [{ data: { ...activity, status: "cancelled" } }, 409, "ACTIVITY_CLOSED"],
  [{ data: { ...activity, start_time: NOW } }, 409, "ACTIVITY_CLOSED"],
] as const)("rejects lookup %#", async (row, status, code) => {
  setup(row);
  await check(await action(args("POST")), status, code);
});
it("soft cancels", async () => {
  const d = setup(
    { data: activity },
    { data: { ...activity, status: "cancelled" } },
  );
  expect((await check(await action(args("POST")), 200)).activity.status).toBe(
    "cancelled",
  );
  expect(d.queries[1].update).toHaveBeenCalledWith({ status: "cancelled" });
  expect(d.queries[1].eq).toHaveBeenCalledWith("host_id", USER);
  expect(d.queries[1].gt).toHaveBeenCalledWith("start_time", NOW);
});
it.each([
  [{ error: { code: "42501" } }, 403, "ACCESS_DENIED"],
  [{ error: { code: "XX" } }, 500, "SERVER_ERROR"],
  [{ data: null }, 409, "ACTIVITY_CLOSED"],
] as const)("handles write failure %#", async (row, status, code) => {
  setup({ data: activity }, row);
  await check(await action(args("POST")), status, code);
});
