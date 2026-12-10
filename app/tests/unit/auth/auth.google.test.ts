import { action } from "../../../app/routes/auth.google";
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

it("starts Google OAuth", async () => {
  const d = setup();
  const r = await action(args("/auth/google", "POST"));
  expect(d.auth.signInWithOAuth).toHaveBeenCalledWith({
    provider: "google",
    options: {
      redirectTo: "http://localhost/auth/callback",
      queryParams: { hd: "umass.edu", prompt: "select_account" },
    },
  });
  expect(r.status).toBe(303);
  expect(r.headers.get("Location")).toBe("https://example.com/oauth");
  expect(r.headers.get("Set-Cookie")).toBe("session=test");
});
it.each([
  { data: { url: null }, error: null },
  { data: { url: null }, error: { message: "failure" } },
])("handles OAuth failure %#", async (result) => {
  const d = setup();
  d.auth.signInWithOAuth.mockResolvedValue(result as any);
  expect((await action(args("/auth/google", "POST"))).status).toBe(500);
});
