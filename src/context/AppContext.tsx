import React, { createContext, useContext, useState, useEffect, useLayoutEffect } from 'react';
import { isRTL } from '../utils/appTranslations';
import { normalizeLangCode } from '../data/i18nSeoStrings';

export type Language = 'ar' | 'en' | 'fa' | 'ku' | 'zh' | 'hi' | 'pt' | 'it' | 'fr' | 'es' | 'ko' | 'ja' | 'fil' | 'ru' | 'de' | 'id' | 'ms_jawi' | 'el' | 'tr' | 'bn' | 'ur' | 'pcm' | 'mr' | 'te' | 'ta' | 'tk_arab';
export type LanguageSetting = 'auto' | 'ar' | 'en' | 'fa' | 'ku' | 'zh' | 'hi' | 'pt' | 'it' | 'fr' | 'es' | 'ko' | 'ja' | 'fil' | 'ru' | 'de' | 'id' | 'ms_jawi' | 'el' | 'tr' | 'bn' | 'ur' | 'pcm' | 'mr' | 'te' | 'ta' | 'tk_arab';
export type Theme = 'light' | 'dark' | 'auto';
export type DeviceMode = 'auto' | 'desktop' | 'mobile';

interface AppContextType {
  lang: Language;
  isRtl: boolean;
  langSetting: LanguageSetting;
  previewLangSetting: LanguageSetting | null;
  setPreviewLangSetting: (setting: LanguageSetting | null) => void;
  setLangSetting: (setting: LanguageSetting) => void;
  setLang: (lang: Language) => void;
  isSystemLangSupported: boolean;
  detectedSystemLang: string;
  theme: 'light' | 'dark'; // The resolved active theme ('light' or 'dark')
  themeSetting: Theme; // 'light' | 'dark' | 'auto' (the user preference)
  previewThemeSetting: Theme | null;
  setPreviewThemeSetting: (theme: Theme | null) => void;
  isDark: boolean;
  setTheme: (theme: Theme) => void;
  autoSaveModified: boolean;
  setAutoSaveModified: (enabled: boolean) => void;
  favorites: string[];
  toggleFavorite: (toolId: string) => void;
  isFavorite: (toolId: string) => boolean;
  deviceMode: DeviceMode;
  setDeviceMode: (mode: DeviceMode) => void;
  isDesktopView: boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const detectSupportedSystemLang = (): { lang: Language | null; rawCode: string } => {
  if (typeof navigator === 'undefined') return { lang: 'ar', rawCode: '' };
  const languages = navigator.languages || [navigator.language || ''];
  const primary = languages[0] || '';
  for (const l of languages) {
    if (!l) continue;
    const code = l.toLowerCase();
    if (code.startsWith('ar')) return { lang: 'ar', rawCode: primary };
    if (code.startsWith('de')) return { lang: 'de', rawCode: primary };
    if (code.startsWith('ru')) return { lang: 'ru', rawCode: primary };
    if (code.startsWith('zh')) return { lang: 'zh', rawCode: primary };
    if (code.startsWith('hi')) return { lang: 'hi', rawCode: primary };
    if (code.startsWith('pt')) return { lang: 'pt', rawCode: primary };
    if (code.startsWith('it')) return { lang: 'it', rawCode: primary };
    if (code.startsWith('fr')) return { lang: 'fr', rawCode: primary };
    if (code.startsWith('es')) return { lang: 'es', rawCode: primary };
    if (code.startsWith('ko')) return { lang: 'ko', rawCode: primary };
    if (code.startsWith('ja')) return { lang: 'ja', rawCode: primary };
    if (code.startsWith('fil') || code.startsWith('tl')) return { lang: 'fil', rawCode: primary };
    if (code.startsWith('id') || code.startsWith('in') || code.startsWith('ind')) return { lang: 'id', rawCode: primary };
    if (code.startsWith('ms-arab') || code.startsWith('ms_jawi') || code.startsWith('jawi')) return { lang: 'ms_jawi', rawCode: primary };
    if (code.startsWith('el') || code.startsWith('ell') || code.startsWith('gre')) return { lang: 'el', rawCode: primary };
    if (code.startsWith('tr') || code.startsWith('tur')) return { lang: 'tr', rawCode: primary };
    if (code.startsWith('bn') || code.startsWith('ben') || code.startsWith('bng')) return { lang: 'bn', rawCode: primary };
    if (code.startsWith('ur') || code.startsWith('urd')) return { lang: 'ur', rawCode: primary };
    if (code.startsWith('mr') || code.startsWith('mar')) return { lang: 'mr', rawCode: primary };
    if (code.startsWith('te') || code.startsWith('tel')) return { lang: 'te', rawCode: primary };
    if (code.startsWith('ta') || code.startsWith('tam')) return { lang: 'ta', rawCode: primary };
    if (code.startsWith('pcm') || code.startsWith('pidgin') || code.startsWith('pijin') || code.startsWith('cpe')) return { lang: 'pcm', rawCode: primary };
    if (code.startsWith('tk') || code.startsWith('tuk') || code.startsWith('turkmen')) return { lang: 'tk_arab', rawCode: primary };
    if (code.startsWith('en')) return { lang: 'en', rawCode: primary };
    if (code.startsWith('fa')) return { lang: 'fa', rawCode: primary };
    if (code.startsWith('ku')) return { lang: 'ku', rawCode: primary };
  }
  return { lang: null, rawCode: primary };
};

// Safe localStorage abstraction with in-memory fallback to prevent crashes in private/restricted environments
const safeStorage = {
  getItem: (key: string): string | null => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(key, value);
    } catch {}
  },
  removeItem: (key: string): void => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.removeItem(key);
    } catch {}
  }
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [langSetting, setLangSettingState] = useState<LanguageSetting>(() => {
    if (typeof window !== 'undefined') {
      try {
        const urlLang = new URLSearchParams(window.location.search).get('lang');
        const parsedUrlLang = normalizeLangCode(urlLang);
        if (parsedUrlLang) {
          return parsedUrlLang;
        }
      } catch {}
    }
    const storedSetting = safeStorage.getItem('musnad_lang_setting') as LanguageSetting;
    if (storedSetting) return storedSetting;
    const legacyLang = safeStorage.getItem('musnad_lang') as Language;
    if (legacyLang) return legacyLang;
    return 'auto';
  });

  const [previewLangSetting, setPreviewLangSetting] = useState<LanguageSetting | null>(null);
  const [previewThemeSetting, setPreviewThemeSetting] = useState<Theme | null>(null);

  const [systemLangInfo, setSystemLangInfo] = useState<{ lang: Language | null; rawCode: string }>(() => 
    detectSupportedSystemLang()
  );

  useEffect(() => {
    setSystemLangInfo(detectSupportedSystemLang());
  }, []);

  const isSystemLangSupported = systemLangInfo.lang !== null;

  // Resolve actual active language (live preview takes precedence if active)
  const currentEffectiveLangSetting = previewLangSetting !== null ? previewLangSetting : langSetting;
  const activeLang: Language = currentEffectiveLangSetting === 'auto'
    ? (systemLangInfo.lang ? systemLangInfo.lang : 'ar')
    : currentEffectiveLangSetting;

  const isRtl = isRTL(activeLang);

  useLayoutEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.dir = isRtl ? 'rtl' : 'ltr';
      root.lang = activeLang === 'ms_jawi' ? 'ms-Arab' : activeLang === 'tk_arab' ? 'tk-Arab' : activeLang;
      if (document.body) {
        document.body.dir = isRtl ? 'rtl' : 'ltr';
      }
    }
  }, [activeLang, isRtl]);

  const [themeSetting, setThemeSettingState] = useState<Theme>(() => {
    return (safeStorage.getItem('musnad_theme') as Theme) || 'auto';
  });

  const [autoSaveModified, setAutoSaveModifiedState] = useState<boolean>(() => {
    const val = safeStorage.getItem('musnad_auto_save_modified');
    return val === null ? true : val !== 'false';
  });

  const setAutoSaveModified = (enabled: boolean) => {
    setAutoSaveModifiedState(enabled);
    safeStorage.setItem('musnad_auto_save_modified', String(enabled));
  };

  const [systemIsDark, setSystemIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      try {
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
      } catch {
        return false;
      }
    }
    return false;
  });

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const stored = safeStorage.getItem('musnad_favorites');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Listen to OS system color scheme changes dynamically
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const handleChange = (e: MediaQueryListEvent) => {
      setSystemIsDark(e.matches);
    };

    setSystemIsDark(mediaQuery.matches);

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    } else if ((mediaQuery as any).addListener) {
      (mediaQuery as any).addListener(handleChange);
      return () => (mediaQuery as any).removeListener(handleChange);
    }
  }, []);

  const setLangSetting = (newSetting: LanguageSetting) => {
    setLangSettingState(newSetting);
    setPreviewLangSetting(null);
    safeStorage.setItem('musnad_lang_setting', newSetting);
  };

  const setLang = (newLang: Language) => {
    setLangSetting(newLang);
  };

  const syncThemeDOM = (dark: boolean) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;

    // Instant unified theme change: prevent piece-by-piece transition stutter
    let tempStyle: HTMLStyleElement | null = null;
    try {
      tempStyle = document.createElement('style');
      tempStyle.textContent = `*, *::before, *::after { transition: none !important; }`;
      document.head.appendChild(tempStyle);
    } catch {}

    if (dark) {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
      if (document.body) {
        document.body.classList.add('dark');
        document.body.style.backgroundColor = '#141410';
        document.body.style.color = '#f1f5f9';
        document.body.style.colorScheme = 'dark';
      }
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'only light';
      if (document.body) {
        document.body.classList.remove('dark');
        document.body.style.backgroundColor = '#f5f5f0';
        document.body.style.color = '#2d2d2d';
        document.body.style.colorScheme = 'only light';
      }
    }

    try {
      const metaThemeColor = document.querySelector('meta[name="theme-color"]');
      if (metaThemeColor) {
        metaThemeColor.setAttribute('content', dark ? '#141410' : '#f5f5f0');
      }
      const metaColorScheme = document.querySelector('meta[name="color-scheme"]');
      if (metaColorScheme) {
        metaColorScheme.setAttribute('content', dark ? 'dark' : 'only light');
      }
    } catch {}

    if (tempStyle) {
      // Force repaint to apply all theme styles simultaneously in one frame
      try {
        const _ = window.getComputedStyle(document.body).opacity;
      } catch {}
      setTimeout(() => {
        if (tempStyle && tempStyle.parentNode) {
          tempStyle.parentNode.removeChild(tempStyle);
        }
      }, 50);
    }
  };

  const setTheme = (newTheme: Theme) => {
    setThemeSettingState(newTheme);
    setPreviewThemeSetting(null);
    safeStorage.setItem('musnad_theme', newTheme);
    const targetDark = newTheme === 'auto' ? systemIsDark : newTheme === 'dark';
    syncThemeDOM(targetDark);
  };

  const handleSetPreviewThemeSetting = (newTheme: Theme | null) => {
    setPreviewThemeSetting(newTheme);
    const effective = newTheme !== null ? newTheme : themeSetting;
    const targetDark = effective === 'auto' ? systemIsDark : effective === 'dark';
    syncThemeDOM(targetDark);
  };

  const toggleFavorite = (toolId: string) => {
    setFavorites(prev => {
      const updated = prev.includes(toolId)
        ? prev.filter(id => id !== toolId)
        : [...prev, toolId];
      safeStorage.setItem('musnad_favorites', JSON.stringify(updated));
      return updated;
    });
  };

  const isFavorite = (toolId: string) => {
    return favorites.includes(toolId);
  };

  const [deviceMode, setDeviceModeState] = useState<DeviceMode>(() => {
    return (safeStorage.getItem('musnad_device_mode') as DeviceMode) || 'auto';
  });

  const [windowWidth, setWindowWidth] = useState<number>(() => {
    if (typeof window !== 'undefined') return window.innerWidth;
    return 1200;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isDesktopDetected = typeof navigator !== 'undefined'
    ? windowWidth >= 1024 && !/Android|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
    : true;

  const isDesktopView = deviceMode === 'desktop' ? true : deviceMode === 'mobile' ? false : isDesktopDetected;

  const setDeviceMode = (mode: DeviceMode) => {
    setDeviceModeState(mode);
    safeStorage.setItem('musnad_device_mode', mode);
  };

  // Determine active theme (live preview takes precedence if active)
  const currentEffectiveThemeSetting = previewThemeSetting !== null ? previewThemeSetting : themeSetting;
  const effectiveTheme: 'light' | 'dark' = currentEffectiveThemeSetting === 'auto'
    ? (systemIsDark ? 'dark' : 'light')
    : currentEffectiveThemeSetting === 'dark' ? 'dark' : 'light';

  const isDark = effectiveTheme === 'dark';

  useLayoutEffect(() => {
    syncThemeDOM(isDark);
  }, [isDark]);

  return (
    <AppContext.Provider 
      value={{ 
        lang: activeLang, 
        isRtl,
        langSetting,
        previewLangSetting,
        setPreviewLangSetting,
        setLangSetting,
        setLang,
        isSystemLangSupported,
        detectedSystemLang: systemLangInfo.rawCode,
        theme: effectiveTheme, 
        themeSetting, 
        previewThemeSetting,
        setPreviewThemeSetting: handleSetPreviewThemeSetting,
        isDark, 
        setTheme, 
        autoSaveModified,
        setAutoSaveModified,
        favorites, 
        toggleFavorite, 
        isFavorite,
        deviceMode,
        setDeviceMode,
        isDesktopView
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
