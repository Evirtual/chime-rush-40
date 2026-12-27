// Only in the Android app: room for the phone's bars, and its back button. Everything else is the web game as it is.
// Loaded in the head, so the sizes are known before the game lays itself out.
(() => {
  const cap = window.Capacitor, root = document.documentElement;
  if (!cap?.isNativePlatform?.()) return;
  root.classList.add('native');
  // MainActivity calls this again whenever the bars change, for example when the phone is turned
  window.appBars = () => {
    const [top, right, bottom, left] = (window.AndroidBars?.sizes() || '0,0,0,0').split(',');
    for (const [side, v] of Object.entries({ top, right, bottom, left })) root.style.setProperty('--safe-area-inset-' + side, v + 'px');
    dispatchEvent(new Event('resize'));
  };
  window.appBars();
  // Back goes one step back in the game (backStep in app.js); with nothing open it leaves the app
  window.appBack = () => {
    if (window.backStep?.()) return 'step';
    cap.nativePromise('App', 'minimizeApp', {}); return 'left';
  };
  cap.addListener('App', 'backButton', () => window.appBack());
})();
