import {
  Button,
  Card,
  CardActions,
  CardContent,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useState, type ReactNode } from "react";
import { useRevalidator } from "react-router";
import type { Activity } from "~/lib/schema";
import FoodPoll from "~/components/FoodPoll";

export default function ActivityCard({
  activity,
  joined,
  hosting = false,
  actions,
}: {
  activity: Activity;
  joined: boolean;
  hosting?: boolean;
  actions?: ReactNode;
}) {
  const revalidator = useRevalidator();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Joins or leaves the activity, then reloads the page data so the lists update.
  async function toggleJoined() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/activities/${activity.id}/members`, {
        method: joined ? "DELETE" : "POST",
      });
      if (!response.ok) {
        const json = await response.json().catch(() => null);
        setError(json?.error?.message || "Something went wrong, try again");
        return;
      }
      revalidator.revalidate();
    } catch {
      setError("Couldn't reach the server, try again");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      sx={(theme) => ({
        width: "100%",
        borderRadius: 3,
        // Thin purple-tinted border so the card edge is always visible.
        border: `1px solid ${alpha(theme.palette.primary.main, 0.12)}`,
        // Softer, wider shadow tinted with the brand purple.
        boxShadow: `0 4px 16px ${alpha(theme.palette.primary.main, 0.15)}`,
        transition: "box-shadow 0.2s ease, transform 0.2s ease",
        // Hover: stronger shadow and a small lift.
        "&:hover": {
          boxShadow: `0 8px 24px ${alpha(theme.palette.primary.main, 0.25)}`,
          transform: "translateY(-2px)",
        },
      })}
    >
      <CardContent>
        <Typography variant="h5" component="div">
          {activity.title}
        </Typography>
        {activity.description && (
          <Typography variant="body2" color="text.secondary">
            {activity.description}
          </Typography>
        )}
        {error && (
          <Typography variant="body2" color="error" sx={{ mt: 1 }}>
            {error}
          </Typography>
        )}
        {/* Food activities get a poll once you've joined (or if you're hosting). */}
        {activity.category === "food" && (joined || hosting) && (
          <FoodPoll activityId={activity.id} isHost={hosting} />
        )}
      </CardContent>
      <CardActions
        sx={{ display: "flex", justifyContent: "flex-end", padding: 1 }}
      >
        {actions ??
          (hosting ? (
            <Button variant="outlined" disabled>
              Hosting
            </Button>
          ) : (
            <Button
              variant="contained"
              color={joined ? "error" : "primary"}
              onClick={toggleJoined}
              disabled={busy}
            >
              {joined ? "Leave" : "Join"}
            </Button>
          ))}
      </CardActions>
    </Card>
  );
}
