
import { useState } from "react";
import {
  Alert,
  Button,
  Card,
  CardActions,
  CardContent,
  Typography,
} from "@mui/material";
import type { ReactNode } from "react";

import { joinedActivities } from "~/logic";
import type { Activity } from "~/lib/schema";

export default function ActivityCard({
  activity,
  actions,
  onJoin,
}: {
  activity: Activity;
  actions?: ReactNode;
  onJoin?: (activity: Activity) => Promise<void>;
}) {
  const joined = joinedActivities().includes(activity.id);

  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState("");

  async function handleJoin() {
    if (!onJoin || joining) return;

    setJoining(true);
    setJoinError("");

    try {
      await onJoin(activity);
    } catch (err) {
      setJoinError(
        err instanceof Error
          ? err.message
          : "Could not join activity."
      );
    } finally {
      setJoining(false);
    }
  }

  return (
    <Card sx={{ width: "100%" }}>
      <CardContent>
        <Typography variant="h5" component="div">
          {activity.title}
        </Typography>

        {activity.description && (
          <Typography
            variant="body2"
            color="text.secondary"
          >
            {activity.description}
          </Typography>
        )}

        {joinError && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {joinError}
          </Alert>
        )}
      </CardContent>

      <CardActions
        sx={{
          display: "flex",
          justifyContent: "flex-end",
          padding: 1,
        }}
      >
        {actions ??
          (joined ? (
            <Button variant="contained" color="error">
              Leave
            </Button>
          ) : (
            <Button
              variant="contained"
              color="primary"
              onClick={() => void handleJoin()}
              disabled={!onJoin || joining}
            >
              {joining ? "Joining..." : "Join"}
            </Button>
          ))}
      </CardActions>
    </Card>
  );
}
