import type { Route } from "./+types/my-activities";
import { MyActivities as MyActivitiesList } from "~/components/MyActivities";
import { data, useLoaderData } from "react-router";
import { requireFullProfile } from "~/auth.server";
import type { User } from "@supabase/supabase-js";
import type { ActivityAndMembers } from "~/lib/schema";
import {
  isMine,
  loadRecentPastActivities,
  loadUpcomingActivities,
} from "~/lib/activities.server";

export async function loader({ request }: Route.LoaderArgs) {
  const { user, supabase, responseHeaders } = await requireFullProfile(request);

  // My Activities shows activities the user is hosting or has joined:
  // upcoming ones, and ones that already started in the last 30 days.
  const [upcoming, past] = await Promise.all([
    loadUpcomingActivities(supabase),
    loadRecentPastActivities(supabase),
  ]);
  const activities = upcoming.filter((activity) => isMine(activity, user.id));
  const pastActivities = past.filter((activity) => isMine(activity, user.id));

  return data(
    { user, activities, pastActivities },
    { headers: responseHeaders },
  );
}

export function meta({}: Route.MetaArgs) {
  return [
    { title: "My Activities - Activifind" },
    { name: "description", content: "" },
  ];
}

export default function MyActivities() {
  const { user, activities, pastActivities } = useLoaderData<{
    user: User;
    activities: ActivityAndMembers[];
    pastActivities: ActivityAndMembers[];
  }>();
  return (
    <MyActivitiesList
      user={user}
      activities={activities}
      pastActivities={pastActivities}
    />
  );
}
