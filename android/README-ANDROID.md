# OpenAnimation Studio — Android Port

This directory contains a native Android (Kotlin + Jetpack Compose) rewrite of the OpenAnimation Studio prototype.

## Included
- Storyboard/Animation/Rigging/Compositing/Pipeline modes
- Touch drawing canvas (drag gestures) with brush/eraser/shape tools
- Panel timeline, frame timeline, layer/frame state
- On-device AI assist: sketch analysis, enhancement, rig generation, 360° turnaround, animation/storyboard assist
- AI chat panel wired to the same AI actions

## Build
Requires Android SDK, JDK 17, and Gradle/Android Gradle Plugin connectivity.

```bash
cd android
gradle wrapper   # or use an existing Gradle
./gradlew :app:assembleDebug
```

## Notes
- This is an original project; no Toon Boom proprietary code/assets/formats copied.
- AI is deterministic/local image processing for this prototype; production quality should connect a real ML model/backend and vector rig solver.
