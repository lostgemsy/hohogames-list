// HOHO GAMES - background service worker
// Kept intentionally minimal: all scanning/zipping happens in the DevTools
// panel (panel.js), which has direct access to chrome.devtools.network and
// runs with extension privileges, so no relay is required here.

chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === "install") {
        console.log("[HOHO GAMES] installed. Open DevTools > HOHO GAMES tab to start scanning.");
    }
});
