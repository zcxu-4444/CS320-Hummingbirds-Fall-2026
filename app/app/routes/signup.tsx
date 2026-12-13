import type { Route } from "./+types/signup";
import { requireAuth } from "~/auth.server";
import { data, useLoaderData } from "react-router";
import type { User } from "@supabase/supabase-js";
import {
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import { INTEREST_OPTIONS, interestLabel } from "~/lib/schema";

export async function loader({ request }: Route.LoaderArgs) {
  const { user, responseHeaders } = await requireAuth(request);
  return data({ user }, { headers: responseHeaders });
}

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Sign Up - Activifind" },
    { name: "description", content: "Create your Activifind profile." },
  ];
}

export default function SignupPage() {
  const { user, headers } = useLoaderData<{ user: User; headers: Headers }>();
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const createProfile = async () => {
    const response = await fetch("/api/profiles", {
      method: "POST",
      headers: headers,
      body: JSON.stringify({ full_name: fullName, bio, interests }),
    });
    if (response.ok) {
      window.location.href = "/";
    } else {
      const errorResponse = await response.json();
      let message = errorResponse?.error?.message;
      if (errorResponse?.error?.issues) {
        message +=
          ": " +
          errorResponse.error.issues
            .map((issue: { message: string }) => issue.message)
            .join(", ");
      }
      setError(message ?? "Profile creation failed for unknown reason");
    }
  };

  return (
    <Box sx={{ width: "100%", maxWidth: 720, px: 3, py: 5 }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 700 }}>
            Welcome, {user.email}
          </Typography>
          <Typography color="text.secondary">
            Create your profile that other Activifind members will see. You can
            edit this later at any time.
          </Typography>
        </Box>

        <Card variant="outlined">
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Box>
              <Stack spacing={3}>
                <Typography variant="h5" component="h2">
                  Create your profile
                </Typography>
                {error && (
                  <Typography color="error">
                    <strong>Error:</strong> {error}
                  </Typography>
                )}
                <TextField
                  label="Full name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  required
                  fullWidth
                />
                <TextField
                  label="Bio"
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                  multiline
                  minRows={3}
                  fullWidth
                />
                <Autocomplete
                  multiple
                  freeSolo
                  options={INTEREST_OPTIONS}
                  getOptionLabel={(interest) => interestLabel(interest)}
                  value={interests}
                  onChange={(_, interests) =>
                    setInterests(
                      interests
                        .map((interest) => interest.trim())
                        .filter((interest) => interest !== "")
                    )
                  }
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Interests"
                      helperText="Pick from the list or type your own and press Enter"
                    />
                  )}
                />
                <Button onClick={createProfile} variant="contained">
                  Create
                </Button>
              </Stack>
            </Box>
          </CardContent>
        </Card>
      </Stack>
    </Box>
  );
}
