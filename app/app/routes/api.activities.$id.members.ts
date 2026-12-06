import { getSupabaseForRequest } from "~/lib/supabase.server";
import { Uuid } from "~/lib/schema";
import type { Route } from "./+types/api.activities.$id.members";

function errorResponse(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

// GET isn't supported here
export async function loader() {
  return errorResponse(405, "METHOD_NOT_ALLOWED", "Use POST to join or DELETE to leave");
}

// POST   /api/activities/:id/members  joins the activity
// DELETE /api/activities/:id/members  leaves the activity
export async function action({ request, params }: Route.ActionArgs) {
  if (request.method !== "POST" && request.method !== "DELETE") {
    return errorResponse(405, "METHOD_NOT_ALLOWED", "Use POST to join or DELETE to leave");
  }

  const auth = await getSupabaseForRequest(request);
  if (!auth) return errorResponse(401, "NOT_AUTHENTICATED", "Missing or invalid token");

  if (!Uuid.validate(params.id)) {
    return errorResponse(400, "INVALID_INPUT", "Activity ID must be a valid UUID");
  }

  const { data: activity, error: lookupError } = await auth.supabase
    .from("activities")
    .select("id, host_id, status, start_time, capacity, is_private, activity_members(count)")
    .eq("id", params.id)
    .maybeSingle();

  if (lookupError) {
    console.error("membership lookup failed:", lookupError);
    return errorResponse(500, "SERVER_ERROR", "Something went wrong");
  }
  if (!activity) return errorResponse(404, "ACTIVITY_NOT_FOUND", "Activity not found");

  if (activity.host_id === auth.user.id) {
    return errorResponse(409, "IS_HOST", "Hosts can't join or leave their own activity");
  }

  // leave
  if (request.method === "DELETE") {
    const { data, error } = await auth.supabase
      .from("activity_members")
      .delete()
      .eq("activity_id", activity.id)
      .eq("user_id", auth.user.id)
      .select("activity_id");

    if (error) {
      console.error("leaveActivity failed:", error);
      return errorResponse(500, "SERVER_ERROR", "Something went wrong leaving the activity");
    }
    if (!data || data.length === 0) {
      return errorResponse(404, "NOT_A_MEMBER", "You haven't joined this activity");
    }
    return Response.json({ left: true });
  }

  // join
  if (activity.status !== "open" || new Date(activity.start_time) <= new Date()) {
    return errorResponse(409, "ACTIVITY_CLOSED", "This activity is no longer open");
  }
  if (activity.is_private) {
    return errorResponse(403, "PRIVATE_ACTIVITY", "This activity needs a join code");
  }
  const memberCount = activity.activity_members?.[0]?.count ?? 0;
  if (memberCount >= activity.capacity) {
    return errorResponse(409, "ACTIVITY_FULL", "This activity is full");
  }

  const { error } = await auth.supabase
    .from("activity_members")
    .insert({ activity_id: activity.id, user_id: auth.user.id });

  if (error) {
    if (
      error.code === "23505" ||
      (error.code === "P0001" && error.message === "Already joined")
    ) {
      return errorResponse(
        409,
        "ALREADY_JOINED",
        "You already joined this activity"
      );
    }

    if (
      error.code === "P0001" &&
      error.message === "Activity is full"
    ) {
      return errorResponse(
        409,
        "ACTIVITY_FULL",
        "This activity is full"
      );
    }

    if (
      error.code === "P0001" &&
      (
        error.message === "Activity has already started" ||
        error.message.startsWith("Activity is ")
      )
    ) {
      return errorResponse(
        409,
        "ACTIVITY_CLOSED",
        "This activity is no longer open"
      );
    }

    console.error("joinActivity failed:", error);
    return errorResponse(
      500,
      "SERVER_ERROR",
      "Something went wrong joining the activity"
    );
  }

  return Response.json({ joined: true }, { status: 201 });
}
