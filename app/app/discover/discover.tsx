import { useState } from "react";
import {
  Box,
  InputAdornment,
  Stack,
  SvgIcon,
  TextField,
  Typography,
} from "@mui/material";
import ActivityCard from "~/components/ActivityCard";
import {
  activityCategoryText,
  type ActivityAndMembers,
} from "~/lib/schema";

// Small magnifying-glass icon drawn with MUI's SvgIcon (no extra icon package needed).
function SearchIcon() {
  return (
    <SvgIcon fontSize="small">
      <path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14" />
    </SvgIcon>
  );
}

export function Discover({ activities }: { activities: ActivityAndMembers[] }) {
  // What the user has typed into the search box.
  const [query, setQuery] = useState("");

  // Keep only activities whose title or category contains the search text
  // (case-insensitive). The category is what the card shows, so "restaurant"
  // finds food activities and "movie night" finds that "Other" type.
  const search = query.trim().toLowerCase();
  const filtered = search
    ? activities.filter(
        (activity) =>
          activity.title.toLowerCase().includes(search) ||
          activityCategoryText(activity).toLowerCase().includes(search),
      )
    : activities;

  return (
    // Wide page so the grid below has room for up to three cards per row.
    <Stack spacing={4} className="w-full max-w-6xl p-4">
      <TextField
        fullWidth
        // Keep the search bar at its original width (max-w-xl), centred.
        className="max-w-xl self-center"
        placeholder="Search activities…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start" sx={{ color: "primary.main" }}>
                <SearchIcon />
              </InputAdornment>
            ),
          },
          htmlInput: { "aria-label": "Search activities" },
        }}
        sx={{
          "& .MuiOutlinedInput-root": {
            backgroundColor: "background.paper",
            borderRadius: 3,
            "&:hover .MuiOutlinedInput-notchedOutline": {
              borderColor: "primary.main",
            },
          },
        }}
      />

      {/* Grid: each card is at least 280px wide; as many columns as fit. */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))",
          gap: 4,
        }}
      >
        {filtered.map((activity) => (
          <ActivityCard key={activity.id} activity={activity} joined={false} />
        ))}
      </Box>

      {filtered.length === 0 && (
        <Typography color="text.secondary" sx={{ textAlign: "center" }}>
          {query
            ? `No activities match "${query.trim()}"`
            : "No activities exist yet"}
        </Typography>
      )}
    </Stack>
  );
}
