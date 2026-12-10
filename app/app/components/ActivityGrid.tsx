import { Box } from "@mui/material";
import type { ReactNode } from "react";

// The grid of activity cards used on Discover and My activities: each card
// is at least 280px wide, with as many columns as fit (up to three on a laptop).
export default function ActivityGrid({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))",
        gap: 4,
      }}
    >
      {children}
    </Box>
  );
}
