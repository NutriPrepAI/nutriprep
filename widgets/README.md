# NutriPrep on phones

The web install works on iPhone and Android without a developer account. Open **Install** on Home or **Install NutriPrep** on Profile. In Safari choose **Share → Add to Home Screen → Add**. Web installation creates a Home Screen icon. A live step widget needs native support.

## Android

The Android test build includes the full interface and exercise clips in the APK, a hardware step counter and a launcher widget. It uses the existing package ID so a build signed with the same certificate can update the older companion. Android 8 or newer and a current Android System WebView are required. The hardware counter is optional. Use email and password to sign in, or **Explore sample profile**. Email confirmations and reset links open the configured web site. In the APK, calendar export is available for reminders. Web push uses the installed web version.

1. From the repository root, run `npm ci` then `npm run mobile`. This refreshes the web bundle and copies the public files into the Android assets directory. Repeat after each web change.
2. Open `widgets/android` in Android Studio with JDK 17, Android SDK 35 and Gradle 8.9, or run `gradle :app:assembleDebug` there. Keep signing keys outside the repository. A test build does not publish a store listing.
3. For a private download, run `NP_ANDROID_APK=/absolute/path/to/signed.apk npm start` at the repository root. The Android tab in **Install** offers that file. Install only trusted APKs.
4. In NutriPrep open **Profile → Steps widget → Start counting**. Grant physical activity and notification access. Select **Add to Home screen** or choose NutriPrep in your launcher’s widget picker. The first sensor reading sets the baseline. Earlier steps and pauses are excluded. Android can batch updates. Restart after a reboot.
5. Choose **Review in NutriPrep** to propose today's reading. **Save steps** replaces the previously logged daily total. Avoid adding a tracked walk again if the day total includes it.

For outdoor sessions in the APK, open **Run/Walk → Walk / Run → Outdoor**, choose **Allow GPS** and then **Track with screen locked**. Android web installs from Chrome pause when the screen locks. Start the session while the app is visible. Grant precise location, physical activity and notifications. Wait for the recording notification before locking. If a screen-on outdoor session pauses, tap **Resume with screen locked** to start the service without losing earlier totals. Screen-off recording disables auto-pause. The paused gap stays out of the route. A location foreground service records this session and exposes a **Pause** action. Pause or finish to end location access. The daily step counter has its own notification and runs separately, without GPS. Android can batch sensor events. Force stopping the app interrupts both services and removing it from recents stops route recording. Unread GPS points live in memory only and can be lost on process termination.

Test on a phone by recording a short walk, locking the screen, unlocking and checking that elapsed time, steps and route catch up. Pause from the notification and verify there is no connecting line across a pause. Finish, review in History and remove a saved route. Also check denied permissions, no step sensor, low battery mode and reboot. Browser simulations cannot establish hardware accuracy.

Location and camera are requested on use. WebView resolves the configured site origin from the packaged assets with no remote site fallback. Internet access supports Supabase, Gemini via the authenticated functions and product lookups. Optional street maps use tile.openstreetmap.org. Backup and calendar exports open the Android document picker. A captured photo uses a temporary private cache file cleared on the next capture or when the activity is destroyed. Physical-device checks should cover the camera, permissions, video seeking, app resume, backup, editing a scan and the step widget.

## iPhone companion

The optional separate native companion needs Xcode and Apple signing with appropriate entitlements. The iPhone web install above works independently. The companion opens the configured NutriPrep site with the local date and steps in a URL fragment. NutriPrep clears it and asks before saving.

The iOS 17 or later companion uses read-only Apple Health step totals. An App Group shares the latest total and timestamp with WidgetKit. Background delivery and refresh timing are controlled by iOS. The widget can show an older reading while the phone is locked. It is not a real-time sensor display.

1. On a Mac, open `ios/NutriPrepSteps.xcodeproj` in Xcode 16 or newer. Choose an Apple development team with HealthKit and App Groups capability for both targets. Update `NP_BUNDLE_ID` in `Config.xcconfig` to a unique reverse-DNS ID. The extension adds `.widget`. Register the matching `group.<bundle ID>` App Group on both targets. Enable HealthKit and Background Delivery on the app target.
2. For a private web build, set `NP_HOST` to the hostname only and `NP_PATH` to the page path including the final slash.
3. Select the **NutriPrepSteps** app scheme, sign it and run it on an iPhone. Open **Connect Apple Health**, allow read access to Steps, then refresh. If needed, review permissions in Health.
4. Touch and hold the iPhone Home Screen, choose **Edit → Add Widget**, find **NutriPrep Steps**, and choose the small or medium widget. On iOS 17 use the plus button in edit mode.
5. Tap the widget to open the companion and refresh. Tap **Review in NutriPrep** only when you want to propose a new total.

For a device check, compare the count against Health after a short walk. Test access denied, locked phone, refresh after unlock, and the change of day. Tap Review, cancel in NutriPrep, and verify that the previous total remains intact. Repeat, confirm and check the correct diary date.
