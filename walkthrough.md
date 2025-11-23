# Screen Recorder Extension Walkthrough

## Overview
This is a Snagit-style screen recorder extension that opens in a full browser tab. It records screens/windows (including Teams Meetings) with system audio and microphone support.

## Architecture Changes (v2.0)

**NEW**: Full-tab interface instead of popup window
- Cleaner, more spacious UI
- Better for recording workflows
- No need for separate offscreen document
- All recording logic happens in the recorder tab

## Features Implemented

1. **Full-Tab Interface**: Opens as a dedicated browser tab (not a small popup)
2. **Source Selection**: Uses `getDisplayMedia` to select Screen, Window, or Tab
3. **Format Selection**: WebM (default) or MKV
4. **Audio Mixing**:
   - System Audio via `getDisplayMedia`
   - Microphone via `getUserMedia`
   - Mixed using `AudioContext`
   - Echo cancellation enabled on microphone
5. **Auto-Stop on Close**: Recording stops when tab/browser closes
6. **Post-Recording**: Preview video, then Save or Discard

## How to Test

1. Open Chrome: `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select `/Users/archerli/githome/screen-record`
5. **Start Recording**:
   - Click extension icon → opens new tab
   - Configure Mic/System Audio toggles
   - Click "Start Recording"
   - Select screen/window
   - ⚠️ Check "Share system audio" for audio capture
6. **Test Audio**:
   - Speak into mic
   - Play music/video
7. **Stop Recording**:
   - Click "Stop" button, OR
   - Close the tab (auto-stops)
8. **Review & Save**:
   - Preview plays automatically
   - Click "Save Recording" to download

## Technical Notes

- **No Offscreen Document**: Since we have a persistent tab, all MediaRecorder/AudioContext logic runs directly in the tab
- **beforeunload Handler**: Ensures recording stops cleanly when tab closes
- **Gradient Background**: Modern, vibrant UI for premium feel
- **Full-Screen Layout**: Centered content with max-width for readability

## Known Limitations

- **System Audio on macOS**: Requires selecting "Entire Screen" (not individual windows)
- **Format**: MP4 export requires transcoding (future enhancement)

## Troubleshooting
- **No Audio?**: Ensure you checked "Share system audio" in the screen picker.
- **Echo?**: Lower your speaker volume or use headphones. The extension enables echo cancellation, but it depends on the OS/Hardware quality.
- **Recording Won't Start?**: Make sure you grant permissions for screen sharing and microphone when prompted
