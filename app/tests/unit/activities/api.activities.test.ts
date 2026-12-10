import { action, loader } from "../../../app/routes/api.activities";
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

describe("list", () => {
  it.each(["0", "101", "1.5", "abc", ""])("rejects limit %s", async (limit) => {
    await check(
      await loader(args("GET", undefined, ID, "?limit=" + limit)),
      400,
      "INVALID_INPUT",
    );
    expect(auth).not.toHaveBeenCalled();
  });
  it("requires auth", async () => {
    auth.mockResolvedValue(null);
    await check(await loader(args()), 401, "NOT_AUTHENTICATED");
  });
  it("filters and maps results", async () => {
    const d = setup({
      data: [
        {
          ...activity,
          host: [{ full_name: "Host" }],
          activity_members: [{ count: 2 }],
        },
      ],
    });
    const b = await check(
      await loader(
        args("GET", undefined, ID, "?category=study&search=Movie%25&limit=5"),
      ),
      200,
    );
    const q = d.queries[0];
    expect(q.eq).toHaveBeenCalledWith("is_private", false);
    expect(q.eq).toHaveBeenCalledWith("status", "open");
    expect(q.eq).toHaveBeenCalledWith("category", "study");
    expect(q.gte).toHaveBeenCalledWith("start_time", NOW);
    expect(q.order).toHaveBeenCalledWith("start_time", { ascending: true });
    expect(q.limit).toHaveBeenCalledWith(5);
    expect(q.or).toHaveBeenCalledWith(
      "title.ilike.%Movie%,custom_category.ilike.%Movie%",
    );
    expect(b.activities[0]).toMatchObject({
      host_name: "Host",
      member_count: 2,
    });
  });
  it("defaults missing relations", async () => {
    const d = setup({ data: [activity] });
    const b = await check(await loader(args()), 200);
    expect(b.activities[0]).toMatchObject({ host_name: null, member_count: 0 });
    expect(d.queries[0].limit).toHaveBeenCalledWith(20);
  });
  it("ignores empty sanitized search", async () => {
    const d = setup({ data: null });
    expect(
      (
        await check(
          await loader(args("GET", undefined, ID, "?search=%25")),
          200,
        )
      ).activities,
    ).toEqual([]);
    expect(d.queries[0].or).not.toHaveBeenCalled();
  });
  it("handles DB error", async () => {
    setup({ error: { message: "failure" } });
    await check(await loader(args()), 500, "SERVER_ERROR");
  });
});
describe("create", () => {
  it("rejects wrong method", async () => {
    await check(await action(args("PUT")), 405, "METHOD_NOT_ALLOWED");
  });
  it("requires auth", async () => {
    auth.mockResolvedValue(null);
    await check(await action(args("POST", activity)), 401, "NOT_AUTHENTICATED");
  });
  it("rejects malformed JSON", async () => {
    setup();
    await check(
      await action({
        request: new Request("http://localhost", { method: "POST", body: "{" }),
      } as any),
      400,
      "INVALID_INPUT",
    );
  });
  it.each([
    {},
    { ...activity, start_time: NOW },
    { ...activity, category: "other" },
    { ...activity, capacity: -1 },
  ])("rejects invalid body %#", async (body) => {
    setup();
    await check(await action(args("POST", body)), 400, "INVALID_INPUT");
  });
  it.each([
    ["other", " Chess ", "Chess"],
    ["study", "Chess", null],
  ])("normalizes category %s", async (category, custom_category, value) => {
    const d = setup({
      data: { ...activity, category, custom_category: value },
    });
    await check(
      await action(
        args("POST", {
          ...activity,
          host_id: OTHER,
          category,
          custom_category,
        }),
      ),
      201,
    );
    expect(d.queries[0].insert).toHaveBeenCalledWith(
      expect.objectContaining({
        host_id: USER,
        custom_category: value,
        start_time: new Date(FUTURE),
      }),
    );
  });
  it.each([
    ["P0001", "Activity has already started", 400, "INVALID_INPUT"],
    ["42501", "denied", 403, "ACCESS_DENIED"],
    ["23503", "missing", 409, "PROFILE_NOT_FOUND"],
    ["XX", "failure", 500, "SERVER_ERROR"],
  ] as const)("maps DB error %s", async (code, message, status, result) => {
    setup({ error: { code, message } });
    await check(await action(args("POST", activity)), status, result);
  });
});
