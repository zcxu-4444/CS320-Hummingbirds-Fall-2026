import { spawn, type ChildProcess } from "node:child_process";
import { testEnv } from "./helpers/env";

let server: ChildProcess | undefined;

export async function setup() {
  const existingServer = await fetch(
    `${testEnv.apiUrl}/api/activities`
  ).catch(() => null);

  if (existingServer) {
    throw new Error(
      "Port 5174 is already occupied. Stop the existing server."
    );
  }

  server = spawn(
    process.platform === "win32" ? "npm.cmd" : "npm",
    [
      "run",
      "dev",
      "--",
      "--host",
      "127.0.0.1",
      "--port",
      "5174",
      "--strictPort",
    ],
    {
      shell: process.platform === "win32",
      stdio: "inherit",
      env: {
        ...process.env,
        SUPABASE_URL: testEnv.supabaseUrl,
        SUPABASE_PUBLISHABLE_KEY: testEnv.publishableKey,
        SUPABASE_ANON_KEY: testEnv.publishableKey,
      },
    }
  );

  try {
    for (let attempt = 0; attempt < 60; attempt++) {
      if (server.exitCode !== null) {
        throw new Error("Application server exited unexpectedly.");
      }

      try {
        const response = await fetch(
          `${testEnv.apiUrl}/api/activities`,
          { signal: AbortSignal.timeout(2000) }
        );

        if (response.status === 401) {
          console.log("Integration test server is ready.");
          return;
        }
      } catch {
        // Server is still starting.
      }

      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    throw new Error("Application server failed to start.");
  } catch (error) {
    await teardown();
    throw error;
  }
}

export async function teardown() {
  if (!server?.pid) return;

  if (process.platform === "win32") {
    await new Promise<void>((resolve) => {
      const cleanup = spawn(
        "taskkill",
        ["/PID", String(server!.pid), "/T", "/F"],
        { stdio: "ignore" }
      );

      cleanup.once("close", () => resolve());
      cleanup.once("error", () => resolve());
    });
  } else {
    server.kill("SIGTERM");
  }
}