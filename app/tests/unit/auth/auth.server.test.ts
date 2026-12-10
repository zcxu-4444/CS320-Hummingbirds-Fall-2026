import { requireAuth, requireFullProfile } from "../../../app/auth.server";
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

it("accepts confirmed Google user and disables caching", async () => {
  const d = setup();
  const r = await requireAuth(request());
  expect(r.user).toEqual(user);
  expect(r.responseHeaders.get("Cache-Control")).toBe("private, no-store");
  expect(d.auth.signOut).not.toHaveBeenCalled();
});
it.each([
  null,
  { ...user, email: "x@gmail.com" },
  { ...user, email_confirmed_at: null },
  { ...user, identities: [] },
  { ...user, identities: undefined },
  { ...user, email: undefined },
])("rejects ineligible user %#", async (u) => {
  const d = setup(u);
  await expect(requireAuth(request())).rejects.toMatchObject({ status: 302 });
  if (u) expect(d.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
});
it("rejects auth error", async () => {
  setup(user, { message: "error" });
  await expect(requireAuth(request())).rejects.toMatchObject({ status: 302 });
});
it("accepts uppercase domain", async () => {
  setup({ ...user, email: "x@UMASS.EDU" });
  expect(await requireAuth(request())).toBeDefined();
});
it("returns parsed profile", async () => {
  const d = setup();
  d.maybeSingle.mockResolvedValue({
    data: {
      id: user.id,
      email: user.email,
      full_name: " Student ",
      bio: "",
      interests: ["study", "study"],
      created_at: "2026-01-01",
    },
    error: null,
  });
  const r = await requireFullProfile(request());
  expect(r.profile).toMatchObject({
    full_name: "Student",
    interests: ["study"],
    created_at: new Date("2026-01-01"),
  });
  expect(d.eq).toHaveBeenCalledWith("id", user.id);
});
it("redirects missing profile", async () => {
  const d = setup();
  d.maybeSingle.mockResolvedValue({ data: null, error: null });
  try {
    await requireFullProfile(request());
    throw new Error("expected redirect");
  } catch (e) {
    expect(e).toBeInstanceOf(Response);
    expect((e as Response).headers.get("Location")).toBe("/signup");
  }
});
it("handles profile lookup error", async () => {
  const d = setup();
  d.maybeSingle.mockResolvedValue({ error: { message: "failure" } });
  await expect(requireFullProfile(request())).rejects.toMatchObject({
    init: { status: 500 },
    data: { error: { code: "SERVER_ERROR" } },
  });
});
it("rejects malformed profile", async () => {
  const d = setup();
  d.maybeSingle.mockResolvedValue({ data: { id: "bad" }, error: null });
  await expect(requireFullProfile(request())).rejects.toThrow();
});
