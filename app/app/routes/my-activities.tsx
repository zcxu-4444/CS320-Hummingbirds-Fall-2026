import type { Route } from "./+types/my-activities";
import { MyActivities as MyActivitiesList } from "~/components/MyActivities";
import { data, useLoaderData } from "react-router";
import { requireFullProfile } from "~/auth.server";
import type { User } from "@supabase/supabase-js";
import { ActivityAndMembers } from "~/lib/schema";

export async function loader({ request }: Route.LoaderArgs) {
  const { user, supabase, responseHeaders } = await requireFullProfile(request);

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
    .eq("activity_members.user_id", user.id)
    .gte("start_time", new Date().toISOString())
    .order("start_time", { ascending: true });

  if (error) {
    console.error("Loading my activities failed:", error);
  }

  const activities =
    results?.map(({ activity_members, ...activity }) =>
      ActivityAndMembers.parse({
        ...activity,
        activity_members: activity_members.map(
          ({ id: activity_id, ...rest }) => ({ activity_id, ...rest }),
        ),
      }),
    ) ?? [];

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
