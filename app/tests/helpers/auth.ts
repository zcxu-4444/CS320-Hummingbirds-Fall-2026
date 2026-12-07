import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { testEnv } from "./env";

const admin = createClient(
  testEnv.supabaseUrl,
  testEnv.secretKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

export interface TestUser {
  id: string;
  email: string;
  token: string;
}

export async function createTestUser(
  domain = "umass.edu"
): Promise<TestUser> {
  const email = `test-${randomUUID()}@${domain}`;
  const password = `Test-${randomUUID()}!`;

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (error || !data.user) {
    throw new Error(
      `Failed to create test user: ${error?.message}`
    );
  }

  const client = createClient(
    testEnv.supabaseUrl,
    testEnv.publishableKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );

  const { data: session, error: loginError } =
    await client.auth.signInWithPassword({
      email,
      password,
    });

  if (loginError || !session.session) {
    await deleteTestUser(data.user.id);

    throw new Error(
      `Test login failed: ${loginError?.message}`
    );
  }

  return {
    id: data.user.id,
    email,
    token: session.session.access_token,
  };
}

export async function deleteTestUser(id: string) {
  const { error } = await admin.auth.admin.deleteUser(id);

  if (error) {
    throw new Error(
      `Failed to delete test user: ${error.message}`
    );
  }
}