# HBL ScereenRecorder — Windows `.exe` Build Guide

You can build a standalone Windows installer (`HBL ScereenRecorder Setup.exe`) and portable executable (`HBL ScereenRecorder Portable.exe`) on any Windows PC with Node.js 20+.

## Option 1: One-Click Build (Easiest)

1. Export or download this project to your Windows computer.
2. Make sure [Node.js](https://nodejs.org) (LTS) is installed.
3. Double-click **`build-windows-exe.bat`**.
4. When finished, your `.exe` files appear inside the **`release/`** folder:
   - `HBL ScereenRecorder Setup 1.0.0.exe` (creates Desktop & Start Menu shortcuts)
   - `HBL ScereenRecorder Portable 1.0.0.exe` (runs directly without installing)

## Option 2: Manual Commands

```bash
npm install
npm install --no-save electron electron-builder
npm run dist:win
```

## Run in Desktop Dev Mode

```bash
# Terminal 1
npm run dev

# Terminal 2 (after installing electron)
set ELECTRON_DEV_URL=http://localhost:3000 && npx electron electron/main.cjs
```

All features—4K / 60 FPS recording, system loopback + microphone audio, noise cancellation, live annotations, cursor click zoom in/out, and offline IndexedDB library—work inside the `.exe` completely offline.
