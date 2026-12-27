<div align="center">

# VAZHI

**Which button do I press?**<br>
Visual guidance in Malayalam for a familiar household task.

Android · Smart Living & Everyday Innovation · LOOP IT UP 2026

[Demo steps](#demo) · [Run locally](#build-and-run) · [App source](app/) · [Credits](#stack-and-credits)

![Karthik's UI design: ask in Scanner, follow the highlighted Program button, and reopen a saved routine](frontend/preview/quick-wash-flow.jpg)

*Scanner → Quick Wash guidance → Saved routines*<br>
[Karthik’s 26-second UI preview](frontend/preview/vazhi-ui-preview.mp4) · [Landscape layout](frontend/preview/landscape-ring-check.png)

</div>

The preview uses sample screen states. Available models depend on the signed-in account.

## The problem

When someone at home asks “Which button do I press?”, the answer depends on what the panel shows. A printed list of steps can tell them to change a program that is already selected.

## How VAZHI helps

VAZHI demonstrates one task on the team's **simulated W1 washing machine**: selecting Quick Wash. The user asks a typed question and approves one still image for online interpretation. After the user reviews the goal, the phone reads indicator pixels locally. The user can save the routine with a personal tip and reopen it offline.

## What we observed on Android

| Gallery image | Scanner response |
| --- | --- |
| [Cotton](frontend/demo/panel/w1-cotton.jpg) | Highlights **Program** and keeps confirmation disabled. |
| [Covered indicators](frontend/demo/panel/w1-covered.jpg) | Clears the highlight and requests a clearer image. |
| [Quick Wash](frontend/demo/panel/w1-quick-wash.jpg) | Enables **Confirm** without asking for another press. |

On an Android 13 RMX3780, the saved title and tip returned after a force-stop and cold launch in airplane mode with Wi-Fi off. The three gallery rechecks also worked offline. This test used a previously saved routine on the same phone and account.

## Build and run

Use Node.js 24, npm, JDK 17, Android SDK 37 and a USB-connected Android phone with debugging enabled. Set `ANDROID_HOME` to the SDK directory. The sign-in callback uses a native Android module, so use a native build.

```sh
git clone https://github.com/iamkarthik2004/VAZHI.git
cd VAZHI/app
npm ci
```

Create `.env` in the `app/` directory with your own Supabase project's public settings:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Enable email/password authentication in Supabase and create a confirmed user. Use a publishable key beginning with `sb_publishable_`. Never put a service-role key, password or OpenAI secret in the app. Leave Family sharing disabled.

From `app/`:

```sh
npm run typecheck
npx expo run:android
```

For a standalone build that can restart without the development server, use `npx expo run:android --variant release`.

## Demo

1. Copy the three [W1 JPEGs](frontend/demo/panel/) to the phone's gallery. Open **Routines** (സേവ് ചെയ്തവ), sign in and choose **New Scan**.
2. While online, connect your own eligible ChatGPT account and choose an image-capable model. Open Gallery, select **Cotton** and type “ക്വിക്ക് വാഷ് എങ്ങനെ തിരഞ്ഞെടുക്കാം?” (How do I select Quick Wash?).
3. Tap **Ask**, review the image and approve sending it with the question. Accept the Quick Wash goal if correct.
4. Check the **Program** highlight. Use **Recheck** with the covered image, then with Quick Wash. Confirm the visible selection and save a title and tip. Starting on Quick Wash skips the change needed to teach a new routine.
5. On the standalone build, force-stop VAZHI, enable airplane mode, turn off Wi-Fi and reopen **Routines**. Open the saved guide. Keep the same account signed in; signing out clears its local routines.

## Limits

The interface defaults to Malayalam. New questions require network access and account eligibility. A fresh install has no routines. The phone checks a visible setting; it cannot start a wash or verify a completed cycle. The demo covers the W1 gallery images only. Real appliances, remotes, voice, cross-account sharing and Guest Mode are outside this demo.

## Stack and credits

- **[Karthik](https://github.com/iamkarthik2004):** Scanner and Routines design, bilingual copy, UI previews, simulated W1 artwork and [panel geometry](frontend/demo/panel/w1-boxes.json).
- **[Arjun](https://github.com/Arjuntn2005):** Android integration, indicator reader, account and AI connections, local routines and device testing.
- **App:** [Expo](https://expo.dev/), [React Native](https://reactnative.dev/), React, TypeScript and Kotlin. Expo modules provide camera and gallery access, image processing, SQLite storage, secure storage and browser authentication.
- **Libraries:** [Supabase Auth](https://supabase.com/docs/guides/auth), `@supabase/supabase-js`, `jpeg-js`, `react-native-svg` and `react-native-url-polyfill`. See [package.json](app/package.json) for versions.
- **AI:** Sign in with ChatGPT and the [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create) support online interpretation. OpenAI assistance through OpenCode helped with implementation, tests and documentation.
