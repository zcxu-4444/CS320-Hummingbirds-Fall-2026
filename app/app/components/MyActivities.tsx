import { Box, Typography } from "@mui/material";
import type { User } from "@supabase/supabase-js";
import ActivityCard from "~/components/ActivityCard";
import ActivityGrid from "~/components/ActivityGrid";
import type { ActivityAndMembers } from "~/lib/schema";

function Cards({
  user,
  activities,
}: {
  user: User;
  activities: ActivityAndMembers[];
}) {
  return (
    <ActivityGrid>
      {activities.map((activity) => (
        <ActivityCard
          key={activity.id}
          activity={activity}
          joined={true}
          hosting={activity.host_id === user.id}
        />
      ))}
    </ActivityGrid>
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
        <Cards user={user} activities={activities} />
      ) : (
        <Typography color="text.secondary" sx={{ textAlign: "center", p: 2 }}>
          No upcoming activities.
        </Typography>
      )}

      {/* Activities that already started stay here, so people can still
          check the details or where the group ended up eating. */}
      {pastActivities.length > 0 && (
        <>
          <Typography
            variant="h6"
            component="h2"
            sx={{ mt: 6, mb: 2, fontWeight: 700 }}
          >
            Past activities
          </Typography>
          <Cards user={user} activities={pastActivities} />
        </>
      )}
    </Box>
  );
}
