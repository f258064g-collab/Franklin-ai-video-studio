# Franklin Studio (Web)

AI-powered text-to-video and image-to-video studio rewritten as a React + TypeScript + Vite + Express web application with Firebase Authentication, Cloud Firestore persistence, and server-side Gemini AI Prompt Director assistance.

## Key Features

- **Google Authentication & Role-Based Studio Access**: Sign in via Firebase Google Auth with automatic profile bootstrap (`users/{uid}`) and admin console access (`admin` role or `/admins/{uid}`).
- **Studio Dashboard**: Hero workspace launcher, live render/prompt/engine metrics, director prompt starters, and recent video generations.
- **Create Studio**:
  - Text-to-Video and multi-image Image-to-Video (up to 4 reference frames, client-resized JPEG payloads).
  - Server-side Gemini AI Prompt Director (`/api/prompt-assistant/text` and `/api/prompt-assistant/image`) producing structured cinematic breakdowns (`sceneDescription`, `subjectMovement`, `cameraDirection`, `lightingMood`, `environmentDetails`, `visualEffects`, `cinematicNotes`, plus style/camera/duration recommendations).
  - Visual style presets, camera movement choreography, motion intensity slider, duration/aspect/quality controls, and live status polling against your configured studio video proxy endpoint (`/api/videos/generate` and `/api/videos/poll`).
- **Gallery & History**: Filter clips (`All`, `Ready`, `Text-to-Video`, `Image-to-Video`, `Needs Setup / Failed`), preview MP4 outputs, download, extend, reuse prompt, regenerate, report issues, and delete.
- **Profile, Engine Config & Admin Console**: Manage creator preferences in Firestore, configure your local video proxy endpoint in `localStorage`, submit/triage support reports, suspend/promote users, and configure global studio settings.

## Running Locally

```bash
npm install
npm run dev
```

The server listens on `http://0.0.0.0:3000`.
