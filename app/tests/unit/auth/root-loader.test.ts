import { loader } from "../../../app/root";
vi.mock("../../../app/components/NavBar", () => ({ NavBar: () => null }));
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

it("returns user and session headers", async () => {
  setup();
  const r = await loader(args());
  expect(await r.json()).toEqual({ user });
  expect(r.headers.get("Set-Cookie")).toBe("session=test");
});
it("returns null on auth error", async () => {
  setup(user, { message: "failure" });
  expect(await (await loader(args())).json()).toEqual({ user: null });
});
it("returns null for anonymous user", async () => {
  setup(null);
  expect(await (await loader(args())).json()).toEqual({ user: null });
});
