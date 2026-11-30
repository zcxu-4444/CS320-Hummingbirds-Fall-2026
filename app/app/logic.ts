import type { User } from "@supabase/supabase-js";
import { useRouteLoaderData } from "react-router";
import { Activity, type Uuid } from "~/lib/schema";

export function isLoggedIn(): boolean {
  return currentUser() !== null;
}

export function currentUser(): User | null {
  const data = useRouteLoaderData<{ user: User | null }>("root");
  return data?.user ?? null;
}
