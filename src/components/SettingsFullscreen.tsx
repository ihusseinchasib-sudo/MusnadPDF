import React, { useState, useEffect } from 'react';
import { 
  Settings, 
  Globe, 
  Sun, 
  Moon, 
  Search, 
  X, 
  ChevronDown, 
  ChevronRight,
  ChevronLeft,
  AlertTriangle,
  Download,
  HardDrive,
  Tag,
  Mail,
  ExternalLink
} from 'lucide-react';
import { StorageFullscreen } from './StorageFullscreen';
import { useApp, LanguageSetting, Theme } from '../context/AppContext';
import { 
  APP_TRANSLATIONS, 
  LANG_DISPLAY_NAMES, 
  SUPPORTED_LANGUAGES_LIST, 
  LANGUAGE_SEARCH_ALIASES,
  getLanguageCountLabel,
  isRTL
} from '../utils/appTranslations';

interface SettingsFullscreenProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SettingsFullscreen({ isOpen, onClose }: SettingsFullscreenProps) {
  const { 
    lang, 
    langSetting, 
    setLangSetting, 
    isSystemLangSupported,
    theme, 
    themeSetting, 
    isDark,
    setTheme, 
    setPreviewLangSetting, 
    setPreviewThemeSetting,
    autoSaveModified,
    setAutoSaveModified
  } = useApp();

  const [draftLangSetting, setDraftLangSetting] = useState<LanguageSetting>(langSetting);
  const [draftThemeSetting, setDraftThemeSetting] = useState<Theme>(themeSetting);
  const [draftAutoSaveModified, setDraftAutoSaveModified] = useState<boolean>(autoSaveModified);
  const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);
  const [langSearchQuery, setLangSearchQuery] = useState('');
  const [showUnsavedSettingsPrompt, setShowUnsavedSettingsPrompt] = useState(false);
  const [isStorageOpen, setIsStorageOpen] = useState(false);

  const isRtl = isRTL(lang);

  const t = APP_TRANSLATIONS[lang] || APP_TRANSLATIONS.ar;

  // Immediate effective theme calculation for draft preview inside modal
  const isEffectiveDark = 
    draftThemeSetting === 'dark' ? true :
    draftThemeSetting === 'light' ? false :
    isDark;

  // Sync draft state whenever settings opens
  useEffect(() => {
    if (isOpen) {
      setDraftLangSetting(langSetting);
      setDraftThemeSetting(themeSetting);
      setDraftAutoSaveModified(autoSaveModified);
      setPreviewLangSetting(null);
      setPreviewThemeSetting(null);
      setLangSearchQuery('');
      setIsLangDropdownOpen(false);
      setShowUnsavedSettingsPrompt(false);
    }
  }, [isOpen, langSetting, themeSetting, autoSaveModified]);

  if (!isOpen) return null;

  const handleAttemptCloseSettings = () => {
    const isChanged = 
      draftLangSetting !== langSetting || 
      draftThemeSetting !== themeSetting || 
      draftAutoSaveModified !== autoSaveModified;
    if (isChanged) {
      setShowUnsavedSettingsPrompt(true);
    } else {
      setPreviewLangSetting(null);
      setPreviewThemeSetting(null);
      setLangSearchQuery('');
      setIsLangDropdownOpen(false);
      onClose();
    }
  };

  const handleSaveSettings = () => {
    setLangSetting(draftLangSetting);
    setTheme(draftThemeSetting);
    setAutoSaveModified(draftAutoSaveModified);
    setPreviewLangSetting(null);
    setPreviewThemeSetting(null);
    setLangSearchQuery('');
    setIsLangDropdownOpen(false);
    setShowUnsavedSettingsPrompt(false);
    onClose();
  };

  return (
    <>
      {/* Fullscreen Settings View - Fills 100% of the screen edge to edge */}
      <div 
        className={`fixed inset-0 z-50 overflow-y-auto w-full h-full min-h-screen flex flex-col animate-fade-in ${
          isEffectiveDark ? 'bg-stone-900 text-stone-100 dark' : 'bg-[#fcfcfb] text-stone-800'
        }`}
        id="settings-fullscreen-view"
      >
        <div 
          className="w-full max-w-2xl mx-auto flex-1 flex flex-col justify-between p-4 sm:p-6 md:p-8"
          id="settings-container"
        >
          <div>
            {/* Header */}
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-4 mb-6" id="settings-modal-header">
              <h3 className="text-xl font-bold flex items-center gap-2.5">
                <Settings className="w-6 h-6 text-brand-500" />
                <span>{t.settingsTitle}</span>
              </h3>
              <button 
                onClick={handleAttemptCloseSettings}
                className="p-2 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 transition cursor-pointer"
                title="Close"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Content */}
            <div className="flex flex-col gap-6" id="settings-modal-content">
              
              {/* Language Section */}
              <div className="flex flex-col gap-2 relative" id="settings-language-section">
                <label className="text-xs font-bold text-stone-400 uppercase tracking-wider">
                  {t.languageLabel || 'لغة الواجهة (Language)'}
                </label>

                {/* Single Rectangle Input Bar */}
                <button
                  type="button"
                  onClick={() => setIsLangDropdownOpen(!isLangDropdownOpen)}
                  className={`w-full py-3 px-4 rounded-xl border text-sm font-bold transition flex items-center justify-between cursor-pointer shadow-xs ${
                    isEffectiveDark
                      ? 'border-stone-700 bg-stone-800 text-stone-100 hover:bg-stone-750'
                      : 'border-brand-200 bg-white text-stone-800 hover:bg-brand-50'
                  }`}
                  id="language-selector-rectangle"
                >
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-brand-500 shrink-0" />
                    <span className="font-semibold text-xs sm:text-sm">
                      {lang === 'ar' ? 'اللغة' : lang === 'ms_jawi' ? 'بهاس' : lang === 'id' ? 'Bahasa' : lang === 'de' ? 'Sprache' : lang === 'ru' ? 'Язык' : lang === 'zh' ? '语言' : lang === 'ja' ? '言語' : lang === 'ko' ? '언어' : lang === 'fil' ? 'Wika' : lang === 'fa' ? 'زبان' : lang === 'ku' ? 'زمان' : lang === 'hi' ? 'भाषा' : lang === 'pt' || lang === 'es' ? 'Idioma' : lang === 'it' ? 'Lingua' : lang === 'fr' ? 'Langue' : 'Language'}
                      : <strong className="text-brand-600 dark:text-brand-400 font-bold ml-1 mr-1">
                          {draftLangSetting === 'auto'
                            ? (lang === 'ar' ? `النظام (${LANG_DISPLAY_NAMES[lang] || lang})` : lang === 'ms_jawi' ? `اوتوماتيک (${LANG_DISPLAY_NAMES[lang] || lang})` : lang === 'id' ? `Otomatis (${LANG_DISPLAY_NAMES[lang] || lang})` : lang === 'de' ? `Automatisch (${LANG_DISPLAY_NAMES[lang] || lang})` : lang === 'ru' ? `Авто (${LANG_DISPLAY_NAMES[lang] || lang})` : lang === 'zh' ? `自动 (${LANG_DISPLAY_NAMES[lang] || lang})` : lang === 'ja' ? `自動 (${LANG_DISPLAY_NAMES[lang] || lang})` : lang === 'ko' ? `자동 (${LANG_DISPLAY_NAMES[lang] || lang})` : lang === 'fil' ? `Awtomatiko (${LANG_DISPLAY_NAMES[lang] || lang})` : lang === 'hi' ? `स्वचालित (${LANG_DISPLAY_NAMES[lang] || lang})` : lang === 'pt' || lang === 'es' ? `Automático (${LANG_DISPLAY_NAMES[lang] || lang})` : lang === 'it' ? `Automatico (${LANG_DISPLAY_NAMES[lang] || lang})` : lang === 'fr' ? `Automatique (${LANG_DISPLAY_NAMES[lang] || lang})` : lang === 'fa' ? `خودکار (${LANG_DISPLAY_NAMES[lang] || lang})` : lang === 'ku' ? `خۆکار (${LANG_DISPLAY_NAMES[lang] || lang})` : `System (${LANG_DISPLAY_NAMES[lang] || lang})`)
                            : (LANG_DISPLAY_NAMES[draftLangSetting] || draftLangSetting)}
                        </strong>
                    </span>
                  </div>
                  <ChevronDown 
                    className={`w-4 h-4 text-stone-500 transition-transform duration-300 ${
                      isLangDropdownOpen ? 'rotate-180 text-brand-500' : ''
                    }`} 
                  />
                </button>

                {/* Expanded Popover Window */}
                {isLangDropdownOpen && (() => {
                  const normalizeSearchText = (text: string) => {
                    return text
                      .toLowerCase()
                      .normalize('NFD')
                      .replace(/[\u0300-\u036f]/g, '')
                      .replace(/[أإآ]/g, 'ا')
                      .replace(/ة/g, 'ه')
                      .replace(/ى/g, 'ي')
                      .replace(/[یىێ]/g, 'ی')
                      .replace(/[کك]/g, 'ک')
                      .replace(/[ڕ]/g, 'ر')
                      .replace(/[ڵ]/g, 'ل')
                      .replace(/[\u064B-\u065F]/g, '');
                  };

                  const normalizedQuery = normalizeSearchText(langSearchQuery.trim());
                  const filteredLanguages = SUPPORTED_LANGUAGES_LIST.filter((item) => {
                    if (!normalizedQuery) return true;
                    const itemLabelNorm = normalizeSearchText(item.label);
                    const itemCodeNorm = item.code.toLowerCase();
                    const aliases = LANGUAGE_SEARCH_ALIASES[item.code] || [];

                    if (itemLabelNorm.includes(normalizedQuery) || normalizedQuery.includes(itemLabelNorm)) return true;
                    if (itemCodeNorm === normalizedQuery) return true;

                    return aliases.some(alias => {
                      const aliasNorm = normalizeSearchText(alias);
                      return aliasNorm.includes(normalizedQuery) || normalizedQuery.includes(aliasNorm);
                    });
                  });

                  const autoKeywords = [
                    'auto', 'autom', 'syst', 'авто', 'систем', 'تلقائي', 'نظام', 'خودکار', 'سیستم', 
                    'خۆکار', 'स्वचालित', 'सिस्टम', '自动', '系统', '자동', '시스템',
                    '自動', 'システム', 'awtomatiko', 'sistema', 'automatisch', 'αυτοματο', 'αυτόματο', 'αυτοματη', 'σύστημα', 'συστημα',
                    'otomatik', 'oto', 'sistem', 'স্বয়ংক্রিয়', 'সিস্টেম', 'অটো', 'خود کار', 'سسٹم'
                  ];
                  const showAuto = !normalizedQuery || autoKeywords.some(kw => {
                    const kwNorm = normalizeSearchText(kw);
                    return kwNorm.includes(normalizedQuery) || normalizedQuery.includes(kwNorm);
                  });

                  return (
                    <div 
                      className={`p-3.5 rounded-xl border mt-1 shadow-lg animate-fade-in space-y-2.5 ${
                        isEffectiveDark 
                          ? 'bg-stone-900 border-stone-800 text-stone-200' 
                          : 'bg-[#FDFDFC] border-stone-200 text-stone-800'
                      }`}
                      id="language-dropdown-panel"
                    >
                      <div className="flex items-center justify-between">
                        <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                          {lang === 'ar' ? 'اختر اللغة المناسبة:' : lang === 'ms_jawi' ? 'ڤيليه بهاس يڠ سسواي:' : lang === 'ur' ? 'مناسب زبان منتخب کریں:' : lang === 'pcm' ? 'Pick Language:' : lang === 'mr' ? 'योग्य भाषा निवडा:' : lang === 'te' ? 'తగిన భాషను ఎంచుకోండి:' : lang === 'ta' ? 'பொருத்தமான மொழியைத் தேர்ந்தெடுக்கவும்:' : lang === 'id' ? 'Pilih Bahasa:' : lang === 'de' ? 'Sprache auswählen:' : lang === 'el' ? 'Επιλέξτε γλώσσα:' : lang === 'tr' ? 'Uygun Dili Seçin:' : lang === 'bn' ? 'উপযুক্ত ভাষা নির্বাচন করুন:' : lang === 'ru' ? 'Выберите язык:' : lang === 'zh' ? '选择语言：' : lang === 'ja' ? '言語を選択してください：' : lang === 'ko' ? '원하는 언어를 선택하세요:' : lang === 'fil' ? 'Pumili ng wika:' : lang === 'hi' ? 'उपयुक्त भाषा चुनें:' : lang === 'pt' ? 'Selecione o idioma:' : lang === 'es' ? 'Seleccione el idioma:' : lang === 'it' ? 'Seleziona la lingua:' : lang === 'fr' ? 'Sélectionnez la langue :' : lang === 'fa' ? 'زبان مناسب را انتخاب کنید:' : lang === 'ku' ? 'زمانەکە هەڵبژێرە:' : 'Select Language:'}
                        </div>
                        <span className="text-[10px] font-semibold text-stone-400">
                          {getLanguageCountLabel(SUPPORTED_LANGUAGES_LIST.length, lang)}
                        </span>
                      </div>

                      {/* Search Bar inside Language Dropdown */}
                      <div className="relative flex items-center" id="language-search-wrapper">
                        <Search className="w-3.5 h-3.5 text-stone-400 absolute start-3 pointer-events-none" />
                        <input
                          type="text"
                          value={langSearchQuery}
                          onChange={(e) => setLangSearchQuery(e.target.value)}
                          placeholder={
                            lang === 'ar'
                              ? 'بحث عن لغة...'
                              : lang === 'tk_arab'
                                ? 'دیل گؤزله‌مک...'
                              : lang === 'ur'
                                ? 'زبان تلاش کریں...'
                              : lang === 'ms_jawi'
                                ? 'چاري بهاس...'
                              : lang === 'id'
                                ? 'Cari bahasa...'
                              : lang === 'de'
                                ? 'Sprache suchen...'
                              : lang === 'el'
                                ? 'Αναζήτηση γλώσσας...'
                              : lang === 'tr'
                                ? 'Dil ara...'
                              : lang === 'bn'
                                ? 'ভাষা খুঁজুন...'
                              : lang === 'ru'
                                ? 'Поиск языка...'
                                : lang === 'zh'
                                ? '搜索语言...'
                                : lang === 'ja'
                                  ? '言語を検索...'
                                  : lang === 'ko'
                                    ? '언어 검색...'
                                    : lang === 'fil'
                                      ? 'Maghanap ng wika...'
                                      : lang === 'hi'
                                        ? 'भाषा खोजें...'
                                        : lang === 'pt'
                                          ? 'Pesquisar idioma...'
                                          : lang === 'es'
                                            ? 'Buscar idioma...'
                                            : lang === 'it'
                                              ? 'Cerca lingua...'
                                              : lang === 'fr'
                                                ? 'Rechercher une langue...'
                                                : lang === 'fa'
                                                  ? 'جستجوی زبان...'
                                                  : lang === 'ku'
                                                    ? 'گەڕان بۆ زمان...'
                                                    : 'Search language...'
                          }
                          className={`w-full py-1.5 ps-8 pe-8 rounded-lg text-xs font-medium transition border focus:outline-none focus:ring-1 focus:ring-brand-500 ${
                            isEffectiveDark
                              ? 'bg-stone-800 border-stone-700 text-stone-100 placeholder-stone-500'
                              : 'bg-white border-stone-200 text-stone-800 placeholder-stone-400'
                          }`}
                          id="language-search-input"
                        />
                        {langSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setLangSearchQuery('')}
                            className="absolute end-2 p-1 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-full cursor-pointer transition"
                            title="Clear search"
                            id="clear-lang-search-btn"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      {/* Vertical list of available languages */}
                      <div 
                        className="max-h-[220px] overflow-y-auto pr-1 rtl:pr-0 rtl:pl-1 flex flex-col gap-1 scroll-smooth custom-scrollbar"
                        id="lang-options-scroll-container"
                      >
                        {/* Option: Auto */}
                        {showAuto && (
                          <button
                            type="button"
                            onClick={() => {
                              setDraftLangSetting('auto');
                              setPreviewLangSetting('auto');
                              setIsLangDropdownOpen(false);
                              setLangSearchQuery('');
                            }}
                            className={`w-full py-2 px-3 rounded-lg border text-xs font-bold transition flex items-center justify-between cursor-pointer shrink-0 ${
                              draftLangSetting === 'auto'
                                ? 'border-brand-500 bg-brand-500 text-white shadow-xs font-bold'
                                : isEffectiveDark
                                  ? 'border-stone-700/80 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
                                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                            }`}
                            id="lang-option-auto"
                          >
                            <div className="flex items-center gap-2">
                              <span>{lang === 'ar' ? 'النظام' : lang === 'tk_arab' ? 'آوتوماتیک' : lang === 'ms_jawi' ? 'اوتوماتيک' : lang === 'id' ? 'Otomatis' : lang === 'de' ? 'Automatisch' : lang === 'el' ? 'Αυτόματο' : lang === 'tr' ? 'Otomatik' : lang === 'ru' ? 'Авто' : lang === 'zh' ? '自动' : lang === 'ja' ? '自動' : lang === 'ko' ? '자동' : lang === 'fil' ? 'Awtomatiko' : lang === 'fa' ? 'خودکار' : lang === 'ku' ? 'خۆکار' : lang === 'hi' ? 'स्वचालित' : lang === 'mr' ? 'स्वयंचलित' : lang === 'te' ? 'ఆటోమేటిక్' : lang === 'ta' ? 'தானியங்கி' : lang === 'pt' ? 'Automático' : lang === 'es' ? 'Automático' : lang === 'it' ? 'Automatico' : lang === 'fr' ? 'Automatique' : 'System (Auto)'}</span>
                            </div>
                            {draftLangSetting === 'auto' && (
                              <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded text-white font-bold">✓</span>
                            )}
                          </button>
                        )}

                        {/* Manual language choices */}
                        {filteredLanguages.map((item) => (
                          <button
                            key={item.code}
                            type="button"
                            onClick={() => {
                              setDraftLangSetting(item.code);
                              setPreviewLangSetting(item.code);
                              setIsLangDropdownOpen(false);
                              setLangSearchQuery('');
                            }}
                            className={`w-full py-2 px-3 rounded-lg border text-xs font-bold transition flex items-center justify-between cursor-pointer shrink-0 ${
                              draftLangSetting === item.code
                                ? 'border-brand-500 bg-brand-500 text-white shadow-xs font-bold'
                                : isEffectiveDark
                                  ? 'border-stone-700/80 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
                                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                            }`}
                            id={`lang-option-${item.code}`}
                          >
                            <div className="flex items-center gap-2">
                              <span>{item.label}</span>
                            </div>
                            {draftLangSetting === item.code && (
                              <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded text-white font-bold">✓</span>
                            )}
                          </button>
                        ))}

                        {/* Empty state */}
                        {!showAuto && filteredLanguages.length === 0 && (
                          <div className="py-4 text-center text-xs text-stone-400 dark:text-stone-500 flex flex-col items-center justify-center gap-1 animate-fade-in" id="no-languages-found-msg">
                            <Search className="w-3.5 h-3.5 opacity-40" />
                            <span>
                              {lang === 'ar'
                                ? 'لا توجد لغات مطابقة'
                                : lang === 'tk_arab'
                                  ? 'دنگ گلأن دیل تاپیلمادی'
                                : lang === 'ms_jawi'
                                  ? 'تياد بهاس يڠ سسواي دجومڤاءي'
                                : lang === 'id'
                                  ? 'Bahasa yang cocok tidak ditemukan'
                                : lang === 'de'
                                  ? 'Keine passenden Sprachen gefunden'
                                : lang === 'el'
                                  ? 'Δεν βρέθηκαν γλώσσες'
                                : lang === 'tr'
                                  ? 'Eşleşen dil bulunamadı'
                                : lang === 'ru'
                                  ? 'Язык не найден'
                                  : lang === 'zh'
                                    ? '未找到匹配语言'
                                    : lang === 'ja'
                                      ? '一致する言語が見つかりません'
                                      : lang === 'ko'
                                        ? '일치하는 언어가 없습니다'
                                        : lang === 'fil'
                                          ? 'Walang nahanap na tugmang wika'
                                          : lang === 'hi'
                                            ? 'कोई भाषा नहीं मिली'
                                            : lang === 'mr'
                                              ? 'कोणतीही भाषा आढळली नाही'
                                              : lang === 'te'
                                                ? 'సరిపోలే భాషలు కనుగొనబడలేదు'
                                              : lang === 'ta'
                                                ? 'பொருந்தும் மொழிகள் எதுவும் கிடைக்கவில்லை'
                                              : lang === 'pt'
                                              ? 'Nenhum idioma encontrado'
                                              : lang === 'es'
                                                ? 'No se encontraron idiomas'
                                                : lang === 'it'
                                                  ? 'Nessuna lingua trovata'
                                                  : lang === 'fr'
                                                    ? 'Aucune langue trouvée'
                                                    : lang === 'fa'
                                                      ? 'زبانی یافت نشد'
                                                      : lang === 'ku'
                                                        ? 'هیچ زمانێک نەدۆزرایەوە'
                                                        : 'No matching languages found'}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Red warning text if Auto is selected AND system language is not supported */}
                      {draftLangSetting === 'auto' && !isSystemLangSupported && (
                        <div 
                          className="flex items-center gap-1.5 pt-2 border-t border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 text-[11px] font-bold animate-fade-in"
                          id="unsupported-lang-warning"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {lang === 'ar'
                              ? 'هذا الخيار لا يعمل لأن لغتك غير مدعومة'
                              : lang === 'ms_jawi'
                                ? 'ڤيليهن اين تيدق برفوڠسي کران بهاس سيستم اندا تيدق دسوکوڠ'
                              : lang === 'id'
                                ? 'Opsi ini tidak berfungsi karena bahasa sistem Anda tidak didukung'
                              : lang === 'de'
                                ? 'Diese Option funktioniert nicht, da Ihre Systemsprache nicht unterstützt wird'
                              : lang === 'el'
                                ? 'Αυτή η επιλογή δεν λειτουργεί επειδή η γλώσσα του συστήματός σας δεν υποστηρίζεται'
                              : lang === 'tr'
                                ? 'Bu seçenek sistem diliniz desteklenmediği için çalışmıyor'
                              : lang === 'ru'
                                ? 'Этот параметр недоступен, так как язык вашей системы не поддерживается'
                                : lang === 'zh'
                                  ? '此选项无效，因为您的系统语言暂不支持'
                                  : lang === 'ja'
                                    ? 'お使いのシステム言語は未対応のため標準言語が適用されます'
                                    : lang === 'ko'
                                      ? '지원되지 않는 시스템 언어이므로 기본 언어가 적용됩니다'
                                      : lang === 'fil'
                                        ? 'Hindi gumagana ang opsyong ito dahil hindi suportado ang wika ng iyong system'
                                        : lang === 'hi'
                                          ? 'यह विकल्प काम नहीं करता क्योंकि आपकी भाषा समर्थित नहीं है'
                                          : lang === 'mr'
                                            ? 'तुमच्या सिस्टमची भाषा समर्थित नसल्यामुळे हा पर्याय कार्य करत नाही'
                                            : lang === 'te'
                                              ? 'మీ సిస్టమ్ భాషకు మద్దతు లేనందున ఈ ఎంపిక పని చేయదు'
                                            : lang === 'ta'
                                              ? 'உங்கள் கணினி மொழி ஆதரிக்கப்படாததால் இந்த விருப்பம் செயல்படாது'
                                            : lang === 'pt'
                                              ? 'Esta opção não funciona porque o idioma do seu sistema não é suportado'
                                              : lang === 'es'
                                                ? 'Esta opción no funciona porque el idioma de su sistema no es compatible'
                                                : lang === 'it'
                                                  ? 'Questa opzione non funziona perché la lingua del tuo sistema non è supportata'
                                                  : lang === 'fr'
                                                    ? 'Cette option ne fonctionne pas car la langue de votre système n\'est pas prise en charge'
                                                    : 'This option does not work because your language is not supported'}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Theme Section (Horizontal 3-columns grid as originally designed) */}
              <div className="flex flex-col gap-2" id="settings-theme-section">
                <label className="text-xs font-bold text-stone-400 uppercase tracking-wider">
                  {t.themeLabel}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftThemeSetting('auto');
                      setPreviewThemeSetting('auto');
                    }}
                    className={`py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                      draftThemeSetting === 'auto'
                        ? 'border-brand-500 bg-brand-500 text-white shadow-xs'
                        : isEffectiveDark
                          ? 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                          : 'border-stone-200 bg-stone-100 text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    <Settings className="w-4 h-4" />
                    <span>{t.themeAuto}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftThemeSetting('light');
                      setPreviewThemeSetting('light');
                    }}
                    className={`py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                      draftThemeSetting === 'light'
                        ? 'border-brand-500 bg-brand-500 text-white shadow-xs'
                        : isEffectiveDark
                          ? 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                          : 'border-stone-200 bg-stone-100 text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    <Sun className="w-4 h-4" />
                    <span>{t.themeDay}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftThemeSetting('dark');
                      setPreviewThemeSetting('dark');
                    }}
                    className={`py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                      draftThemeSetting === 'dark'
                        ? 'border-brand-500 bg-brand-500 text-white shadow-xs'
                        : isEffectiveDark
                          ? 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                          : 'border-stone-200 bg-stone-100 text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    <Moon className="w-4 h-4" />
                    <span>{t.themeNight}</span>
                  </button>
                </div>
              </div>



              {/* Storage Navigation Section */}
              <div className="flex flex-col gap-2 pt-4 border-t border-stone-200 dark:border-stone-800" id="settings-storage-section">
                <button
                  type="button"
                  onClick={() => setIsStorageOpen(true)}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-800/40 hover:bg-stone-100/80 dark:hover:bg-stone-800/80 hover:border-stone-300 dark:hover:border-stone-700 transition cursor-pointer group"
                  id="settings-open-storage-btn"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-stone-200/60 dark:bg-stone-800 text-stone-700 dark:text-stone-300 flex items-center justify-center shrink-0">
                      <HardDrive className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col text-start">
                      <span className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100">
                        {lang === 'ar' ? 'التخزين' : 'Storage'}
                      </span>
                      <span className="text-[11px] text-stone-500 dark:text-stone-400">
                        {lang === 'ar' 
                          ? 'تخزين الملفات المعدلة تلقائياً وسلة المحذوفات' 
                          : 'Auto-save modified files & recycle bin'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-stone-400 group-hover:text-stone-700 dark:group-hover:text-stone-200 transition-colors">
                    {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </div>
                </button>
              </div>



              {/* APK Download Section */}
              <div className="flex flex-col gap-2 pt-4 border-t border-stone-200 dark:border-stone-800" id="settings-apk-section">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex flex-col">
                    <label className="text-xs font-bold text-stone-800 dark:text-stone-200">
                      {lang === 'ar'
                        ? 'لتحميل التطبيق APK اضغط على هذا الزر'
                        : lang === 'tk_arab'
                          ? 'APK اوْیغولامانی یوکله‌مک اوچین بو دوگمه‌نی باسینگ'
                        : lang === 'ms_jawi'
                          ? 'اونتوق مموات تورون اڤليکاسي APK تکن بوتڠ اين'
                        : lang === 'ur'
                          ? 'APK ایپلیکیشن ڈاؤن لوڈ کرنے کے لیے اس بٹن کو دبائیں'
                        : lang === 'pcm'
                          ? 'To download the APK app, press this button'
                        : lang === 'mr'
                          ? 'APK ॲप डाउनलोड करण्यासाठी हे बटण दाबा'
                        : lang === 'te'
                          ? 'APK యాప్‌ను డౌన్‌లోడ్ చేయడానికి ఈ బటన్‌ను నొక్కండి'
                        : lang === 'ta'
                          ? 'APK செயலியைப் பதிவிறக்க இந்த பொத்தானை அழுத்தவும்'
                        : lang === 'id'
                          ? 'Untuk mengunduh aplikasi APK, tekan tombol ini'
                        : lang === 'el'
                          ? 'Για να κάνετε λήψη της εφαρμογής APK, πατήστε αυτό το κουμπί'
                        : lang === 'tr'
                          ? 'APK uygulamasını indirmek için bu butona basın'
                        : lang === 'ru'
                          ? 'Чтобы скачать приложение APK, нажмите эту кнопку'
                        : lang === 'hi'
                          ? 'APK ऐप डाउनलोड करने के लिए इस बटन को दबाएं'
                        : 'To download the APK app, press this button'}
                    </label>
                    <span className="text-[11px] text-stone-400 mt-0.5 leading-tight">
                      {lang === 'ar'
                        ? 'تثبيت حزمة أندرويد الرسمية بصيغة APK'
                        : 'Official Android installation package (APK)'}
                    </span>
                  </div>

                  <a
                    href="https://drive.google.com/file/d/14Ddd9VniwrYsH7iALyt2CwlfQDOR8wlf/view?usp=drivesdk"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold tracking-wide transition flex items-center justify-center gap-1.5 cursor-pointer shrink-0 bg-[#556B2F] hover:bg-[#475a27] dark:bg-[#5a6e34] dark:hover:bg-[#4c5d2b] text-white shadow-2xs hover:shadow-xs active:scale-[0.98]"
                    id="apk-download-btn"
                    title="APK"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>APK</span>
                  </a>
                </div>
              </div>

              {/* Direct Contact Us Link (Opens External Mail Client To hudlamic.studio@gmail.com) */}
              <a
                href="mailto:hudlamic.studio@gmail.com?subject=MusnadPDF%20Support"
                className="flex items-center justify-between py-3 px-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 hover:bg-brand-50/70 dark:bg-stone-800/40 dark:hover:bg-stone-800/80 transition text-xs mt-1 group cursor-pointer"
                id="settings-contact-us-card"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                      {lang === 'ar'
                        ? 'تواصل معنا'
                        : lang === 'ur'
                        ? 'ہم سے رابطہ کریں'
                        : lang === 'fa'
                        ? 'تماس با ما'
                        : 'Contact Us'}
                    </span>
                    <span className="text-[11px] font-mono text-stone-500 dark:text-stone-400 truncate" dir="ltr">
                      hudlamic.studio@gmail.com
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-brand-600 dark:text-brand-400 font-bold text-[11px] bg-brand-500/10 group-hover:bg-brand-500 group-hover:text-white px-2.5 py-1.5 rounded-lg transition shrink-0">
                  <span>{lang === 'ar' ? 'إرسال رسالة' : 'Send Email'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </div>
              </a>

              {/* App Version Info Card */}
              <div className="flex items-center justify-between py-3 px-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/40 text-xs mt-1" id="settings-app-version-card">
                <div className="flex items-center gap-2 font-medium text-stone-700 dark:text-stone-300">
                  <Tag className="w-4 h-4 text-stone-500 dark:text-stone-400" />
                  <span className="text-xs font-semibold">{lang === 'ar' ? 'الإصدار' : 'Version'}</span>
                </div>
                <div className="font-mono text-stone-800 dark:text-stone-200 font-bold text-xs bg-stone-200/80 dark:bg-stone-700 px-3 py-1 rounded-lg select-none">
                  1.2
                </div>
              </div>

              {/* Our Sites (مواقعنا) Social Links Section */}
              <div className="flex flex-col gap-2 pt-3 border-t border-stone-200 dark:border-stone-800" id="settings-our-sites-section">
                <label className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
                  {lang === 'ar'
                    ? 'مواقعنا'
                    : lang === 'ur'
                    ? 'ہماری ویب سائٹس'
                    : lang === 'fa'
                    ? 'سایت‌ها و صفحات ما'
                    : lang === 'ku'
                    ? 'ماڵپەڕەکانمان'
                    : lang === 'fr'
                    ? 'Nos réseaux'
                    : lang === 'es' || lang === 'pt'
                    ? 'Nuestras redes'
                    : lang === 'de'
                    ? 'Unsere Kanäle'
                    : lang === 'tr'
                    ? 'Hesaplarımız'
                    : lang === 'id' || lang === 'ms_jawi'
                    ? 'Saluran Kami'
                    : 'Our Channels'}
                </label>

                <div className="flex flex-col gap-2" id="settings-our-sites-buttons">
                  {/* X Button */}
                  <a
                    href="https://x.com/Hudlamic"
                    target="_blank"
                    rel="noopener noreferrer"
                    id="settings-social-x-btn"
                    className={`w-full flex items-center justify-between py-2.5 px-4 rounded-xl border text-xs font-bold transition shadow-2xs active:scale-[0.99] cursor-pointer group ${
                      isEffectiveDark
                        ? 'bg-stone-800/70 border-stone-700 text-stone-100 hover:bg-stone-800 hover:border-stone-500'
                        : 'bg-white border-stone-200 text-stone-900 hover:bg-stone-50 hover:border-stone-400'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-lg bg-stone-950 text-white flex items-center justify-center shrink-0">
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                        </svg>
                      </span>
                      <span className="text-sm font-bold tracking-tight" dir="ltr">X</span>
                    </div>
                    <ExternalLink className="w-4 h-4 text-stone-400 group-hover:text-stone-700 dark:group-hover:text-stone-200 transition-colors shrink-0" />
                  </a>

                  {/* YouTube Button */}
                  <a
                    href="https://youtube.com/@hudlamic?si=WXxwMSj7u9CLAdvz"
                    target="_blank"
                    rel="noopener noreferrer"
                    id="settings-social-youtube-btn"
                    className={`w-full flex items-center justify-between py-2.5 px-4 rounded-xl border text-xs font-bold transition shadow-2xs active:scale-[0.99] cursor-pointer group ${
                      isEffectiveDark
                        ? 'bg-stone-800/70 border-stone-700 text-stone-100 hover:bg-stone-800 hover:border-red-500/60'
                        : 'bg-white border-stone-200 text-stone-900 hover:bg-red-50/40 hover:border-red-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-lg bg-red-50 dark:bg-red-950/50 flex items-center justify-center shrink-0">
                        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                          <path
                            fill="#FF0000"
                            d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"
                          />
                          <path fill="#FFFFFF" d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                        </svg>
                      </span>
                      <span className="text-sm font-bold tracking-tight" dir="ltr">YouTube</span>
                    </div>
                    <ExternalLink className="w-4 h-4 text-stone-400 group-hover:text-red-500 transition-colors shrink-0" />
                  </a>

                  {/* Instagram Button */}
                  <a
                    href="https://www.instagram.com/hudlamic_studio?lqvp=cXRydTltbnd0bGt3"
                    target="_blank"
                    rel="noopener noreferrer"
                    id="settings-social-instagram-btn"
                    className={`w-full flex items-center justify-between py-2.5 px-4 rounded-xl border text-xs font-bold transition shadow-2xs active:scale-[0.99] cursor-pointer group ${
                      isEffectiveDark
                        ? 'bg-stone-800/70 border-stone-700 text-stone-100 hover:bg-stone-800 hover:border-pink-500/60'
                        : 'bg-white border-stone-200 text-stone-900 hover:bg-pink-50/40 hover:border-pink-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white flex items-center justify-center shrink-0">
                        <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 fill-current" aria-hidden="true">
                          <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5zm9.65 1.55a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z" />
                        </svg>
                      </span>
                      <span className="text-sm font-bold tracking-tight" dir="ltr">Instagram</span>
                    </div>
                    <ExternalLink className="w-4 h-4 text-stone-400 group-hover:text-pink-600 dark:group-hover:text-pink-400 transition-colors shrink-0" />
                  </a>
                </div>
              </div>

            </div>
          </div>

          {/* Modal Footer */}
          <div className="mt-8 border-t border-stone-200 dark:border-stone-800 pt-4" id="settings-modal-footer">
            <button
              onClick={handleSaveSettings}
              className="w-full py-3 px-4 rounded-xl text-sm font-bold transition cursor-pointer shadow-sm bg-brand-500 text-white hover:bg-brand-600 active:scale-[0.99]"
            >
              {t.saveClose}
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Modal when Closing Settings with Unsaved Changes */}
      {showUnsavedSettingsPrompt && (
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center bg-stone-950/80 backdrop-blur-xs p-4 animate-fade-in"
          onClick={() => setShowUnsavedSettingsPrompt(false)}
        >
          <div 
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl relative space-y-5 ${
              isEffectiveDark ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-500 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold mb-1">
                  {lang === 'ar' ? 'تأكيد الخروج من الإعدادات' : lang === 'tk_arab' ? 'سازلامالاردان چیقماغی تصدیقله‌مک' : lang === 'ms_jawi' ? 'ڤڠصحن کلوار درڤد تتڤن' : lang === 'ur' ? 'ترتیبات سے باہر نکلنے کی تصدیق' : lang === 'pcm' ? 'You Wan Comot Settings?' : lang === 'mr' ? 'जतन न केलेले बदल' : lang === 'te' ? 'సెట్టింగ్‌ల నుండి నిష్క్రమణను నిర్ధారించండి' : lang === 'ta' ? 'அமைப்புகளிலிருந்து வெளியேறுவதை உறுதிப்படுத்தவும்' : lang === 'id' ? 'Konfirmasi Keluar dari Pengaturan' : lang === 'el' ? 'Επιβεβαίωση εξόδου από τις Ρυθμίσεις' : lang === 'tr' ? 'Ayarlardan Çıkışı Onayla' : lang === 'ru' ? 'Несохраненные изменения' : lang === 'hi' ? 'सेटिंग्स से बाहर निकलने की पुष्टि करें' : 'Unsaved Settings Changes'}
                </h3>
                <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                  {lang === 'ar'
                    ? 'هل تريد الخروج من الإعدادات؟ ستفقد تعديلاتك إذا لم تحفظها.'
                    : lang === 'tk_arab'
                      ? 'سازلامالاردان چیقماق ایسله‌یأرسینگیزمی؟ اگر ساقلاماسانگیز، اۆیتگه‌تمه‌لریگیز یوق بولار.'
                    : lang === 'ms_jawi'
                      ? 'اداکه اندا ايڠين کلوار درڤد تتڤن؟ ڤراوبهن اندا اکن هيلڠ جک تيدق دسيمڤن.'
                    : lang === 'ur'
                      ? 'کیا آپ ترتیبات سے باہر نکلنا چاہتے ہیں؟ اگر آپ محفوظ نہیں کرتے تو تبدیلیاں ضائع ہو جائیں گی۔'
                    : lang === 'pcm'
                      ? 'You wan comot from Settings? If you no save am now, all your changes go lost.'
                    : lang === 'mr'
                      ? 'तुम्हाला सेटिंग्जमधून बाहेर पडायचे आहे का? जतन न केल्यास तुमचे बदल गमावले जातील.'
                    : lang === 'te'
                      ? 'మీరు సెట్టింగ్‌ల నుండి నిష్క్రమించాలనుకుంటున్నారా? మీరు సేవ్ చేయకపోతే మీ మార్పులు కోల్పోతారు.'
                    : lang === 'ta'
                      ? 'அமைப்புகளிலிருந்து வெளியேற விரும்புகிறீர்களா? இப்போது சேமிக்கவில்லை என்றால் மாற்றங்கள் இழக்கப்படும்.'
                    : lang === 'id'
                      ? 'Apakah Anda ingin keluar dari pengaturan? Perubahan Anda akan hilang jika tidak disimpan.'
                    : lang === 'el'
                      ? 'Θέλετε να βγείτε από τις ρυθμίσεις; Οι αλλαγές σας θα χαθούν εάν δεν τις αποθηκεύσετε.'
                    : lang === 'tr'
                      ? 'Ayarlardan çıkmak istiyor musunuz? Kaydetmezseniz yaptığınız değişiklikler kaybolacaktır.'
                      : lang === 'ru'
                        ? 'Выйти из настроек? Несохраненные изменения будут утеряны.'
                        : lang === 'hi'
                          ? 'क्या आप सेटिंग्स से बाहर निकलना चाहते हैं? यदि आप सहेजते नहीं हैं तो आपके बदलाव खो जाएँगे।'
                          : 'Do you want to exit Settings? Your changes will be lost if you do not save them.'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowUnsavedSettingsPrompt(false)}
                className="px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-bold text-stone-600 dark:text-stone-300 transition cursor-pointer"
              >
                {lang === 'ar' ? 'العودة' : lang === 'tk_arab' ? 'ایزا قاییت' : lang === 'ms_jawi' ? 'کمبالي' : lang === 'ur' ? 'واپس' : lang === 'pcm' ? 'Go Back' : lang === 'mr' ? 'मागे जा' : lang === 'te' ? 'తిరిగి వెళ్ళు' : lang === 'ta' ? 'திரும்பிச் செல்' : lang === 'id' ? 'Kembali' : lang === 'el' ? 'Επιστροφή' : lang === 'tr' ? 'Geri Dön' : lang === 'ru' ? 'Назад' : lang === 'hi' ? 'वापस' : 'Return'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftLangSetting(langSetting);
                  setDraftThemeSetting(themeSetting);
                  setDraftAutoSaveModified(autoSaveModified);
                  setPreviewLangSetting(null);
                  setPreviewThemeSetting(null);
                  setShowUnsavedSettingsPrompt(false);
                  onClose();
                }}
                className="px-5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-900 text-white text-xs font-bold transition cursor-pointer"
              >
                {lang === 'ar' ? 'الخروج دون حفظ' : lang === 'tk_arab' ? 'ساقلامان چیق' : lang === 'ms_jawi' ? 'کلوار تنڤا مڽيمڤن' : lang === 'ur' ? 'بغیر محفوظ کیے نکلیں' : lang === 'pcm' ? 'Comot Without Saving' : lang === 'mr' ? 'जतन न करता बाहेर पडा' : lang === 'te' ? 'సేవ్ చేయకుండా నిష్క్రమించండి' : lang === 'ta' ? 'சேமிக்காமல் வெளியேறு' : lang === 'id' ? 'Keluar Tanpa Menyimpan' : lang === 'el' ? 'Έξοδος χωρίς αποθήκευση' : lang === 'tr' ? 'Kaydetmeden Çık' : lang === 'ru' ? 'Выйти без сохранения' : lang === 'hi' ? 'बिना सहेजे बाहर निकलें' : 'Exit Without Saving'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Storage Fullscreen View */}
      <StorageFullscreen 
        isOpen={isStorageOpen} 
        onClose={() => setIsStorageOpen(false)} 
      />
    </>
  );
}
