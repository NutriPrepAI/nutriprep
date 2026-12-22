# NutriPrep · V23

NutriPrep is an installable fitness and nutrition tracker. Home, Food, Workout, Progress and Profile share a single diary. The AI Coach opens from Home.

## Run locally

Use Node 24 and npm. Both entry pages load the compiled static app from `dist/`. The branch includes the built files for the existing GitHub Pages setup.

```sh
npm ci
npm run build
npm start
```

Open `http://localhost:3000/`. The preview server opens a sample profile by default. It forwards only the five named Supabase function routes, using the caller’s access token. It is intended for personal testing. The static GitHub Pages build opens sign-in first and calls Supabase directly.

Run `npm run build` after changing source files. It refreshes the browser bundles, the alternate `studio23.html` entry and the service worker’s public file list. The worker caches the app shell and static assets. Cloud records and AI responses stay out of that cache.

## Workout plans

Open **Workout → Change Plan**, **My Training Plan → Edit split** or **Profile → Change Plan**. Select **Muscle pairs** to rotate Back & Biceps, Chest & Triceps and Legs & Core across the selected training days. Each day has its own menu. **Custom** also offers these three pairings alongside single muscles and other routines. Changes apply after **Save plan** and leave any in-progress session intact. The local preview can open [the editor](http://localhost:3000/?view=plan) or [the muscle pairs preset](http://localhost:3000/?view=pairs).

Open **Workout → Injuries & health** to [review light exercise options](http://localhost:3000/?view=adapt). The local rules combine equipment, injuries, conditions and movement limits. Review the changes before saving. They filter the workout and session swaps while retaining the original routine. Unrecognised restrictions, free-text notes, conditions requiring individual guidance and empty exercise matches pause automatic recommendations. These suggestions cannot evaluate an injury or provide medical clearance.

Selections are stored in the existing profile record and included in user-exported backups. The app does not attach the selections or restriction notes to coach requests. Anything the user types in chat is part of the message sent to the coach. Meal preferences remain separate.

## Exercise videos

Open **Workout → Exercises** or visit [the local library](http://localhost:3000/?view=exercises). Search by name or filter by muscle and equipment. Select an exercise in your plan or **Watch demo** in a session to review technique without losing your place. The guide offers speed and loop controls, form cues, previous sets and photos where available.

Each built-in movement maps to a local clip in `src/exerciseDemos.js`. Custom exercises without a match retain their instructions and history. Posters and written instructions are available after the app shell caches successfully. Videos load on demand and may require a connection. The player respects reduced-motion preferences. Static hosts should serve MP4 as `video/mp4` and support byte ranges.

[Exercise video credits and licenses](assets/videos/CREDITS.md) include the original recordings and the terms for their adapted clips and posters.

## Release archive

Run `npm run release` with the Info-ZIP `zip` command installed to create `release/NutriPrep-V23.zip`. It contains the sign-in-first static site, exercise videos and license files. The preview proxy, server-side code, tests and legacy pages are excluded. Serve the extracted contents at the configured HTTPS origin, keeping the directory layout intact. Opening the HTML from the filesystem does not support the app's modules or service worker.

## Verification

```sh
npm test
npm run test:e2e
npm audit --omit=dev
```

The browser suite starts a temporary server on port 4315. It uses Chromium with H.264 playback at `/usr/bin/chromium` or `CHROMIUM_PATH`. It verifies video decoding and seeking, the sample profile, offline reloads, phone and desktop layouts, and simulated account, reminder, barcode and Gemini endpoints. The coach tests run the function handler with synthetic requests. Tests do not require production credentials.

## Accounts and storage

- The existing publishable Supabase configuration is in `cloud-config.js`. Leave existing accounts, policies and tables in place. No SQL migration or rerun of `setup.sql` is required.
- A sign-in reads the current user's `nutriprep_records` row. A first edit creates the record if needed. Subsequent saves check the user ID and revision together. If another device has updated the row, export pending changes before reloading. There is no automatic conflict merge.
- The sample is stored separately in this browser. Signing in never imports its entries. It is intended for practice on a private device. Cloud saves require a connection.
- Profile → Account & Backup exports an unencrypted JSON file. Store it privately. Restore validates a NutriPrep backup, asks before replacing the current profile, and downloads the previous data first. Encrypted V14.1 exports must be unlocked with the original app.
- Progress → Import accepts a JSON array or simple CSV with the columns in `health-import-example.csv`. Health imports update only the supplied fields on the specified dates. Body water is a percentage, independent of logged drinks.
- Push scheduling uses the existing Sydney timezone and Supabase reminder tables. On iPhone, install the web app and grant notification permission. Calendar exports are also available. Voice dictation depends on browser speech support.

## Steps and walks

Today’s step count and goal appear on Home. Choose **Start Walk** or open `?view=walk`. Outdoor mode requests motion and location to estimate steps, distance and pace. Indoor mode requests motion alone. A live timer works even if sensors are unavailable. Keep the web app visible and the phone awake. The browser may deny motion, location or screen wake lock. Switching apps or locking the phone pauses the walk. A summary is kept in this tab for recovery, with no route or raw sensor history.

Choose **Finish walk**, correct the readings, and decide whether to add the steps to the starting day. Saving writes a walk summary to Workout → History. Adding steps updates the daily total and Progress. If a phone or watch already logged those steps, leave the addition unchecked. For a separate home-screen widget and instructions, see [NutriPrep Steps](widgets/README.md).

## Apple Health and Strava

Open **Progress → Connect apps**, **Profile → Connect apps** or **Workout → History → Import**. Review the selection before writing data. In **Workout → History**, choose the source to see workout counts, minutes and logged distance. The app skips duplicate Strava IDs and workouts on the same local day that start within one minute of an existing one.

- **Apple Health** reads an iPhone Health export (ZIP with `export.xml` or the XML file itself) locally in a web worker. It supports files and expanded XML up to 2 GiB. Step records are grouped by their recorded local start date and device source. Select one source to avoid adding Watch and phone counts. The totals can differ from Apple’s merged daily steps. Existing step totals are protected by default. Only confirmed daily counts and workout summaries enter the profile. This is a manual import.
- **Strava export** works without an API registration. Choose the Strava ZIP or the extracted `activities.csv` file. The local worker reads only the activity summary columns, uses the device’s time zone for UTC dates and drops ambiguous distances. Pick the individual workouts to keep. The file may contain private activities, so all checkboxes start empty. Supported exports have English column headings, up to 50,000 rows, a CSV up to 16 MiB and an archive up to 2 GiB.
- **Connect with Strava** opens at `?view=strava`. In the sample profile, **Log in to Strava** opens the official website in a separate tab. This alone does not grant access. Select **Sign in to NutriPrep** for the consent flow. Signed-in users can also choose **Connect with Strava** directly on Progress or Workout → History. A direct link alone never starts consent. The app uses the authenticated `strava-sync` function. Register the app at [Strava API settings](https://www.strava.com/settings/api). Set the Authorization Callback Domain to the hostname serving the app, without a scheme or path. For GitHub Pages this is `nutriprepai.github.io`. Store `STRAVA_CLIENT_ID` and `STRAVA_CLIENT_SECRET` in Supabase Edge Function Secrets. Use the same host for sign-in, consent and return. The browser verifies state, account and expiry before sending the single-use code. Supabase exchanges it for read access and returns up to 200 non-private activity summaries from the last 90 days. Access and refresh tokens are never saved. Each sync starts in the app and requests consent. Check the Strava app’s athlete capacity before wider use.

## Gemini

Use **Food → Describe your meal** or **AI Scan → Text**. The authenticated `food-text` function validates the current user with Supabase Auth, then sends only the description to Gemini with a structured response schema. Review the detected foods, weights and nutrients before adding to the diary. The original description is not saved with the meal. Sample mode recognises a limited list locally, including the three examples shown. Estimates vary with preparation and serving sizes.

The existing `food-scan` function analyses photos only after the user selects Analyse photo. Review the portions and nutrition before adding the meal. Coach messages and a short recent history go to `fitness-coach`. A checkbox controls whether to include daily totals, goals, diet and workout focus. Sample guidance uses local rules and sample portions use prefilled values.

The coach source is in `supabase/functions/fitness-coach/index.ts`. It verifies the bearer token with Supabase Auth, rejects anonymous accounts and uses the existing server-side `GEMINI_API_KEY` and optional `GEMINI_MODEL`. Its per-worker burst limit supplements provider quotas. Keep all service keys and Gemini credentials out of the browser and repository.

The live functions allow the GitHub Pages origin. For sign-in by email or password reset, the intended return URL must be allowed in Supabase Auth. A temporary preview URL may fall back to the configured production site.

Asset provenance and licenses are recorded in [assets/credits.txt](assets/credits.txt).
