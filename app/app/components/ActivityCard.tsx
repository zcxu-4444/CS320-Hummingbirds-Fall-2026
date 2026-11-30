import {
  Button,
  Card,
  CardActions,
  CardContent,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { ReactNode } from "react";
import { joinedActivities } from "~/logic";
import type { Activity } from "~/lib/schema";

export default function ActivityCard({
  activity,
  actions,
}: {
  activity: Activity;
  actions?: ReactNode;
}) {
  const joined = joinedActivities().includes(activity.id);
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
      </CardContent>
      <CardActions
        sx={{ display: "flex", justifyContent: "flex-end", padding: 1 }}
      >
        {actions ??
          (joined ? (
            <Button variant="contained" color="error">
              Leave
            </Button>
          ) : (
            <Button variant="contained" color="primary">
              Join
            </Button>
          ))}
      </CardActions>
    </Card>
  );
}
