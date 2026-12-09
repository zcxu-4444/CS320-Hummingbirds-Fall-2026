import { Box, Typography } from "@mui/material";
import type { User } from "@supabase/supabase-js";
import ActivityCard from "~/components/ActivityCard";
import type { ActivityAndMembers } from "~/lib/schema";

// Same grid as Discover: each card is at least 280px wide; as many
// columns as fit (up to three on a laptop).
function CardGrid({
  user,
  activities,
  past = false,
}: {
  user: User;
  activities: ActivityAndMembers[];
  past?: boolean;
}) {
  return (
    <Box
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
          past={past}
        />
      ))}
    </Box>
  );
}

export function MyActivities({
  user,
  activities,
  pastActivities = [],
}: {
  user: User;
  activities: ActivityAndMembers[];
  pastActivities?: ActivityAndMembers[];
}) {
  if (activities.length === 0 && pastActivities.length === 0) {
    return (
      <Typography color="text.secondary" sx={{ textAlign: "center", p: 4 }}>
        You haven't joined or created any activities yet.
      </Typography>
    );
  }

  return (
    <Box className="w-full max-w-6xl p-4">
      {activities.length > 0 ? (
        <CardGrid user={user} activities={activities} />
      ) : (
        <Typography color="text.secondary" sx={{ textAlign: "center", p: 2 }}>
          No upcoming activities.
        </Typography>
      )}

      {/* Activities that already started stay here for 30 days, so people can
          still check the details or where the group ended up eating. */}
      {pastActivities.length > 0 && (
        <>
          <Typography variant="h6" component="h2" sx={{ mt: 6, mb: 2 }}>
            Past activities
          </Typography>
          <CardGrid user={user} activities={pastActivities} past />
        </>
      )}
    </Box>
  );
}
