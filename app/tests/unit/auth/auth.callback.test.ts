import { loader } from "../../../app/routes/auth.callback";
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

it("requires authorization code", async () => {
  const d = setup();
  expect((await loader(args())).status).toBe(400);
  expect(d.auth.exchangeCodeForSession).not.toHaveBeenCalled();
});
it("handles exchange failure", async () => {
  const d = setup();
  d.auth.exchangeCodeForSession.mockResolvedValue({
    error: { message: "failure" },
  } as any);
  expect((await loader(args("/?code=abc"))).status).toBe(401);
});
it.each([
  null,
  { ...user, email: "x@gmail.com" },
  { ...user, email_confirmed_at: null },
  { ...user, app_metadata: {} },
  { ...user, email: undefined },
])("rejects ineligible user %#", async (u) => {
  const d = setup(u);
  expect((await loader(args("/?code=abc"))).status).toBe(403);
  expect(d.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
});
it("rejects user lookup error", async () => {
  const d = setup(user, { message: "failure" });
  expect((await loader(args("/?code=abc"))).status).toBe(403);
  expect(d.auth.signOut).toHaveBeenCalled();
});
it.each([
  user,
  { ...user, email: "x@UMASS.EDU", app_metadata: { providers: ["google"] } },
])("redirects eligible user %#", async (u) => {
  const d = setup(u);
  const r = await loader(args("/?code=abc"));
  expect(r.status).toBe(303);
  expect(r.headers.get("Location")).toBe("/");
  expect(r.headers.get("Set-Cookie")).toBe("session=test");
  expect(d.auth.exchangeCodeForSession).toHaveBeenCalledWith("abc");
});
