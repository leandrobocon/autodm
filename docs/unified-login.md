# Instagram API with Unified Login (new Meta apps)

Meta no longer offers **"API setup with Instagram login"** to newly created apps. If your app
dashboard only shows **"API setup with Unified login"** (and/or "API setup with Facebook login"),
use this guide instead of [meta-setup.md](meta-setup.md). Existing Instagram Login integrations
keep working with the legacy flow — in AutoDM, pick the flow under **Settings → Instagram →
Login flow**.

Unified Login is Facebook Login for Business with a dashboard **configuration**: permissions are
fixed in the configuration (no `scope` is sent), calls go to `graph.facebook.com`, and the token
is a business-integration system-user token that can be set to never expire. The Instagram
professional account must belong to a **business portfolio**; no Facebook Page is required.

Throughout, `{APP_URL}` is your public URL, e.g. `https://my-replies.vercel.app` (no trailing slash).

## What you need first

- An **Instagram Professional account** (Business or Creator), with
  _Settings → Messages and story replies → Message controls → Connected tools → Allow access to
  messages_ **ON** in the Instagram app. Without it every DM fails.
- A **Meta business portfolio** that owns (or will own) the app, with the Instagram account added:
  business.facebook.com → **Accounts → Instagram accounts → Add**. The login dialog only lists
  accounts in the chosen portfolio.
- Your app deployed over **HTTPS** and the admin password changed.

## 1. Create the app and the configuration

1. developers.facebook.com → **Create app** → use case **Manage messaging & content on
   Instagram**, connected to your business portfolio.
2. **Use cases → Customize** (Instagram) → **API setup with Unified login → 1. Configure your
   app → Create new configuration**.
3. Edit the configuration (**Facebook Login for Business → Configurations → Edit**) so it matches
   what AutoDM needs — trim everything else, because every permission left in needs its own
   App Review case:
   - **Access token:** System-user access token. **Token expiration: Never.**
   - **Assets:** Instagram accounts only. **Untick Ad accounts** — leaving it in makes the consent
     dialog offer to create an ad account.
   - **Permissions:** `instagram_basic`, `instagram_manage_comments`,
     `instagram_manage_messages`. Remove the template's `ads_management`, `ads_read` and
     `instagram_content_publish` unless you use them elsewhere. (Do not pick the
     `instagram_business_*` look-alikes; those belong to the legacy Instagram Login flow.)
4. Note the **Configuration ID** shown on the configuration card.

## 2. Register URLs

- **Redirect URL:** `{APP_URL}/api/instagram/oauth/callback` — register it where the Unified
  login setup asks for the redirect URL (and under Facebook Login for Business → Settings →
  Valid OAuth Redirect URIs if shown). It must match character for character.
- **Webhooks:** in the app's webhook configuration for object **Instagram**, set callback URL
  `{APP_URL}/api/webhooks/instagram` and the verify token from AutoDM **Settings → Instagram**,
  click **Verify and save**, and subscribe to the fields **`comments`**, **`messages`** and
  **`messaging_postbacks`**. This app-level subscription is what delivers events; AutoDM also
  attempts the per-account `subscribed_apps` call on connect/re-subscribe and records the result
  in the webhook diagnostics card.

## 3. Roles for testing (Standard Access)

Until App Review grants Advanced Access, only people with a role on the app can connect:

1. **App roles → Roles → Add people → Instagram Tester** (under Additional roles), enter the
   Instagram username, and accept the invite on Instagram **web** under
   _Settings → Website permissions → Apps and websites → Tester invites_ (not in the mobile app).
2. The Facebook account that signs in during Connect must also have a role on the app, otherwise
   the dialog says "App not active".

## 4. Configure AutoDM and connect

In **Settings → Instagram**:

1. **Login flow:** Unified login (new Meta apps).
2. **Meta App ID / Meta App Secret:** from **App settings → Basic** (the app id at the top of the
   dashboard — there is no separate Instagram app id in this flow). The secret is stored encrypted
   and never shown again.
3. **Config ID:** from step 1.
4. **Preferred Instagram username** (optional): if the grant shares several accounts, AutoDM
   connects this one; otherwise it connects the first shared account.
5. Save, then **Connect Instagram**. You sign in with Facebook (or Instagram), pick the business
   portfolio and share the Instagram account. AutoDM exchanges the code for the system-user token,
   checks the granted permissions, and stores the token encrypted. There is no token refresh:
   with expiration **Never** it stops working only if the app is removed or the account leaves
   the portfolio (Graph error 190) — reconnect from Settings if that happens.

## 5. Live mode and App Review

To answer commenters who have no role on the app you need, in order:

1. **App settings → Basic:** Privacy Policy URL `{APP_URL}/privacy`, Terms of Service URL
   `{APP_URL}/terms`, User data deletion → instructions URL `{APP_URL}/data-deletion`, a category
   and an app icon. AutoDM serves these pages; set your name/contact email in
   **Settings → Account → Public contact** first. (The deauthorize / data-deletion request
   callbacks under Business login settings apply to the legacy flow; fill them in if the dashboard
   shows them: `{APP_URL}/api/instagram/deauthorize` and
   `{APP_URL}/api/instagram/data-deletion`.)
2. **Business Verification** of the portfolio (Business settings → Security centre). Meta may ask
   for documents; decisions can take days to weeks.
3. **App Review** for `instagram_manage_comments` and `instagram_manage_messages` (Advanced
   Access), with a screencast of the comment → DM flow. Make at least one successful API call per
   permission before submitting.
4. Switch the app to **Live**.

Test with an account that has **no role on the app** and does not follow you before promising the
automation publicly: comment the keyword, confirm the public reply + DM arrive, tap the follow
gate button, and confirm the link is released only after following.
