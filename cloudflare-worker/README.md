# Vertex 3 automatic game-list publisher

This Worker lets the DEV Console publish only the two game-list files. It does not expose the GitHub token to the browser.

## 1. Create the Worker

1. In Cloudflare, open **Workers & Pages** and create a Worker named `vertex3-game-publisher`.
2. Open **Edit Code**, replace the starter code with the contents of `worker.js` from this folder, and deploy.
3. Copy the Worker's production `workers.dev` URL.

## 2. Add Worker secrets

In the Worker's **Settings → Variables and Secrets**, add these as secrets (not plain-text variables):

- `GITHUB_TOKEN`: a GitHub fine-grained personal access token limited to the `SatoruGojo696/SatoruGojo696` repository, with **Contents: Read and write** permission. No other repository permissions are needed.
- `SESSION_SECRET`: a long, randomly generated secret used to sign short-lived console sessions. Generate it locally; do not post it in chat or commit it to GitHub.

The GitHub token stays in Cloudflare. Never put it in this repository or the DEV Console.

## 3. Protect the sign-in route with Cloudflare Access

The Worker issues a short-lived publishing session only after Cloudflare Access verifies your identity.

1. Open **Zero Trust → Access → Applications** and add a **Self-hosted** application.
2. Set its application domain to your Worker hostname and the path `/connect` (for example, `vertex3-game-publisher.YOUR-SUBDOMAIN.workers.dev/connect`).
3. Create an **Allow** policy that includes only your own verified email address. Choose the email one-time PIN sign-in method if you do not have another identity provider configured.
4. Protect **only** the `/connect` path. Do not enable Worker-wide Access for this Worker; the `/publish` API uses the short-lived signed session created by `/connect`.

Cloudflare's current Worker Access documentation explains path-based protection and the `ctx.access` identity API:
https://developers.cloudflare.com/workers/configuration/cloudflare-access/

## 4. Connect the DEV Console

1. Open the DEV Console and enter your Worker production URL in **Automatic GitHub Publisher**.
2. Select **Connect publisher**. A Cloudflare Access sign-in window will open.
3. Sign in using the email allowed by your Access policy. The window will close after authentication.
4. Public and DEV game-list edits will now automatically publish to GitHub. The export buttons remain as a backup.

The publishing session lasts one hour and is kept only in the open DEV Console tab. Reconnect after it expires or after refreshing the page.

## Files the Worker can change

- `content.jsonc`
- `locked-games/games.json`

All other repository paths are rejected by the Worker.
