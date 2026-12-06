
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

## Screenshots

<table>
  <tr>
    <td align="center"><b>Listening</b></td>
    <td align="center"><b>Recording a pattern</b></td>
    <td align="center"><b>Dictionary</b></td>
  </tr>
  <tr>
    <td><img src="docs/screenshot-listening.png" width="280" alt="Listening view"></td>
    <td><img src="docs/screenshot-recording.png" width="280" alt="Recording view"></td>
    <td><img src="docs/screenshot-dictionary.png" width="280" alt="Dictionary view"></td>
  </tr>
</table>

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

Every push to `main` is built by GitHub Actions and published to GitHub Pages automatically.

## Cloud sync setup (optional)

The app works fully offline without Firebase. To turn on Google Sign-In and cloud sync with your own Firebase project:

1. Create a project in the [Firebase Console](https://console.firebase.google.com/) and register a Web App.
2. Put your own values in `firebase-applet-config.json`. The API key in this repo is a placeholder.
3. In Authentication, enable the Google provider and add your site's domain to the authorized domains.
4. Create a Firestore database and deploy the included `firestore.rules`.

Microphone access and offline caching need a secure connection (`https://` or `http://localhost`).

## Author

Made by [Vincent Kovar](https://github.com/VincentKovar).
