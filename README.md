
<div align="center">

# 🎵 Solresol Acoustic Decoder

**Hum a tune. Read the message.**

A real-time listener that turns musical notes into Solresol phrases, records melodic patterns, and doubles as a visual dictionary for puzzle decoding.

[**▶ Try the live app**](https://vincentkovar.github.io/solresol-cipher-machine/)

![Solresol Acoustic Decoder in action](docs/demo.gif)

</div>

---

## What is Solresol?

Solresol is a constructed language created by François Sudre in the 1820s. It has only seven syllables, the notes of the scale: **do, re, mi, fa, sol, la, si**. Every word is a short combination of those notes, so a sentence can be sung, played on an instrument, or even signaled with colored flags.

That makes it a perfect fit for puzzles, ciphers and alternate reality games. This app does the decoding for you.

## Features

- 🎤 **Live note listener.** Uses your microphone to hear notes in real time and match them to Solresol phrases.
- 🎼 **Melodic pattern recorder.** Capture a sequence of notes and keep it for later.
- 📖 **Visual dictionary.** Browse Solresol words and see how each one maps to notes.
- 📴 **Works offline.** Installs as a Progressive Web App (PWA) on your phone or desktop.
- ☁️ **Cloud sync.** Saved patterns follow you between devices.

## Screenshots

| Listening | Recording a pattern | Dictionary |
|:---:|:---:|:---:|
| ![Listening](docs/screenshot-listening.png) | ![Recording](docs/screenshot-recording.png) | ![Dictionary](docs/screenshot-dictionary.png) |

## How to use it

1. Open the [live app](https://vincentkovar.github.io/solresol-cipher-machine/).
2. Tap the microphone button and allow microphone access.
3. Sing, hum, whistle or play a melody.
4. Watch the notes appear and turn into Solresol words.
5. Save a pattern to your recordings, or look words up in the dictionary.

**Tip:** Install it to your home screen from your browser's menu for the full app feel and offline use.

## Built with

React · TypeScript · Vite · Tailwind CSS · Firebase · Motion · vite-plugin-pwa

## Run it yourself

```bash
git clone https://github.com/VincentKovar/solresol-cipher-machine.git
cd solresol-cipher-machine
bun install        # or: npm install
cp .env.example .env
bun run dev        # or: npm run dev
```

Then open http://localhost:3000.

## Deployment


Markdown
# Solresol Acoustic Decoder

Real-time musical note to Solresol phrase listener, melodic pattern recorder, and visual dictionary for puzzle decoding with offline PWA support and cross-device cloud sync.

## Features

- **Real-Time Pitch Listener**: Low-latency Web Audio YIN pitch tracking with live waveform/spectrum canvas, movable-Do root transposition (`C`–`B`), A4 reference tuning, and tactile 7-syllable touch/keyboard pads.
- **Melodic Pattern Lab**: Record fast or complex melodic sequences onto an interactive piano-roll timeline, adjust word-pause segmentation dynamically, remove spurious overtones, and replay at `0.5x`, `0.75x`, or `1.0x` speed.
- **Visual Solresol Dictionary**: Searchable dictionary by English meaning, Solresol syllables, or numeric cipher (`1`–`7`) with stenographic glyphs, musical staff notation, reversal antonyms, and audio playback.
- **Offline-First PWA & Cloud Sync**: Works offline via Service Worker caching and local storage, with optional Google Sign-In and Firestore persistence to sync puzzle sessions, calibration settings, and bookmarks across devices.

---

## Local Setup & Installation

### Prerequisites

- **Node.js** `v20+` and **npm**
- A **Firebase** project (optional — required only if you want cross-device Cloud Sync; local offline mode works without Firebase)

### 1. Clone and Install Dependencies

```bash
git clone <your-repository-url>
cd <your-repository-directory>
npm install
2. Configure Firebase (for Cloud Sync)
The Firebase API key in firebase-applet-config.json has been replaced with a placeholder. To enable Google Sign-In and Firestore cloud sync with your own Firebase project:
Create a project in the Firebase Console.
Register a Web App in Project Settings and copy your Firebase configuration values.
Update firebase-applet-config.json in the project root with your credentials:
JSON
{
  "projectId": "YOUR_PROJECT_ID",
  "appId": "YOUR_APP_ID",
  "apiKey": "YOUR_FIREBASE_WEB_API_KEY",
  "authDomain": "YOUR_PROJECT_ID.firebaseapp.com",
  "firestoreDatabaseId": "(default)",
  "storageBucket": "YOUR_PROJECT_ID.firebasestorage.app",
  "messagingSenderId": "YOUR_MESSAGING_SENDER_ID",
  "measurementId": "",
  "oAuthClientId": "",
  "recaptchaSiteKey": ""
}
Note: If you use a named Firestore database instead of the default database, set "firestoreDatabaseId" to that database's ID.
In the Firebase Console:
Go to Authentication → Sign-in method and enable the Google provider.
Under Authentication → Settings → Authorized domains, make sure localhost (and your production domain, if deployed) is listed.
Go to Firestore Database and create your database.
Deploy the included security rules (firestore.rules) using the Firebase CLI:
Bash
npm install -g firebase-tools
firebase login
firebase use YOUR_PROJECT_ID
firebase deploy --only firestore:rules
(Optional) If you configure environment variables locally, copy .env.example to .env:
Bash
cp .env.example .env
3. Run the Development Server
Bash
npm run dev
Open http://localhost:3000 in your browser.
Microphone & PWA Note: Browser microphone access and Service Worker offline caching require a secure context (https:// or http://localhost). When testing on a mobile device over your local network, serve the app over HTTPS.
4. Build for Production
Bash
npm run lint
npm run build
npm run preview
Security Rules & Verification
Lint the Firestore security rules after any changes:
Bash
npx eslint firestore.rules
Review firestore.rules and firebase-blueprint.json before deploying publicly to confirm access rules match your project requirements.
Code


## Author

Made by [Vincent Kovar](https://github.com/VincentKovar).
