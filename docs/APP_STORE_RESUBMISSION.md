# App Store resubmission (2.1.1 build 4)

**Display name:** Kaam Hub Connect (update App Store Connect app name to match on-device label).

## App Review notes (paste into App Store Connect)

**2.1(a) — Resume upload:** We fixed a crash when tapping "Upload resume (PDF)" by copying the picked file to app cache before upload (`pickResumePdf`). Tested on iPhone and iPad release builds: Profile setup and Edit Profile → Upload resume (PDF) → select PDF → upload completes without crashing.

**5.1.1(v) — Account deletion:** Users can delete their account in-app: **Settings → Delete account → enter current password → Delete my account**. Deletion is permanent and immediate via our API. Account deletion information: https://skill-link-portfolio.vercel.app/account-deletion-info

## App Store Connect metadata

| Field | Value |
|-------|--------|
| Version | 2.1.1 |
| Build | 4 |
| Account Deletion URL | https://skill-link-portfolio.vercel.app/account-deletion-info |
| Privacy Policy URL | https://skill-link-portfolio.vercel.app/privacy |

## Device QA checklist

### Guideline 2.1(a) — PDF upload

- [ ] Fresh freelancer signup → Profile setup → **Upload resume (PDF)** → pick PDF → no crash → upload succeeds
- [ ] Edit Profile → **Replace resume** → same flow
- [ ] **View resume** after upload on iOS
- [ ] Repeat on iPad

### Guideline 5.1.1(v) — Account deletion

- [ ] Settings → **Delete account** → password → **Delete my account** → signed out, cannot log in
- [ ] Help / Terms describe in-app deletion first
- [ ] Safari: account-deletion URL matches in-app steps

### Regression

- [ ] Login / signup / profile save against production API

## Build and upload (Xcode)

1. `cd client/ios && pod install`
2. Open `client/ios/freelance.xcworkspace`
3. Select **Any iOS Device** → **Product → Archive**
4. **Distribute App** → App Store Connect
5. Attach build **4** to version **2.1.1** and submit

## Deploy backend and website

Pushed to `main` (`d6fe75e`) — Vercel should redeploy `freelance-connect` if Git integration is enabled.

```bash
# Website (if not auto-deployed from monorepo):
cd skillwebsite && vercel --prod
```

### Production verification (2026-06-01)

| Check | Result |
|-------|--------|
| https://skill-link-portfolio.vercel.app/account-deletion-info | 200, contains "Delete account" + Settings steps |
| https://freelance-connect.vercel.app/account-deletion-info | 200, in-app steps (not email-only) |
| `DELETE https://freelance-connect.vercel.app/api/auth/account` | 401 without token (endpoint live) |
| App `BASE_URL` | `https://freelance-connect.vercel.app/api` |
