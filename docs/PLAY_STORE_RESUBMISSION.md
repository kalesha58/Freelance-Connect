# Google Play resubmission (Kaam Hub Connect)

## Policy issue addressed

**Misleading Claims — app store listing mismatch:** On-device launcher icon/name must match Play Console store listing.

## Code changes in this release

| Item | Value |
|------|--------|
| On-device app name | **Kaam Hub Connect** (`strings.xml`, `CFBundleDisplayName`) |
| Android `versionCode` | 7 |
| Android `versionName` | 1.4.1 |
| Launcher icons | Regenerated from iOS `AppIcon` 1024×1024 (white background) |
| Deep link scheme | `kaamhub://` (share copy; registered on iOS/Android) |

## Play Console (manual — before submit)

1. **Main store listing → App name:** `Kaam Hub Connect` (all locales).
2. **App icon (512×512)** and **Hi-res icon (1024×1024):** Upload the same asset as `client/ios/freelance/Images.xcassets/AppIcon.appiconset/1024.png`.
3. Review screenshots/descriptions for any remaining “Skil Lynk” text.
4. Upload AAB from `client/android/app/build/outputs/bundle/release/app-release.aab`.

## Build AAB

```bash
cd client/android && ./gradlew bundleRelease
```

Use internal testing first; on a device confirm:

- Home screen label: **Kaam Hub Connect**
- Icon matches Play Console preview

## Resubmit note (optional)

> Aligned on-device app name and launcher icon with store listing. Display name is now Kaam Hub Connect; launcher icon matches hi-res store asset.

## Deploy order

1. Server + Cloud Functions (FCM default title `Kaam Hub Connect`)
2. Marketing site (`skillwebsite`) — privacy/terms/account-deletion copy
3. Android AAB → Play
4. iOS archive if submitting to App Store Connect (set display name **Kaam Hub Connect**)
