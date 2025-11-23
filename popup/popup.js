document.addEventListener('DOMContentLoaded', async () => {
  const startBtn = document.getElementById('start-btn');
  const stopBtn = document.getElementById('stop-btn');
  const micToggle = document.getElementById('mic-toggle');
  const sysAudioToggle = document.getElementById('sys-audio-toggle');
  const formatSelect = document.getElementById('format-select');
  const settingsView = document.getElementById('settings-view');
  const recordingView = document.getElementById('recording-view');
  const timerDisplay = document.getElementById('timer');

  // Check current status
  const { recordingState } = await chrome.storage.local.get('recordingState');
  if (recordingState === 'recording') {
    showRecordingView();
  }

  startBtn.addEventListener('click', () => {
    const options = {
      mic: micToggle.checked,
      systemAudio: sysAudioToggle.checked,
      format: formatSelect.value
    };
    chrome.runtime.sendMessage({ type: 'REQUEST_RECORDING', options });
    // Close popup is standard behavior, but we might want to keep it open? 
    // Actually, the background will handle the desktop picker. 
    // Once the picker is handled, the recording starts.
    // We can close the popup or show "Initializing...".
    // For now, let's close it, as the user has to interact with the browser picker.
    window.close();
  });

  stopBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'STOP_RECORDING' });
    showSettingsView();
  });

  function showRecordingView() {
    settingsView.classList.add('hidden');
    recordingView.classList.remove('hidden');
    startTimer();
  }

  function showSettingsView() {
    recordingView.classList.add('hidden');
    settingsView.classList.remove('hidden');
    stopTimer();
  }

  let timerInterval;
  function startTimer() {
    chrome.storage.local.get('startTime', (data) => {
      if (data.startTime) {
        timerInterval = setInterval(() => {
          const diff = Date.now() - data.startTime;
          const seconds = Math.floor((diff / 1000) % 60);
          const minutes = Math.floor((diff / 1000 / 60) % 60);
          const hours = Math.floor(diff / 1000 / 3600);
          
          timerDisplay.textContent = 
            (hours > 0 ? hours.toString().padStart(2, '0') + ':' : '') +
            minutes.toString().padStart(2, '0') + ':' +
            seconds.toString().padStart(2, '0');
        }, 1000);
      }
    });
  }

  function stopTimer() {
    clearInterval(timerInterval);
  }
});
