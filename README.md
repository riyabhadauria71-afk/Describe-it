# Describe It

**A private, on-device image explainer with a built-in chatbot.** Drop in a photo (or take one) and get alt text, a plain-language explanation of a label or receipt, or a full description. Then ask follow-up questions about the picture. The AI runs on your device through **Firebase AI Logic** (Gemini Nano in Chrome), so your photo does not have to leave your computer, and the app keeps working offline.

> Demo video: https://youtu.be/Bt9RdQGI6u8?si=_0s_CzEAky_ilJ9x · Live app / repo: https://github.com/riyabhadauria71-afk/Describe-it

## Why it exists
Labels, receipts and packaging are hard to read for people with low vision, older adults, and anyone facing a language or jargon barrier. Those photos are often private (medicines, bills), so processing them on-device matters.

## Features
- Three modes loaded from **Remote Config**: alt text, explain a label or receipt, full description
- On-device AI with automatic cloud fallback, and a badge that shows which one was used
- **Chatbot** for follow-up questions: answers from the picture first, then general knowledge, and says which. For medicine, food and allergy questions it never claims something is safe for the person and points to a pharmacist or doctor
- Camera capture, drag-and-drop, change and remove image
- Read aloud, large-text toggle, keyboard and screen-reader friendly
- Offline use through a service worker and Firestore offline cache
- Per-user history that syncs when you are back online

## Firebase products used
| Product | How it is used |
|---|---|
| **Firebase AI Logic** | `getGenerativeModel` with `InferenceMode.PREFER_ON_DEVICE` and a cloud fallback model |
| **App Check** | reCAPTCHA Enterprise (Fraud Defense) in production, debug token for local runs; enforced for AI Logic |
| **Authentication** | Anonymous sign-in gives each visitor a private history |
| **Firestore** | `users/{uid}/descriptions`, protected by `firestore.rules`, with offline persistence |
| **Remote Config** | `modes` JSON holds the mode names and prompts, so they can change without a redeploy |

## Run it locally
1. Create a Firebase project, add a Web app, and enable AI Logic (Gemini Developer API), Anonymous Auth, Firestore, App Check and Remote Config.
2. Fill in `firebase-config.js` (Firebase config, reCAPTCHA Enterprise key ID, App Check debug token).
3. Publish `firestore.rules`.
4. Optional: add a Remote Config parameter `modes` (JSON, same shape as `DEFAULT_MODES` in `app.js`).
5. In the project folder run `npx serve .` and open `http://localhost:3000` in **Google Chrome**.
6. For on-device AI, Chrome must support and have downloaded the Gemini Nano model. Check in the console with `await LanguageModel.availability({ expectedInputs: [{ type: "image" }] })`.
7. Load the page once online, then reload, to cache it for offline use.

## App Check debug token
The debug token for judging is provided with the submission. It only works on `localhost` and should be revoked after the contest.

## Limitations
- On-device models can misread images or get facts wrong; answers are not medical advice
- On-device AI needs a supported desktop Chrome; otherwise the app falls back to the cloud
- Offline use needs one prior online visit

## License
MIT
