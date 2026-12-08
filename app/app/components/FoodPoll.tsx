import { useEffect, useState } from "react";
import { Button, CircularProgress, Stack, Typography } from "@mui/material";
import FoodPollDialog from "~/components/FoodPollDialog";
import FoodRouletteDialog from "~/components/FoodRouletteDialog";
import { FoodPoll as FoodPollSchema } from "~/lib/schema";
import {
  addPollOption,
  createFoodPoll,
  getTiedRestaurants,
  resolveFoodPoll,
  searchRestaurants,
  unvoteForOption,
  voteForOption,
  type FoodPoll as FoodPollData,
  type Restaurant,
} from "~/services/food";

// Loads the poll, or returns null if the host hasn't started one yet.
async function loadPoll(activityId: string): Promise<FoodPollData | null> {
  const response = await fetch(`/api/activities/${activityId}/poll`);
  if (response.status === 404) return null;
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(json?.error?.message || "Couldn't load the food poll");
  }
  return FoodPollSchema.parse(json.poll);
}

// The food poll for one food activity: members vote on restaurants,
// and the host spins the roulette to pick the winner.
export default function FoodPoll({
  activityId,
  isHost,
}: {
  activityId: string;
  isHost: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [poll, setPoll] = useState<FoodPollData | null>(null);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [error, setError] = useState("");
  const [pollOpen, setPollOpen] = useState(false);
  const [rouletteOpen, setRouletteOpen] = useState(false);

  // Check the poll as soon as the card shows up, so a card whose restaurant
  // is already picked just shows the restaurant instead of a "Food poll" button.
  useEffect(() => {
    let cancelled = false;
    loadPoll(activityId)
      .then((latest) => {
        if (!cancelled && latest?.is_resolved) {
          setPoll(latest);
          setLoaded(true);
        }
      })
      .catch(() => {
        // Not fatal: the "Food poll" button still works.
      });
    return () => {
      cancelled = true;
    };
  }, [activityId]);

  function showError(err: unknown, fallback: string) {
    setError(err instanceof Error ? err.message : fallback);
  }

  async function refresh() {
    const latest = await loadPoll(activityId);
    setPoll(latest);
    return latest;
  }

  // Load the poll the first time someone opens it.
  async function load() {
    setLoading(true);
    setError("");
    try {
      const [poll, restaurants] = await Promise.all([
        loadPoll(activityId),
        isHost ? searchRestaurants("") : Promise.resolve([]),
      ]);
      setPoll(poll);
      setRestaurants(restaurants);
      setLoaded(true);
    } catch (err) {
      showError(err, "Couldn't load the food poll");
    } finally {
      setLoading(false);
    }
  }

  async function startPoll() {
    setError("");
    try {
      await createFoodPoll(activityId);
      await refresh();
    } catch (err) {
      showError(err, "Couldn't create the poll");
    }
  }

  // Clicking a restaurant you already voted for removes your vote.
  async function toggleVote(optionId: string) {
    const option = poll?.options.find((o) => o.id === optionId);
    if (option?.voted_by_me) {
      await unvoteForOption(optionId);
    } else {
      await voteForOption(optionId);
    }
    await refresh();
  }

  // Adds a restaurant to the poll and returns its new option id.
  async function addOption(restaurantId: string) {
    if (!poll) return;
    await addPollOption(poll.id, restaurantId);
    const latest = await refresh();
    return latest?.options.find((o) => o.restaurant.id === restaurantId)?.id;
  }

  // The server picks (and saves) the winner, so everyone sees the same one.
  async function resolve() {
    if (!poll) throw new Error("No poll yet");
    const result = await resolveFoodPoll(poll.id);
    await refresh();
    return result;
  }

  // With only one restaurant there's nothing to spin, so just close the poll.
  async function pickWinner() {
    if (!poll) return;
    if (poll.options.length >= 2) {
      setRouletteOpen(true);
      return;
    }
    setError("");
    try {
      await resolve();
    } catch (err) {
      showError(err, "Couldn't pick the winner");
    }
  }

  // Spin between the tied restaurants, or all of them if nobody is ahead.
  const wheelRestaurants = poll
    ? getTiedRestaurants(poll).length > 0
      ? getTiedRestaurants(poll)
      : poll.options.map((option) => option.restaurant.name)
    : [];

  if (!loaded) {
    return (
      <Stack spacing={1} sx={{ mt: 1 }}>
        <Button variant="outlined" onClick={load} disabled={loading}>
          {loading ? <CircularProgress size={20} /> : "Food poll"}
        </Button>
        {error && <Typography color="error">{error}</Typography>}
      </Stack>
    );
  }

  return (
    <Stack spacing={1} sx={{ mt: 1 }}>
      {!poll ? (
        isHost ? (
          <Button variant="contained" onClick={startPoll}>
            Start a food poll
          </Button>
        ) : (
          <Typography color="text.secondary">
            The host hasn't started a food poll yet.
          </Typography>
        )
      ) : poll.is_resolved ? (
        <Typography sx={{ fontWeight: 700 }}>
          📍 {poll.winner?.name ?? "Restaurant picked"}
        </Typography>
      ) : (
        <Stack direction="row" spacing={1}>
          <Button variant="contained" onClick={() => setPollOpen(true)}>
            {isHost ? "Edit / vote" : "Vote"}
          </Button>
          {isHost && poll.options.length > 0 && (
            <Button variant="outlined" onClick={pickWinner}>
              Pick the winner
            </Button>
          )}
        </Stack>
      )}

      {error && <Typography color="error">{error}</Typography>}

      {poll && (
        <>
          <FoodPollDialog
            open={pollOpen}
            onClose={() => setPollOpen(false)}
            options={poll.options}
            catalogRestaurants={restaurants}
            isClosed={poll.is_resolved}
            canEdit={isHost}
            onVote={toggleVote}
            onAddOption={addOption}
          />
          <FoodRouletteDialog
            open={rouletteOpen}
            onClose={() => setRouletteOpen(false)}
            restaurants={wheelRestaurants}
            onResolve={resolve}
          />
        </>
      )}
    </Stack>
  );
}
