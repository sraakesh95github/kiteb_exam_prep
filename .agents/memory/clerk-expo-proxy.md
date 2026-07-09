---
name: Clerk Expo proxy URL in dev vs production
description: The EXPO_PUBLIC_CLERK_PROXY_URL must NOT be set in the dev script — it causes CORS failures in the Replit dev environment because Expo web and the API server use different subdomains.
---

## Rule

**Never set `EXPO_PUBLIC_CLERK_PROXY_URL` in the `dev` script** in `artifacts/exam-prep/package.json`.

Only set it in `artifacts/exam-prep/scripts/build.js` → `startMetro()` env, as `https://${expoPublicDomain}/clerk`.

## Why

In Replit's dev environment:
- Expo web preview runs on `*.expo.spock.replit.dev`
- The API server / proxy runs on `*.spock.replit.dev` (no `expo.` prefix)

These are different origins. Setting `EXPO_PUBLIC_CLERK_PROXY_URL` in dev causes Clerk's browser JS to load from the API server origin, which is blocked by the browser's CORS policy.

The Clerk proxy is only needed for production (custom domain / `.replit.app`) where both the app and API share the same origin.

## How to apply

- dev script: include `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=$CLERK_PUBLISHABLE_KEY` only
- build.js `startMetro()`: add `EXPO_PUBLIC_CLERK_PROXY_URL: \`https://\${expoPublicDomain}/clerk\``
