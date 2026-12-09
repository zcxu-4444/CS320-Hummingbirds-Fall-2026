import type { SupabaseClient } from "@supabase/supabase-js";
import { ActivityAndMembers } from "~/lib/schema";

// The columns every activity list loads, including the members.
const ACTIVITY_COLUMNS = `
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
    `;

// How far back My activities shows past activities.
const PAST_DAYS = 30;

// Loads every upcoming open activity along with its members, soonest first.
export async function loadUpcomingActivities(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("activities")
    .select(ACTIVITY_COLUMNS)
    .eq("status", "open")
    .gte("start_time", new Date().toISOString())
    .order("start_time", { ascending: true });

  if (error) {
    console.error("Loading activities failed:", error);
    return [];
  }

  return ActivityAndMembers.array().parse(data);
}

// Loads open activities that already started in the last 30 days, most
// recent first, so people can still look back at what they went to.
// Row level security only returns ones the user is allowed to see.
export async function loadRecentPastActivities(supabase: SupabaseClient) {
  const now = new Date();
  const since = new Date(now.getTime() - PAST_DAYS * 24 * 60 * 60 * 1000);
  const { data, error } = await supabase
    .from("activities")
    .select(ACTIVITY_COLUMNS)
    .eq("status", "open")
    .lt("start_time", now.toISOString())
    .gte("start_time", since.toISOString())
    .order("start_time", { ascending: false });

  if (error) {
    console.error("Loading past activities failed:", error);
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
