// Register a service worker when supported and running on a secure origin.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);

    if (window.location.protocol !== 'https:' && !isLocalhost) {
      console.warn('Service workers require HTTPS or localhost. Current origin:', window.location.origin);
      return;
    }

    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => console.log('SW registered:', reg.scope))
      .catch((err) => console.error('SW register failed:', err));
  });
} else {
  console.warn('navigator.serviceWorker is unavailable in this context.');
}
