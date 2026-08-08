<div align="center">

<img src="./assets/mscreen-banner.svg" width="100%" alt="MScreen — a fast, private screen recorder">

# MScreen

A fast, private, beautifully simple **screen recorder** for Windows, macOS, and Linux.
Record your whole screen, a single window, or any region — with system audio and an optional microphone — and everything stays on your disk. No account, no cloud, no tracking.

</div>

---

## Highlights

- **Three capture modes** — full screen, a specific window, or a drag-selected region
- **System audio + microphone** — mixed live, with a mic level meter
- **Sticky control dock** — a single red record button, pause/resume, and a live timer always in reach (no floating chrome)
- **Recordings library** — live thumbnails, grid/list views, search, sort, rename, delete, reveal in folder, and a built-in player
- **Built-in player** — real-time progress sync, hover preview that never moves the seekbar, click/drag seeking, volume, and fullscreen
- **Global shortcuts** — start/stop, pause/resume, and show-window hotkeys, fully configurable
- **System tray** — keep recording when the window is closed
- **Privacy-first** — recordings stream straight to your disk over a local `mscreen://` protocol; nothing is ever uploaded
- **Original brand** — an "M in a screen frame" mark rasterized at runtime, no stock icons

## Requirements

- Node.js 20+ and npm
- Windows 10/11, macOS, or a modern Linux desktop

> System audio capture: **Windows** uses display-media loopback; **macOS** captures desktop audio through the desktop-audio stream; **Linux** currently records the screen without system audio (microphone works).

## Getting started

```bash
npm install
npm run dev          # launch MScreen in development mode
npm run typecheck    # type-check main, preload, and renderer
npm run build        # type-check + build for production
npm start            # run the production build
```

Package installers:

```bash
npm run build:win
npm run build:mac
npm run build:linux
```

`npm run icons` regenerates `resources/icon.png`, `icon.ico`, and `icon.icns` from the brand geometry (no binary assets are committed).

## Project structure

```
src/
  shared/          # Types + IPC contract shared by every process
  main/            # Electron main process
    recorder.ts    #   session + chunk writing to disk
    media-handler.ts  # answers getDisplayMedia with the picked source
    region.ts      # fullscreen region-picker window
    media-protocol.ts # privileged mscreen:// scheme with Range support
    storage.ts     # recordings index, rename/delete, disk info
    settings.ts    # persisted settings + sanitization
    windows.ts, tray.ts, shortcuts.ts, displays.ts, events.ts, icon.ts
  preload/         # contextBridge API (window.mscreen)
  renderer/
    index.html     # app entry
    region.html    # region-picker page (separate window)
    src/
      components/  # nav rail, icons, toolbar, capture/audio panels, player, dialogs
      pages/       # Record, Recordings, Settings
      services/    # MediaRecorder engine, format/bitrate resolution
      stores/      # zustand stores (settings, capture, recorder, ui, toasts)
      hooks/, utils/, styles/
```

## How recording works

1. The renderer picks a capture source and audio selection.
2. `recorder.prepare` in the main process allocates a collision-safe filename (`MScreen - <name> - YYYY-MM-DD HH-MM.mp4`) and stores the granted source.
3. The renderer's `getDisplayMedia` is answered by the main process with that source (plus system audio on Windows) — Chromium's own picker is never shown.
4. A `MediaRecorder` encodes the stream in 1-second chunks; region mode and resolution presets crop/scale through a canvas pipeline first (with high-quality smoothing, never upscaling).
5. Chunks stream to the main process, which appends them to disk; on stop, metadata (duration, creation time) is stored in a local index.

Playback and thumbnails load recordings through `mscreen://media/<path>` — a privileged local scheme with HTTP range support, so seeking works in dev and packaged builds alike.

## Design

- Dark, layered UI by default (`#0a0a0a` window, `#131316` surfaces) with a matching light theme
- A grouped icon nav rail with a clear active indicator and a compact mode for narrow windows
- Custom stroke-style icon system — no emoji
- The sticky bottom dock is the only control you need while recording
- Respects `prefers-reduced-motion`

## License

MIT
