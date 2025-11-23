document.addEventListener('DOMContentLoaded', async () => {
    const video = document.getElementById('preview');
    const saveBtn = document.getElementById('save-btn');
    const discardBtn = document.getElementById('discard-btn');

    let recordingBlob;

    try {
        recordingBlob = await getRecordingFromStorage();
        if (recordingBlob) {
            const url = URL.createObjectURL(recordingBlob);
            video.src = url;
            // Requirement: Do not auto play
            video.autoplay = false;
        }
    } catch (err) {
        console.error("Failed to load recording", err);
        alert("Failed to load recording.");
    }

    saveBtn.addEventListener('click', () => {
        if (!recordingBlob) return;

        const url = URL.createObjectURL(recordingBlob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;

        // Determine extension
        const ext = recordingBlob.type.includes('matroska') ? 'mkv' : 'webm';
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        a.download = `recording-${timestamp}.${ext}`;

        document.body.appendChild(a);
        a.click();

        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 100);
    });

    discardBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to discard this recording?')) {
            window.close();
        }
    });
});

function getRecordingFromStorage() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('ScreenRecorderDB', 1);

        request.onsuccess = (event) => {
            const db = event.target.result;
            const transaction = db.transaction(['recordings'], 'readonly');
            const store = transaction.objectStore('recordings');
            const getRequest = store.get('latest');

            getRequest.onsuccess = () => {
                if (getRequest.result) {
                    resolve(getRequest.result.blob);
                } else {
                    resolve(null);
                }
            };

            getRequest.onerror = () => reject(getRequest.error);
        };

        request.onerror = () => reject(request.error);
    });
}
