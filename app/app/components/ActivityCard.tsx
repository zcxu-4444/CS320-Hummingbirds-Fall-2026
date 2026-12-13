import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  CardMedia,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useState, type ReactNode } from "react";
import { useRevalidator } from "react-router";
import {
  activityCategoryText,
  type Activity,
  type ActivityMember,
} from "~/lib/schema";
import FoodPoll from "~/components/FoodPoll";
import ReportButton from "./ReportButton";

// Short form for the card, e.g. "Sat, Dec 13, 6:00 PM".
function shortDate(date: Date) {
  if (date.getFullYear() === new Date().getFullYear()) {
    return date.toLocaleString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } else {
    return date.toLocaleString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }
}

// Long form for the popup, e.g. "Saturday, December 13, 2026 at 6:00 PM".
function longDate(date: Date) {
  return date.toLocaleString(undefined, {
    dateStyle: "full",
    timeStyle: "short",
  });
}

export default function ActivityCard({
  activity,
  joined,
  hosting = false,
  actions,
  showDetails = true,
}: {
  // Members are optional: Discover and My activities load them, but the
  // create-activity page doesn't (there we only show the capacity).
  activity: Activity & { activity_members?: ActivityMember[] };
  joined: boolean;
  hosting?: boolean;
  actions?: ReactNode;
  // Whether clicking the card opens the details popup. Create-activity turns
  // this off, since hosts already see everything through Edit.
  showDetails?: boolean;
}) {
  const revalidator = useRevalidator();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Whether the details popup is open.
  const [detailsOpen, setDetailsOpen] = useState(false);

  // How many people have joined (undefined when members weren't loaded).
  const memberCount = activity.activity_members?.length;
  const spotsLeft =
    memberCount === undefined ? undefined : activity.capacity - memberCount;
  const isFull = spotsLeft !== undefined && spotsLeft <= 0;
  // Once it has started, the card is read-only (no join, leave or voting).
  const past = new Date(activity.start_time).getTime() <= Date.now();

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

  // Join/Leave/Hosting button, shared by the card and the popup.
  // A full activity can't be joined, but members can still leave it.
  const joinButton = past ? (
    <Button variant="outlined" disabled>
      {hosting ? "You hosted" : "Ended"}
    </Button>
  ) : hosting ? (
    <Button variant="outlined" disabled>
      Hosting
    </Button>
  ) : (
    <Button
      variant="contained"
      color={joined ? "error" : "primary"}
      onClick={toggleJoined}
      disabled={busy || (!joined && isFull)}
    >
      {joined ? "Leave" : isFull ? "Full" : "Join"}
    </Button>
  );

  // Text for the spots, e.g. "3/8 spots", "Full", or just "Capacity: 8".
  const spotsText =
    memberCount === undefined
      ? `Capacity: ${activity.capacity}`
      : isFull
        ? "Full"
        : `${memberCount}/${activity.capacity} spots filled`;

  // Members for the "Who's going" list: host first, then in the order they joined.
  const members = [...(activity.activity_members ?? [])].sort((a, b) => {
    if (a.user_id === activity.host_id) return -1;
    if (b.user_id === activity.host_id) return 1;
    return new Date(a.joined_at).getTime() - new Date(b.joined_at).getTime();
  });

  function openDetails() {
    if (showDetails) setDetailsOpen(true);
  }

  return (
    // The popup sits next to the card, not inside it: React passes clicks
    // inside a popup up to its parent, so a popup inside the card would
    // reopen itself whenever you clicked Close.
    <>
      <Card
        // Clicking anywhere on the card (except its buttons) opens the details.
        onClick={openDetails}
        sx={(theme) => ({
          width: "100%",
          // Column layout so the buttons can be pushed to the bottom (see CardContent).
          display: "flex",
          flexDirection: "column",
          cursor: showDetails ? "pointer" : undefined,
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
        {activity.image_url && (
        <CardMedia
          component="img"
          image={activity.image_url}
          alt={`${activity.title} activity`}
          loading = "lazy"
          sx={{ 
            aspectRatio: "16/9",
            objectFit: "cover" 
          }}
        />
      )}
      
        {/* flexGrow fills any spare height, so the buttons line up at the
            bottom across cards of different heights in the same grid row. */}
        <CardContent sx = {{ flexGrow: 1}}>
          {/* Keyboard users can Tab here and press Enter/Space to open the details. */}
          <Box
            {...(showDetails && {
              role: "button",
              tabIndex: 0,
              "aria-label": `Show details for ${activity.title}`,
              onKeyDown: (e: React.KeyboardEvent) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openDetails();
                }
              },
            })}
          >
            <Typography variant="h5" component="div">
              {activity.title}
            </Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 0.5, mb: 0.5 }}>
              <Chip size="small" label={activityCategoryText(activity)} />
              {past && <Chip size="small" variant="outlined" label="Past" />}
            </Stack>
            {/* One-line summary: time and spots. */}
            <Typography
              variant="body2"
              color="text.secondary"
              suppressHydrationWarning
            >
              {shortDate(activity.start_time)} ·{" "}
              <Box
                component="span"
                sx={{
                  color: isFull ? "error.main" : undefined,
                  fontWeight: isFull ? 700 : undefined,
                }}
              >
                {spotsText}
              </Box>
            </Typography>
            {activity.description && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {activity.description}
              </Typography>
            )}
          </Box>
          {error && (
            <Typography variant="body2" color="error" sx={{ mt: 1 }}>
              {error}
            </Typography>
          )}
          {/* Food activities get a poll once you've joined (or if you're hosting).
              Clicks inside the poll shouldn't open the details popup. */}
          {activity.category === "food" && (joined || hosting) && (
            <Box onClick={(e) => e.stopPropagation()}>
              <FoodPoll
                activityId={activity.id}
                isHost={hosting}
                readOnly={past}
              />
            </Box>
          )}
        </CardContent>
        <CardActions
          // Clicking a button here (Join, Edit, ...) shouldn't open the popup.
          onClick={(e) => e.stopPropagation()}
          sx={{ display: "flex", justifyContent: "flex-end", padding: 1 }}
        >
          <ReportButton activityId={activity.id} />
          <span style={{ flex: 1 }}></span>
          {actions ?? joinButton}
        </CardActions>
      </Card>

      {/* Details popup (only on pages where showDetails is on). */}
      {showDetails && (
        <Dialog
          open={detailsOpen}
          onClose={() => setDetailsOpen(false)}
          fullWidth
          maxWidth="sm"
        >
          <DialogTitle>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <span>{activity.title}</span>
              <Chip
                label={activityCategoryText(activity)}
                size="small"
                color="primary"
                variant="outlined"
              />
            </Stack>
          </DialogTitle>
          <DialogContent>
            <Stack spacing={1.5}>
              {activity.description && (
                <Typography color="text.secondary">
                  {activity.description}
                </Typography>
              )}
              <Typography>📍 {activity.location_name}</Typography>
              <Typography suppressHydrationWarning>
                🕒 {longDate(activity.start_time)}
              </Typography>
              <Typography
                sx={{
                  color: isFull ? "error.main" : undefined,
                  fontWeight: isFull ? 700 : undefined,
                }}
              >
                👥{" "}
                {memberCount === undefined
                  ? `Capacity: ${activity.capacity}`
                  : isFull
                    ? `Full (${memberCount} of ${activity.capacity} taken)`
                    : `${memberCount} of ${activity.capacity} taken · ${spotsLeft} left`}
              </Typography>
              {/* Who's going: names of everyone who joined, host first. */}
              {members.length > 0 && (
                <Box>
                  <Typography sx={{ fontWeight: 700, mb: 0.5 }}>
                    Who's going ({members.length})
                  </Typography>
                  <Box
                    component="ul"
                    // Long lists scroll inside the popup instead of stretching it.
                    sx={{ m: 0, pl: 3, maxHeight: 200, overflowY: "auto" }}
                  >
                    {members.map((member) => (
                      <li key={member.user_id}>
                        <Typography component="span">
                          {member.profile.full_name}
                        </Typography>
                        {member.user_id === activity.host_id && (
                          <Typography component="span" color="text.secondary">
                            {" "}
                            (Host)
                          </Typography>
                        )}
                      </li>
                    ))}
                  </Box>
                </Box>
              )}
              {error && (
                <Typography variant="body2" color="error">
                  {error}
                </Typography>
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDetailsOpen(false)}>Close</Button>
            {joinButton}
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
