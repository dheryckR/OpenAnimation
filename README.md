# OpenAnimation Studio

OpenAnimation Studio is an original, open-source 2D animation and storyboard suite prototype. It combines storyboard planning, frame-based animation, rigging tools, compositing controls, and pipeline/export hooks in one workspace, with a built-in on-device AI assistant for sketch analysis, enhancement, rig generation, 360° turnaround previews, and animation assistance.

> **Important:** This project is an original implementation. It does **not** copy, reverse-engineer, or reuse proprietary Toon Boom code, assets, file formats, or UI.

## Features

- **Storyboard**: Scenes, panels, panel timing/notes, timeline selection, animatic playback.
- **Drawing Canvas**: HTML5/Compose canvas with brush, eraser, line/rect/ellipse tools, size/color controls, clear canvas. Web version uses Pointer Events with pressure sensitivity.
- **Animation**: Layers, frame timeline, FPS, onion skin, frame playback.
- **Rigging**: Bone structure, AI-generated rig overlay, 360° turnaround generation and preview/apply.
- **Compositing**: Preview effect controls (blur, brightness, contrast).
- **Pipeline**: Project metadata and export hooks (PNG, project JSON).
- **AI Assistant + Chat**: Analyze sketch, enhance character, generate rig, generate 360° turnaround, animation/storyboard assist, and chat commands.

## Repository Layout

- `src/` — Web/desktop (Vite + React) app source.
- `src/modules/ai/engine.js` — Local browser AI/image-processing engine.
- `src-tauri/` — Tauri desktop shell scaffold.
- `android/` — Native Android (Kotlin + Jetpack Compose) port scaffold.
- `android-web/` — Android WebView wrapper experiment for the built web app.
- `dist/` — Built web output (can be regenerated).

## Web/Desktop (Vite)

### Requirements
- Node.js 20+

### Run
```bash
npm install
npm run dev
```

### Build
```bash
npm run build
npm run preview
```

## Tauri Desktop

Requires Rust and Tauri prerequisites on a desktop OS.

```bash
npm install
npm run tauri:dev
```

## Android (Native Kotlin)

The native Android port is in `android/`. Build on a machine with Android SDK + JDK 17:

```bash
cd android
./gradlew :app:assembleDebug
```

## AI Chat Commands

Try commands like:
- `analyze sketch`
- `enhance character`
- `generate rig`
- `generate 360 turnaround`
- `assist animation`
- `style comic ink`
- `help`

## Development Notes

- The current AI is deterministic/local prototype logic for responsiveness and offline use. For production-quality character generation and deformation, connect a dedicated ML backend and vector rig solver.
- Android APK building in Termux may require a full Android SDK/build-tools setup not included by default.

## License

MIT — see [LICENSE](LICENSE).
