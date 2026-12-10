import { it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  createServerClient,
  parseCookieHeader,
  serializeCookieHeader,
} from "@supabase/ssr";
import { getSupabaseServerClient } from "../../../app/supabase/server";
vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(),
  parseCookieHeader: vi.fn(),
  serializeCookieHeader: vi.fn(),
}));
beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "https://example.com");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "key");
});
afterEach(() => vi.unstubAllEnvs());
it.each(["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"])("requires %s", (key) => {
  vi.stubEnv(key, undefined);
  expect(() =>
    getSupabaseServerClient(new Request("http://localhost")),
  ).toThrow("Missing Supabase environment variables");
});
it.each(["session=abc", ""])(
  "reads cookies and forwards response headers %#",
  (cookie) => {
    const client = {} as any;
    vi.mocked(createServerClient).mockReturnValue(client);
    vi.mocked(parseCookieHeader).mockReturnValue([
      { name: "session", value: "abc" },
    ]);
    vi.mocked(serializeCookieHeader).mockReturnValue("session=new; Path=/");
    const r = getSupabaseServerClient(
      new Request("http://localhost", {
        headers: cookie ? { Cookie: cookie } : {},
      }),
    );
    expect(r.supabase).toBe(client);
    expect(createServerClient).toHaveBeenCalledWith(
      "https://example.com",
      "key",
      expect.anything(),
    );
    const options = vi.mocked(createServerClient).mock.calls[0][2] as any;
    expect(options.cookies.getAll()).toEqual([
      { name: "session", value: "abc" },
    ]);
    expect(parseCookieHeader).toHaveBeenCalledWith(cookie);
    options.cookies.setAll(
      [{ name: "session", value: "new", options: { path: "/" } }],
      { "Cache-Control": "no-store" },
    );
    expect(r.responseHeaders.get("Set-Cookie")).toBe("session=new; Path=/");
    expect(r.responseHeaders.get("Cache-Control")).toBe("no-store");
  },
);
