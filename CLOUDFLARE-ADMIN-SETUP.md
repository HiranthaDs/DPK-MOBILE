# Cloudflare analytics in admin-key.html

All product management and visitor analytics are in **/admin-key.html** on your website. Apps Script runs the backend in **Code.gs**.

## Create the token

Token name: **DPK Mobile Analytics Read**.

Follow [Cloudflare's Analytics token guide](https://developers.cloudflare.com/analytics/graphql-api/getting-started/authentication/api-token-auth/). Grant **Account / Account Analytics / Read** for your account and **Zone / Analytics / Read** for the website zone. Restrict resources to that account and zone.

Your Zone ID and Account ID are already configured in Code.gs. They identify resources; an API token is still required. Analytics queries use the zone ID.

## Connect and deploy

1. Replace the existing Apps Script **Code.gs** with the supplied file.
2. Keep the bound spreadsheet open and run **configureCloudflare()** from its Apps Script editor. Paste your token into the spreadsheet prompt and approve access. The function verifies analytics access before saving the token in Script Properties. Alternatively, add `CLOUDFLARE_API_TOKEN` directly in **Project Settings > Script Properties**. Keep it server-side; never add it to HTML or a `VITE_` variable.
3. For a new installation, configure `SETUP_ADMIN_PASSWORD`, confirm the spreadsheet and Drive folder settings, then run `setupAdmin()` as the owner. Existing installations can keep their stored settings.
4. Run `testCloudflareConnection_()` in the Apps Script editor and authorize access. Projects using explicit OAuth scopes need `https://www.googleapis.com/auth/script.external_request` alongside existing scopes.
5. Deploy a new web-app version with **Execute as: Me** and **Who has access: Anyone**. Admin operations require server-side password verification.
6. Set `VITE_GOOGLE_APPS_SCRIPT_URL` to the deployment's `/exec` URL.
7. Build and deploy the website, then open **/admin-key.html**, sign in, and select **Visitors & traffic**. Use **Products** for product management.

The website uses React/Vite: deploy the build output and its assets together. The source admin-key.html loads the shared application; it is not a standalone HTML bundle.

## Metrics and limits

Includes visitor estimates, page views, requests, transferred bytes, cache statistics, threats, visits, daily charts, countries, browsers, devices, paths, referring websites, response codes and hostnames where available. Reports support JSON export and a five-minute cache.

The backend checks Cloudflare dataset limits. Dates use UTC; today is incomplete. Each section shows its actual period when plan limits shorten the request. Restricted metrics show **Unavailable**. Daily uniques are never summed into a period total.

These are aggregate metrics for traffic passing through Cloudflare, including assets and bots. Adaptive counts may be sampled. Personal visitor identities and live online-user counts are not available. React navigation may not issue an HTML request, so this is not a full SPA conversion tracker.

## Verification

```text
npm run test:analytics
npx playwright test --grep "admin|analytics"
npm run build
```

Automated tests simulate Cloudflare. Live permissions and data must be verified after configuring your token.
