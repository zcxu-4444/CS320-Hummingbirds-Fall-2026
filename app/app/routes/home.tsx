import type { Route } from "./+types/home";
import { Discover } from "../discover/discover";
import { Welcome } from "../welcome/welcome";
import { getSupabaseServerClient } from "~/supabase/server";
import { requireFullProfile } from "~/auth.server";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { isMine, loadUpcomingActivities } from "~/lib/activities.server";
import { data } from "react-router";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Activifind" },
    {
      name: "description",
      content:
        "Welcome to Activifind, an app for creating and finding spontaneous activities.",
    },
  ];
}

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

    // Discover shows public activities the user isn't already hosting or in.
    const activities = (await loadUpcomingActivities(supabase)).filter(
      (activity) => !activity.is_private && !isMine(activity, user.id),
    );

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
