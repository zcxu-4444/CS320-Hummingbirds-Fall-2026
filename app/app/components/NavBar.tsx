import {
  AppBar,
  Avatar,
  Box,
  Button,
  IconButton,
  Toolbar,
  Typography,
} from "@mui/material";

import { Link, useRouteLoaderData } from "react-router";
import GoogleSignIn from "./GoogleSignIn";
import type { User } from "@supabase/supabase-js";
import { currentUser } from "~/logic";

export function NavBar() {
  const user = currentUser();

  return (
    <AppBar
      position="static"
      sx={{
        backgroundColor: "transparent",
        color: "primary.main",
        border: "none",
        boxShadow: "none",
      }}
    >
      {/* Signed out (sign-in page): push the logo a bit further down from the top. */}
      <Toolbar sx={{ mt: user ? 0 : 4 }}>
        <span style={{ flex: 1 }}></span>
        <Link to="/">
          <img src="/activifindlogo.svg" alt="Activifind" width="200" />
        </Link>
        <Box
          sx={{
            flex: 1,
            textAlign: "right",
            // Bold every navbar button (page links and Logout).
            "& .MuiButton-root": { fontWeight: 700 },
          }}
        >
          {user && (
            <>
              <Button component={Link} to="/">
                Discover
              </Button>

              <Button component={Link} to="/my-activities">
                My activities
              </Button>

              <Button component={Link} to="/create-activity">
                Create activity
              </Button>

              <IconButton component={Link} to="/profile">
                <Avatar
                  src={user.user_metadata?.avatar_url}
                  slotProps={{ img: { referrerPolicy: "no-referrer" } }}
                />
              </IconButton>
              <form
                action="/logout"
                method="post"
                style={{ display: "inline-block" }}
              >
                <Button type="submit" color="error">
                  Logout
                </Button>
              </form>
            </>
          )}
        </Box>
      </Toolbar>
    </AppBar>
  );
}
