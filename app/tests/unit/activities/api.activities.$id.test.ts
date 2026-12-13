import { action, loader } from "../../../app/routes/api.activities.$id";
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

describe("details", () => {
  it("requires auth", async () => {
    auth.mockResolvedValue(null);
    await check(await loader(args()), 401, "NOT_AUTHENTICATED");
  });
  it("validates ID", async () => {
    setup();
    await check(
      await loader(args("GET", undefined, "bad")),
      400,
      "INVALID_INPUT",
    );
  });
  it.each([
    ["42501", 403, "ACCESS_DENIED"],
    ["XX", 500, "SERVER_ERROR"],
  ] as const)("maps error %s", async (code, status, result) => {
    setup({ error: { code } });
    await check(await loader(args()), status, result);
  });
  it("handles missing row", async () => {
    setup({ data: null });
    await check(await loader(args()), 404, "ACTIVITY_NOT_FOUND");
  });
  it("maps membership flags", async () => {
    setup({
      data: {
        ...activity,
        capacity: 1,
        host: [{ full_name: "Host" }],
        activity_members: [{ user_id: USER }],
      },
    });
    expect((await check(await loader(args()), 200)).activity).toMatchObject({
      is_host: true,
      is_joined: true,
      is_full: true,
      member_count: 1,
      host_name: "Host",
    });
  });
  it("defaults missing relations", async () => {
    setup({ data: { ...activity, host_id: OTHER } });
    expect((await check(await loader(args()), 200)).activity).toMatchObject({
      is_host: false,
      is_joined: false,
      is_full: false,
      member_count: 0,
      host_name: null,
    });
  });
});
describe("edit", () => {
  const patch = (body: unknown = {}, id = ID) => args("PATCH", body, id);
  it("rejects method", async () => {
    await check(await action(args("POST")), 405, "METHOD_NOT_ALLOWED");
  });
  it("requires auth", async () => {
    auth.mockResolvedValue(null);
    await check(await action(patch()), 401, "NOT_AUTHENTICATED");
  });
  it("rejects invalid ID", async () => {
    setup();
    await check(await action(patch({}, "bad")), 400, "INVALID_INPUT");
  });
  it("rejects invalid JSON", async () => {
    setup();
    await check(
      await action({
        request: new Request("http://localhost", {
          method: "PATCH",
          body: "{",
        }),
        params: { id: ID },
      } as any),
      400,
      "INVALID_INPUT",
    );
  });
  it.each([
    { capacity: 0 },
    { is_private: true },
    { start_time: NOW },
    { title: "" },
  ])("rejects invalid update %#", async (body) => {
    setup();
    await check(await action(patch(body)), 400, "INVALID_INPUT");
  });
  it.each([
    [{ error: { message: "failure" } }, 500, "SERVER_ERROR"],
    [{ data: null }, 404, "ACTIVITY_NOT_FOUND"],
    [{ data: { ...activity, host_id: OTHER } }, 403, "ACCESS_DENIED"],
    [{ data: { ...activity, status: "cancelled" } }, 409, "ACTIVITY_CLOSED"],
    [{ data: { ...activity, start_time: NOW } }, 409, "ACTIVITY_CLOSED"],
  ] as const)("rejects lookup %#", async (row, status, code) => {
    setup(row);
    await check(await action(patch({ title: "New" })), status, code);
  });
  it("empty update is no-op", async () => {
    const d = setup({ data: activity });
    expect((await check(await action(patch()), 200)).activity).toEqual(
      activity,
    );
    expect(d.supabase.from).toHaveBeenCalledTimes(1);
  });
  it("requires custom category", async () => {
    setup({ data: activity });
    await check(
      await action(patch({ category: "other" })),
      400,
      "INVALID_INPUT",
    );
  });
  it.each([
    [{ category: "other", custom_category: " Chess " }, "Chess"],
    [{ category: "study" }, null],
    [{ custom_category: " Chess " }, "Chess"],
  ] as const)("normalizes category %#", async (body, value) => {
    const d = setup(
      { data: { ...activity, category: "other", custom_category: "Old" } },
      { data: activity },
    );
    await check(await action(patch(body)), 200);
    expect(d.queries[1].update).toHaveBeenCalledWith(
      expect.objectContaining({ custom_category: value }),
    );
  });
  it.each([
    [{ count: null }, 500, "SERVER_ERROR"],
    [{ error: { message: "failure" } }, 500, "SERVER_ERROR"],
    [{ count: 4 }, 400, "INVALID_INPUT"],
  ] as const)("checks capacity %#", async (row, status, code) => {
    setup({ data: activity }, row);
    await check(await action(patch({ capacity: 3 })), status, code);
  });
  it("allows capacity equal to membership", async () => {
    const d = setup({ data: activity }, { count: 3 }, { data: activity });
    await check(await action(patch({ capacity: 3 })), 200);
    expect(d.queries[2].update).toHaveBeenCalledWith({ capacity: 3 });
    expect(d.queries[2].eq).toHaveBeenCalledWith("host_id", USER);
    expect(d.queries[2].gt).toHaveBeenCalledWith("start_time", NOW);
  });
  it.each([
    [{ error: { code: "42501" } }, 403, "ACCESS_DENIED"],
    [{ error: { code: "XX" } }, 500, "SERVER_ERROR"],
    [{ data: null }, 409, "ACTIVITY_CLOSED"],
  ] as const)("handles update failure %#", async (row, status, code) => {
    setup({ data: activity }, row);
    await check(await action(patch({ title: "New" })), status, code);
  });
});
