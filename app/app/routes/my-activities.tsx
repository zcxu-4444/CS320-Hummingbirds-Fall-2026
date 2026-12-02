import type { Route } from "./+types/my-activities";
import { MyActivities as MyActivitiesList } from "~/components/MyActivities";
import { data, useLoaderData } from "react-router";
import { requireFullProfile } from "~/auth.server";
import type { User } from "@supabase/supabase-js";
import type { ActivityAndMembers } from "~/lib/schema";
import { isMine, loadUpcomingActivities } from "~/lib/activities.server";

export async function loader({ request }: Route.LoaderArgs) {
  const { user, supabase, responseHeaders } = await requireFullProfile(request);

  // My Activities shows activities the user is hosting or has joined.
  const activities = (await loadUpcomingActivities(supabase)).filter(
    (activity) => isMine(activity, user.id),
  );

  return data({ user, activities }, { headers: responseHeaders });
}

export function meta({}: Route.MetaArgs) {
  return [
    { title: "My Activities - Activifind" },
    { name: "description", content: "" },
  ];
}

export default function MyActivities() {
  const { user, activities } = useLoaderData<{
    user: User;
    activities: ActivityAndMembers[];
  }>();
  return <MyActivitiesList user={user} activities={activities} />;
}
