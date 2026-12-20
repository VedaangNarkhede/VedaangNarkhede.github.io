const preference = matchMedia('(prefers-color-scheme: dark)');
let saved;
try { saved = localStorage.getItem('portfolio-theme'); } catch {}

function apply() {
  const dark = saved === 'dark' || (saved !== 'light' && preference.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  window.dispatchEvent(new Event('themechange'));
}

apply();
preference.addEventListener('change', apply);

export function mountTheme(button) {
  const sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>';
  const moon = '<path d="M20 14.3A8.6 8.6 0 019.7 4 8.6 8.6 0 1020 14.3Z"/>';
  function sync() {
    const dark = document.documentElement.dataset.theme === 'dark';
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + (dark ? sun : moon) + '</svg>';
    button.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    button.setAttribute('aria-label', button.title);
  }
  function toggle() {
    saved = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('portfolio-theme', saved); } catch {}
    apply();
  }
  button.addEventListener('click', toggle);
  window.addEventListener('themechange', sync);
  sync();
  return () => {
    window.removeEventListener('themechange', sync);
    button.removeEventListener('click', toggle);
  };
}
