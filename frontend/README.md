# VAZHI Frontend

Expo SDK 58 + React Native + TypeScript screens, bilingual copy, and W1 panel assets.

## Contents

- `mobile/src/views/GuideView.tsx` — Scanner, ChatGPT connection & model picker, crop consent, analysis state, editable goal review, visual highlight guidance, recheck/retake/confirm, and save flow.
- `mobile/src/views/AccessView.tsx` — VAZHI sign-in and offline-ready local routines list.
- `mobile/src/views/copy.ts` — Reviewed Malayalam (`ml-IN`) and English (`en`) UI strings and error/instruction messages.
- `mobile/src/views/icons.tsx` — SVG icon components (`react-native-svg`).
- `mobile/src/views/sampleProps.ts` — Sample state fixtures for UI previews and tests.
- `mobile/src/views/copy.test.ts` — Unit tests for copy completeness and sample state invariants.
- `demo/panel/` — W1 simulated washer panel images (`1200 × 600` JPEGs: Cotton, Quick Wash, and covered-indicator states) and `w1-boxes.json` pixel coordinates.
- `preview/` — UI walkthrough preview video (`vazhi-ui-preview.mp4`) and landscape alignment check (`landscape-ring-check.png`).
