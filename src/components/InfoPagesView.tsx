import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  FileText,
  Home,
  Lock,
  Mail,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  WifiOff,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  FAQS_CATALOG,
  InfoPageId,
  INFO_PAGES_SEO,
  MUSNAD_APP_INFO,
} from '../data/seoCatalog';
import { GUIDES_HUB_SEO, SITE_LAST_UPDATED } from '../data/guidesCatalog';
import { LANG_SEO_PACKS, buildPathWithLang } from '../data/i18nSeoStrings';
import FaqAccordion from './FaqAccordion';
import { ToolId } from '../types/tools';

interface InfoPagesViewProps {
  pageId: InfoPageId;
  onNavigateHome: () => void;
  onNavigateTool?: (toolId: ToolId) => void;
  onNavigateInfo: (page: InfoPageId) => void;
  onNavigateGuides?: (slug?: string | null) => void;
}

export const InfoPagesView: React.FC<InfoPagesViewProps> = ({
  pageId,
  onNavigateHome,
  onNavigateInfo,
  onNavigateGuides,
}) => {
  const { lang, theme, isRtl } = useApp();
  const isAr = lang === 'ar';
  const isEn = lang === 'en';
  const pack = LANG_SEO_PACKS[lang] || LANG_SEO_PACKS.en;

  const [name, setName] = useState('');
  const [topic, setTopic] = useState<'support' | 'suggestion' | 'bug'>('support');
  const [message, setMessage] = useState('');
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const pageMeta = INFO_PAGES_SEO[pageId];
  const cardBg =
    theme === 'dark'
      ? 'bg-stone-900 border-stone-800 text-stone-100'
      : 'bg-white border-brand-200 text-stone-800';
  const subCardBg =
    theme === 'dark'
      ? 'bg-stone-950/75 border-stone-800/80'
      : 'bg-brand-50/50 border-brand-200/80';

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const BreadcrumbSep = isRtl ? ChevronLeft : ChevronRight;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(MUSNAD_APP_INFO.contactEmail);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2500);
    } catch {}
  };

  const buildFormattedMessage = () => {
    const topicLabels: Record<string, string> = isAr
      ? { support: 'استفسار أو دعم فني', suggestion: 'اقتراح ميزة جديدة', bug: 'الإبلاغ عن مشكلة' }
      : { support: 'Support / Inquiry', suggestion: 'Feature Suggestion', bug: 'Bug Report' };

    return `${isAr ? 'الموضوع' : 'Topic'}: ${topicLabels[topic]}\n${isAr ? 'الاسم' : 'Name'}: ${name || (isAr ? 'غير محدد' : 'Not provided')}\n\n${message}`;
  };

  const handleCopyMessage = async () => {
    if (!message.trim()) return;
    try {
      await navigator.clipboard.writeText(buildFormattedMessage());
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2500);
    } catch {}
  };

  const mailtoHref = `mailto:${MUSNAD_APP_INFO.contactEmail}?subject=${encodeURIComponent(
    `[MusnadPDF] ${
      topic === 'bug'
        ? isAr
          ? 'بلاغ عن مشكلة تقنية'
          : 'Bug Report'
        : topic === 'suggestion'
        ? isAr
          ? 'اقتراح أداة أو تحسين'
          : 'Feature Suggestion'
        : isAr
        ? 'رسالة تواصل'
        : 'Contact Inquiry'
    }`
  )}&body=${encodeURIComponent(buildFormattedMessage())}`;

  return (
    <article
      className="max-w-4xl mx-auto w-full py-4 space-y-6 animate-fade-in"
      dir={isRtl ? 'rtl' : 'ltr'}
      id={`info-page-${pageId}`}
    >
      {/* Top Breadcrumb + Back */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400"
        >
          <a
            href={buildPathWithLang('/', lang)}
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome();
            }}
            className="inline-flex items-center gap-1 hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
            <span>{isAr ? 'الرئيسية' : isEn ? 'Home' : pack.homeLabel}</span>
          </a>
          <BreadcrumbSep className="w-3.5 h-3.5 text-stone-400" />
          <span className="font-bold text-brand-600 dark:text-brand-400">
            {isAr
              ? pageMeta.shortTitleAr
              : isEn
              ? pageMeta.shortTitleEn
              : pageId === 'about'
              ? pack.aboutLabel
              : pageId === 'contact'
              ? pack.contactLabel
              : pack.privacyLabel}
          </span>
        </nav>

        <button
          type="button"
          onClick={onNavigateHome}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
            theme === 'dark'
              ? 'bg-stone-900 border-stone-700 text-stone-200 hover:bg-stone-800'
              : 'bg-white border-brand-300 text-stone-700 hover:bg-brand-50'
          }`}
        >
          <BackIcon className="w-3.5 h-3.5" />
          <span>{isAr ? 'العودة لجميع الأدوات' : isEn ? 'Back to All Tools' : pack.allToolsLabel}</span>
        </button>
      </div>

      {/* Info Page Tabs */}
      <div className="flex flex-wrap gap-2">
        {(['about', 'contact', 'privacy'] as InfoPageId[]).map((pid) => {
          const item = INFO_PAGES_SEO[pid];
          const active = pid === pageId;
          const tabLabel = isAr
            ? item.shortTitleAr
            : isEn
            ? item.shortTitleEn
            : pid === 'about'
            ? pack.aboutLabel
            : pid === 'contact'
            ? pack.contactLabel
            : pack.privacyLabel;
          return (
            <a
              key={pid}
              href={buildPathWithLang(`/${item.slug}`, lang)}
              onClick={(e) => {
                e.preventDefault();
                onNavigateInfo(pid);
              }}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition ${
                active
                  ? 'bg-brand-500 border-brand-500 text-white shadow-xs'
                  : theme === 'dark'
                  ? 'bg-stone-900 border-stone-800 text-stone-300 hover:border-brand-500'
                  : 'bg-white border-brand-200 text-stone-700 hover:border-brand-400'
              }`}
            >
              {tabLabel}
            </a>
          );
        })}
        {onNavigateGuides && (
          <a
            href={buildPathWithLang(`/${GUIDES_HUB_SEO.slug}`, lang)}
            onClick={(e) => {
              e.preventDefault();
              onNavigateGuides(null);
            }}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition ${
              theme === 'dark'
                ? 'bg-stone-900 border-stone-800 text-stone-300 hover:border-brand-500'
                : 'bg-white border-brand-200 text-stone-700 hover:border-brand-400'
            }`}
          >
            {isAr ? GUIDES_HUB_SEO.shortTitleAr : isEn ? GUIDES_HUB_SEO.shortTitleEn : pack.guidesLabel}
          </a>
        )}
      </div>

      {/* ABOUT PAGE */}
      {pageId === 'about' && (
        <div className={`rounded-2xl border p-6 sm:p-8 shadow-sm space-y-6 ${cardBg}`}>
          <div className="flex items-start gap-4">
            <img
              src="/logo.png"
              alt="MusnadPDF"
              className="w-14 h-14 object-contain shrink-0 dark:drop-shadow-[0_0_8px_rgba(255,255,255,0.22)]"
            />
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-500/10 text-brand-700 dark:text-brand-400 text-[11px] font-bold">
                <span>
                  {isAr
                    ? 'أحد مشاريع Hudlamic Studio'
                    : isEn
                    ? 'Developed by Hudlamic Studio'
                    : `${pack.developerLabel}: ${MUSNAD_APP_INFO.parentStudio}`}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-stone-100">
                {isAr
                  ? 'من نحن — MusnadPDF | Hudlamic Studio'
                  : isEn
                  ? 'About MusnadPDF — Hudlamic Studio'
                  : pack.aboutTitle}
              </h1>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                {isAr
                  ? 'مسند PDF (MusnadPDF) هي منظومة تقنية متكاملة تابعة لاستوديو Hudlamic Studio، صُممت لتمنح المستخدم العربي والعالمي مجموعة شاملة تضم 27 أداة لمعالجة، دمج، تقسيم، ضغط، تحرير، توقيع، تشفير، وترجمة ملفات PDF بسرعة فائقة داخل المتصفح.'
                  : isEn
                  ? 'MusnadPDF is a flagship software suite by Hudlamic Studio, engineered to deliver 27 specialized tools for merging, splitting, compressing, editing, signing, protecting, and translating PDF documents directly inside modern browsers.'
                  : pack.aboutBody}
              </p>
            </div>
          </div>

          <div className={`rounded-xl border p-4 sm:p-5 space-y-2.5 ${subCardBg}`}>
            <h2 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
              {isAr ? 'رؤيتنا في Hudlamic Studio' : isEn ? 'Our Mission at Hudlamic Studio' : 'Hudlamic Studio'}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              {isAr
                ? 'نؤمن في Hudlamic Studio بأن العمل على الوثائق الحساسة والعقود والملفات الدراسية لا ينبغي أن يتطلب رفعها لخوادم مجهولة أو دفع اشتراكات شهرية. لذلك بنينا بنية برمجية متطورة تعتمد على WebAssembly وCanvas ومحرك خطوط عربي أصيل لمعالجة الملفات على جهازك مباشرة.'
                : isEn
                ? 'At Hudlamic Studio, we believe handling confidential contracts, academic papers, and everyday PDFs should never require uploading private files to remote clouds or paying recurring paywalls. Our WebAssembly and bilingual typography stack runs right on your device.'
                : pack.homeIntro}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className={`rounded-xl border p-4 space-y-2 ${subCardBg}`}>
              <Lock className="w-5 h-5 text-emerald-500" />
              <h2 className="text-sm font-bold">
                {isAr ? 'معالجة محلية باستثناء الترجمة' : isEn ? 'Local-First Architecture' : pack.privacyHeading}
              </h2>
              <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                {isAr
                  ? 'تعمل كافة الأدوات الـ 26 الأخرى محلياً 100% داخل متصفحك (وبدون إنترنت بعد التثبيت)، باستثناء أداة ترجمة PDF التي تتطلب اتصالاً بالإنترنت وتُرسل المقاطع النصية المستخرجة فقط عبر HTTPS مشفر إلى نموذج Gemini 4 Flash دون رفع ملف PDF الأصلي أو الصور أو التواقيع.'
                  : isEn
                  ? 'All 26 core PDF tools run 100% locally in your browser (and offline after PWA install). The sole exception is AI PDF Translation, which requires an internet connection and sends only extracted plain-text segments over encrypted HTTPS to Gemini 4 Flash—never your raw PDF file, images, or signatures.'
                  : `${pack.localPrivacyNotice} ${pack.translatePrivacyNotice}`}
              </p>
            </div>

            <div className={`rounded-xl border p-4 space-y-2 ${subCardBg}`}>
              <WifiOff className="w-5 h-5 text-brand-500" />
              <h2 className="text-sm font-bold">{isAr ? 'يعمل بدون إنترنت (PWA)' : 'Offline-Ready PWA'}</h2>
              <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                {isAr
                  ? 'يمكنك تثبيت MusnadPDF كتطبيق ويب تقدمي على الهاتف أو الحاسوب واستخدام جميع الأدوات المحلية بسلاسة حتى في حالة انقطاع الإنترنت.'
                  : 'Install MusnadPDF on mobile or desktop as a Progressive Web App and keep running all local tools offline.'}
              </p>
            </div>

            <div className={`rounded-xl border p-4 space-y-2 ${subCardBg}`}>
              <Sparkles className="w-5 h-5 text-amber-500" />
              <h2 className="text-sm font-bold">{isAr ? 'دعم متقن للعربية واللغات' : 'Arabic & Global Typography'}</h2>
              <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                {isAr
                  ? 'دعم احترافي لتشكيل وربط الحروف العربية واتجاه اليمين لليسار مع أكثر من 20 خطاً عربياً وعالمياً، ومجانية كاملة بدون إعلانات أو علامات مائية.'
                  : 'Native Arabic shaping, RTL layout precision, over 20 curated Arabic & Latin fonts, and zero forced watermarks.'}
              </p>
            </div>
          </div>

          <div className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${subCardBg}`}>
            <div className="text-xs text-stone-600 dark:text-stone-300 space-y-1">
              <div>
                {isAr ? 'للتواصل الرسمي مع فريق Hudlamic Studio:' : 'Official Hudlamic Studio contact:'}{' '}
                <a
                  href={`mailto:${MUSNAD_APP_INFO.contactEmail}`}
                  className="font-mono font-bold text-brand-600 dark:text-brand-400 hover:underline"
                  dir="ltr"
                >
                  {MUSNAD_APP_INFO.contactEmail}
                </a>
              </div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400">
                {isAr ? 'الإصدار' : 'Version'} {MUSNAD_APP_INFO.version} · {isAr ? 'آخر تحديث:' : 'Last updated:'}{' '}
                <time dateTime={SITE_LAST_UPDATED}>{SITE_LAST_UPDATED}</time>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-bold">
                <span>{isAr ? 'مواقعنا الرسمية:' : 'Our Channels:'}</span>
                <a href={MUSNAD_APP_INFO.socialLinks.x} target="_blank" rel="noopener noreferrer" className="text-brand-600 dark:text-brand-400 hover:underline" dir="ltr">X</a>
                <a href={MUSNAD_APP_INFO.socialLinks.youtube} target="_blank" rel="noopener noreferrer" className="text-brand-600 dark:text-brand-400 hover:underline" dir="ltr">YouTube</a>
                <a href={MUSNAD_APP_INFO.socialLinks.instagram} target="_blank" rel="noopener noreferrer" className="text-brand-600 dark:text-brand-400 hover:underline" dir="ltr">Instagram</a>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateInfo('contact')}
              className="text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline cursor-pointer self-start sm:self-auto"
            >
              {isAr ? 'الانتقال إلى صفحة التواصل ←' : 'Go to Contact Page →'}
            </button>
          </div>
        </div>
      )}

      {/* CONTACT PAGE */}
      {pageId === 'contact' && (
        <div className={`rounded-2xl border p-6 sm:p-8 shadow-sm space-y-6 ${cardBg}`}>
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-brand-600 dark:text-brand-400 text-xs font-bold">
              <MessageSquare className="w-4 h-4" />
              <span>{isAr ? 'Hudlamic Studio — الدعم والاقتراحات' : 'Hudlamic Studio — Support & Feedback'}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-stone-100">
              {isAr ? 'تواصل مع فريق MusnadPDF | Hudlamic Studio' : isEn ? 'Contact MusnadPDF & Hudlamic Studio' : pack.contactTitle}
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              {isAr
                ? 'نرحب بجميع استفساراتكم وملاحظاتكم التقنية واقتراحات تطوير المنصة عبر الحساب الرسمي لاستوديو Hudlamic Studio.'
                : isEn
                ? 'Questions, bug reports, or new feature suggestions? Reach out directly to the Hudlamic Studio team.'
                : pack.contactBody}
            </p>
          </div>

          {/* Direct Email Box */}
          <div className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${subCardBg}`}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-stone-900 dark:text-stone-100">
                  {isAr ? 'البريد الإلكتروني المباشر' : 'Direct Support Email'}
                </div>
                <a
                  href={`mailto:${MUSNAD_APP_INFO.contactEmail}`}
                  className="text-xs sm:text-sm font-mono text-brand-600 dark:text-brand-400 hover:underline"
                  dir="ltr"
                >
                  {MUSNAD_APP_INFO.contactEmail}
                </a>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-brand-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-bold hover:border-brand-500 transition cursor-pointer"
            >
              {copiedEmail ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{isAr ? 'تم النسخ' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{isAr ? 'نسخ البريد' : 'Copy Email'}</span>
                </>
              )}
            </button>
          </div>

          {/* Official Social Accounts Bar */}
          <div className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${subCardBg}`}>
            <span className="text-xs font-bold text-stone-800 dark:text-stone-200">
              {isAr ? 'مواقعنا الرسمية (Hudlamic Studio)' : 'Official Social Channels (Hudlamic Studio)'}
            </span>
            <div className="flex flex-wrap items-center gap-2" dir="ltr">
              <a href={MUSNAD_APP_INFO.socialLinks.x} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-bold hover:border-brand-500 transition">X</a>
              <a href={MUSNAD_APP_INFO.socialLinks.youtube} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-bold hover:border-red-500 transition">YouTube</a>
              <a href={MUSNAD_APP_INFO.socialLinks.instagram} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-bold hover:border-pink-500 transition">Instagram</a>
            </div>
          </div>

          {/* Quick Message Composer */}
          <div className="space-y-4 pt-2 border-t border-stone-200 dark:border-stone-800">
            <h2 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
              {isAr ? 'جهّز رسالتك للإرسال' : 'Compose Your Message'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {isAr ? 'الاسم' : 'Your Name'}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isAr ? 'اكتب اسمك...' : 'Enter your name...'}
                  className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
                    theme === 'dark'
                      ? 'bg-stone-950 border-stone-800 text-stone-100'
                      : 'bg-stone-50 border-brand-200 text-stone-900'
                  }`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {isAr ? 'نوع الرسالة' : 'Topic'}
                </label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value as any)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
                    theme === 'dark'
                      ? 'bg-stone-950 border-stone-800 text-stone-100'
                      : 'bg-stone-50 border-brand-200 text-stone-900'
                  }`}
                >
                  <option value="support">{isAr ? 'استفسار أو مساعدة' : 'General Support'}</option>
                  <option value="bug">{isAr ? 'الإبلاغ عن خطأ تقني' : 'Bug Report'}</option>
                  <option value="suggestion">{isAr ? 'اقتراح ميزة أو أداة' : 'Feature Suggestion'}</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {isAr ? 'تفاصيل الرسالة' : 'Message Details'}
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  isAr
                    ? 'اكتب استفسارك أو تفاصيل المشكلة ونوع الجهاز/المتصفح...'
                    : 'Describe your question, suggestion, or browser/device details...'
                }
                className={`w-full px-3 py-2.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 resize-y ${
                  theme === 'dark'
                    ? 'bg-stone-950 border-stone-800 text-stone-100'
                    : 'bg-stone-50 border-brand-200 text-stone-900'
                }`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={mailtoHref}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition ${
                  message.trim()
                    ? 'bg-brand-500 hover:bg-brand-600 text-white shadow-xs'
                    : 'bg-brand-500/60 text-white/90 pointer-events-none'
                }`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isAr ? 'إرسال عبر تطبيق البريد' : 'Open in Email App'}</span>
              </a>

              <button
                type="button"
                disabled={!message.trim()}
                onClick={handleCopyMessage}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-bold hover:border-brand-500 disabled:opacity-50 transition cursor-pointer"
              >
                {copiedMsg ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{isAr ? 'تم نسخ نص الرسالة' : 'Message Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{isAr ? 'نسخ نص الرسالة' : 'Copy Message'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRIVACY POLICY PAGE */}
      {pageId === 'privacy' && (
        <div className={`rounded-2xl border p-6 sm:p-8 shadow-sm space-y-6 ${cardBg}`}>
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
              <ShieldCheck className="w-4 h-4" />
              <span>{isAr ? 'الشفافية وحماية البيانات' : 'Transparency & Data Protection'}</span>
            </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-stone-100">
              {isAr ? 'سياسة الخصوصية — MusnadPDF (Hudlamic Studio)' : isEn ? 'Privacy Policy — MusnadPDF (Hudlamic Studio)' : pack.privacyTitle}
            </h1>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {isAr ? 'آخر تحديث: ' : isEn ? 'Last updated: ' : `${pack.lastUpdatedLabel}: `}
              <time dateTime={SITE_LAST_UPDATED}>{SITE_LAST_UPDATED}</time>
              {isAr ? ' | تابعة لاستوديو Hudlamic Studio' : ' | Hudlamic Studio'}
            </p>
          </div>

          <div className="space-y-4">
            <section className={`rounded-xl border p-4 space-y-1.5 ${subCardBg}`}>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-500" />
                <span>
                  {isAr
                    ? '1. كل شيء داخل المتصفح 100% (باستثناء الترجمة)'
                    : isEn
                    ? '1. 100% In-Browser Processing (Except AI Translation)'
                    : `1. ${pack.privacyHeading}`}
                </span>
              </h2>
              <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                {isAr
                  ? 'جميع أدوات معالجة ملفات PDF الـ 26 في MusnadPDF (مثل الدمج، التقسيم، الضغط، فك الضغط، التعديل، التوقيع، القفل، فك القفل، تحويل الصور، الترقيم، الإصلاح، والمقارنة) تعمل بالكامل داخل متصفح جهازك دون الحاجة لإنترنت بعد التثبيت ودون رفع أي ملف إلى خوادمنا أو أي طرف ثالث. الاستثناء الوحيد هو أداة ترجمة PDF بالذكاء الاصطناعي التي تتطلب اتصالاً بالإنترنت.'
                  : isEn
                  ? 'All 26 core PDF tools in MusnadPDF (Merge, Split, Compress, Decompress, Edit, Sign, Protect, Unlock, Convert, Numbering, Repair, and Compare) run completely inside your device browser—offline after PWA installation—without uploading files to any server. The sole exception is AI PDF Translation, which requires an internet connection.'
                  : `${pack.privacyBody} ${pack.localPrivacyNotice}`}
              </p>
            </section>

            <section className={`rounded-xl border p-4 space-y-1.5 ${subCardBg}`}>
              <h2 className="text-sm font-bold flex items-center gap-2">
                <FileText className="w-4 h-4 text-brand-500" />
                <span>
                  {isAr
                    ? '2. أداة ترجمة PDF (نموذج Gemini 4 Flash): ما الذي يُرسل؟'
                    : isEn
                    ? '2. AI PDF Translation (Gemini 4 Flash): What Is Sent?'
                    : '2. AI PDF Translation (Gemini 4 Flash)'}
                </span>
              </h2>
              <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                {isAr
                  ? 'عند استخدامك الاختياري لأداة ترجمة PDF (والتي تتطلب اتصالاً نشطاً بالإنترنت)، يتم استخراج النصوص وتوليد الملف المترجم محلياً داخل متصفحك. ما يُرسل فعلياً هو فقط مقاطع النص الخام المستخرج عبر اتصال مشفّر HTTPS إلى نموذج Gemini 4 Flash لتنفيذ الترجمة السياقية ثم إعادتها فوراً، ولا يتم إرسال أو تخزين ملف PDF الأصلي أو الصور المضمنة أو التواقيع أو الملفات المحفوظة في خزينتك المحلية.'
                  : isEn
                  ? 'When you choose to run AI PDF Translation (requires an active internet connection), PDF parsing and final PDF generation happen locally in your browser. Only extracted plain-text segments are transmitted over encrypted HTTPS to Gemini 4 Flash for translation and returned immediately—your raw PDF binary, embedded images, signatures, and local Document Vault files are never uploaded or stored.'
                  : pack.translatePrivacyNotice}
              </p>
            </section>

            <section className={`rounded-xl border p-4 space-y-1.5 ${subCardBg}`}>
              <h2 className="text-sm font-bold">
                {isAr ? '3. الخزينة والتخزين المحلي (IndexedDB)' : '3. Local Vault & Browser Storage'}
              </h2>
              <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                {isAr
                  ? 'الملفات المحفوظة في "خزنة الملفات" وتفضيلات المظهر واللغة والتواقيع المفضلة تُخزَّن حصراً داخل متصفحك (IndexedDB و LocalStorage). يمكنك مسحها نهائياً في أي وقت من خلال الإعدادات.'
                  : 'Files saved to your Document Vault, saved signatures, and UI preferences remain strictly in your device’s IndexedDB and LocalStorage. You can clear all local data anytime via Settings.'}
              </p>
            </section>

            <section className={`rounded-xl border p-4 space-y-1.5 ${subCardBg}`}>
              <h2 className="text-sm font-bold">
                {isAr ? '4. أذونات الكاميرا، عدم التتبع، والتواصل' : '4. Camera Permissions, Zero Trackers & Contact'}
              </h2>
              <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                {isAr
                  ? `يُطلب إذن الكاميرا فقط عند فتح أداة مسح الأوراق ضوئياً وتُعالج الصور محلياً. لا يستخدم MusnadPDF أي شبكات إعلانية أو ملفات تتبع بيع بيانات. للاستفسارات حول الخصوصية راسلنا على ${MUSNAD_APP_INFO.contactEmail}.`
                  : `Camera access is requested strictly if you open Scan Paper to PDF, with local image processing. MusnadPDF uses zero ad trackers. Privacy inquiries: ${MUSNAD_APP_INFO.contactEmail}.`}
              </p>
            </section>
          </div>
        </div>
      )}

      <FaqAccordion
        id={`info-${pageId}-faq-accordion`}
        compact
        title={isAr ? 'أسئلة شائعة حول الخصوصية والأدوات' : isEn ? 'Frequently Asked Questions' : pack.faqsHeading}
        items={
          isAr || isEn
            ? FAQS_CATALOG.map((f) => ({
                q: isAr ? f.questionAr : f.questionEn,
                a: isAr ? f.answerAr : f.answerEn,
              }))
            : pack.siteFaqs
        }
      />
    </article>
  );
};

export default InfoPagesView;
