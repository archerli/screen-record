document.addEventListener('DOMContentLoaded', () => {
  // UI Elements
  const setupView = document.getElementById('setup-view');
  const recordingView = document.getElementById('recording-view');
  const reviewView = document.getElementById('review-view');

  const startBtn = document.getElementById('start-btn');
  const stopBtn = document.getElementById('stop-btn');
  const pauseBtn = document.getElementById('pause-btn');
  const resumeBtn = document.getElementById('resume-btn');
  const saveBtn = document.getElementById('save-btn');
  const discardBtn = document.getElementById('discard-btn');
  const newRecordingBtn = document.getElementById('new-recording-btn');

  const micToggle = document.getElementById('mic-toggle');
  const sysAudioToggle = document.getElementById('sys-audio-toggle');
  const liveMicToggle = document.getElementById('live-mic-toggle');
  const liveSysToggle = document.getElementById('live-sys-toggle');
  const formatSelect = document.getElementById('format-select');
  const timerDisplay = document.getElementById('timer');
  const statusText = document.getElementById('status-text');
  const previewVideo = document.getElementById('preview-video');

  // State
  let mediaRecorder;
  let recordedChunks = [];
  let displayStream;
  let micStream;
  let audioContext;
  let systemSource;
  let micSource;
  let systemGain;
  let micGain;
  let audioDestination;
  let timerInterval;
  let startTime;
  let pausedTime = 0;
  let finalBlob;
  let selectedFormat;

  // --- Event Listeners ---

  startBtn.addEventListener('click', startRecording);
  stopBtn.addEventListener('click', stopRecording);
  pauseBtn.addEventListener('click', pauseRecording);
  resumeBtn.addEventListener('click', resumeRecording);
  saveBtn.addEventListener('click', saveRecording);
  discardBtn.addEventListener('click', resetToSetup);
  newRecordingBtn.addEventListener('click', resetToSetup);

  // Live audio controls during recording
  liveMicToggle.addEventListener('change', toggleMicrophone);
  liveSysToggle.addEventListener('change', toggleSystemAudio);

  // Stop recording when browser/tab closes
  window.addEventListener('beforeunload', (e) => {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      e.preventDefault();
      stopRecording();
      e.returnValue = '';
    }
  });

  // --- Functions ---

  async function startRecording() {
    try {
      const useMic = micToggle.checked;
      const useSysAudio = sysAudioToggle.checked;
      selectedFormat = formatSelect.value;

      // 1. Get Screen Stream (Video + System Audio)
      displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: useSysAudio
      });

      if (!displayStream) return;

      // Handle "Stop Sharing" from browser UI
      displayStream.getVideoTracks()[0].onended = () => {
        stopRecording();
      };

      // 2. Get Mic Stream (if enabled)
      if (useMic) {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true
            }
          });
        } catch (err) {
          console.warn("Mic access denied:", err);
          alert("Microphone access denied. Recording will proceed without mic.");
        }
      }

      // 3. Setup Audio Context with Gain Nodes for dynamic control
      // Only create if we have audio sources
      const hasSystemAudio = displayStream.getAudioTracks().length > 0;
      const hasMicAudio = !!micStream;

      let finalStream;

      if (hasSystemAudio || hasMicAudio) {
        // Create AudioContext for mixing
        audioContext = new AudioContext();
        audioDestination = audioContext.createMediaStreamDestination();

        // Add System Audio if available
        if (hasSystemAudio) {
          systemSource = audioContext.createMediaStreamSource(
            new MediaStream(displayStream.getAudioTracks())
          );
          systemGain = audioContext.createGain();
          systemSource.connect(systemGain);
          systemGain.connect(audioDestination);
          systemGain.gain.value = useSysAudio ? 1 : 0;
        }

        // Add Mic Audio if available
        if (hasMicAudio) {
          micSource = audioContext.createMediaStreamSource(micStream);
          micGain = audioContext.createGain();
          micSource.connect(micGain);
          micGain.connect(audioDestination);
          micGain.gain.value = 1;
        }

        // Combine Video + Mixed Audio
        finalStream = new MediaStream([
          ...displayStream.getVideoTracks(),
          ...audioDestination.stream.getAudioTracks()
        ]);
      } else {
        // No audio sources, record video only
        console.warn('Recording video only - no audio sources available');
        finalStream = new MediaStream(displayStream.getVideoTracks());
      }

      // 4. Start MediaRecorder
      let mimeType = 'video/webm;codecs=vp9';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'video/webm;codecs=vp8';
      }

      recordedChunks = [];
      mediaRecorder = new MediaRecorder(finalStream, { mimeType });

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunks.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const recordingEndTime = Date.now();
        const duration = recordingEndTime - startTime - pausedTime; // in milliseconds

        const blob = new Blob(recordedChunks, { type: mimeType });

        // Fix WebM duration for seekable video
        let fixedBlob = blob; // Default to original blob
        if (selectedFormat !== 'mp4' && mimeType.includes('webm')) {
          statusText.textContent = 'Processing video...';
          try {
            const processed = await fixWebmDuration(blob, duration);
            if (processed && processed.size > 0) {
              fixedBlob = processed;
              console.log('WebM duration fixed successfully');
            } else {
              console.warn('fixWebmDuration returned invalid blob, using original');
            }
          } catch (err) {
            console.error('Failed to fix WebM duration:', err);
            // Continue with original blob
            fixedBlob = blob;
          }
        }

        // Convert to MP4 if requested
        if (selectedFormat === 'mp4') {
          statusText.textContent = 'Converting to MP4...';
          try {
            finalBlob = await convertToMP4(fixedBlob);
          } catch (err) {
            console.error('MP4 conversion failed:', err);
            alert('MP4 conversion failed. Saving as WebM instead.');
            finalBlob = fixedBlob;
          }
        } else {
          finalBlob = fixedBlob;
        }

        showReview(finalBlob);

        // Cleanup
        finalStream.getTracks().forEach(track => track.stop());
        if (displayStream) displayStream.getTracks().forEach(track => track.stop());
        if (micStream) micStream.getTracks().forEach(track => track.stop());
        if (audioContext) audioContext.close();
      };

      mediaRecorder.start(1000);

      // Initialize timer variables for new recording
      startTime = Date.now();
      pausedTime = 0;
      pauseStartTime = 0;

      // Sync live toggles with initial settings and availability
      liveMicToggle.checked = useMic && hasMicAudio;
      liveMicToggle.disabled = !hasMicAudio;  // Disable if no mic available

      liveSysToggle.checked = useSysAudio && hasSystemAudio;
      liveSysToggle.disabled = !hasSystemAudio;  // Disable if no system audio

      // UI Update
      showRecordingUI();
      startTimer();

    } catch (err) {
      console.error("Error starting recording:", err);
      alert("Could not start recording: " + err.message);
    }
  }

  function stopRecording() {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    }
    stopTimer();
  }

  function pauseRecording() {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      mediaRecorder.pause();

      // Record when paused to calculate total paused time
      pauseStartTime = Date.now();

      pauseBtn.classList.add('hidden');
      resumeBtn.classList.remove('hidden');
      statusText.textContent = 'Paused';
      statusText.classList.add('paused');
      stopTimer();
    }
  }

  function resumeRecording() {
    if (mediaRecorder && mediaRecorder.state === 'paused') {
      mediaRecorder.resume();

      // Add the paused duration to total pausedTime
      if (pauseStartTime > 0) {
        pausedTime += Date.now() - pauseStartTime;
        pauseStartTime = 0;
      }

      resumeBtn.classList.add('hidden');
      pauseBtn.classList.remove('hidden');
      statusText.textContent = 'Recording...';
      statusText.classList.remove('paused');
      startTimer();
    }
  }

  function toggleMicrophone() {
    if (!micGain) return;
    const enabled = liveMicToggle.checked;
    micGain.gain.value = enabled ? 1 : 0;
  }

  function toggleSystemAudio() {
    if (!systemGain) return;
    const enabled = liveSysToggle.checked;
    systemGain.gain.value = enabled ? 1 : 0;
  }

  async function fixWebmDuration(blob, duration) {
    // TODO: Implement robust WebM duration fixing
    // Current implementation may corrupt some videos
    // For now, return original blob to ensure playback works

    console.warn('WebM duration fixing temporarily disabled');
    console.log('Recording duration:', duration, 'ms');

    // Simple validation
    if (!blob || blob.size === 0) {
      throw new Error('Invalid blob');
    }

    // Return original blob for now
    // Videos will still be playable, just won't support seeking in some cases
    return blob;

    /* DISABLED - Complex EBML parsing that may cause issues
    const arrayBuffer = await blob.arrayBuffer();
    const view = new DataView(arrayBuffer);
    
    // Find the Duration element in the WebM file (EBML structure)
    // We need to inject the duration value
    
    // WebM uses EBML format where:
    // - 0x4489 is the Duration element ID
    // - Duration is in milliseconds (double/float)
    
    let durationOffset = -1;
    
    // Search for the Duration element (EBML ID: 0x4489)
    for (let i = 0; i < view.byteLength - 8; i++) {
      if (view.getUint8(i) === 0x44 && view.getUint8(i + 1) === 0x89) {
        durationOffset = i;
        break;
      }
    }
    
    if (durationOffset === -1) {
      // Duration element not found, try to inject it
      // This is a simplified approach - we'll append duration to Segment Info
    
      // Create a new buffer with duration element
      const durationElement = createDurationElement(duration);
      const newBuffer = new Uint8Array(arrayBuffer.byteLength + durationElement.length);
    
      // Find Segment Info section (ID: 0x1549A966)
      let segmentInfoOffset = -1;
      for (let i = 0; i < view.byteLength - 4; i++) {
        if (view.getUint8(i) === 0x15 &&
          view.getUint8(i + 1) === 0x49 &&
          view.getUint8(i + 2) === 0xA9 &&
          view.getUint8(i + 3) === 0x66) {
          segmentInfoOffset = i;
          break;
        }
      }
    
      if (segmentInfoOffset === -1) {
        // Can't find insertion point, return original
        console.warn('Could not find Segment Info in WebM file');
        return blob;
      }
    
      // Read the Info section size
      const infoSizeOffset = segmentInfoOffset + 4;
      let infoSize = 0;
      let sizeLength = 1;
    
      // EBML variable-length size reading (simplified)
      const firstByte = view.getUint8(infoSizeOffset);
      if ((firstByte & 0x80) !== 0) {
        infoSize = firstByte & 0x7F;
      } else if ((firstByte & 0x40) !== 0) {
        infoSize = ((firstByte & 0x3F) << 8) | view.getUint8(infoSizeOffset + 1);
        sizeLength = 2;
      } else {
        // More complex size, just return original
        return blob;
      }
    
      // Copy data before insertion point
      const insertPoint = infoSizeOffset + sizeLength + infoSize;
      newBuffer.set(new Uint8Array(arrayBuffer, 0, insertPoint));
    
      // Insert duration element
      newBuffer.set(durationElement, insertPoint);
    
      // Copy remaining data
      newBuffer.set(new Uint8Array(arrayBuffer, insertPoint), insertPoint + durationElement.length);
    
      return new Blob([newBuffer], { type: blob.type });
    } else {
      // Duration element exists, update it
      const newBuffer = new Uint8Array(arrayBuffer);
      const newView = new DataView(newBuffer.buffer);
    
      // Duration is stored as a double (8 bytes) after the element ID (2 bytes) and size (1 byte)
      const durationValueOffset = durationOffset + 3;
    
      // WebM duration is in the timescale of the segment (usually milliseconds)
      const durationInSeconds = duration / 1000;
      newView.setFloat64(durationValueOffset, durationInSeconds * 1000, false); // big-endian
    
      return new Blob([newBuffer], { type: blob.type });
    }
    */
  }

  function createDurationElement(duration) {
    // Placeholder - not used when fixWebmDuration is disabled
    const buffer = new ArrayBuffer(11);
    const view = new DataView(buffer);
    view.setUint8(0, 0x44);
    view.setUint8(1, 0x89);
    view.setUint8(2, 0x88);
    view.setFloat64(3, duration, false);
    return new Uint8Array(buffer);
  }

  async function convertToMP4(webmBlob) {
    // Import FFmpeg (loaded from CDN)
    const { FFmpeg } = await import('https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.6/dist/esm/index.min.js');
    const { toBlobURL } = await import('https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.1/dist/esm/index.min.js');

    const ffmpeg = new FFmpeg();

    // Load FFmpeg core
    await ffmpeg.load({
      coreURL: await toBlobURL('https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.4/dist/esm/ffmpeg-core.js', 'text/javascript'),
      wasmURL: await toBlobURL('https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.4/dist/esm/ffmpeg-core.wasm', 'application/wasm'),
    });

    // Write input file
    const inputData = new Uint8Array(await webmBlob.arrayBuffer());
    await ffmpeg.writeFile('input.webm', inputData);

    // Convert to MP4
    await ffmpeg.exec(['-i', 'input.webm', '-c:v', 'copy', '-c:a', 'aac', 'output.mp4']);

    // Read output file
    const outputData = await ffmpeg.readFile('output.mp4');
    const mp4Blob = new Blob([outputData.buffer], { type: 'video/mp4' });

    return mp4Blob;
  }

  function saveRecording() {
    if (!finalBlob) return;

    const url = URL.createObjectURL(finalBlob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;

    // Determine extension based on blob type or selectedFormat
    let ext = 'webm';
    if (finalBlob.type.includes('mp4') || selectedFormat === 'mp4') {
      ext = 'mp4';
    } else if (finalBlob.type.includes('matroska')) {
      ext = 'mkv';
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    a.download = `screen-recording-${timestamp}.${ext}`;

    document.body.appendChild(a);
    a.click();

    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }

  // --- UI Helpers ---

  function showRecordingUI() {
    setupView.classList.add('hidden');
    recordingView.classList.remove('hidden');
    reviewView.classList.add('hidden');
    // Resize window to be smaller/compact? 
    // chrome.windows.getCurrent((win) => {
    //   chrome.windows.update(win.id, { height: 300 });
    // });
  }

  function showReview(blob) {
    recordingView.classList.add('hidden');
    reviewView.classList.remove('hidden');

    const url = URL.createObjectURL(blob);
    previewVideo.src = url;
    previewVideo.load();

    // Resize window back to accommodate video
    // chrome.windows.getCurrent((win) => {
    //   chrome.windows.update(win.id, { height: 700 });
    // });
  }

  function resetToSetup() {
    reviewView.classList.add('hidden');
    setupView.classList.remove('hidden');
    previewVideo.src = '';
    finalBlob = null;

    // Reset timer variables
    startTime = null;
    pausedTime = 0;
    pauseStartTime = 0;
  }

  function startTimer() {
    // Don't reset startTime if resuming - it should only be set once at recording start
    if (!startTime) {
      startTime = Date.now();
    }

    timerInterval = setInterval(() => {
      // Calculate elapsed time minus paused time
      const elapsed = Date.now() - startTime - pausedTime;
      const date = new Date(elapsed);
      timerDisplay.textContent = date.toISOString().substr(11, 8);
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }
});
