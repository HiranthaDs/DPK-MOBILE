import { useEffect, useState } from 'react';

export default function AdminInstall() {
  const [prompt, setPrompt] = useState(null);
  const [guide, setGuide] = useState(false);
  const [installed, setInstalled] = useState(() => matchMedia('(display-mode: standalone)').matches || navigator.standalone);
  const [online, setOnline] = useState(navigator.onLine);
  const [update, setUpdate] = useState(null);
  useEffect(() => {
    let active = true;
    const install = (event) => { event.preventDefault(); setPrompt(event); };
    const done = () => { setInstalled(true); setPrompt(null); };
    const connection = () => setOnline(navigator.onLine);
    window.addEventListener('beforeinstallprompt', install);
    window.addEventListener('appinstalled', done);
    window.addEventListener('online', connection);
    window.addEventListener('offline', connection);
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register('/admin-sw.js', { scope: '/admin-key.html' }).then((registration) => {
        const check = () => { if (active && registration.waiting) setUpdate(registration.waiting); };
        check();
        registration.addEventListener('updatefound', () => registration.installing?.addEventListener('statechange', check));
      }).catch(() => { /* Browser installation remains available without offline support. */ });
    }
    return () => {
      active = false;
      window.removeEventListener('beforeinstallprompt', install);
      window.removeEventListener('appinstalled', done);
      window.removeEventListener('online', connection);
      window.removeEventListener('offline', connection);
    };
  }, []);
  async function install() {
    if (!prompt) { setGuide(!guide); return; }
    try { await prompt.prompt(); await prompt.userChoice; } finally { setPrompt(null); }
  }
  return <aside className="admin-install">
    {!online && <p role="status">You’re offline. Reconnect before loading analytics or saving products.</p>}
    {!installed && <><button className="admin-button admin-button--secondary" onClick={install}>{prompt ? 'Install DPK Admin' : 'Add admin to home screen'}</button>
      {guide && <div className="admin-install-guide"><strong>Install DPK Admin</strong><p><b>Android:</b> Open this page in Chrome, tap the ⋮ menu, then Install app or Add to Home screen.</p><p><b>iPhone / iPad:</b> Open this page in Safari, tap Share → Add to Home Screen → Add. Enable Open as Web App if offered.</p><button onClick={() => setGuide(false)}>Close instructions</button></div>}</>}
    {update && <button className="admin-button" onClick={() => {
      if (!window.confirm('Reload to update? Save any product edits first.')) return;
      navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
      update.postMessage({ type: 'ACTIVATE_UPDATE' });
    }}>Update app</button>}
  </aside>;
}
