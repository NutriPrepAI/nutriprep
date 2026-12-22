# NutriPrep Steps

These home-screen widgets show counts from the phone. They run independently of the NutriPrep web app. They do not require a NutriPrep password, Supabase key, or Strava registration.

Open the companion and tap **Review in NutriPrep** to send today's count and local date to the website. The link uses a URL fragment so the web server does not receive the count in an HTTP request. The browser can see this sensitive value. The app clears the fragment when it loads and asks for confirmation. **Save steps** replaces the existing total. Do not add a walk on top of a daily total that already includes it.

Use a web build that includes the steps feature. In the repository, both projects default to the GitHub Pages address for use after an approved release. For a private build point them at the preview URL as described below. The personal preview requires the owner’s ChatGPT session and may expire. A phone running the companion can count steps without that web connection.

## Android

Android 8 or later and a hardware step counter are required. The app has no internet permission and uses local shared preferences. It listens for step-counter events through a foreground service while counting is enabled. Android can batch updates. The first reading on each start sets the baseline, so earlier steps and steps during a pause are excluded. The count rolls over on the phone’s local day. Reopen the app after a reboot or if the system stops the service.

1. Install the preview APK on a supported phone. Open **NutriPrep Steps** and tap **Start counting**. Allow physical activity and notifications when prompted.
2. Choose **Add to Home screen**. If the launcher does not support pinning, touch and hold the Home screen, choose **Widgets**, then drag **NutriPrep Steps** into place.
3. Tap the widget to pause, restart or review the count in NutriPrep. Check the date and existing total before saving.

To build from source, open the Android folder in Android Studio with JDK 17, Android SDK 35 and Gradle 8.9. Run the app on a phone. The project also supports the following build command with a locally installed Gradle. Override the URL with an HTTPS address that ends in a slash.

```sh
gradle :app:assembleDebug -PnutriprepUrl=https://your-preview.example/
```

## iPhone

The iOS 17 or later companion uses read-only Apple Health step totals. An App Group shares the latest total and timestamp with WidgetKit. Background delivery and refresh timing are controlled by iOS. The widget can show an older reading while the phone is locked. It is not a real-time sensor display.

1. On a Mac, open `ios/NutriPrepSteps.xcodeproj` in Xcode 16 or newer. Choose an Apple development team with HealthKit and App Groups capability for both targets. Update `NP_BUNDLE_ID` in `Config.xcconfig` to a unique reverse-DNS ID. The extension adds `.widget`. Register the matching `group.<bundle ID>` App Group on both targets. Enable HealthKit and Background Delivery on the app target.
2. For a private web build, set `NP_HOST` to the hostname only and `NP_PATH` to the page path including the final slash. The personal preview archive has this configured.
3. Select the **NutriPrepSteps** app scheme, sign it and run it on an iPhone. Open **Connect Apple Health**, allow read access to Steps, then refresh. If needed, review permissions in Health.
4. Touch and hold the iPhone Home Screen, choose **Edit → Add Widget**, find **NutriPrep Steps**, and choose the small or medium widget. On iOS 17 use the plus button in edit mode.
5. Tap the widget to open the companion and refresh. Tap **Review in NutriPrep** only when you want to propose a new total.

For a device check, compare the count against Health after a short walk. Test access denied, locked phone, refresh after unlock, and the change of day. Tap Review, cancel in NutriPrep, and verify that the previous total remains intact. Repeat, confirm and check the correct diary date.
