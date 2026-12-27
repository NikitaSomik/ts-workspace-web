// Runs before the first paint, so a chosen theme never flashes the other one. A file, not an
// inline script, because the Content-Security-Policy allows none (ADR 0001).
try {
  const theme = localStorage.getItem('theme');
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme;
  }
} catch {
  // The browser blocks storage: the device's theme stays.
}
