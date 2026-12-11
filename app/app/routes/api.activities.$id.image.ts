import { randomUUID } from "node:crypto";
import type { Route } from "./+types/api.activities.$id.image";
import { Uuid } from "~/lib/schema";
import { getSupabaseForRequest } from "~/lib/supabase.server";

const BUCKET = "activity-images";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const EXTENSION_BY_TYPE = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

function errorResponse(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

function getActivityImagePath(publicUrl: string | null) {
  if (!publicUrl) return null;

  const marker = `/storage/v1/object/public/${BUCKET}/`;

  try {
    const pathname = new URL(publicUrl).pathname;
    const markerIndex = pathname.indexOf(marker);

    if (markerIndex === -1) return null;

    return decodeURIComponent(pathname.slice(markerIndex + marker.length));
  } catch {
    return null;
  }
}

export async function action({ request, params }: Route.ActionArgs) {
  if (request.method !== "POST" && request.method !== "DELETE") {
    return errorResponse(
      405,
      "METHOD_NOT_ALLOWED",
      "Only POST and DELETE requests are allowed",
    );
  }

  const activityId = params.id;

  if (!activityId || !Uuid.safeParse(activityId).success) {
    return errorResponse(
      400,
      "INVALID_INPUT",
      "Activity ID must be a valid UUID",
    );
  }

  const auth = await getSupabaseForRequest(request);

  if (!auth) {
    return errorResponse(
      401,
      "NOT_AUTHENTICATED",
      "Sign in to upload an image",
    );
  }

  const { data: activity, error: lookupError } = await auth.supabase
    .from("activities")
    .select("id, host_id, image_url")
    .eq("id", activityId)
    .maybeSingle();

  if (lookupError) {
    console.error("Activity image lookup failed:", lookupError);
    return errorResponse(500, "SERVER_ERROR", "Failed to look up activity");
  }

  if (!activity) {
    return errorResponse(404, "NOT_FOUND", "Activity not found");
  }

  if (activity.host_id !== auth.user.id) {
    return errorResponse(
      403,
      "ACCESS_DENIED",
      "Only the host can upload an image for this activity",
    );
  }

  const storage = auth.supabase.storage.from(BUCKET);

  if (request.method === "DELETE") {
    const imagePath = getActivityImagePath(activity.image_url);
    const ownedPath = imagePath?.startsWith(`${auth.user.id}/${activityId}/`)
      ? imagePath
      : null;

    const { error: clearImageError } = await auth.supabase
      .from("activities")
      .update({ image_url: null })
      .eq("id", activityId)
      .eq("host_id", auth.user.id)
      .select("id")
      .single();

    if (clearImageError) {
      console.error("Activity image removal failed:", clearImageError);
      return errorResponse(
        500,
        "UPDATE_FAILED",
        "Failed to remove activity image",
      );
    }

    if (ownedPath) {
      const { error: removeError } = await storage.remove([ownedPath]);

      if (removeError) {
        console.error("Activity image removal failed:", removeError);
      }
    }

    return Response.json({ imageUrl: null });
  }

  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return errorResponse(
      400,
      "INVALID_INPUT",
      "Request must contain form data",
    );
  }

  const image = formData.get("image");

  if (!(image instanceof File)) {
    return errorResponse(400, "INVALID_INPUT", "Choose an image to upload");
  }

  const extension =
    EXTENSION_BY_TYPE[image.type as keyof typeof EXTENSION_BY_TYPE];

  if (!extension) {
    return errorResponse(
      400,
      "INVALID_INPUT",
      "Image must be JPEG, PNG, or WebP",
    );
  }

  if (image.size === 0 || image.size > MAX_IMAGE_SIZE) {
    return errorResponse(
      400,
      "INVALID_INPUT",
      "Image must be between 1 byte and 5 MB",
    );
  }

  const objectPath = `${auth.user.id}/${activityId}/${randomUUID()}.${extension}`;

  const { error: uploadError } = await storage.upload(objectPath, image, {
    contentType: image.type,
    cacheControl: "3600",
    upsert: false,
  });

  if (uploadError) {
    console.error("Activity image upload failed:", uploadError);
    return errorResponse(500, "UPLOAD_FAILED", "Failed to upload image");
  }

  const { data: publicUrlData } = storage.getPublicUrl(objectPath);
  const publicUrl = publicUrlData.publicUrl;

  const { data: updatedActivity, error: updateError } = await auth.supabase
    .from("activities")
    .update({ image_url: publicUrl })
    .eq("id", activityId)
    .eq("host_id", auth.user.id)
    .select("image_url")
    .single();

  if (updateError) {
    console.error("Activity image update failed:", updateError);
    await storage.remove([objectPath]);
    return errorResponse(
      500,
      "UPDATE_FAILED",
      "Failed to update activity image",
    );
  }

  const previousPath = getActivityImagePath(activity.image_url);

  if (previousPath?.startsWith(`${auth.user.id}/${activityId}/`)) {
    const { error: removeError } = await storage.remove([previousPath]);

    if (removeError) {
      console.error("Previous activity image removal failed:", removeError);
    }
  }

  return Response.json({ imageUrl: updatedActivity.image_url });
}
