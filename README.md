# Activifind

**A web app that helps UMass Amherst students find activities on campus, join them, and meet new people.**

**Live site:** [cs-320-hummingbirds-fall-2026.vercel.app](https://cs-320-hummingbirds-fall-2026.vercel.app)

## Table of Contents

1. [Project Description](#project-description)
2. [Tech Stack](#tech-stack)
3. [How to Use the Project](#how-to-use-the-project)
4. [How to Set Up](#how-to-set-up)
5. [Deployment](#deployment)
6. [Challenges](#challenges)
7. [Future Features](#future-features)
8. [Credits](#credits)

## Project Description

Activifind lets students host an activity like a pickup game, a study session, or a dinner downtown, and lets other students browse and join it. A lot of students, especially freshmen and transfers, have a hard time finding people to do things with, and most campus plans live in scattered group chats and flyers that are easy to miss. Activifind puts all of that in one place, so a student can ask "is anyone doing something I'd want to join?" without already knowing the right people.

Food activities come with a built-in food poll and a roulette wheel. The host picks a few restaurants, everyone who joined votes, and if there's a tie the wheel picks the winner, so the group can decide where to eat without arguing about it.

We built Activifind as Team Hummingbirds for CS 320 at UMass Amherst (Fall 2026), for our customer Jacob Allen.

**Main features:**

- **UMass sign-in:** sign in with Google. Only `@umass.edu` accounts are allowed, so everyone on the app is affiliated with the university.
- **Profiles:** your name and picture come from your Google account. Add a bio and pick your interests.
- **Discover:** browse upcoming activities other students are hosting and search them by title.
- **Join and leave:** join activities that aren't full, and leave anytime before they start.
- **My Activities:** see everything you've joined or are hosting in one place.
- **Create activities:** host your own activity, and edit or cancel it before it starts.
- **Food poll and roulette:** vote on where to eat, and spin the wheel to break ties. The winner is saved so everyone sees the same result.
- **Report:** a report button for flagging problems.

## Tech Stack

| Technology | What we use it for | Why we picked it |
| --- | --- | --- |
| [React Router](https://reactrouter.com/) (framework mode) | Pages and API routes | One project handles both the frontend and the backend, and pages load on the server so they show up fast |
| React + TypeScript | The UI | Types catch mistakes before they reach the browser, which helped a lot with 7 people editing the same code |
| [Material UI](https://mui.com/) | Buttons, forms, cards, dialogs | Ready-made components that look consistent, so we could spend more time on features |
| Tailwind CSS | Layout and spacing | Quick to style things without writing separate CSS files |
| [Supabase](https://supabase.com/) | Postgres database and Google sign-in | Gives us a real database, sign-in, and row-level security without running our own server |
| [Zod](https://zod.dev/) | Checking data | One shared schema checks data on both the frontend and the API, so they always agree on what's valid |

## How to Use the Project

**Signing in:** there are no shared usernames or passwords. You sign in with your own UMass Google account, and only `@umass.edu` accounts are allowed.

1. Open the [live site](https://cs-320-hummingbirds-fall-2026.vercel.app) and sign in with your UMass Google account.
2. The first time you sign in, fill out the sign up page with your name, a short bio, and your interests.
3. Click **Discover** in the navbar to see upcoming activities other students are hosting. Search them by title, and click **Join** on any activity that isn't full.
4. Click **My Activities** to see everything you've joined or are hosting. Click **Leave** to leave an activity.
5. Click **Create Activity** to host your own. Fill out the title, category, location, time, and how many people can join, then save it. You can edit or cancel it before it starts.
6. For food activities, click **Food poll** on the activity card. The host starts the poll and picks restaurants, and everyone who joined votes on where to eat.
7. When it's time to decide, the host clicks **Pick the winner** and spins the roulette wheel (if there was not a clear winner). The winner gets saved so everyone sees the same restaurant.
8. Click your profile picture in the navbar to see your profile and edit your bio and interests.
9. If you leave out a required field when creating an activity or signing up, the page shows an error message saying what's wrong instead of saving.

**Project structure:**

```
app/
  app/
    routes/        Pages (home.tsx, profile.tsx, ...) and API routes (api.*.ts)
    components/    Reusable UI (ActivityCard, FoodPoll, dialogs, NavBar)
    lib/           Shared code: schema.ts (Zod schemas), Supabase helpers, poll logic
    services/      Frontend helpers that call the API
    routes.ts      List of every page and API route
  public/          Images and static files
```

## How to Set Up

**Setup:**

Install Node.js (version 22 or newer) and npm by following the instructions [here](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm). You also need Git, which you can get [here](https://git-scm.com/install/).

Then run:

```bash
git clone https://github.com/zcxu-4444/CS320-Hummingbirds-Fall-2026.git activifind
cd activifind/app
npm install
```

This clones our project into a folder called `activifind`, goes into the `app` folder, and installs everything we use.

Next, make a file called `.env` in the `app` folder and put our Supabase info in it (ask the team for these):

```
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

Don't commit this file.

**Running it:**

```bash
npm run dev
```

Go to `localhost:5173` in your browser and sign in with your UMass Google account.

**Building:**

```bash
npm run build
npm run start
```

Go to `localhost:3000` to see the production build.

**Testing:**

Unit tests:

```bash
npm run test:unit
```

Integration tests use a local copy of Supabase, so open [Docker Desktop](https://www.docker.com/products/docker-desktop/) first. Then from the `activifind` folder run:

```bash
npx supabase start
```

Copy `app/.env.test.example` to `app/.env.test.local` and paste in the two keys it prints. Then from the `app` folder run:

```bash
npm run test:integration
```

If you pulled new database changes, run `npx supabase db reset` first.

## Deployment

The app is live at **[cs-320-hummingbirds-fall-2026.vercel.app](https://cs-320-hummingbirds-fall-2026.vercel.app)**.

It's hosted on [Vercel](https://vercel.com/), which builds the `app` folder and runs our React Router server. Every push to `main` deploys again on its own, and every pull request gets its own preview link. Supabase is still the database and sign-in.

Database changes don't deploy with Vercel. When a pull request adds a file to `supabase/migrations`, run it on our Supabase in the SQL Editor too.

## Challenges

- **Merge conflicts:** with 7 people working in the same files, a lot of pull requests touched the same code. We started merging `main` into our branches more often and reviewing each other's PRs before merging.
- **Keeping data consistent:** the frontend and the API used to check data in different ways. Moving to one shared Zod schema fixed that.
- **Picking the food roulette winner:** at first the wheel picked a random winner in each person's browser, so everyone could see a different result. We moved the pick to the server so the winner is saved once and everyone sees the same one.
- **Sign-in for the API:** the API first only accepted login tokens, which broke requests from the real app. We switched to the sign-in cookie, so the browser handles it automatically.

## Future Features

- **Interest filter:** show activities on Discover that match your interests.
- **Private activities:** host invite-only activities that people join with a code.
- **Activity details on cards:** show the time, location, and spots left right on each card.
- **Mobile view:** make every page work well on phones.
- **Better reporting:** send reports to moderators instead of an email address.

## Credits

**Team Hummingbirds:**

- Noah Lev Bartell-Mangel ([@camelid](https://github.com/camelid))
- Hayden Ng ([@haydenng12](https://github.com/haydenng12))
- Aarav Singh ([@Aaravs27](https://github.com/Aaravs27))
- Anshu Anjna ([@anshuanjna](https://github.com/anshuanjna))
- Dennis Fong ([@dfong-tech](https://github.com/dfong-tech))
- Pihul Nyati ([@pnyati27](https://github.com/pnyati27))
- Yash Sawhney ([@yashsawhney06](https://github.com/yashsawhney06))

**Manager:** Zhuoran (Cathy) Xu ([@zcxu-4444](https://github.com/zcxu-4444))

**Customer:** Jacob Allen

**Resources we used:**

- [React Router docs](https://reactrouter.com/)
- [Supabase docs](https://supabase.com/docs)
- [Material UI docs](https://mui.com/material-ui/)
- [Zod docs](https://zod.dev/)
