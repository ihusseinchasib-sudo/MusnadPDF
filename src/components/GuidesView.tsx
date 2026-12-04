import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Home,
  Lock,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  GUIDES_ARTICLES,
  GUIDES_HUB_SEO,
  SITE_LAST_UPDATED,
  getGuideBySlug,
} from '../data/guidesCatalog';
import {
  FAQS_CATALOG,
  MUSNAD_APP_INFO,
  TOOLS_SEO_CATALOG,
  getToolBySlugOrId,
  getToolSeoById,
} from '../data/seoCatalog';
import FaqAccordion from './FaqAccordion';
import { ToolId } from '../types/tools';

interface GuidesViewProps {
  guideSlug: string | null; // null => /guides hub; non-null => guide article or tool guide
  onNavigateHome: () => void;
  onNavigateGuides: (slug?: string | null) => void;
  onNavigateTool: (toolId: ToolId) => void;
}

export const GuidesView: React.FC<GuidesViewProps> = ({
  guideSlug,
  onNavigateHome,
  onNavigateGuides,
  onNavigateTool,
}) => {
  const { lang, theme, isRtl } = useApp();
  const isAr = lang === 'ar';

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

  const article = guideSlug ? getGuideBySlug(guideSlug) : undefined;
  const toolGuide = !article && guideSlug ? getToolBySlugOrId(guideSlug) : undefined;

  return (
    <article
      className="max-w-5xl mx-auto w-full py-4 space-y-6 animate-fade-in"
      dir={isRtl ? 'rtl' : 'ltr'}
      id="guides-standalone-view"
    >
      {/* Top Breadcrumb + Back */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400 flex-wrap"
        >
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome();
            }}
            className="inline-flex items-center gap-1 hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
            <span>{isAr ? 'الرئيسية' : 'Home'}</span>
          </a>
          <BreadcrumbSep className="w-3.5 h-3.5 text-stone-400" />
          <a
            href={`/${GUIDES_HUB_SEO.slug}`}
            onClick={(e) => {
              e.preventDefault();
              onNavigateGuides(null);
            }}
            className={`hover:text-brand-600 dark:hover:text-brand-400 transition-colors ${
              !article && !toolGuide ? 'font-bold text-brand-600 dark:text-brand-400' : ''
            }`}
          >
            {isAr ? GUIDES_HUB_SEO.shortTitleAr : GUIDES_HUB_SEO.shortTitleEn}
          </a>
          {(article || toolGuide) && (
            <>
              <BreadcrumbSep className="w-3.5 h-3.5 text-stone-400" />
              <span className="font-bold text-brand-600 dark:text-brand-400">
                {article
                  ? isAr
                    ? article.shortTitleAr
                    : article.shortTitleEn
                  : toolGuide
                  ? isAr
                    ? `دليل ${toolGuide.shortTitleAr}`
                    : `${toolGuide.shortTitleEn} Guide`
                  : ''}
              </span>
            </>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {(article || toolGuide) && (
            <button
              type="button"
              onClick={() => onNavigateGuides(null)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                theme === 'dark'
                  ? 'bg-stone-900 border-stone-700 text-stone-200 hover:bg-stone-800'
                  : 'bg-white border-brand-300 text-stone-700 hover:bg-brand-50'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{isAr ? 'كل الأدلة' : 'All Guides'}</span>
            </button>
          )}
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
            <span>{isAr ? 'العودة لجميع الأدوات' : 'Back to All Tools'}</span>
          </button>
        </div>
      </div>

      {/* HUB VIEW (/guides) */}
      {!article && !toolGuide && (
        <div className="space-y-6">
          <div className={`rounded-2xl border p-6 sm:p-8 shadow-sm space-y-4 ${cardBg}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-brand-500/10 text-brand-700 dark:text-brand-400 text-[11px] font-bold">
                <BookOpen className="w-3.5 h-3.5" />
                <span>
                  {isAr
                    ? `مدونة وأدلة ${MUSNAD_APP_INFO.parentStudio}`
                    : `${MUSNAD_APP_INFO.parentStudio} Knowledge Hub`}
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400 font-medium">
                <Calendar className="w-3.5 h-3.5" />
                <span>{isAr ? 'آخر تحديث:' : 'Last Updated:'}</span>
                <time dateTime={SITE_LAST_UPDATED} className="font-mono font-semibold">
                  {SITE_LAST_UPDATED}
                </time>
              </div>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-stone-100">
              {isAr
                ? 'الأدلة والشروحات التفصيلية لمعالجة ملفات PDF محلياً'
                : 'Complete Guides & Tutorials for Local PDF Workflows'}
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed max-w-3xl">
              {isAr ? GUIDES_HUB_SEO.metaDescAr : GUIDES_HUB_SEO.metaDescEn}
            </p>
          </div>

          {/* Flagship Articles Grid */}
          <section className="space-y-3" aria-label={isAr ? 'مقالات وأدلة متعمقة' : 'Featured Guides'}>
            <h2 className="text-sm sm:text-base font-bold text-stone-800 dark:text-stone-200 px-1">
              {isAr ? 'أدلة الاستخدام المتعمقة' : 'In-Depth Workflow Guides'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {GUIDES_ARTICLES.map((item) => (
                <a
                  key={item.id}
                  href={`/guides/${item.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateGuides(item.slug);
                  }}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition hover:shadow-md hover:border-brand-500 ${cardBg}`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
                      <span className="px-2 py-0.5 rounded-md bg-brand-500/10 text-brand-700 dark:text-brand-400 font-bold">
                        {isAr ? item.categoryAr : item.categoryEn}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {isAr ? `${item.readTimeMin} د قراءة` : `${item.readTimeMin} min read`}
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100 leading-snug">
                      {isAr ? item.shortTitleAr : item.shortTitleEn}
                    </h3>
                    <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                      {isAr ? item.metaDescAr : item.metaDescEn}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-[11px]">
                    <span className="text-stone-400 font-mono">
                      <time dateTime={item.dateModified}>{item.dateModified}</time>
                    </span>
                    <span className="font-bold text-brand-600 dark:text-brand-400 inline-flex items-center gap-1">
                      <span>{isAr ? 'اقرأ الدليل الكامل' : 'Read Full Guide'}</span>
                      <BreadcrumbSep className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </section>

          {/* Standalone Documentation Page Per Tool */}
          <section
            className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${cardBg}`}
            aria-label={isAr ? 'صفحات شرح كل أداة مستقلة' : 'Dedicated Tool Documentation'}
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <Wrench className="w-4 h-4 text-brand-500" />
                <span>
                  {isAr
                    ? 'شروحات تفصيلية مستقلة لكل أداة (27 أداة)'
                    : 'Dedicated Explanation Pages for All 27 Tools'}
                </span>
              </h2>
              <span className="text-[11px] text-stone-400">
                {isAr ? 'آخر مراجعة:' : 'Updated:'}{' '}
                <time dateTime={SITE_LAST_UPDATED}>{SITE_LAST_UPDATED}</time>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {TOOLS_SEO_CATALOG.map((tool) => (
                <a
                  key={tool.id}
                  href={`/guides/${tool.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateGuides(tool.slug);
                  }}
                  className={`rounded-xl border p-3.5 space-y-1.5 transition hover:border-brand-500 ${subCardBg}`}
                >
                  <div className="text-xs font-bold text-stone-900 dark:text-stone-100">
                    {isAr ? tool.shortTitleAr : tool.shortTitleEn}
                  </div>
                  <p className="text-[11px] text-stone-600 dark:text-stone-400 line-clamp-2 leading-relaxed">
                    {isAr ? tool.metaDescAr : tool.metaDescEn}
                  </p>
                  <div className="text-[10px] font-bold text-brand-600 dark:text-brand-400">
                    {isAr ? 'عرض الشرح والخطوات ←' : 'View Guide & Steps →'}
                  </div>
                </a>
              ))}
            </div>
          </section>

          <FaqAccordion
            id="guides-hub-faq-accordion"
            title={isAr ? 'الأسئلة الشائعة حول أدوات MusnadPDF' : 'MusnadPDF Frequently Asked Questions'}
            items={FAQS_CATALOG.map((f) => ({
              q: isAr ? f.questionAr : f.questionEn,
              a: isAr ? f.answerAr : f.answerEn,
            }))}
          />
        </div>
      )}

      {/* INDIVIDUAL BLOG/GUIDE ARTICLE VIEW */}
      {article && (
        <div className={`rounded-2xl border p-6 sm:p-8 shadow-sm space-y-6 ${cardBg}`}>
          <header className="space-y-3 border-b border-stone-200 dark:border-stone-800 pb-5">
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-500 dark:text-stone-400">
              <span className="px-2.5 py-0.5 rounded-lg bg-brand-500/10 text-brand-700 dark:text-brand-400 font-bold">
                {isAr ? article.categoryAr : article.categoryEn}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>{isAr ? 'آخر تحديث:' : 'Last Updated:'}</span>
                <time dateTime={article.dateModified} className="font-mono font-semibold">
                  {article.dateModified}
                </time>
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {isAr ? `${article.readTimeMin} دقائق للقراءة` : `${article.readTimeMin} min read`}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-stone-100 leading-snug">
              {isAr ? article.titleAr : article.titleEn}
            </h1>

            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              {isAr ? article.introAr : article.introEn}
            </p>
          </header>

          <div className="space-y-5">
            {article.sections.map((sec, idx) => (
              <section key={idx} className={`rounded-xl border p-4 sm:p-5 space-y-2.5 ${subCardBg}`}>
                <h2 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                  {isAr ? sec.headingAr : sec.headingEn}
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                  {isAr ? sec.bodyAr : sec.bodyEn}
                </p>
                {((isAr ? sec.bulletsAr : sec.bulletsEn) || []).length > 0 && (
                  <ul className="space-y-1.5 pt-1">
                    {((isAr ? sec.bulletsAr : sec.bulletsEn) || []).map((b, bIdx) => (
                      <li
                        key={bIdx}
                        className="flex items-start gap-2 text-xs text-stone-600 dark:text-stone-300 leading-relaxed"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-brand-500 shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          {/* Related Tools Action Cards */}
          <footer className="pt-4 border-t border-stone-200 dark:border-stone-800 space-y-3">
            <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">
              {isAr ? 'جرّب الأدوات المشروحة في هذا الدليل:' : 'Launch Tools Covered in This Guide:'}
            </h2>
            <div className="flex flex-wrap gap-2">
              {article.relatedToolIds.map((tid) => {
                const toolSeo = getToolSeoById(tid);
                if (!toolSeo) return null;
                return (
                  <a
                    key={tid}
                    href={`/${toolSeo.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateTool(tid as ToolId);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold transition shadow-xs"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isAr ? toolSeo.shortTitleAr : toolSeo.shortTitleEn}</span>
                  </a>
                );
              })}
            </div>
          </footer>
        </div>
      )}

      {/* DEDICATED STANDALONE PER-TOOL EXPLANATION PAGE (/guides/<tool-slug>) */}
      {toolGuide && (
        <div className={`rounded-2xl border p-6 sm:p-8 shadow-sm space-y-6 ${cardBg}`}>
          <header className="space-y-3 border-b border-stone-200 dark:border-stone-800 pb-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
              <span className="px-2.5 py-0.5 rounded-lg bg-brand-500/10 text-brand-700 dark:text-brand-400 font-bold">
                {isAr ? toolGuide.categoryAr : toolGuide.categoryEn}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>{isAr ? 'آخر تحديث:' : 'Last Updated:'}</span>
                <time dateTime={SITE_LAST_UPDATED} className="font-mono font-semibold">
                  {SITE_LAST_UPDATED}
                </time>
                <span>· v{MUSNAD_APP_INFO.version}</span>
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-stone-100">
              {isAr
                ? `شرح ودليل استخدام أداة ${toolGuide.shortTitleAr} – MusnadPDF`
                : `Complete Guide & Documentation: ${toolGuide.shortTitleEn} – MusnadPDF`}
            </h1>

            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              {isAr ? toolGuide.metaDescAr : toolGuide.metaDescEn}
            </p>

            <div className="pt-1">
              <a
                href={`/${toolGuide.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateTool(toolGuide.id as ToolId);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold transition shadow-xs"
              >
                <FileText className="w-4 h-4" />
                <span>
                  {isAr
                    ? `تشغيل أداة ${toolGuide.shortTitleAr} الآن`
                    : `Open ${toolGuide.shortTitleEn} Tool Now`}
                </span>
              </a>
            </div>
          </header>

          {/* Deep Technical Details & Privacy Architecture */}
          <section className={`rounded-xl border p-4 sm:p-5 space-y-2.5 ${subCardBg}`}>
            <h2 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-500" />
              <span>{isAr ? 'نظرة معمقة ومعمارية الخصوصية' : 'Deep Overview & Privacy Architecture'}</span>
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              {isAr ? toolGuide.deepDetailsAr : toolGuide.deepDetailsEn}
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
              {toolGuide.id === 'translate_pdf'
                ? isAr
                  ? `تتم قراءة وتصدير الملف محلياً داخل متصفحك، بينما تُرسل النصوص المستخرجة مؤقتاً عبر اتصال مشفّر إلى نموذج ${MUSNAD_APP_INFO.translationModelName} دون تخزين الملفات (تطوير ${MUSNAD_APP_INFO.parentStudio}).`
                  : `PDF parsing and final assembly execute locally in your browser; only extracted text snippets are translated via ${MUSNAD_APP_INFO.translationModelName} without storing files (${MUSNAD_APP_INFO.parentStudio}).`
                : isAr
                ? `تعمل أداة ${toolGuide.shortTitleAr} محلياً 100% على جهازك داخل المتصفح عبر WebAssembly دون رفع ملفاتك إلى أي خادم خارجي (${MUSNAD_APP_INFO.parentStudio}).`
                : `${toolGuide.shortTitleEn} runs 100% locally inside your browser using WebAssembly with zero cloud file uploads (${MUSNAD_APP_INFO.parentStudio}).`}
            </p>
          </section>

          {/* Step by Step Instructions */}
          <section className="space-y-3">
            <h2 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
              {isAr ? `خطوات استخدام ${toolGuide.shortTitleAr}` : `Step-by-Step Guide`}
            </h2>
            <ol className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(isAr ? toolGuide.stepsAr : toolGuide.stepsEn).map((step, i) => (
                <li key={i} className={`rounded-xl border p-4 space-y-1 ${subCardBg}`}>
                  <div className="text-xs font-bold text-brand-600 dark:text-brand-400">
                    {i + 1}. {step.title}
                  </div>
                  <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                    {step.detail}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          {/* Collapsible FAQs Accordion */}
          <FaqAccordion
            id={`guide-tool-faq-${toolGuide.id}`}
            title={isAr ? 'الأسئلة الشائعة' : 'Frequently Asked Questions'}
            items={isAr ? toolGuide.faqsAr : toolGuide.faqsEn}
          />

          {/* Related Tool Guides */}
          {toolGuide.relatedIds.length > 0 && (
            <footer className="pt-4 border-t border-stone-200 dark:border-stone-800 space-y-2.5">
              <h2 className="text-xs font-bold text-stone-500 dark:text-stone-400">
                {isAr ? 'شروحات وأدوات ذات صلة:' : 'Related Tools & Guides:'}
              </h2>
              <div className="flex flex-wrap gap-2">
                {toolGuide.relatedIds.map((rid) => {
                  const rel = getToolSeoById(rid);
                  if (!rel) return null;
                  return (
                    <a
                      key={rid}
                      href={`/guides/${rel.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigateGuides(rel.slug);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition hover:border-brand-500 ${subCardBg}`}
                    >
                      {isAr ? rel.shortTitleAr : rel.shortTitleEn}
                    </a>
                  );
                })}
              </div>
            </footer>
          )}
        </div>
      )}
    </article>
  );
};

export default GuidesView;
