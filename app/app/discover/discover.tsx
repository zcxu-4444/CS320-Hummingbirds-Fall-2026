
import { useState } from "react";
import {
  Alert,
  Button,
  Stack,
  Typography,
} from "@mui/material";

import ActivityCard from "~/components/ActivityCard";
import FoodPollDialog from "~/components/FoodPollDialog";

import { allActivities } from "~/logic";
import type { Activity } from "~/lib/schema";

import {
  searchRestaurants,
  type Restaurant,
} from "~/services/food";

export function Discover() {
  // Keep the team's existing activity data.
  const activities = allActivities();

  const [catalogRestaurants, setCatalogRestaurants] =
    useState<Restaurant[]>([]);

  const [restaurantError, setRestaurantError] =
    useState("");

  const [pollOpen, setPollOpen] = useState(false);

  const [selectedActivity, setSelectedActivity] =
    useState<Activity | null>(null);

  // Open Food Poll for food activities.
  // This is a frontend preview, not a real membership join.
  async function handleActivityJoin(activity: Activity) {
    if (activity.category !== "food") {
      return;
    }

    setSelectedActivity(activity);
    setRestaurantError("");

    try {
      const restaurants = await searchRestaurants("");

      setCatalogRestaurants(restaurants);
      setPollOpen(true);
    } catch (err) {
      setRestaurantError(
        err instanceof Error
          ? err.message
          : "Could not load restaurants."
      );
    }
  }

  // Allow reopening Food Poll.
  function openFoodPoll() {
    if (selectedActivity) {
      setPollOpen(true);
    }
  }

  return (
    <Stack
      spacing={2}
      className="w-full max-w-xl p-4"
    >
      {restaurantError && (
        <Alert severity="error">
          {restaurantError}
        </Alert>
      )}

      {/* Existing activity cards */}
      {activities.map((activity) => (
        <ActivityCard
          key={activity.id}
          activity={activity}
          onJoin={handleActivityJoin}
        />
      ))}

      {/* Reopen Food Poll */}
      {selectedActivity && (
        <Stack spacing={1}>
          <Typography
            variant="body2"
            color="text.secondary"
          >
            Food Poll preview: {selectedActivity.title}
          </Typography>

          <Button
            variant="outlined"
            onClick={openFoodPoll}
          >
            View Food Poll
          </Button>
        </Stack>
      )}

      {/* Food Poll popup */}
      <FoodPollDialog
        open={pollOpen}
        onClose={() => setPollOpen(false)}
        options={[]}
        catalogRestaurants={catalogRestaurants}
        isClosed={false}
        canEdit={false}
        onVote={async () => {
          throw new Error(
            "Voting requires a real food activity and saved poll options."
          );
        }}
      />
    </Stack>
  );
}
