# RakshaCam — Smart CCTV with Automatic Clips

Turns a phone or laptop camera into a smart CCTV, right in the browser.

## Features
- Live camera feed with CCTV-style HUD (REC indicator, clock, motion %)
- On-device motion detection (frame-difference analysis)
- **Automatic clip recording** when motion crosses your sensitivity threshold
- Adjustable sensitivity and clip length (6–30 seconds)
- Alarm beep on event, arm/disarm system
- Snapshots, manual recording, evidence library with timestamped clips
- Download clips/snapshots to share as proof
- Demo mode with a simulated feed to test auto-clipping without a camera

## Honest limits
Browser-based: works while the tab stays open on the camera device; clips are
stored on that device (in-memory until downloaded). 24×7 multi-camera cloud
recording needs a DVR/NVR or backend-connected version.

Built with HTML, CSS and vanilla JavaScript. No data leaves the device.
