# VAZHI

VAZHI is an Android app that helps people figure out **which control to use next** on an unfamiliar household appliance. It combines a question in Malayalam or English with a photo of the control panel, then adapts its guidance to the setting visible in the photo.

The goal is to make everyday tasks easier to repeat independently. Someone who usually calls a family member for help can save a routine in their own words and refer to it later, even without an internet connection.

## How it works

**Understand the question.** The user types a question and reviews a single photo from the camera or gallery. With their approval, VAZHI sends the photo and question for online AI interpretation. The user reviews the proposed goal before continuing.

**Guide the next action.** The phone checks the panel indicators locally. If a setting needs to change, VAZHI highlights the relevant control. If the requested setting is already visible, it skips the unnecessary step. If the indicators are unclear, it asks for a clearer photo.

**Save and reuse a routine.** After a fresh photo shows the requested change, the user can confirm the selection, name the routine and add a personal tip. Saved routines and local panel checks work offline on the same phone while the same account remains signed in. New AI questions require an internet connection.

## Current capabilities

The current version supports **selecting Quick Wash on a simulated W1 washing machine**. It distinguishes Cotton from Quick Wash, highlights the Program button when needed and pauses when the indicator lights are obscured. It reads the visible selection; it cannot operate the washer or confirm that a cycle has started.

## Where VAZHI could go next

The same approach could help someone find the volume control on a remote, adjust a fan or choose a setting on a real washing machine. Each device would need reliable control identification and testing. Voice input, sharing routines across family accounts and temporary access for guests are future capabilities.

## Technology and credits

VAZHI uses React Native, Expo, TypeScript and Kotlin, with Supabase Auth for sign-in and SQLite for local routines. It uses `jpeg-js` for image decoding, `react-native-svg` for interface icons and `react-native-url-polyfill` for URL support. [Sign in with ChatGPT](https://developers.openai.com/siwc) and the [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create) support online interpretation. OpenAI assistance through OpenCode helped with development, testing and documentation.
