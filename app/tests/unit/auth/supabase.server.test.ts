import { getSupabaseForRequest } from "../../../app/lib/supabase.server";
import { createClient } from "@supabase/supabase-js";
import { afterEach } from "vitest";
vi.mock("@supabase/supabase-js", () => ({ createClient: vi.fn() }));
import { it, expect, vi, beforeEach } from "vitest";
import { getSupabaseServerClient } from "../../../app/supabase/server";
vi.mock("../../../app/supabase/server", () => ({
  getSupabaseServerClient: vi.fn(),
}));
const user = {
  id: "00000000-0000-4000-8000-000000000002",
  email: "student@umass.edu",
  email_confirmed_at: "2026-01-01",
  identities: [{ provider: "google" }],
  app_metadata: { provider: "google" },
};
const request = (path = "/", method = "GET") =>
  new Request("http://localhost" + path, { method });
const args = (path = "/", method = "GET"): any => ({
  request: request(path, method),
});
function setup(u: any = user, error: any = null) {
  const auth = {
    getUser: vi.fn().mockResolvedValue({ data: { user: u }, error }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    exchangeCodeForSession: vi.fn().mockResolvedValue({ error: null }),
    signInWithOAuth: vi.fn().mockResolvedValue({
      data: { url: "https://example.com/oauth" },
      error: null,
    }),
  };
  const maybeSingle = vi.fn();
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  const supabase = { auth, from };
  const responseHeaders = new Headers({ "Set-Cookie": "session=test" });
  vi.mocked(getSupabaseServerClient).mockReturnValue({
    supabase,
    responseHeaders,
  } as any);
  return { auth, supabase, responseHeaders, maybeSingle, eq };
}
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => vi.unstubAllEnvs());
it.each([true, false])("accepts eligible user, bearer=%s", async (bearer) => {
  const d = setup();
  vi.mocked(createClient).mockReturnValue(d.supabase as any);
  vi.stubEnv("SUPABASE_URL", "https://example.com");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "key");
  const r = new Request("http://localhost", {
    headers: bearer ? { Authorization: "Bearer token" } : {},
  });
  expect(await getSupabaseForRequest(r)).toEqual({
    supabase: d.supabase,
    user,
  });
  if (bearer) {
    expect(createClient).toHaveBeenCalledWith("https://example.com", "key", {
      global: { headers: { Authorization: "Bearer token" } },
      auth: { persistSession: false },
    });
    expect(d.auth.getUser).toHaveBeenCalledWith("token");
  } else expect(d.auth.getUser).toHaveBeenCalledWith();
});
it.each([true, false])(
  "rejects ineligible users, bearer=%s",
  async (bearer) => {
    for (const u of [
      null,
      { ...user, email: "x@gmail.com" },
      { ...user, email_confirmed_at: null },
      { ...user, email: undefined },
    ]) {
      const d = setup(u);
      vi.mocked(createClient).mockReturnValue(d.supabase as any);
      expect(
        await getSupabaseForRequest(
          new Request("http://localhost", {
            headers: bearer ? { Authorization: "Bearer token" } : {},
          }),
        ),
      ).toBeNull();
    }
  },
);
it.each([true, false])("rejects auth errors, bearer=%s", async (bearer) => {
  const d = setup(user, { message: "error" });
  vi.mocked(createClient).mockReturnValue(d.supabase as any);
  expect(
    await getSupabaseForRequest(
      new Request("http://localhost", {
        headers: bearer ? { Authorization: "Bearer token" } : {},
      }),
    ),
  ).toBeNull();
});
it("uses anon key fallback", async () => {
  const d = setup();
  vi.mocked(createClient).mockReturnValue(d.supabase as any);
  vi.stubEnv("SUPABASE_URL", "https://example.com");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", undefined);
  vi.stubEnv("SUPABASE_ANON_KEY", "anon");
  await getSupabaseForRequest(
    new Request("http://localhost", {
      headers: { Authorization: "Bearer token" },
    }),
  );
  expect(createClient).toHaveBeenCalledWith(
    "https://example.com",
    "anon",
    expect.anything(),
  );
});
