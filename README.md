# Screen Recorder Chrome Extension

A powerful Snagit-style screen recorder for Chrome with system audio and microphone support.

![Extension Icon](icons/icon128.png)

## Features

✨ **Full-Tab Interface** - Opens in a dedicated tab for a clean, distraction-free experience  
🎥 **Screen & Window Recording** - Capture your entire screen, specific windows, or browser tabs  
🔊 **System Audio** - Record computer sound (music, videos, calls)  
🎤 **Microphone Support** - Add voice narration with echo cancellation  
🎛️ **Audio Mixing** - Intelligently combines system audio and microphone  
💾 **Multiple Formats** - Save as WebM or MKV  
⏱️ **Real-time Timer** - See exactly how long you've been recording  
🛑 **Auto-Stop** - Recording automatically stops when you close the tab/browser  
📹 **Video Preview** - Review your recording before saving  

## Installation

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable **Developer mode** (toggle in top-right)
4. Click **Load unpacked**
5. Select the `/Users/archerli/githome/screen-record` directory
6. Pin the extension icon to your toolbar (optional)

## Usage

### Starting a Recording

1. **Click the extension icon** in your Chrome toolbar
2. A new tab will open with the recorder interface
3. **Configure your settings:**
   - Toggle **Microphone** on/off
   - Toggle **System Audio** on/off (default: ON)
   - Select output **Format** (WebM or MKV)
4. Click **Start Recording**
5. Select what to share:
   - **Entire Screen** (recommended for system audio)
   - **Window**
   - **Chrome Tab**
6. Make sure to check **"Share system audio"** if you want to capture computer sound

### During Recording

- The timer shows your recording duration
- A pulsing red dot indicates active recording
- Click **Stop** to end the recording
- Or close the browser tab - recording will auto-stop

### After Recording

- Video preview automatically appears
- Click **Save Recording** to download to your computer
- Click **Discard** to cancel
- Click **Start New Recording** to record again

## Technical Details

### Audio Features

- **Echo Cancellation**: Automatically applied to microphone to prevent feedback
- **Noise Suppression**: Reduces background noise from microphone
- **Auto Gain Control**: Normalizes microphone volume
- **Audio Mixing**: Uses Web Audio API to combine system and mic audio

### Browser Requirements

- Chrome/Edge 94+ (Manifest V3 support)
- System audio capture requires macOS 13+ or Windows 10+

### Format Support

- **WebM** (default): Best compatibility, plays in all modern browsers
- **MKV**: Alternative container format

## Troubleshooting

### No System Audio in Recording

**Solution**: Select **"Entire Screen"** when sharing, not just a window. Then check the **"Share system audio"** checkbox in the browser picker.

### Microphone Not Working

**Solution**: Grant microphone permissions when prompted. Check Chrome settings → Privacy → Microphone.

### Recording Stops Unexpectedly

This is expected behavior when you close the recorder tab or browser. If you need continuous recording, keep the tab open.

## Architecture

```
screen-record/
├── manifest.json          # Extension configuration
├── background/
│   └── service-worker.js  # Opens recorder tab
├── recorder/
│   ├── recorder.html      # Main UI
│   ├── recorder.js        # Recording logic
│   └── style.css          # Styling
└── icons/                 # Extension icons
```

## Development

### Key Technologies

- **Manifest V3** - Latest Chrome extension platform
- **MediaRecorder API** - Video/audio capture
- **getDisplayMedia** - Screen sharing picker
- **Web Audio API** - Audio mixing and processing

### Future Enhancements

- [ ] MP4 export (requires transcoding)
- [ ] Pause/Resume functionality
- [ ] Webcam overlay
- [ ] Drawing/annotation tools
- [ ] Cloud upload integration
- [ ] Customizable keyboard shortcuts

## License

MIT License - Feel free to use and modify!

## Support

For issues or feature requests, please open an issue on GitHub.

---

**Made with ❤️ for better screen recording**
