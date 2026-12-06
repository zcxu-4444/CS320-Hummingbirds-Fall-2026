


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE OR REPLACE FUNCTION "public"."add_host_as_member"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  insert into activity_members (activity_id, user_id) values (new.id, new.host_id);
  return new;
end $$;


ALTER FUNCTION "public"."add_host_as_member"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_capacity"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  a activities%rowtype;
  current_count int;
begin
  -- lock the activity row so two people joining at the same time wait in line
  select * into a from activities where id = new.activity_id for update;
  if a.status <> 'open' then
    raise exception 'Activity is %', a.status;
  end if;
  if a.start_time <= now() then
    raise exception 'Activity has already started';
  end if;
  if exists (select 1 from activity_members
             where activity_id = new.activity_id and user_id = new.user_id) then
    raise exception 'Already joined';
  end if;
  select count(*) into current_count from activity_members where activity_id = new.activity_id;
  if current_count >= a.capacity then
    raise exception 'Activity is full';
  end if;
  return new;
end $$;


ALTER FUNCTION "public"."check_capacity"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."join_activity_by_code"("code" "text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  a_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  select id into a_id from activities
  where join_code = upper(trim(code)) and is_private;
  if a_id is null then
    raise exception 'Invalid join code';
  end if;
  insert into activity_members (activity_id, user_id) values (a_id, auth.uid());
  return a_id;
end $$;


ALTER FUNCTION "public"."join_activity_by_code"("code" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_join_code"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if new.is_private and new.join_code is null then
    loop
      new.join_code := upper(substr(md5(random()::text), 1, 6));
      exit when not exists (select 1 from activities where join_code = new.join_code);
    end loop;
  elsif not new.is_private then
    new.join_code := null;
  end if;
  return new;
end $$;


ALTER FUNCTION "public"."set_join_code"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."activities" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "host_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text" DEFAULT ''::"text" NOT NULL,
    "category" "text" DEFAULT 'other'::"text" NOT NULL,
    "location_name" "text" NOT NULL,
    "start_time" timestamp with time zone NOT NULL,
    "capacity" integer DEFAULT 10 NOT NULL,
    "is_private" boolean DEFAULT false NOT NULL,
    "join_code" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "status" "text" DEFAULT 'open'::"text" NOT NULL,
    CONSTRAINT "activities_capacity_check" CHECK (("capacity" >= 2)),
    CONSTRAINT "activities_status_check" CHECK (("status" = ANY (ARRAY['open'::"text", 'cancelled'::"text", 'completed'::"text"])))
);


ALTER TABLE "public"."activities" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."activity_members" (
    "activity_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "joined_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."activity_members" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."food_polls" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "activity_id" "uuid" NOT NULL,
    "deadline" timestamp with time zone,
    "winning_restaurant_id" "uuid",
    "resolved_by" "text",
    CONSTRAINT "food_polls_resolved_by_check" CHECK (("resolved_by" = ANY (ARRAY['vote'::"text", 'tie_roulette'::"text", 'fail_roulette'::"text", 'host_override'::"text"])))
);


ALTER TABLE "public"."food_polls" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."poll_options" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "poll_id" "uuid" NOT NULL,
    "restaurant_id" "uuid" NOT NULL
);


ALTER TABLE "public"."poll_options" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."poll_votes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "option_id" "uuid" NOT NULL,
    "profile_id" "uuid" NOT NULL
);


ALTER TABLE "public"."poll_votes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "email" "text" NOT NULL,
    "full_name" "text" DEFAULT ''::"text" NOT NULL,
    "bio" "text" NOT NULL,
    "interests" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."restaurants" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "cuisine" "text",
    "price_tier" integer,
    "address" "text",
    CONSTRAINT "restaurants_price_tier_check" CHECK ((("price_tier" >= 1) AND ("price_tier" <= 3)))
);


ALTER TABLE "public"."restaurants" OWNER TO "postgres";


ALTER TABLE ONLY "public"."activities"
    ADD CONSTRAINT "activities_join_code_key" UNIQUE ("join_code");



ALTER TABLE ONLY "public"."activities"
    ADD CONSTRAINT "activities_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."activity_members"
    ADD CONSTRAINT "activity_members_pkey" PRIMARY KEY ("activity_id", "user_id");



ALTER TABLE ONLY "public"."food_polls"
    ADD CONSTRAINT "food_polls_one_per_activity" UNIQUE ("activity_id");



ALTER TABLE ONLY "public"."food_polls"
    ADD CONSTRAINT "food_polls_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."poll_options"
    ADD CONSTRAINT "poll_options_no_dupes" UNIQUE ("poll_id", "restaurant_id");



ALTER TABLE ONLY "public"."poll_options"
    ADD CONSTRAINT "poll_options_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."poll_votes"
    ADD CONSTRAINT "poll_votes_option_id_profile_id_key" UNIQUE ("option_id", "profile_id");



ALTER TABLE ONLY "public"."poll_votes"
    ADD CONSTRAINT "poll_votes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_email_key" UNIQUE ("email");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."restaurants"
    ADD CONSTRAINT "restaurants_pkey" PRIMARY KEY ("id");



CREATE OR REPLACE TRIGGER "auto_add_host" AFTER INSERT ON "public"."activities" FOR EACH ROW EXECUTE FUNCTION "public"."add_host_as_member"();



CREATE OR REPLACE TRIGGER "auto_join_code" BEFORE INSERT OR UPDATE OF "is_private" ON "public"."activities" FOR EACH ROW EXECUTE FUNCTION "public"."set_join_code"();



CREATE OR REPLACE TRIGGER "enforce_capacity" BEFORE INSERT ON "public"."activity_members" FOR EACH ROW EXECUTE FUNCTION "public"."check_capacity"();



ALTER TABLE ONLY "public"."activities"
    ADD CONSTRAINT "activities_host_id_fkey" FOREIGN KEY ("host_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."activity_members"
    ADD CONSTRAINT "activity_members_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."activity_members"
    ADD CONSTRAINT "activity_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."food_polls"
    ADD CONSTRAINT "food_polls_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."food_polls"
    ADD CONSTRAINT "food_polls_winning_restaurant_id_fkey" FOREIGN KEY ("winning_restaurant_id") REFERENCES "public"."restaurants"("id");



ALTER TABLE ONLY "public"."poll_options"
    ADD CONSTRAINT "poll_options_poll_id_fkey" FOREIGN KEY ("poll_id") REFERENCES "public"."food_polls"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."poll_options"
    ADD CONSTRAINT "poll_options_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id");



ALTER TABLE ONLY "public"."poll_votes"
    ADD CONSTRAINT "poll_votes_option_id_fkey" FOREIGN KEY ("option_id") REFERENCES "public"."poll_options"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."poll_votes"
    ADD CONSTRAINT "poll_votes_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



CREATE POLICY "Signed-in users can read profiles" ON "public"."profiles" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."activities" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."activity_members" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "cast vote" ON "public"."poll_votes" FOR INSERT TO "authenticated" WITH CHECK ((("profile_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM (("public"."poll_options" "o"
     JOIN "public"."food_polls" "p" ON (("p"."id" = "o"."poll_id")))
     JOIN "public"."activity_members" "m" ON ((("m"."activity_id" = "p"."activity_id") AND ("m"."user_id" = "auth"."uid"()))))
  WHERE (("o"."id" = "poll_votes"."option_id") AND ("p"."winning_restaurant_id" IS NULL) AND (("p"."deadline" IS NULL) OR ("now"() < "p"."deadline")))))));



CREATE POLICY "create activity" ON "public"."activities" FOR INSERT TO "authenticated" WITH CHECK (("host_id" = "auth"."uid"()));



CREATE POLICY "create own profile" ON "public"."profiles" FOR INSERT TO "authenticated" WITH CHECK (("id" = "auth"."uid"()));



CREATE POLICY "edit own profile" ON "public"."profiles" FOR UPDATE TO "authenticated" USING (("id" = "auth"."uid"()));



ALTER TABLE "public"."food_polls" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "host adds options" ON "public"."poll_options" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM ("public"."food_polls" "p"
     JOIN "public"."activities" "a" ON (("a"."id" = "p"."activity_id")))
  WHERE (("p"."id" = "poll_options"."poll_id") AND ("a"."host_id" = "auth"."uid"()) AND ("p"."winning_restaurant_id" IS NULL)))));



CREATE POLICY "host creates poll" ON "public"."food_polls" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."activities" "a"
  WHERE (("a"."id" = "food_polls"."activity_id") AND ("a"."host_id" = "auth"."uid"())))));



CREATE POLICY "host deletes" ON "public"."activities" FOR DELETE TO "authenticated" USING (("host_id" = "auth"."uid"()));



CREATE POLICY "host edits activity" ON "public"."activities" FOR UPDATE TO "authenticated" USING (("host_id" = "auth"."uid"()));



CREATE POLICY "host updates poll" ON "public"."food_polls" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."activities" "a"
  WHERE (("a"."id" = "food_polls"."activity_id") AND ("a"."host_id" = "auth"."uid"())))));



CREATE POLICY "join activity" ON "public"."activity_members" FOR INSERT TO "authenticated" WITH CHECK ((("user_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."activities" "a"
  WHERE (("a"."id" = "activity_members"."activity_id") AND (NOT "a"."is_private"))))));



CREATE POLICY "leave activity" ON "public"."activity_members" FOR DELETE TO "authenticated" USING ((("user_id" = "auth"."uid"()) AND (NOT (EXISTS ( SELECT 1
   FROM "public"."activities" "a"
  WHERE (("a"."id" = "activity_members"."activity_id") AND ("a"."host_id" = "auth"."uid"())))))));



ALTER TABLE "public"."poll_options" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."poll_votes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "read activities" ON "public"."activities" FOR SELECT TO "authenticated" USING (((NOT "is_private") OR ("host_id" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."activity_members" "m"
  WHERE (("m"."activity_id" = "activities"."id") AND ("m"."user_id" = "auth"."uid"()))))));



CREATE POLICY "read members" ON "public"."activity_members" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "read options" ON "public"."poll_options" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."food_polls" "p"
  WHERE ("p"."id" = "poll_options"."poll_id"))));



CREATE POLICY "read polls" ON "public"."food_polls" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."activities" "a"
  WHERE ("a"."id" = "food_polls"."activity_id"))));



CREATE POLICY "read profiles" ON "public"."profiles" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "read restaurants" ON "public"."restaurants" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "read votes" ON "public"."poll_votes" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."poll_options" "o"
  WHERE ("o"."id" = "poll_votes"."option_id"))));



CREATE POLICY "remove vote" ON "public"."poll_votes" FOR DELETE TO "authenticated" USING ((("profile_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM ("public"."poll_options" "o"
     JOIN "public"."food_polls" "p" ON (("p"."id" = "o"."poll_id")))
  WHERE (("o"."id" = "poll_votes"."option_id") AND ("p"."winning_restaurant_id" IS NULL) AND (("p"."deadline" IS NULL) OR ("now"() < "p"."deadline")))))));



ALTER TABLE "public"."restaurants" ENABLE ROW LEVEL SECURITY;


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT ALL ON FUNCTION "public"."add_host_as_member"() TO "authenticated";



GRANT ALL ON FUNCTION "public"."check_capacity"() TO "authenticated";



GRANT ALL ON FUNCTION "public"."join_activity_by_code"("code" "text") TO "authenticated";



GRANT ALL ON FUNCTION "public"."set_join_code"() TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."activities" TO "anon";
GRANT ALL ON TABLE "public"."activities" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."activities" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."activity_members" TO "anon";
GRANT ALL ON TABLE "public"."activity_members" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."activity_members" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."food_polls" TO "anon";
GRANT ALL ON TABLE "public"."food_polls" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."food_polls" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."poll_options" TO "anon";
GRANT ALL ON TABLE "public"."poll_options" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."poll_options" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."poll_votes" TO "anon";
GRANT ALL ON TABLE "public"."poll_votes" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."poll_votes" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."profiles" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."restaurants" TO "anon";
GRANT ALL ON TABLE "public"."restaurants" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."restaurants" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "service_role";







