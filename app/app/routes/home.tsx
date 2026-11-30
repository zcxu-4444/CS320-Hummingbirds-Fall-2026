import type { Route } from "./+types/home";
import { Discover } from "../discover/discover";
import { Welcome } from "../welcome/welcome";
import { getSupabaseServerClient } from "~/supabase/server";
import { requireFullProfile } from "~/auth.server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { ActivityAndMembers } from "~/lib/schema";
import { data } from "react-router";

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, responseHeaders } = getSupabaseServerClient(request);

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error && !isAuthSessionMissingError(error)) {
    console.error("Error fetching user:", error.message);
  }

  if (user) {
    const { user, supabase, responseHeaders } =
      await requireFullProfile(request);

    const { data: results, error } = await supabase
      .from("activities")
      .select(
        `
      id,
      host_id,
      title,
      description,
      category,
      location_name,
      start_time,
      capacity,
      is_private,
      created_at,
      status,
      activity_members(id:activity_id, user_id, joined_at)
    `,
      )
      .gte("start_time", new Date().toISOString())
      .order("start_time", { ascending: true });

    if (error) {
      console.error("Loading my activities failed:", error);
    }

    const activities =
      results
        ?.map(({ activity_members, ...activity }) =>
          ActivityAndMembers.parse({
            ...activity,
            activity_members: activity_members.map(
              ({ id: activity_id, ...rest }) => ({ activity_id, ...rest }),
            ),
          }),
        )
        .filter(
          ({ activity_members }) =>
            !activity_members.some((m) => m.user_id === user.id),
        ) ?? [];

    return data({ user, activities }, { headers: responseHeaders });
  }

  return data({ user }, { headers: responseHeaders });
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return loaderData.user ? (
    <Discover activities={loaderData.activities} />
  ) : (
    <Welcome />
  );
}
