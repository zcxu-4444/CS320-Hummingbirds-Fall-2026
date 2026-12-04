import { Stack, Typography } from "@mui/material";
import type { User } from "@supabase/supabase-js";
import ActivityCard from "~/components/ActivityCard";
import type { ActivityAndMembers } from "~/lib/schema";

export function MyActivities({
  user,
  activities,
}: {
  user: User;
  activities: ActivityAndMembers[];
}) {
  return (
    <Stack spacing={2} className="w-full max-w-xl p-4">
      {activities.length === 0 ? (
        <Typography color="text.secondary" sx={{ textAlign: "center" }}>
          You haven't joined or created any activities yet.
        </Typography>
      ) : (
        activities.map((activity) => (
          <ActivityCard
            key={activity.id}
            activity={activity}
            joined={true}
            hosting={activity.host_id === user.id}
          />
        ))
      )}
    </Stack>
  );
}
