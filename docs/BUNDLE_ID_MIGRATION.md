# Bundle ID migration — `com.kaamhubconnect.app`

Code is updated to Bundle ID / Android applicationId **`com.kaamhubconnect.app`**. Display name stays **Kaam Hub Connect**. Deep link scheme stays **`kaamhub://`**.

Complete the steps below on **your** Apple Developer account and Firebase before archiving.

## 1. Apple Developer (Identifiers + signing)

1. Sign in at [developer.apple.com](https://developer.apple.com) with **your** team (not the previous developer account).
2. **Identifiers → App IDs → +**
   - Description: Kaam Hub Connect
   - Bundle ID (Explicit): `com.kaamhubconnect.app`
   - Enable **Push Notifications** (and Associated Domains only if you add Universal Links later).
3. **Certificates → + → Apple Distribution** (or reuse an existing Distribution cert for this team).
4. **Profiles → + → App Store Connect**
   - App ID: `com.kaamhubconnect.app`
   - Certificate: your Distribution cert
   - Download is optional if using Xcode Automatic Signing.

## 2. Xcode signing

1. `cd client/ios && pod install`
2. Open `client/ios/freelance.xcworkspace` (not `.xcodeproj`).
3. Select the **freelance** target → **Signing & Capabilities**:
   - Team: **your** Apple Developer team
   - Bundle Identifier: `com.kaamhubconnect.app`
   - Automatically manage signing: ON
4. `DEVELOPMENT_TEAM` was cleared in `project.pbxproj` so Xcode writes **your** Team ID on first sign.
5. Archive: Any iOS Device → **Product → Archive** → Distribute App → App Store Connect.

If signing fails, the Bundle ID is still registered on the other team. Register a unique ID on yours, or wait until the old App ID is released.

## 3. App Store Connect (new listing)

Do **not** reuse the unpublished listing on the other developer account.

1. [App Store Connect](https://appstoreconnect.apple.com) → **My Apps → + → New App**
2. Platform: iOS
3. Name: **Kaam Hub Connect**
4. Bundle ID: `com.kaamhubconnect.app`
5. SKU: e.g. `kaamhubconnect-ios`
6. Fill privacy policy, support URL, screenshots, and age rating under **your** legal name as seller.
7. Upload the new archive; submit from this account only.
8. On the old account: **Remove App** if the listing was never released.

## 4. Firebase (required before push / Auth on device)

Identifier fields in the repo were updated to `com.kaamhubconnect.app`. **`GOOGLE_APP_ID` / `mobilesdk_app_id` are still the old app IDs** until you download fresh configs.

1. Firebase Console → project `skill-link-281a0`
2. Add (or replace) an **iOS** app with Bundle ID `com.kaamhubconnect.app`
3. Add (or replace) an **Android** app with package `com.kaamhubconnect.app`
4. Download and overwrite:
   - `client/ios/freelance/GoogleService-Info.plist`
   - `client/android/app/google-services.json`
5. Confirm `BUNDLE_ID` / `package_name` in those files is `com.kaamhubconnect.app`
6. Cloud Messaging → upload APNs key from **your** Apple team (not the old team)

Until this swap is done, FCM and some Firebase features can fail even if the app launches.

## 5. Verify before submit

- Home screen label: **Kaam Hub Connect**
- Xcode Identity Bundle Identifier: `com.kaamhubconnect.app`
- `kaamhub://` still opens the app
- Android `applicationId` is `com.kaamhubconnect.app` (`./gradlew :app:assembleDebug`)
- New App Store Connect app is under your team only
