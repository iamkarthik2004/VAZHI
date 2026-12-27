# VAZHI · W1 Android demo

VAZHI helps a household member select Quick Wash on the team's simulated W1 washer. The interface defaults to Malayalam and accepts typed Malayalam or English questions.

## Run

1. From this `app/` folder, run `npm ci` with Node.js 24 and npm. Install JDK 17 and the Android SDK, and connect an Android device with USB debugging enabled.
2. In a local `.env`, set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for your Supabase project. Use a permanent email/password account. Leave Family sharing disabled. Never put private keys or login credentials in the project.
3. Run `npx expo run:android`. The Android sign-in module requires a native build. In Routines, sign in, then return to Scanner. Connect an eligible ChatGPT account and select an image-capable model.
4. Copy the repository's `frontend/demo/panel/` JPEGs to the phone. Choose Cotton from Gallery, ask “How do I select Quick Wash?”, approve the still and accept the goal. Recheck with Quick Wash, confirm and save a named routine. Open Routines after restarting offline on the same phone and account.

## Scope and credits

Online interpretation uses Sign in with ChatGPT and the OpenAI Responses API. The app checks indicator pixels locally, highlights Program for Cotton and pauses on covered indicators. The team observed a saved title and tip after an airplane-mode cold start. A fresh install has no saved routines. Live requests depend on account access. The app cannot verify a wash cycle. General appliances, voice, cross-account sharing and Guest Mode are unavailable in this demo.

Built with Expo, React Native, TypeScript, Supabase Auth, SQLite, SecureStore, jpeg-js, react-native-svg and react-native-url-polyfill. The team supplied the screens and simulated panel artwork. OpenAI assistance via OpenCode supported development and testing.
