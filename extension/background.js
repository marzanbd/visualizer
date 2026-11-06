// AURA Chrome Extension Service Worker
chrome.runtime.onInstalled.addListener((details) => {
  // When installed, immediately open visualizer in a new full tab!
  chrome.tabs.create({
    url: chrome.runtime.getURL("index.html"),
  });
});

chrome.action.onClicked.addListener(() => {
  // When toolbar icon is clicked, open visualizer in a new tab!
  chrome.tabs.create({
    url: chrome.runtime.getURL("index.html"),
  });
});
