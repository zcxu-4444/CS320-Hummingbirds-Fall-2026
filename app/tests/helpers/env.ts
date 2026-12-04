import { config } from "dotenv";

config({ path: ".env.test.local" });

function required(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing test environment variable: ${name}`);
  }

  return value;
}

export const testEnv = {
  supabaseUrl: required("TEST_SUPABASE_URL"),
  publishableKey: required("TEST_SUPABASE_PUBLISHABLE_KEY"),
  secretKey: required("TEST_SUPABASE_SECRET_KEY"),
  apiUrl: required("TEST_API_URL"),
};

if (testEnv.supabaseUrl !== "http://127.0.0.1:54321") {
  throw new Error("Integration tests must use local Supabase.");
}

if (testEnv.apiUrl !== "http://127.0.0.1:5174") {
  throw new Error("Integration tests must use the local test server.");
}