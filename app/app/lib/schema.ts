
import * as z from "zod";

export const Uuid = z.uuid();
export type Uuid = z.infer<typeof Uuid>;

export const Category = z.enum([
  "food",
  "sports",
  "fitness",
  "outdoors",
  "study",
  "social",
  "games",
  "music",
  "arts",
  "volunteering",
  "other",
]);
export type Category = z.infer<typeof Category>;

// What each category is called on screen. "food" is stored as "food" but
// shown as "Restaurant", since those activities are about going out to eat.
const CATEGORY_LABELS: Record<Category, string> = {
  food: "Restaurant",
  sports: "Sports",
  fitness: "Fitness",
  outdoors: "Outdoors",
  study: "Study",
  social: "Social",
  games: "Games",
  music: "Music",
  arts: "Arts",
  volunteering: "Volunteering",
  other: "Other",
};

export function categoryLabel(category: Category) {
  return CATEGORY_LABELS[category];
}

// Longest "Other" type a host can type in (e.g. "Movie night").
export const CUSTOM_CATEGORY_MAX = 40;

// What an activity's category shows as: the typed-in type for "Other"
// activities, otherwise the category's name (e.g. "food" shows as "Restaurant").
// Use this anywhere the category is shown or searched so they all match.
export function activityCategoryText(activity: {
  category: Category;
  custom_category?: string | null;
}) {
  return activity.category === "other" && activity.custom_category
    ? activity.custom_category
    : categoryLabel(activity.category);
}

// Interests can be one of the categories or anything the user typed in.
// Categories show their name ("food" shows as "Restaurant"); typed ones show as is.
export function interestLabel(interest: string) {
  const category = Category.safeParse(interest);
  return category.success ? categoryLabel(category.data) : interest;
}

// The categories offered as interests. "Other" is left out since users can
// type their own interest instead.
export const INTEREST_OPTIONS: string[] = Category.options.filter(
  (category) => category !== "other"
);

// Works out what to save for an activity's "Other" type. Hosts must type one
// when the category is Other; for any other category it's cleared.
// Returns the value to save, or an error message.
export function resolveCustomCategory(
  category: Category,
  customCategory: string | null | undefined,
): { value: string | null } | { error: string } {
  const typed = customCategory?.trim() || null;
  if (category !== "other") return { value: null };
  if (!typed) return { error: "Type what kind of activity it is" };
  return { value: typed };
}

// =====================================
// PROFILE SCHEMAS
// =====================================

export const Profile = z.object({
  id: z.uuid(),
  email: z.email(),
  full_name: z.string().trim().nonempty("Full name is required"),
  bio: z.string().trim(),
  // Stored as an array in Postgres; duplicates are removed. Each one is a
  // category (like "food") or something the user typed (like "Chess").
  interests: z.string().trim().min(1).max(30).array().transform(
    (interests) => [...new Set(interests)]
  ),
  created_at: z.coerce.date(),
});
export type Profile = z.infer<typeof Profile>;

export const NewProfile = Profile.pick({
  full_name: true,
  bio: true,
  interests: true,
});
export type NewProfile = z.infer<typeof NewProfile>;

// =====================================
// ACTIVITY SCHEMAS
// =====================================

export const ActivityStatus = z.enum([
  "open",
  "cancelled",
]);
export type ActivityStatus = z.infer<typeof ActivityStatus>;

export const Activity = z.object({
  id: z.uuid(),
  host_id: z.uuid(),
  title: z.string().nonempty("Title is required"),
  description: z.string(),
  category: Category,
  // What the host typed when they picked "Other" (e.g. "Movie night").
  custom_category: z
    .string()
    .trim()
    .max(
      CUSTOM_CATEGORY_MAX,
      `Activity type must be ${CUSTOM_CATEGORY_MAX} characters or less`,
    )
    .nullish(),
  location_name: z.string().nonempty(
    "Location must be specified"
  ),
  start_time: z.coerce.date(),
  capacity: z.number().int().positive(
    "Capacity must be a positive integer"
  ),
  is_private: z.boolean(),
  join_code: z.string().nullish(),
  image_url: z.url().nullable().default(null),
  created_at: z.coerce.date(),
  status: ActivityStatus,
});
export type Activity = z.infer<typeof Activity>;

export const NewActivity = Activity.pick({
  title: true,
  description: true,
  category: true,
  custom_category: true,
  location_name: true,
  start_time: true,
  capacity: true,
  is_private: true,
});
export type NewActivity = z.infer<typeof NewActivity>;

export const UpdateActivity = NewActivity
  .omit({ is_private: true })
  .partial()
  .strict();

export type UpdateActivity = z.infer<
  typeof UpdateActivity
>;

// =====================================
// FOOD RESTAURANT SCHEMA
// =====================================

export const Restaurant = z.object({
  id: z.uuid(),
  name: z.string().trim().nonempty(
    "Restaurant name is required"
  ),
  cuisine: z.string().nullable(),

  // Only 1, 2, or 3 are valid price tiers.
  price_tier: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
  ]).nullable(),

  address: z.string().nullable(),
});
export type Restaurant = z.infer<
  typeof Restaurant
>;

// =====================================
// FOOD POLL OPTION SCHEMA
// =====================================

export const PollOption = z.object({
  id: z.uuid(),
  restaurant: Restaurant,
  vote_count: z.number().int().nonnegative(),
  voted_by_me: z.boolean(),
});
export type PollOption = z.infer<
  typeof PollOption
>;

export const FoodPoll = z.object({
  id: z.uuid(),
  activity_id: z.uuid(),
  deadline: z.string().nullable(),
  is_resolved: z.boolean(),
  winner: Restaurant.nullable(),
  resolved_by: z.enum([
  "vote",
  "tie_roulette",
  "fail_roulette",
  "host_override",
]).nullable(),
  options: z.array(PollOption),
  my_votes: z.array(z.uuid()),
});
export type FoodPoll = z.infer<
  typeof FoodPoll
>;

export const ActivityMember = z.object({
  activity_id: z.uuid(),
  user_id: z.uuid(),
  joined_at: z.coerce.date(),
  // The member's name from their profile, for the "Who's going" list.
  // Only the name is loaded, since that's all the list shows.
  profile: Profile.pick({ full_name: true }),
});
export type ActivityMember = z.infer<typeof ActivityMember>;
export const ActivityAndMembers = Activity.extend({
  activity_members: ActivityMember.array(),
});
export type ActivityAndMembers = z.infer<typeof ActivityAndMembers>;
