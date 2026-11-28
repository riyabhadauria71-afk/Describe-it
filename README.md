# Describe It

A web app that describes images on-device using Firebase AI Logic (Gemini Nano in Chrome, with cloud fallback).
Modes: alt text, explain a label/receipt, full description.

## Firebase products used
- **AI Logic** – `getGenerativeModel` with `InferenceMode.PREFER_ON_DEVICE`
- **App Check** – reCAPTCHA v3 (debug token for local runs)
- **Authentication** – anonymous sign-in
- **Firestore** – per-user history, locked down by `firestore.rules`
- **Remote Config** – `modes` JSON (labels + prompts)

## Setup
1. Create a Firebase project; add a Web app; enable AI Logic, Anonymous Auth, Firestore, App Check, Remote Config.
2. Fill in `firebase-config.js`. Register your debug token in App Check.
3. Deploy `firestore.rules`.
4. Serve locally: `npx serve .` (or `python3 -m http.server`) and open http://localhost:3000 in Chrome.
5. Optional Remote Config key `modes` (JSON, same shape as `DEFAULT_MODES` in `app.js`).

## License
MIT
