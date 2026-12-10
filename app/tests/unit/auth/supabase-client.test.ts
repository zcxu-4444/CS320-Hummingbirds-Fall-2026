import { it, expect, vi } from "vitest";
import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseBrowserClient } from "../../../app/supabase/client";
vi.mock("@supabase/ssr", () => ({ createBrowserClient: vi.fn() }));
it("forwards credentials and returns client", () => {
  const client = {} as any;
  vi.mocked(createBrowserClient).mockReturnValue(client);
  expect(getSupabaseBrowserClient("https://example.com", "key")).toBe(client);
  expect(createBrowserClient).toHaveBeenCalledWith(
    "https://example.com",
    "key",
  );
});
