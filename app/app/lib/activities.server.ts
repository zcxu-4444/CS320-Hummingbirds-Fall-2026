import type { SupabaseClient } from "@supabase/supabase-js";
import { ActivityAndMembers } from "~/lib/schema";

// Loads every upcoming open activity along with its members, soonest first.
export async function loadUpcomingActivities(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("activities")
    .select(
      `
      id,
      host_id,
      title,
      description,
      category,
      custom_category,
      location_name,
      start_time,
      capacity,
      is_private,
      created_at,
      status,
      activity_members(activity_id, user_id, joined_at)
    `,
    )
    .eq("status", "open")
    .gte("start_time", new Date().toISOString())
    .order("start_time", { ascending: true });

  if (error) {
    console.error("Loading activities failed:", error);
    return [];
  }

  return ActivityAndMembers.array().parse(data);
}

// True if the user is hosting or has joined the activity.
export function isMine(activity: ActivityAndMembers, userId: string) {
  return (
    activity.host_id === userId ||
    activity.activity_members.some((member) => member.user_id === userId)
  );
}
