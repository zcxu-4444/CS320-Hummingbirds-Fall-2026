import { useState } from "react";
import {
  Button,
  Checkbox,
  InputAdornment,
  ListItemText,
  MenuItem,
  Stack,
  SvgIcon,
  TextField,
  Typography,
} from "@mui/material";
import ActivityCard from "~/components/ActivityCard";
import ActivityGrid from "~/components/ActivityGrid";
import {
  Category,
  activityCategoryText,
  categoryLabel,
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

// Shared look for the search box and the category dropdown.
const inputStyle = {
  "& .MuiOutlinedInput-root": {
    backgroundColor: "background.paper",
    borderRadius: 3,
    "&:hover .MuiOutlinedInput-notchedOutline": {
      borderColor: "primary.main",
    },
  },
};

// Menu value for the "All categories" option, which clears the selection.
const ALL = "all";

export function Discover({ activities }: { activities: ActivityAndMembers[] }) {
  // What the user has typed into the search box.
  const [query, setQuery] = useState("");
  // Categories picked in the dropdown. Empty means "All categories".
  const [categories, setCategories] = useState<Category[]>([]);

  // An activity is shown only if it passes both filters:
  // - Category: it's in one of the picked categories (or none are picked).
  //   "Other" matches every Other activity, whatever type the host typed in.
  // - Search: its title or category contains the search text
  //   (case-insensitive). The category is what the card shows, so "restaurant"
  //   finds food activities and "movie night" finds that "Other" type.
  const search = query.trim().toLowerCase();
  const filtered = activities.filter(
    (activity) =>
      (categories.length === 0 || categories.includes(activity.category)) &&
      (!search ||
        activity.title.toLowerCase().includes(search) ||
        activityCategoryText(activity).toLowerCase().includes(search)),
  );

  // Picking "All categories" clears the selection; anything else toggles.
  function handleCategoryChange(value: string | string[]) {
    const picked = typeof value === "string" ? value.split(",") : value;
    setCategories(
      picked.includes(ALL) ? [] : (picked as Category[]),
    );
  }

  function clearFilters() {
    setQuery("");
    setCategories([]);
  }

  // Message when nothing is shown, e.g. 'No Sports, Fitness activities match "tennis"'.
  const pickedText =
    categories.length > 0 ? `${categories.map(categoryLabel).join(", ")} ` : "";
  const hasFilters = search !== "" || categories.length > 0;
  const emptyMessage = !hasFilters
    ? "No activities exist yet"
    : search
      ? `No ${pickedText}activities match "${query.trim()}"`
      : `No ${pickedText}activities right now`;

  return (
    // Wide page so the grid below has room for up to three cards per row.
    <Stack spacing={4} className="w-full max-w-6xl p-4">
      {/* Search box and category dropdown side by side on wider screens,
          stacked on phones. */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        className="w-full max-w-4xl self-center"
      >
        <TextField
          fullWidth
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
          sx={inputStyle}
        />

        {/* Multi-select category filter, in the same order as the create form. */}
        <TextField
          select
          value={categories}
          onChange={(e) => handleCategoryChange(e.target.value)}
          slotProps={{
            select: {
              multiple: true,
              displayEmpty: true,
              // What the closed dropdown shows.
              renderValue: () =>
                categories.length === 0
                  ? "All categories"
                  : categories.map(categoryLabel).join(", "),
            },
            htmlInput: { "aria-label": "Filter by category" },
          }}
          sx={{ ...inputStyle, width: { xs: "100%", sm: 260 }, flexShrink: 0 }}
        >
          <MenuItem value={ALL}>
            <Checkbox checked={categories.length === 0} size="small" />
            <ListItemText primary="All categories" />
          </MenuItem>
          {Category.options.map((category) => (
            <MenuItem key={category} value={category}>
              <Checkbox checked={categories.includes(category)} size="small" />
              <ListItemText primary={categoryLabel(category)} />
            </MenuItem>
          ))}
        </TextField>
      </Stack>

      <ActivityGrid>
        {filtered.map((activity) => (
          <ActivityCard key={activity.id} activity={activity} joined={false} />
        ))}
      </ActivityGrid>

      {filtered.length === 0 && (
        <Stack spacing={1} sx={{ alignItems: "center" }}>
          <Typography color="text.secondary" sx={{ textAlign: "center" }}>
            {emptyMessage}
          </Typography>
          {hasFilters && <Button onClick={clearFilters}>Clear filters</Button>}
        </Stack>
      )}
    </Stack>
  );
}
