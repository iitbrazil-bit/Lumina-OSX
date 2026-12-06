/**
 * Lumina OS X — Service Worker (background)
 */
chrome.action.onClicked.addListener(async () => {
  try {
    await chrome.tabs.create({ url: chrome.runtime.getURL('os.html') });
  } catch (err) {
    console.error('[Lumina OS X] Falha ao abrir o Lumina OS X:', err);
  }
});
