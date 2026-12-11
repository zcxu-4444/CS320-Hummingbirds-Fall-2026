import {
  AppBar,
  Avatar,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Button,
  IconButton,
  Paper,
  Toolbar,
} from "@mui/material";

import { Link, useLocation } from "react-router";
import type { User } from "@supabase/supabase-js";
import { currentUser } from "~/logic";
import Add from "@mui/icons-material/Add";
import List from "@mui/icons-material/List";
import Search from "@mui/icons-material/Search";

export function NavBar({ isMobile }: { isMobile: boolean }) {
  const user = currentUser();
  const location = useLocation();

  return user && isMobile ? (
    <>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          pt: 2,
          pb: 2,
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <span style={{ flex: 1 }}></span>
        <LogoLink />
        <span style={{ flex: 1 }}></span>
      </Box>
      <Paper
        sx={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          padding: 1,
          backgroundColor: "white",
          zIndex: 10,
        }}
        elevation={3}
      >
        <BottomNavigation showLabels value={location.pathname}>
          <BottomNavigationAction
            label="Discover"
            icon={<Search />}
            value="/"
            component={Link}
            to="/"
          />
          <BottomNavigationAction
            label="My"
            icon={<List />}
            value="/my-activities"
            component={Link}
            to="/my-activities"
          />
          <BottomNavigationAction
            label="Create"
            icon={<Add />}
            value="/create-activity"
            component={Link}
            to="/create-activity"
          />
          <BottomNavigationAction
            icon={<ProfilePic user={user} />}
            value="/profile"
            component={Link}
            to="/profile"
          />
        </BottomNavigation>
      </Paper>
    </>
  ) : (
    <AppBar
      position="static"
      sx={{
        backgroundColor: "transparent",
        color: "primary.main",
        borderBottom: "1px solid",
        borderColor: "divider",
        boxShadow: "none",
      }}
    >
      {/* Signed out (sign-in page): push the logo a bit further down from the top. */}
      <Toolbar sx={{ mt: user ? 0 : 4, pt: 2, pb: 2 }}>
        <span style={{ flex: 1 }}></span>
        <LogoLink />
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
                <ProfilePic user={user} />
              </IconButton>
            </>
          )}
        </Box>
      </Toolbar>
    </AppBar>
  );
}

function LogoLink() {
  return (
    <Link to="/">
      <img src="/activifindlogo.svg" alt="Activifind" width="200" />
    </Link>
  );
}

function ProfilePic({ user }: { user: User }) {
  return (
    <Avatar
      src={user.user_metadata?.avatar_url}
      slotProps={{
        img: { referrerPolicy: "no-referrer", alt: "Profile picture" },
      }}
      aria-label="Profile"
    />
  );
}
