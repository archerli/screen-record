// Open recorder in a new full tab when extension icon is clicked
chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.create({
    url: 'recorder/recorder.html',
    active: true
  });
});
