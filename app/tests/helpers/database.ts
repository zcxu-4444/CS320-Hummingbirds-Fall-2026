import { createClient } from "@supabase/supabase-js";
import { testEnv } from "./env";
import type { TestUser } from "./auth";

export const adminDb = createClient(
  testEnv.supabaseUrl,
  testEnv.secretKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

export function userDb(user: TestUser) {
  return createClient(
    testEnv.supabaseUrl,
    testEnv.publishableKey,
    {
      global: {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      },
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}