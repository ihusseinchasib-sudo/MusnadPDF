import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import { AppProvider } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

// Clean temporary _refresh recovery query param if present
if (typeof window !== 'undefined' && window.location.search.includes('_refresh=')) {
  try {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('_refresh');
    window.history.replaceState({}, '', cleanUrl.toString());
  } catch {}
}

// Register MusnadPDF PWA Service Worker in production; unregister & purge stale SW caches in Vite dev mode
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' })
        .then((reg) => {
          if (reg.installing) {
            console.log('[PWA] Service worker installing');
          } else if (reg.active) {
            console.log('[PWA] Service worker active');
          }
        })
        .catch((err) => {
          console.warn('[PWA] Service worker registration failed:', err);
        });
    });
  } else {
    const triggerCleanReload = () => {
      try {
        const lastTs = Number(sessionStorage.getItem('musnad_dev_sw_cleaned_ts') || '0');
        if (Date.now() - lastTs > 10000) {
          sessionStorage.setItem('musnad_dev_sw_cleaned_ts', String(Date.now()));
          window.location.reload();
        }
      } catch {
        // Ignore storage errors
      }
    };

    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'MUSNAD_SW_PURGED') {
        triggerCleanReload();
      }
    });

    (async () => {
      try {
        const hadController = Boolean(navigator.serviceWorker.controller);
        const registrations = await navigator.serviceWorker.getRegistrations();
        let cleaned = false;
        for (const reg of registrations) {
          await reg.unregister();
          cleaned = true;
        }
        if ('caches' in window) {
          const keys = await caches.keys();
          for (const key of keys) {
            await caches.delete(key);
            cleaned = true;
          }
        }
        if (hadController || cleaned) {
          triggerCleanReload();
        }
      } catch {
        // Ignore cleanup errors
      }
    })();
  }
}

const rootElement = document.getElementById('root');
if (rootElement) {
  // Dismiss boot splash immediately
  const splash = document.getElementById('initial-boot-splash');
  if (splash) {
    splash.style.opacity = '0';
    splash.style.pointerEvents = 'none';
    splash.style.display = 'none';
    if (splash.parentNode) {
      splash.parentNode.removeChild(splash);
    }
  }
  if (typeof (window as any).__musnad_dismiss_splash === 'function') {
    (window as any).__musnad_dismiss_splash();
  }

  createRoot(rootElement).render(
    <StrictMode>
      <ErrorBoundary>
        <AppProvider>
          <App />
        </AppProvider>
      </ErrorBoundary>
    </StrictMode>,
  );
}
