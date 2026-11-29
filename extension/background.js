// AURA Audio Studio MV3 Service Worker
const STUDIO_URL = chrome.runtime.getURL("index.html");

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    chrome.tabs.create({ url: STUDIO_URL });
  }
});

chrome.action.onClicked.addListener(async (activeTab) => {
  // If user clicked the extension toolbar icon while already on an AURA Studio tab,
  // grant zero-prompt hardware tab audio capture directly to that tab!
  if (activeTab?.id && activeTab.url && activeTab.url.startsWith(STUDIO_URL)) {
    try {
      if (chrome.tabCapture && typeof chrome.tabCapture.getMediaStreamId === "function") {
        chrome.tabCapture.getMediaStreamId({ targetTabId: activeTab.id }, (streamId) => {
          if (!chrome.runtime.lastError && streamId) {
            chrome.tabs.sendMessage(activeTab.id, {
              type: "AURA_TAB_CAPTURE_STREAM_ID",
              streamId,
            }).catch(() => {});
          }
        });
      }
    } catch {}
    return;
  }

  // Otherwise focus an existing AURA tab if open, or open a new one
  try {
    const tabs = await chrome.tabs.query({ url: STUDIO_URL + "*" });
    if (tabs.length > 0 && tabs[0].id) {
      await chrome.tabs.update(tabs[0].id, { active: true });
      if (typeof tabs[0].windowId === "number") {
        await chrome.windows.update(tabs[0].windowId, { focused: true });
      }
      return;
    }
  } catch {}

  chrome.tabs.create({ url: STUDIO_URL });
});

const ALLOWED_FETCH_HOSTS = new Set([
  "www.youtube.com",
  "youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "noembed.com",
]);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== "object") return false;

  if (message.type === "AURA_FETCH_TEXT" && typeof message.url === "string") {
    let parsed;
    try {
      parsed = new URL(message.url);
    } catch {
      sendResponse({ ok: false, error: "Invalid URL" });
      return false;
    }
    if (!ALLOWED_FETCH_HOSTS.has(parsed.hostname)) {
      sendResponse({ ok: false, error: "Host not permitted" });
      return false;
    }

    fetch(message.url, { credentials: "omit" })
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error("HTTP " + res.status))))
      .then((text) => sendResponse({ ok: true, text }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (message.type === "AURA_FETCH_POST" && typeof message.url === "string") {
    let parsed;
    try {
      parsed = new URL(message.url);
    } catch {
      sendResponse({ ok: false, error: "Invalid URL" });
      return false;
    }
    if (!ALLOWED_FETCH_HOSTS.has(parsed.hostname)) {
      sendResponse({ ok: false, error: "Host not permitted" });
      return false;
    }

    fetch(message.url, {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: typeof message.body === "string" ? message.body : "",
    })
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error("HTTP " + res.status))))
      .then((text) => sendResponse({ ok: true, text }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (message.type === "AURA_REQUEST_TAB_CAPTURE") {
    const tabId = sender?.tab?.id;
    if (
      typeof tabId === "number" &&
      chrome.tabCapture &&
      typeof chrome.tabCapture.getMediaStreamId === "function"
    ) {
      chrome.tabCapture.getMediaStreamId({ targetTabId: tabId }, (streamId) => {
        if (chrome.runtime.lastError || !streamId) {
          sendResponse({
            ok: false,
            error: chrome.runtime.lastError?.message || "Tab capture not active yet",
          });
        } else {
          sendResponse({ ok: true, streamId });
        }
      });
      return true;
    }
    sendResponse({ ok: false, error: "tabCapture unavailable" });
    return false;
  }

  return false;
});
