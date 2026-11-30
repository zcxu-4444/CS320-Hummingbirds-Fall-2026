import { Box, Typography } from "@mui/material";
import GoogleSignIn from "../components/GoogleSignIn";

export function Welcome() {
  return (
    // Fill the space below the navbar and centre the content.
    // 176px = navbar (64px + 32px extra top margin when signed out)
    //       + main's top padding (64px) + bottom padding (16px).
    // The bottom padding (15vh) shifts the block up, above the exact centre.
    <Box
      sx={{
        minHeight: "calc(100vh - 176px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 3,
        pb: "15vh",
        textAlign: "center",
      }}
    >
      <Typography variant="h5" component="p">
        Find activities, Join them & Meet new people!
      </Typography>

      <GoogleSignIn />
    </Box>
  );
}
