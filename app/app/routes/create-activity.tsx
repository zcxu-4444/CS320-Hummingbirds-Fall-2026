import type { Route } from "./+types/create-activity";
import { useState, type FormEvent } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  MenuItem,
  Typography,
} from "@mui/material";
import ActivityCard from "~/components/ActivityCard";
import { requireFullProfile } from "~/auth.server";
import { data } from "react-router";
import {
  Activity,
  Category,
  categoryLabel,
  CUSTOM_CATEGORY_MAX,
} from "~/lib/schema";

type ActivityForm = {
  title: string;
  description: string;
  category: string;
  customCategory: string;
  location: string;
  startTime: string;
  capacity: string;
};

const emptyForm: ActivityForm = {
  title: "",
  description: "",
  category: "",
  customCategory: "",
  location: "",
  startTime: "",
  capacity: "10",
};

// Fill the form with an existing activity's details (used by the Edit button).
function activityToForm(activity: Activity): ActivityForm {
  // The date box can only show text like "2026-12-05T18:30" (local time).
  const start = new Date(activity.start_time);
  const localStart = new Date(
    start.getTime() - start.getTimezoneOffset() * 60_000,
  )
    .toISOString()
    .slice(0, 16);

  return {
    title: activity.title,
    description: activity.description,
    category: activity.category,
    customCategory: activity.custom_category ?? "",
    location: activity.location_name,
    startTime: localStart,
    capacity: String(activity.capacity),
  };
}

export async function loader({ request }: Route.LoaderArgs) {
  const { user, supabase, responseHeaders } = await requireFullProfile(request);

  // Load the activities this user hosts that are still open and upcoming,
  // so they show up again after a page refresh.
  const { data: rows, error } = await supabase
    .from("activities")
    .select(
      `
      id,
      host_id,
      title,
      description,
      category,
      custom_category,
      location_name,
      start_time,
      capacity,
      is_private,
      image_url,
      created_at,
      status
    `,
    )
    .eq("host_id", user.id)
    .eq("status", "open")
    .gte("start_time", new Date().toISOString())
    .order("start_time", { ascending: true });

  if (error) {
    console.error("Loading hosted activities failed:", error);
  }

  const activities = Activity.array().parse(rows ?? []);

  return data({ activities }, { headers: responseHeaders });
}

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Create Activity - Activifind" },
    { name: "description", content: "" },
  ];
}

export default function CreateActivity({ loaderData }: Route.ComponentProps) {
  const [activities, setActivities] = useState<Activity[]>(
    loaderData.activities,
  );
  const [form, setForm] = useState<ActivityForm>(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  // null = creating a new activity; otherwise the id of the activity being edited.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [pageNotice, setPageNotice] = useState<string | null>(null);

  const editingActivity = activities.find(
    (activity) => activity.id === editingId,
  )
  // Cancels the activity in the database (the team's "soft delete"),
  // then removes its card from the page.
  async function removeActivity(activity: Activity) {
    if (!window.confirm(`Remove "${activity.title}"? This can't be undone.`)) {
      return;
    }
    setRemoveError(null);

    try {
      const response = await fetch(`/api/activities/${activity.id}/cancel`, {
        method: "POST",
      });

      if (!response.ok) {
        const json = await response.json().catch(() => null);
        setRemoveError(json?.error?.message || "Couldn't remove the activity");
        return;
      }

      setActivities((current) =>
        current.filter((item) => item.id !== activity.id),
      );
    } catch {
      setRemoveError("Couldn't reach the server, try again");
    }
  }

  function openNewDialog() {
    setEditingId(null);
    setForm(emptyForm);
    setImageFile(null);
    setSaveError(null);
    setPageNotice(null);
    setDialogOpen(true);
  }

  function openEditDialog(activity: Activity) {
    setEditingId(activity.id);
    setForm(activityToForm(activity));
    setImageFile(null);
    setSaveError(null);
    setPageNotice(null);
    setDialogOpen(true);
  }

  function closeDialog() {
    setDialogOpen(false);
    setForm(emptyForm);
    setImageFile(null);
    setEditingId(null);
    setSaveError(null);
  }

  async function removeActivityImage(activityId: string) {
    setSaving(true);
    setSaveError(null);

    try {
      const response = await fetch(`/api/activities/${activityId}/image`, {
        method: "DELETE",
      });
      const json = await response.json().catch(() => null);

      if (!response.ok) {
        setSaveError(json?.error?.message || "Couldn't remove the activity image");
        return;
      }

      setActivities((current) =>
        current.map((activity) =>
          activity.id === activityId
            ? {...activity, image_url: null }
            : activity,
        ),
      );
    } catch {
    setSaveError("Couldn't reach the server, try again");
    } finally {
      setSaving(false);
    }
  }

  // Sends the form to the server: POST to create, PATCH to edit.
  async function saveActivity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setSaveError(null);
    setPageNotice(null);

    const fields = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category.trim(),
      // Only "Other" activities keep a typed-in type.
      custom_category:
        form.category === "other" && form.customCategory.trim()
          ? form.customCategory.trim()
          : null,
      location_name: form.location.trim(),
      start_time: new Date(form.startTime),
      capacity: Number(form.capacity),
    };

    try {
      const response = await fetch(
        editingId ? `/api/activities/${editingId}` : "/api/activities",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            editingId ? fields : { ...fields, is_private: false },
          ),
        },
      );
      const json = await response.json();

      if (!response.ok) {
        const issues = json?.error?.issues
          ?.map((issue: { message: string }) => issue.message)
          .join(" ");
        setSaveError(
          issues || json?.error?.message || "Couldn't save the activity",
        );
        return;
      }

      const existingActivity = editingId
        ? activities.find((activity) => activity.id === editingId)
        : undefined;

      let savedActivity = Activity.parse({
        ...(existingActivity ?? {}),
        ...json.activity,
      });

      let imageUploadIssue: string | null = null;

      if (imageFile) {
        try {
          const imageForm = new FormData();
          imageForm.append("image", imageFile);

          const imageResponse = await fetch(
            `/api/activities/${savedActivity.id}/image`,
            {
              method: "POST",
              body: imageForm,
            },
          );

          const imageJson = await imageResponse.json().catch(() => null);

          if (!imageResponse.ok) {
            imageUploadIssue =
              imageJson?.error?.message || "Couldn't upload the image";
          } else {
            savedActivity = Activity.parse({
              ...savedActivity,
              image_url: imageJson.imageUrl,
            });
          }

        } catch {
          imageUploadIssue = "Couldn't reach the server to upload the image";
        }
      }

      if (editingId) {
        // Replace the edited card with the server's updated version.
        setActivities((current) =>
          current.map((activity) =>
            activity.id === editingId ? savedActivity : activity,
          ),
        );
      } else {
          setActivities((current) => [...current, savedActivity]);
      }
      closeDialog();
      if (imageUploadIssue) {
        setPageNotice(
          `Activity saved, but there was an issue with the image: ${imageUploadIssue}`,
        );
      }
    } catch {
      setSaveError("Couldn't reach the server, try again");
    } finally {
      setSaving(false);
    }
  }

  return (
    // width: 100% stops this box shrinking to one card's width inside the
    // centred <main>, so the grid below has room for several columns.
    <Box sx={{ width: "100%", maxWidth: 1100, mx: "auto" }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1}
        sx={{
          mb: 3,
          justifyContent: "space-between",
          alignItems: { xs: "flex-start", sm: "center" },
        }}
      >
        <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
          Create activities
        </Typography>
        <Typography color="text.secondary">
          Activities created: {activities.length}
        </Typography>
      </Stack>

      {removeError && (
        <Alert
          severity="error"
          onClose={() => setRemoveError(null)}
          sx={{ mb: 2 }}
        >
          {removeError}
        </Alert>
      )}
      {pageNotice && (
        <Alert
          severity="warning"
          onClose={() => setPageNotice(null)}
          sx={{ mb: 2 }}
        >
          {pageNotice}
        </Alert>
      )}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
          gap: 2,
          alignItems: "stretch",
        }}
      >
        {activities.map((activity) => (
          <ActivityCard
            key={activity.id}
            activity={activity}
            joined={true}
            hosting={true}
            // Hosts see full details via Edit, so no details popup here.
            showDetails={false}
            actions={
              <>
                <Button onClick={() => openEditDialog(activity)}>Edit</Button>
                <Button color="error" onClick={() => removeActivity(activity)}>
                  Remove
                </Button>
              </>
            }
          />
        ))}

        <Card
          variant="outlined"
          sx={{
            minHeight: 150,
            borderStyle: "dashed",
            display: "grid",
            placeItems: "center",
          }}
        >
          <CardContent>
            <Button
              onClick={openNewDialog}
              aria-label="Add an activity"
              sx={{
                minWidth: 0,
                display: "flex",
                flexDirection: "column",
                gap: 0.5,
                color: "text.secondary",
              }}
            >
              <Box component="span" sx={{ fontSize: 44, lineHeight: 1 }}>
                +
              </Box>
              <Box component="span">Add activity</Box>
            </Button>
          </CardContent>
        </Card>
      </Box>

      <Dialog open={dialogOpen} onClose={closeDialog} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={saveActivity}>
          <DialogTitle>
            {editingId ? "Edit activity" : "New activity"}
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {saveError && <Alert severity="error">{saveError}</Alert>}
              <TextField
                label="Activity name"
                value={form.title}
                onChange={(event) =>
                  setForm({ ...form, title: event.target.value })
                }
                required
                autoFocus
                fullWidth
              />
              <TextField
                label="Description"
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
                multiline
                minRows={2}
                fullWidth
              />
              <TextField
                select
                label="Category"
                value={form.category}
                onChange={(event) => {
                  const category = event.target.value;
                  setForm({
                    ...form,
                    category,
                    // Restaurant activities are in town, so start the location at Amherst.
                    location:
                      category === "food" && !form.location.trim()
                        ? "Amherst"
                        : form.location,
                  });
                }}
                required
                fullWidth
              >
                {Category.options.map((category) => (
                  <MenuItem key={category} value={category}>
                    {categoryLabel(category)}
                  </MenuItem>
                ))}
              </TextField>
              {form.category === "other" && (
                <TextField
                  label="What kind of activity?"
                  placeholder="e.g. Movie night, Hackathon, Thrifting"
                  value={form.customCategory}
                  onChange={(event) =>
                    setForm({ ...form, customCategory: event.target.value })
                  }
                  helperText={`${form.customCategory.length}/${CUSTOM_CATEGORY_MAX}`}
                  slotProps={{
                    htmlInput: { maxLength: CUSTOM_CATEGORY_MAX },
                  }}
                  required
                  fullWidth
                />
              )}
              <TextField
                label="Location"
                value={form.location}
                onChange={(event) =>
                  setForm({ ...form, location: event.target.value })
                }
                required
                fullWidth
              />
              <Button component="label" variant="outlined" disabled={saving}>
                {imageFile ? imageFile.name : "Choose activity image (optional)"}
                <input
                  hidden
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0] ?? null;

                    if (file && file.size > 5 * 1024 * 1024) {
                      setSaveError("Image must be smaller than 5 MB");
                      setImageFile(null);
                      return;
                    }

                    setSaveError(null);
                    setImageFile(file);
                  }}
                />
              </Button>
              <Typography variant="caption" color="text.secondary">
                JPEG, PNG, or WebP; maximum 5 MB.
              </Typography>
              {editingActivity?.image_url && !imageFile && (
                <Stack spacing={1}>
                  <Box
                    component="img"
                    src={editingActivity.image_url}
                    alt={`${editingActivity.title} activity`}
                    sx={{
                      width: "100%",
                      maxHeight: 180,
                      objectFit: "cover",
                      borderRadius: 1,
                    }}
                  />
                  <Button
                    type="button"
                    color="error"
                    variant="outlined"
                    disabled={saving}
                    onClick={() => removeActivityImage(editingActivity.id)}
                  >
                    Remove image
                  </Button>
                </Stack>
              )}
              <TextField
                label="Date and time"
                type="datetime-local"
                value={form.startTime}
                onChange={(event) =>
                  setForm({ ...form, startTime: event.target.value })
                }
                slotProps={{ inputLabel: { shrink: true } }}
                required
                fullWidth
              />
              <TextField
                label="Capacity"
                type="number"
                value={form.capacity}
                onChange={(event) =>
                  setForm({ ...form, capacity: event.target.value })
                }
                slotProps={{ htmlInput: { min: 1 } }}
                required
                fullWidth
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={closeDialog} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? "Saving…" : editingId ? "Save changes" : "Add activity"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}
