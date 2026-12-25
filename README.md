# NutriPrep · V23

NutriPrep is an installable fitness and nutrition tracker. Home, Food, Workout, Progress and Profile share a single diary. The AI Coach opens from Home.

## Run locally

Use Node 24 and npm. Both entry pages load the compiled static app from `dist/`. The branch includes the built files for the existing GitHub Pages setup.

```sh
npm ci
npm run build
npm start
```

Open `http://localhost:3000/`. The preview server opens a sample profile by default. It forwards only the four named Supabase function routes, using the caller’s access token. It is intended for personal testing. The static GitHub Pages build opens sign-in first and calls Supabase directly.

Run `npm run build` after changing source files. It refreshes the browser bundles, the alternate `studio23.html` entry and the service worker’s public file list. The worker caches the app shell and static assets. Cloud records and AI responses stay out of that cache.

## Install NutriPrep

Open **Install** on Home, **Profile → Install NutriPrep** or [the local install sheet](http://localhost:3000/?view=install). The sign-in screen offers the same instructions. Installation requires a trusted HTTPS site or localhost. On iPhone, open in Safari, tap **Share → Add to Home Screen**, keep **Open as Web App** enabled if shown and tap **Add**. No Apple developer account is required. On Android and desktop, a browser install button appears when the browser offers installation. Otherwise use the browser menu. The controls hide in standalone mode. An installed web app may require a fresh sign-in. Sign in with the same NutriPrep account to access cloud data.

The local preview can optionally serve a signed Android test APK. Set `NP_ANDROID_APK` to the absolute path of that build when starting the server. Only that file is available through the fixed download URL. The static site does not include the APK. See [Android build and widget notes](widgets/README.md).

## Reuse previous meals

In **Food → Diary → Previous meals**, choose a logged day, select individual entries or **Select all**, then tap **Add to today**. The destination follows the diary date. You can also open an older day's diary and tap **Copy to today**. **Copy yesterday** preselects all of yesterday's entries when available.

**Log as** keeps each meal's original category by default. Opening **Previous meals** from a specific meal's plus button selects that category instead. The picker previews calories and protein, flags matching meals and clears the selection when you switch dates. Saving appends independent entries, so editing a copy leaves its original intact. A copied supplement's nutrition does not mark the supplement as taken.

## Daily goals and Auto Trainer

On Home, tap **Goals** or open `?view=cheers`. Edit the four daily targets, preview a celebration or explore the notification messages. Actual celebrations compare today's logged values before and after a change. The preview never edits a record. **Daily cheer settings** opens Reminders. Opt in while signed in on the installed web app. The existing Supabase scheduler handles a daily reminder at the selected time using the device timezone at setup. Update after travel. The service worker rotates generic messages without putting health details in the notification. **Pause daily cheers** disables this schedule across registered devices. Other reminders retain their previous schedules.

Open **Workout → My Plan → Auto Trainer** or `?view=trainer`. Select a focus and 1, 3, 6, 9 or 12 calendar months. Preview the training days before saving. The program uses the current split, equipment, available minutes, completed gym days, logged sets and recent check-in. It starts with a foundation phase, builds when sessions are logged, eases every fourth week and reduces volume in the final phase. Health adjustments take priority. Existing custom exercises and explicit targets are preserved. The trainer suggests reps and rest intervals without increasing the weight automatically. Starting or stopping a goal leaves the workout history and active session intact.

## Workout plans

Open **Workout → Change Plan**, **My Training Plan → Edit split** or **Profile → Change Plan**. Select **Muscle pairs** to rotate Back & Biceps, Chest & Triceps and Legs & Core across the selected training days. Each day has its own menu. **Custom** also offers these three pairings alongside single muscles and other routines. Changes apply after **Save plan** and leave any in-progress session intact. The local preview can open [the editor](http://localhost:3000/?view=plan) or [the muscle pairs preset](http://localhost:3000/?view=pairs).

Open **Workout → Injuries & health** to [review light exercise options](http://localhost:3000/?view=adapt). The local rules combine equipment, injuries, conditions and movement limits. Use **Review workout** to switch between training days. Each day retains its planned focus. Where available, seated alternatives include illustrated steps. Select **Bodyweight** in Change Plan to include these options. Choosing **Chair yoga** saves a weekly preference for the displayed weekday. Switching back to **Tailored** preserves the original routine and logged workouts. If no regular movement matches, the app offers chair yoga when available or pauses the session. Rest days stay free.

At **Start Workout**, select only the guided movements cleared by your clinician. They start unchecked and use reps or breaths without added weight. The same limits filter replacement exercises. Unrecognised restrictions, free-text notes, conditions requiring individual guidance and empty exercise matches pause automatic recommendations. These suggestions cannot evaluate an injury or provide medical clearance.

Selections are stored in the existing profile record and included in user-exported backups. The app does not attach the selections or restriction notes to coach requests. Anything the user types in chat is part of the message sent to the coach. Meal preferences remain separate.

## Exercise videos

Open **Workout → Exercises** or visit [the local library](http://localhost:3000/?view=exercises). Search across names, muscles and equipment. Combine terms such as `cable overhead triceps` or use the filters. Select an exercise in your plan or **Watch demo** in a session to review technique without losing your place. The guide offers speed and loop controls, form cues, previous sets and photos where available.

Each built-in movement maps to a local clip in `src/exerciseDemos.js`. Custom exercises without a match retain their instructions and history. Posters and written instructions are available after the app shell caches successfully. Videos load on demand and may require a connection. The player respects reduced-motion preferences. Static hosts should serve MP4 as `video/mp4` and support byte ranges.

The library has 70 exercises and 68 distinct video clips. To take one to the gym, choose **Save video offline** in the guide. **Offline videos** appears in the library and on the sign-in screen. Anyone using the same browser profile can see the saved public videos. Set history, profile data and personal limits stay outside this viewer. Choose **Remove offline video** in the guide to free space. Clearing browser data or storage pressure can remove downloads.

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
- Standard reminders use the existing Sydney timezone and Supabase reminder tables. Daily cheers use the selected device timezone. On iPhone, install the web app and grant notification permission. Calendar exports are also available. Voice dictation depends on browser speech support.

## Steps, walks and runs

Choose **Run/Walk → Walk / Run** or open `?view=walk`. Select a walk or run and indoor or outdoor tracking. **Allow GPS** checks access before recording. Outdoors, reliable fixes draw a live route and measure distance, recent pace and average pace. Pausing or losing GPS for over a minute starts a new line. Indoor and no-GPS activities use motion and a timer. Enter treadmill distance at the finish.

Keep the phone awake with the web app visible. NutriPrep requests a screen wake lock where supported. Locking or switching away pauses the browser session. Reopening the same tab can recover a paused summary, without coordinates. **Run/Walk → Background steps** explains Apple Health imports. For a locked-screen recording on iPhone, use a compatible workout app and import the summary afterwards.

The route-only display uses Leaflet locally. **Streets** optionally requests map images from OpenStreetMap, which receives your IP and the map areas viewed. Street tiles are never prefetched for offline use. Without connectivity the route line still works.

Finish to review totals and kilometre splits. Correct steps or distance before saving. Leave step addition unchecked if your phone or watch already counted them. Saving syncs totals and splits to the signed-in account. Coordinates are discarded by default. **Keep route on this device** stores a private copy in local browser storage outside account sync and JSON backups. Open **Run/Walk → View history** to see it again or remove just the route. Use a private device. Clearing browser storage removes local routes.

See [phone setup](widgets/README.md) for Android background recording and widgets.

### Running tools

- Set a weekly distance goal in **Run/Walk → This week**. The week starts Monday. Personal bests use saved NutriPrep runs and walks, with complete kilometre splits for pace records. A saved summary can be marked as a favourite. Downloading an activity card creates a PNG with totals only.
- **Plan a route** connects waypoints with straight lines. Choose the plan in the outdoor setup after enabling GPS to see the dashed guide. This does not calculate safe paths or provide turn directions. Named plans, like saved GPS traces, stay in local browser storage. Delete a plan with its bin button. Street tiles are optional.
- Screen-on auto-pause waits for about 12 seconds of stationary GPS readings, then excludes paused time. Move to resume or disable it manually if the signal degrades. Live speed uses recent accepted points. Elevation and estimated ascent require sufficiently accurate altitude readings. Only the ascent total is saved.
- **Pace colours** is available on paused or saved routes with at least two splits. Colours compare splits within this route. Changes in GPS accuracy, sampling, terrain and stops can affect all estimates.

### Workout insights

Open **Workout → Insights** for logged gym days, consecutive training weeks, primary muscle groups and lift records. A day with one or more saved sets counts as a training day. Colours reflect training recency and do not establish physical readiness. One-rep max estimates use weighted sets of 1–10 reps.

During a session use **Reorder**, choose a rest interval, or adjust an active countdown by 15 seconds. Vibration depends on browser support.

**Workout → Insights → Progressive overload** shows the next step for each eligible lift in your plan. Build reps first. When you reach the top of your rep range on every planned set at the same weight in two consecutive workouts for that lift, **My Plan** shows a new weight to try. For example, after two workouts of 3 sets of 12 at 40 kg, you can try 42 kg for 8 reps if both workouts felt comfortable.

Before your first set, tap **Try** or **Keep** to fill in the weight and reps. When several increases fit within 5%, **Adjust the increase** lets you pick a smaller step for your equipment. Edit the numbers to match what you did and tap **Log set**. Subsequent sets start with empty fields. Restricted and lighter sessions skip increases. Active coaching plans offer increases only during the Build phase.

## Apple Health

Open **Progress → Apple Health**, **Profile → Apple Health** or **Workout → History → Import**. Review before saving. Workouts starting within one minute of an existing one on the same day are skipped. Older imports from retired services remain visible under **Imported** and survive backup and restore.

- **Apple Health** reads an iPhone Health export (ZIP with `export.xml` or the XML file itself) locally in a web worker. It supports files and expanded XML up to 2 GiB. Step records are grouped by their recorded local start date and device source. Select one source to avoid adding Watch and phone counts. The totals can differ from Apple’s merged daily steps. Existing step totals are protected by default. Only confirmed daily counts and workout summaries enter the profile. This is a manual import.

For a RENPHO scale, enable Body Fat Percentage sharing from RENPHO Health to Apple Health and check that readings appear in Health before exporting. Select the **Body fat source** in the review, confirm the percentages, then import. The last reading per local day for that source is used. Existing values are preserved by default. **Progress → Metric → Body fat** shows the trend. This uses the Apple Health export and requires no RENPHO credentials.

## Gemini

Use **Food → Describe your meal** or **AI Scan → Text**. The authenticated `food-text` function validates the current user with Supabase Auth, then sends only the description to Gemini with a structured response schema. Review the detected foods, weights and nutrients before adding to the diary. The original description is not saved with the meal. Sample mode recognises a limited list locally, including the three examples shown. Estimates vary with preparation and serving sizes.

The existing `food-scan` function analyses photos only after the user selects Analyse photo. During analysis the scan animation can be cancelled and respects reduced motion. Adjust the portions to update calories, protein, carbs, fat and fibre. Select a meal and choose **Add to log** for the selected date or use **Review & log** to edit totals first. The photo is excluded from the diary. Coach messages and a short recent history go to `fitness-coach`. A checkbox controls whether to include daily totals, goals, diet and workout focus. Sample guidance uses local rules and sample portions use prefilled values.

The coach source is in `supabase/functions/fitness-coach/index.ts`. It verifies the bearer token with Supabase Auth, rejects anonymous accounts and uses the existing server-side `GEMINI_API_KEY` and optional `GEMINI_MODEL`. Its per-worker burst limit supplements provider quotas. Keep all service keys and Gemini credentials out of the browser and repository.

The live functions allow the GitHub Pages origin. For sign-in by email or password reset, the intended return URL must be allowed in Supabase Auth. A temporary preview URL may fall back to the configured production site.

Asset provenance and licenses are recorded in [assets/credits.txt](assets/credits.txt).
