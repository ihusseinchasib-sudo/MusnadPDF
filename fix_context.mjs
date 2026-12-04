import fs from 'fs';
let code = fs.readFileSync('src/context/AppContext.tsx', 'utf8');

// Update Types
code = code.replace(
  "export type Language = 'ar' | 'en' | 'fa';",
  "export type Language = 'ar' | 'en' | 'fa' | 'ku';"
);
code = code.replace(
  "export type Theme = 'light' | 'dark';",
  "export type Theme = 'light' | 'dark' | 'auto';"
);

// Update init logic
const oldInit = `  const [lang, setLangState] = useState<Language>(() => {
    return (localStorage.getItem('musnad_lang') as Language) || 'ar';
  });
  const [theme, setThemeState] = useState<Theme>(() => {
    return (localStorage.getItem('musnad_theme') as Theme) || 'light';
  });`;

const newInit = `  const [lang, setLangState] = useState<Language>(() => {
    const stored = localStorage.getItem('musnad_lang') as Language;
    if (stored) return stored;
    
    // Auto-detect based on system language
    if (typeof navigator !== 'undefined' && navigator.language) {
      const sysLang = navigator.language.toLowerCase();
      if (sysLang.startsWith('ar')) return 'ar';
      if (sysLang.startsWith('fa')) return 'fa';
      if (sysLang.startsWith('ku')) return 'ku';
      return 'en'; // fallback to English
    }
    return 'en';
  });
  
  const [theme, setThemeState] = useState<Theme>(() => {
    return (localStorage.getItem('musnad_theme') as Theme) || 'auto';
  });`;
code = code.replace(oldInit, newInit);

// Update theme effect
const oldEffect = `  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      // Set dark background style to prevent white screen flashes
      document.body.style.backgroundColor = '#1c1c15';
      document.body.style.color = '#e2e8f0';
    } else {
      root.classList.remove('dark');
      document.body.style.backgroundColor = '#f5f5f0';
      document.body.style.color = '#2d2d2d';
    }
  }, [theme]);`;

const newEffect = `  useEffect(() => {
    const applyTheme = (isDark: boolean) => {
      const root = document.documentElement;
      if (isDark) {
        root.classList.add('dark');
        document.body.style.backgroundColor = '#1c1c15';
        document.body.style.color = '#e2e8f0';
      } else {
        root.classList.remove('dark');
        document.body.style.backgroundColor = '#f5f5f0';
        document.body.style.color = '#2d2d2d';
      }
    };

    if (theme === 'auto') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      applyTheme(mediaQuery.matches);
      
      const listener = (e: MediaQueryListEvent) => applyTheme(e.matches);
      mediaQuery.addEventListener('change', listener);
      return () => mediaQuery.removeEventListener('change', listener);
    } else {
      applyTheme(theme === 'dark');
    }
  }, [theme]);`;
code = code.replace(oldEffect, newEffect);

fs.writeFileSync('src/context/AppContext.tsx', code);
console.log('Context updated');
