import { Box, Typography } from "@mui/material";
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
  if (activities.length === 0) {
    return (
      <Typography color="text.secondary" sx={{ textAlign: "center", p: 4 }}>
        You haven't joined or created any activities yet.
      </Typography>
    );
  }

  return (
    // Same grid as Discover: each card is at least 280px wide; as many
    // columns as fit (up to three on a laptop).
    <Box
      className="w-full max-w-6xl p-4"
      sx={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))",
        gap: 4,
      }}
    >
      {activities.map((activity) => (
        <ActivityCard
          key={activity.id}
          activity={activity}
          joined={true}
          hosting={activity.host_id === user.id}
        />
      ))}
    </Box>
  );
}
