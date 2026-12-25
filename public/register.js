// Lets the app open without a connection once it has been loaded once.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
// Asks the phone not to clear saved phrases to free up space.
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
