import React, { ErrorInfo, ReactNode } from 'react';
import { ShieldCheck, RefreshCw, Play, Home, Copy, Check } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  copied: boolean;
  isAutoRecovering: boolean;
}

const isStaleChunkOrHookError = (err: Error | null): boolean => {
  if (!err) return false;
  const msg = `${err.message || ''} ${err.stack || ''}`;
  return /Invalid hook call|reading 'useState'|reading 'useEffect'|reading 'useRef'|reading 'useContext'|reading 'useMemo'|reading 'useCallback'|Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk/i.test(msg);
};

async function purgeBrowserSwAndCaches(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {}
  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {}
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = {
    hasError: false,
    error: null,
    copied: false,
    isAutoRecovering: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    let shouldAutoRecover = false;
    try {
      if (isStaleChunkOrHookError(error)) {
        const lastTs = Number(sessionStorage.getItem('musnad_auto_recover_ts') || '0');
        if (Date.now() - lastTs > 15000) {
          shouldAutoRecover = true;
        }
      }
    } catch {}
    return { hasError: true, error, copied: false, isAutoRecovering: shouldAutoRecover };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    if (this.state.isAutoRecovering || isStaleChunkOrHookError(error)) {
      try {
        const lastTs = Number(sessionStorage.getItem('musnad_auto_recover_ts') || '0');
        if (Date.now() - lastTs > 15000) {
          sessionStorage.setItem('musnad_auto_recover_ts', String(Date.now()));
          purgeBrowserSwAndCaches().finally(() => {
            try {
              const url = new URL(window.location.href);
              url.searchParams.set('_refresh', String(Date.now()));
              window.location.replace(url.toString());
            } catch {
              window.location.reload();
            }
          });
        }
      } catch {}
    }
  }

  private handleReload = () => {
    purgeBrowserSwAndCaches().finally(() => {
      window.location.reload();
    });
  };

  private handleContinue = () => {
    this.setState({ hasError: false, error: null, copied: false, isAutoRecovering: false });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  private handleResetToHome = () => {
    try {
      localStorage.removeItem('sanad_active_tool');
      sessionStorage.clear();
    } catch {}
    this.setState({ hasError: false, error: null, copied: false, isAutoRecovering: false });
    purgeBrowserSwAndCaches().finally(() => {
      window.location.href = window.location.pathname;
    });
  };

  private handleCopyError = () => {
    if (this.state.error?.message) {
      navigator.clipboard.writeText(this.state.error.stack || this.state.error.message);
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 2000);
    }
  };

  public render() {
    if (this.state.hasError) {
      if (this.state.isAutoRecovering) {
        return (
          <div className="min-h-screen bg-stone-900 text-stone-100 flex items-center justify-center p-4 font-sans" dir="rtl">
            <div className="max-w-sm w-full bg-stone-950 border border-stone-800 rounded-3xl p-6 shadow-2xl text-center flex flex-col items-center gap-4 animate-fade-in">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20">
                <RefreshCw className="w-6 h-6 animate-spin" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-base font-bold text-stone-100">جاري تحديث الواجهة تلقائياً...</h1>
                <p className="text-xs text-stone-400 leading-relaxed">
                  يتم مسح النسخ المؤقتة القديمة وتطبيق آخر التحديثات فوراً.
                </p>
              </div>
            </div>
          </div>
        );
      }

      return (
        <div className="min-h-screen bg-stone-900 text-stone-100 flex items-center justify-center p-4 font-sans" dir="rtl">
          <div className="max-w-lg w-full bg-stone-950 border border-stone-800 rounded-3xl p-6 sm:p-8 shadow-2xl text-center flex flex-col items-center gap-5 animate-fade-in">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20 shadow-inner">
              <ShieldCheck className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h1 className="text-xl font-bold text-stone-100">
                {this.props.fallbackTitle || 'تنبيه استعادة استقرار الواجهة'}
              </h1>
              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed max-w-md mx-auto">
                حدث توقف مفاجئ في إحدى أدوات العرض. <strong className="text-emerald-400 font-semibold">نود طمأنتك بأن جميع مستنداتك وملفاتك مشفرة ومحفوظة بنسخ احتياطية تلقائية آمنة 100% على جهازك</strong> ولم تفقد أي جزء من بياناتك إطلاقاً.
              </p>
            </div>

            {this.state.error?.message && (
              <div className="w-full bg-stone-900/90 p-3 rounded-xl text-[11px] font-mono text-amber-400/90 text-left overflow-x-auto max-h-24 custom-scrollbar border border-stone-800 dir-ltr flex items-start justify-between gap-2">
                <span className="break-all">{this.state.error.message}</span>
                <button
                  type="button"
                  onClick={this.handleCopyError}
                  className="p-1 text-stone-400 hover:text-white rounded bg-stone-800 transition shrink-0"
                  title="نسخ تفاصيل الخطأ"
                >
                  {this.state.copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 w-full mt-2">
              <button
                type="button"
                onClick={this.handleContinue}
                className="flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs py-3 px-4 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-95"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>متابعة واستعادة الواجهة</span>
              </button>

              <button
                type="button"
                onClick={this.handleResetToHome}
                className="bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs py-3 px-4 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer border border-stone-700 active:scale-95"
              >
                <Home className="w-4 h-4" />
                <span>الرئيسية</span>
              </button>

              <button
                type="button"
                onClick={this.handleReload}
                className="bg-stone-800/80 hover:bg-stone-700 text-stone-300 font-bold text-xs py-3 px-3 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer border border-stone-700/60 active:scale-95"
                title="تحديث الصفحة"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

/**
 * Isolated Error Boundary for specific tools/panels to prevent full-app crashes
 */
export class IsolatedErrorBoundary extends React.Component<Props, State> {
  state: State = {
    hasError: false,
    error: null,
    copied: false,
    isAutoRecovering: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    let shouldAutoRecover = false;
    try {
      if (isStaleChunkOrHookError(error)) {
        const lastTs = Number(sessionStorage.getItem('musnad_auto_recover_ts') || '0');
        if (Date.now() - lastTs > 15000) {
          shouldAutoRecover = true;
        }
      }
    } catch {}
    return { hasError: true, error, copied: false, isAutoRecovering: shouldAutoRecover };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('IsolatedErrorBoundary caught an error in tool:', error, errorInfo);
    if (this.state.isAutoRecovering || isStaleChunkOrHookError(error)) {
      try {
        const lastTs = Number(sessionStorage.getItem('musnad_auto_recover_ts') || '0');
        if (Date.now() - lastTs > 15000) {
          sessionStorage.setItem('musnad_auto_recover_ts', String(Date.now()));
          purgeBrowserSwAndCaches().finally(() => {
            window.location.reload();
          });
        }
      } catch {}
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, copied: false, isAutoRecovering: false });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public render() {
    if (this.state.hasError) {
      if (this.state.isAutoRecovering) {
        return (
          <div className="w-full p-6 my-4 bg-stone-900/90 border border-stone-800 rounded-2xl text-center space-y-3 animate-fade-in" dir="rtl">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/20">
              <RefreshCw className="w-5 h-5 animate-spin" />
            </div>
            <p className="text-xs text-stone-300 font-semibold">جاري تحديث الأداة ومسح الذاكرة المؤقتة...</p>
          </div>
        );
      }
      return (
        <div className="w-full p-6 my-4 bg-stone-900/90 border border-stone-800 rounded-2xl text-center space-y-4 animate-fade-in" dir="rtl">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto border border-amber-500/20">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-stone-100">
              {this.props.fallbackTitle || 'تنبيه استعادة أداة العمل'}
            </h3>
            <p className="text-xs text-stone-400 mt-1">
              واجهت هذه الأداة استثناءً بسيطاً. يمكنك إعادة تحميل الأداة أو العودة للقائمة الرئيسية دون فقدان مستنداتك المحفوظة.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleReset}
              className="bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold py-2 px-4 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة تهيئة الأداة</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
