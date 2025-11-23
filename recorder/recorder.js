document.addEventListener('DOMContentLoaded', () => {
  // UI Elements
  const setupView = document.getElementById('setup-view');
  const recordingView = document.getElementById('recording-view');
  const reviewView = document.getElementById('review-view');

  const startBtn = document.getElementById('start-btn');
  const stopBtn = document.getElementById('stop-btn');
  const saveBtn = document.getElementById('save-btn');
  const discardBtn = document.getElementById('discard-btn');
  const newRecordingBtn = document.getElementById('new-recording-btn');

  const micToggle = document.getElementById('mic-toggle');
  const sysAudioToggle = document.getElementById('sys-audio-toggle');
  const formatSelect = document.getElementById('format-select');
  const timerDisplay = document.getElementById('timer');
  const previewVideo = document.getElementById('preview-video');

  // State
  let mediaRecorder;
  let recordedChunks = [];
  let stream;
  let audioContext;
  let timerInterval;
  let startTime;
  let finalBlob;

  // --- Event Listeners ---

  startBtn.addEventListener('click', startRecording);
  stopBtn.addEventListener('click', stopRecording);
  saveBtn.addEventListener('click', saveRecording);
  discardBtn.addEventListener('click', resetToSetup);
  newRecordingBtn.addEventListener('click', resetToSetup);

  // Stop recording when browser/tab closes
  window.addEventListener('beforeunload', (e) => {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      e.preventDefault();
      stopRecording();
      // Some browsers require returnValue to be set for beforeunload
      e.returnValue = '';
    }
  });

  // --- Functions ---

  async function startRecording() {
    try {
      const useMic = micToggle.checked;
      const useSysAudio = sysAudioToggle.checked;
      const format = formatSelect.value;

      // 1. Get Screen Stream (Video + System Audio)
      // Note: User must select "Share System Audio" in the picker for system audio to work.
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: useSysAudio // Request audio if system audio is toggled
      });

      // If user cancels picker
      if (!displayStream) return;

      // Handle "Stop Sharing" from browser UI
      displayStream.getVideoTracks()[0].onended = () => {
        stopRecording();
      };

      // 2. Get Mic Stream (if enabled)
      let micStream;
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

      // 3. Mix Audio
      let finalStream = displayStream;

      // If we have both or just mic, we might need to mix
      if (micStream || (useSysAudio && displayStream.getAudioTracks().length > 0)) {
        audioContext = new AudioContext();
        const dest = audioContext.createMediaStreamDestination();

        // Add System Audio
        if (displayStream.getAudioTracks().length > 0) {
          const sysSource = audioContext.createMediaStreamSource(displayStream);
          sysSource.connect(dest);
        }

        // Add Mic Audio
        if (micStream) {
          const micSource = audioContext.createMediaStreamSource(micStream);
          micSource.connect(dest);
        }

        // Combine Video from Display + Mixed Audio
        finalStream = new MediaStream([
          ...displayStream.getVideoTracks(),
          ...dest.stream.getAudioTracks()
        ]);
      }

      stream = finalStream; // Keep reference to stop later

      // 4. Start MediaRecorder
      let mimeType = 'video/webm;codecs=vp9';
      if (format === 'mkv' && MediaRecorder.isTypeSupported('video/x-matroska;codecs=avc1')) {
        mimeType = 'video/x-matroska;codecs=avc1';
      } else if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'video/webm;codecs=vp8'; // Fallback
      }

      recordedChunks = [];
      mediaRecorder = new MediaRecorder(stream, { mimeType });

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunks.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(recordedChunks, { type: mimeType });
        finalBlob = blob;
        showReview(blob);

        // Cleanup tracks
        stream.getTracks().forEach(track => track.stop());
        if (displayStream) displayStream.getTracks().forEach(track => track.stop());
        if (micStream) micStream.getTracks().forEach(track => track.stop());
        if (audioContext) audioContext.close();
      };

      mediaRecorder.start(1000);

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

  function saveRecording() {
    if (!finalBlob) return;

    const url = URL.createObjectURL(finalBlob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;

    const ext = finalBlob.type.includes('matroska') ? 'mkv' : 'webm';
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
  }

  function startTimer() {
    startTime = Date.now();
    timerInterval = setInterval(() => {
      const diff = Date.now() - startTime;
      const date = new Date(diff);
      timerDisplay.textContent = date.toISOString().substr(11, 8);
    }, 1000);
  }

  function stopTimer() {
    clearInterval(timerInterval);
  }
});
