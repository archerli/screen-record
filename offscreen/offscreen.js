let mediaRecorder;
let recordedChunks = [];
let audioContext;
let audioDestination;
let mixedStream;

chrome.runtime.onMessage.addListener(async (message) => {
    if (message.target !== 'offscreen') return;

    if (message.type === 'START_RECORDING_OFFSCREEN') {
        startRecording(message.data);
    } else if (message.type === 'STOP_RECORDING_OFFSCREEN') {
        stopRecording();
    }
});

async function startRecording({ streamId, options }) {
    recordedChunks = [];

    try {
        // 1. Get Desktop Stream (Video + System Audio)
        const desktopStream = await navigator.mediaDevices.getUserMedia({
            audio: options.systemAudio ? {
                mandatory: {
                    chromeMediaSource: 'desktop',
                    chromeMediaSourceId: streamId
                }
            } : false,
            video: {
                mandatory: {
                    chromeMediaSource: 'desktop',
                    chromeMediaSourceId: streamId
                }
            }
        });

        // 2. Get Mic Stream (if requested)
        let micStream;
        if (options.mic) {
            try {
                micStream = await navigator.mediaDevices.getUserMedia({
                    audio: {
                        echoCancellation: true,
                        noiseSuppression: true
                    }
                });
            } catch (e) {
                console.warn("Mic access denied or failed", e);
            }
        }

        // 3. Mix Audio if needed
        if (options.mic && micStream && options.systemAudio && desktopStream.getAudioTracks().length > 0) {
            audioContext = new AudioContext();
            audioDestination = audioContext.createMediaStreamDestination();

            const sysSource = audioContext.createMediaStreamSource(desktopStream);
            const micSource = audioContext.createMediaStreamSource(micStream);

            sysSource.connect(audioDestination);
            micSource.connect(audioDestination);

            // Create a new combined stream
            mixedStream = new MediaStream([
                ...desktopStream.getVideoTracks(),
                ...audioDestination.stream.getAudioTracks()
            ]);
        } else if (options.mic && micStream) {
            // Only Mic (unlikely for screen recorder but possible)
            // If system audio was requested but not available (e.g. Mac system audio requires driver sometimes, or user unchecked "Share Audio")
            // We should still record video + mic
            mixedStream = new MediaStream([
                ...desktopStream.getVideoTracks(),
                ...micStream.getAudioTracks()
            ]);
        } else {
            // Just Desktop (Video + maybe System Audio)
            mixedStream = desktopStream;
        }

        // 4. Start Recorder
        // MimeType check
        let mimeType = 'video/webm;codecs=vp9';
        if (!MediaRecorder.isTypeSupported(mimeType)) {
            mimeType = 'video/webm;codecs=vp8';
        }
        if (options.format === 'mkv' && MediaRecorder.isTypeSupported('video/x-matroska;codecs=avc1')) {
            mimeType = 'video/x-matroska;codecs=avc1';
        }

        mediaRecorder = new MediaRecorder(mixedStream, { mimeType });

        mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                recordedChunks.push(event.data);
            }
        };

        mediaRecorder.onstop = async () => {
            const blob = new Blob(recordedChunks, { type: mimeType });

            // Save to IndexedDB so the Review page can pick it up
            await saveRecordingToStorage(blob);

            // Notify background
            chrome.runtime.sendMessage({ type: 'RECORDING_COMPLETE' });

            // Cleanup
            mixedStream.getTracks().forEach(track => track.stop());
            if (micStream) micStream.getTracks().forEach(track => track.stop());
            desktopStream.getTracks().forEach(track => track.stop());
            if (audioContext) audioContext.close();
        };

        mediaRecorder.start(1000); // Slice every second

        // Handle stream end (user clicks "Stop sharing" in browser UI)
        desktopStream.getVideoTracks()[0].onended = () => {
            stopRecording();
        };

    } catch (err) {
        console.error("Error starting recording:", err);
    }
}

function stopRecording() {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
    }
}

// IndexedDB Helper
function saveRecordingToStorage(blob) {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('ScreenRecorderDB', 1);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            db.createObjectStore('recordings', { keyPath: 'id' });
        };

        request.onsuccess = (event) => {
            const db = event.target.result;
            const transaction = db.transaction(['recordings'], 'readwrite');
            const store = transaction.objectStore('recordings');

            // We only keep one recording for now (the latest)
            const record = {
                id: 'latest',
                blob: blob,
                timestamp: Date.now()
            };

            const putRequest = store.put(record);

            putRequest.onsuccess = () => resolve();
            putRequest.onerror = () => reject(putRequest.error);
        };

        request.onerror = () => reject(request.error);
    });
}
