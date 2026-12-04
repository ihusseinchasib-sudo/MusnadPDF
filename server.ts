import express from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import {
  FAQS_CATALOG,
  INFO_PAGES_SEO,
  MUSNAD_APP_INFO,
  TOOLS_SEO_CATALOG,
  generateLlmsTxt,
  generateSitemapXml,
  getLocalizedToolContent,
  getRouteSeoMetadata,
  getToolSeoById,
  resolveSeoRoute,
  type ResolvedSeoRoute,
} from "./src/data/seoCatalog";
import {
  GUIDES_ARTICLES,
  GUIDES_HUB_SEO,
  SITE_LAST_UPDATED,
} from "./src/data/guidesCatalog";
import type { Language } from "./src/context/AppContext";
import {
  ALL_26_LANGUAGE_CODES,
  LANG_SEO_PACKS,
  buildPathWithLang,
  normalizeLangCode,
} from "./src/data/i18nSeoStrings";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getPublicOrigin(req: express.Request): string {
  const configuredOrigin = (process.env.CANONICAL_ORIGIN || "").trim().replace(/\/+$/, "");
  if (/^https?:\/\/[^/]+$/i.test(configuredOrigin)) {
    return configuredOrigin;
  }
  const rawHost = (req.headers["x-forwarded-host"] || req.headers.host || "")
    .toString()
    .split(",")[0]
    .trim();
  const isLocal =
    !rawHost ||
    rawHost.startsWith("localhost") ||
    rawHost.startsWith("127.0.0.1") ||
    rawHost.startsWith("0.0.0.0");
  if (isLocal) {
    return MUSNAD_APP_INFO.url;
  }
  const proto =
    (req.headers["x-forwarded-proto"] || "https").toString().split(",")[0].trim() || "https";
  return `${proto}://${rawHost}`;
}

function withLangPath(routePath: string, lang: Language): string {
  return buildPathWithLang(routePath, lang);
}

function buildLanguageLinksHtml(routePath: string, activeLang: Language): string {
  const pack = LANG_SEO_PACKS[activeLang] || LANG_SEO_PACKS.ar;
  const linksHtml = ALL_26_LANGUAGE_CODES.map((code) => {
    const lp = LANG_SEO_PACKS[code];
    return `<a href="${escapeHtml(buildPathWithLang(routePath, code))}" hreflang="${escapeHtml(
      lp.bcp47
    )}" lang="${escapeHtml(lp.bcp47)}">${escapeHtml(lp.nativeName)}</a>`;
  }).join(" | ");
  return `<section aria-label="${escapeHtml(pack.languagesSectionHeading)}">
    <h2>${escapeHtml(pack.languagesSectionHeading)}</h2>
    <p>${linksHtml}</p>
  </section>`;
}

function buildRouteHeaderBar(lang: Language): string {
  const isAr = lang === "ar";
  const isEn = lang === "en";
  const pack = LANG_SEO_PACKS[lang] || LANG_SEO_PACKS.en;
  if (isAr || isEn) {
    return `<header style="border-bottom:1px solid #d6d3d1;padding-bottom:12px;margin-bottom:20px;">
      <p>
        <strong>MusnadPDF v${escapeHtml(MUSNAD_APP_INFO.version)}</strong> — ${escapeHtml(
          isAr ? `من تطوير ${MUSNAD_APP_INFO.parentStudio}` : `By ${MUSNAD_APP_INFO.parentStudio}`
        )} |
        <strong>${isAr ? "آخر تحديث:" : "Last Updated:"}</strong>
        <time datetime="${SITE_LAST_UPDATED}">${SITE_LAST_UPDATED}</time>
      </p>
      <nav aria-label="${isAr ? "روابط المنصة الرئيسية" : "Primary Navigation"}">
        <a href="${withLangPath("/", lang)}">${isAr ? "الرئيسية والأدوات" : "Home & Tools"}</a> |
        <a href="${withLangPath(`/${GUIDES_HUB_SEO.slug}`, lang)}">${escapeHtml(
          isAr ? GUIDES_HUB_SEO.shortTitleAr : GUIDES_HUB_SEO.shortTitleEn
        )}</a> |
        <a href="${withLangPath(`/${INFO_PAGES_SEO.about.slug}`, lang)}">${escapeHtml(
          isAr ? INFO_PAGES_SEO.about.shortTitleAr : INFO_PAGES_SEO.about.shortTitleEn
        )}</a> |
        <a href="${withLangPath(`/${INFO_PAGES_SEO.contact.slug}`, lang)}">${escapeHtml(
          isAr ? INFO_PAGES_SEO.contact.shortTitleAr : INFO_PAGES_SEO.contact.shortTitleEn
        )}</a> |
        <a href="${withLangPath(`/${INFO_PAGES_SEO.privacy.slug}`, lang)}">${escapeHtml(
          isAr ? INFO_PAGES_SEO.privacy.shortTitleAr : INFO_PAGES_SEO.privacy.shortTitleEn
        )}</a>
      </nav>
    </header>`;
  }

  return `<header style="border-bottom:1px solid #d6d3d1;padding-bottom:12px;margin-bottom:20px;">
      <p>
        <strong>MusnadPDF v${escapeHtml(MUSNAD_APP_INFO.version)}</strong> — ${escapeHtml(
          pack.developerLabel
        )}: ${escapeHtml(MUSNAD_APP_INFO.parentStudio)} |
        <strong>${escapeHtml(pack.lastUpdatedLabel)}:</strong>
        <time datetime="${SITE_LAST_UPDATED}">${SITE_LAST_UPDATED}</time>
      </p>
      <nav aria-label="${escapeHtml(pack.homeLabel)}">
        <a href="${withLangPath("/", lang)}">${escapeHtml(pack.homeLabel)}</a> |
        <a href="${withLangPath(`/${GUIDES_HUB_SEO.slug}`, lang)}">${escapeHtml(pack.guidesLabel)}</a> |
        <a href="${withLangPath(`/${INFO_PAGES_SEO.about.slug}`, lang)}">${escapeHtml(pack.aboutLabel)}</a> |
        <a href="${withLangPath(`/${INFO_PAGES_SEO.contact.slug}`, lang)}">${escapeHtml(pack.contactLabel)}</a> |
        <a href="${withLangPath(`/${INFO_PAGES_SEO.privacy.slug}`, lang)}">${escapeHtml(pack.privacyLabel)}</a>
      </nav>
    </header>`;
}

function buildSocialLinksInlineHtml(lang: Language): string {
  const label = lang === "ar" ? "مواقعنا الرسمية:" : "Official Channels:";
  return `${escapeHtml(label)} <a href="${escapeHtml(
    MUSNAD_APP_INFO.socialLinks.x
  )}" rel="noopener noreferrer">X</a> | <a href="${escapeHtml(
    MUSNAD_APP_INFO.socialLinks.youtube
  )}" rel="noopener noreferrer">YouTube</a> | <a href="${escapeHtml(
    MUSNAD_APP_INFO.socialLinks.instagram
  )}" rel="noopener noreferrer">Instagram</a>`;
}

function buildRouteFooterLinks(lang: Language): string {
  const isAr = lang === "ar";
  const isEn = lang === "en";
  const pack = LANG_SEO_PACKS[lang] || LANG_SEO_PACKS.en;
  const socialInline = buildSocialLinksInlineHtml(lang);
  if (isAr || isEn) {
    return `<footer style="border-top:1px solid #d6d3d1;margin-top:28px;padding-top:14px;">
      <p>
        <strong>MusnadPDF (${escapeHtml(MUSNAD_APP_INFO.parentStudio)})</strong> —
        ${isAr ? "آخر تحديث:" : "Last Updated:"} <time datetime="${SITE_LAST_UPDATED}">${SITE_LAST_UPDATED}</time> |
        <a href="mailto:${escapeHtml(MUSNAD_APP_INFO.contactEmail)}">${escapeHtml(MUSNAD_APP_INFO.contactEmail)}</a>
      </p>
      <p>
        <a href="${withLangPath("/", lang)}">${isAr ? "جميع الأدوات (27 أداة)" : "All 27 Tools"}</a> |
        <a href="${withLangPath(`/${GUIDES_HUB_SEO.slug}`, lang)}">${isAr ? "الأدلة والشروحات (المدونة)" : "Guides & Blog"}</a> |
        ${socialInline} |
        <a href="/llms.txt">llms.txt</a> |
        <a href="/sitemap.xml">sitemap.xml</a>
      </p>
    </footer>`;
  }

  return `<footer style="border-top:1px solid #d6d3d1;margin-top:28px;padding-top:14px;">
      <p>
        <strong>MusnadPDF (${escapeHtml(MUSNAD_APP_INFO.parentStudio)})</strong> —
        ${escapeHtml(pack.lastUpdatedLabel)}: <time datetime="${SITE_LAST_UPDATED}">${SITE_LAST_UPDATED}</time> |
        <a href="mailto:${escapeHtml(MUSNAD_APP_INFO.contactEmail)}">${escapeHtml(MUSNAD_APP_INFO.contactEmail)}</a>
      </p>
      <p>
        <a href="${withLangPath("/", lang)}">${escapeHtml(pack.allToolsLabel)}</a> |
        <a href="${withLangPath(`/${GUIDES_HUB_SEO.slug}`, lang)}">${escapeHtml(pack.guidesLabel)}</a> |
        ${socialInline} |
        <a href="/llms.txt">llms.txt</a> |
        <a href="/sitemap.xml">sitemap.xml</a>
      </p>
    </footer>`;
}

function buildFaqAccordionHtml(
  items: { q: string; a: string }[],
  heading: string
): string {
  if (!items || items.length === 0) return "";
  const itemsHtml = items
    .map(
      (f) =>
        `<details><summary><strong>${escapeHtml(f.q)}</strong></summary><div><p>${escapeHtml(
          f.a
        )}</p></div></details>`
    )
    .join("");
  return `<section aria-label="${escapeHtml(heading)}"><h2>${escapeHtml(
    heading
  )}</h2>${itemsHtml}</section>`;
}

function buildRouteCrawlerSummary(resolved: ResolvedSeoRoute, lang: Language): string {
  const isAr = lang === "ar";
  const isEn = lang === "en";
  const isArOrEn = isAr || isEn;
  const pack = LANG_SEO_PACKS[lang] || LANG_SEO_PACKS.en;
  const topBar = buildRouteHeaderBar(lang);
  const footerBar = buildRouteFooterLinks(lang);
  const siteFaqs = isArOrEn
    ? FAQS_CATALOG.map((f) => ({
        q: isAr ? f.questionAr : f.questionEn,
        a: isAr ? f.answerAr : f.answerEn,
      }))
    : pack.siteFaqs;

  if (resolved.kind === "tool" && resolved.tool) {
    const t = resolved.tool;
    const lt = getLocalizedToolContent(t, lang);
    const stepsHtml = lt.steps
      .map((s) => `<li><strong>${escapeHtml(s.title)}:</strong> ${escapeHtml(s.detail)}</li>`)
      .join("");
    const faqsHtml = buildFaqAccordionHtml(
      lt.faqs,
      isAr ? "الأسئلة الشائعة" : isEn ? "Frequently Asked Questions" : pack.faqsHeading
    );
    const relatedHtml = t.relatedIds
      .map((rid) => getToolSeoById(rid))
      .filter((rt): rt is NonNullable<typeof rt> => Boolean(rt))
      .map((rt) => {
        const lrt = getLocalizedToolContent(rt, lang);
        const guideLinkLang: Language = isArOrEn ? lang : "en";
        return `<li><a href="${withLangPath(`/${rt.slug}`, lang)}">${escapeHtml(
          lrt.shortTitle
        )}</a> — ${escapeHtml(lrt.description)} (<a href="${withLangPath(
          `/${GUIDES_HUB_SEO.slug}/${rt.slug}`,
          guideLinkLang
        )}">${escapeHtml(isAr ? "الدليل التفصيلي" : isEn ? "Full Guide" : pack.guidesLabel)}</a>)</li>`;
      })
      .join("");

    const guideTargetLang: Language = isArOrEn ? lang : "en";

    return `<section data-route-summary="tool">
      ${topBar}
      <h1>${escapeHtml(lt.title)}</h1>
      <p><strong>${escapeHtml(isAr ? "التصنيف:" : isEn ? "Category:" : `${pack.categoryLabel}:`)}</strong> ${escapeHtml(
        lt.category
      )} | <a href="${withLangPath(`/${GUIDES_HUB_SEO.slug}/${t.slug}`, guideTargetLang)}">${escapeHtml(
        isAr
          ? `صفحة الشرح المستقلة لأداة ${t.shortTitleAr}`
          : isEn
          ? `Standalone Documentation for ${t.shortTitleEn}`
          : `${pack.guidesLabel}: ${lt.shortTitle}`
      )}</a></p>
      <h2>${escapeHtml(isAr ? "نبذة شاملة عن الأداة" : isEn ? "Tool Overview & Capabilities" : pack.overviewHeading)}</h2>
      <p>${escapeHtml(lt.description)}</p>
      <p>${escapeHtml(lt.deepDetails)}</p>
      <h2>${escapeHtml(isAr ? "الخصوصية والبنية التقنية" : isEn ? "Privacy & Software Architecture" : pack.privacyHeading)}</h2>
      <p>${escapeHtml(lt.privacyNotice)} (${escapeHtml(MUSNAD_APP_INFO.parentStudio)} — v${escapeHtml(MUSNAD_APP_INFO.version)}).</p>
      <ul>
        <li><strong>Application / Type:</strong> SoftwareApplication / WebApplication (UtilitiesApplication)</li>
        <li><strong>${escapeHtml(isArOrEn ? "Pricing" : pack.pricingLabel)}:</strong> ${escapeHtml(
          isAr ? "مجاني بالكامل ($0) بدون علامات مائية" : isEn ? "100% Free ($0 USD)" : pack.pricingFreeValue
        )}</li>
        <li><strong>${escapeHtml(isArOrEn ? "Last Updated" : pack.lastUpdatedLabel)}:</strong> <time datetime="${SITE_LAST_UPDATED}">${SITE_LAST_UPDATED}</time></li>
      </ul>
      <h2>${escapeHtml(isAr ? "خطوات الاستخدام بالتفصيل" : isEn ? "Step-by-Step Instructions" : pack.stepsHeading)}</h2>
      <ol>${stepsHtml}</ol>
      ${faqsHtml}
      ${relatedHtml ? `<h2>${escapeHtml(isAr ? "أدوات ذات صلة" : isEn ? "Related PDF Tools" : pack.relatedHeading)}</h2><ul>${relatedHtml}</ul>` : ""}
      ${footerBar}
    </section>`;
  }

  if (resolved.kind === "guides") {
    if (resolved.guideArticle) {
      const art = resolved.guideArticle;
      const sectionsHtml = art.sections
        .map((sec) => {
          const bullets = isAr ? sec.bulletsAr : sec.bulletsEn;
          const bulletsHtml = bullets?.length
            ? `<ul>${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
            : "";
          return `<section><h2>${escapeHtml(isAr ? sec.headingAr : sec.headingEn)}</h2><p>${escapeHtml(
            isAr ? sec.bodyAr : sec.bodyEn
          )}</p>${bulletsHtml}</section>`;
        })
        .join("");
      const relToolsHtml = art.relatedToolIds
        .map((tid) => getToolSeoById(tid))
        .filter((rt): rt is NonNullable<typeof rt> => Boolean(rt))
        .map(
          (rt) =>
            `<li><a href="${withLangPath(`/${rt.slug}`, lang)}">${escapeHtml(
              isAr ? rt.shortTitleAr : rt.shortTitleEn
            )}</a> — <a href="${withLangPath(`/${GUIDES_HUB_SEO.slug}/${rt.slug}`, lang)}">${escapeHtml(
              isAr ? "صفحة شرح الأداة" : "Tool Documentation"
            )}</a></li>`
        )
        .join("");

      return `<article data-route-summary="guide-article">
        ${topBar}
        <h1>${escapeHtml(isAr ? art.titleAr : art.titleEn)}</h1>
        <p><strong>${escapeHtml(isAr ? art.categoryAr : art.categoryEn)}</strong> | ${
          art.readTimeMin
        } ${isAr ? "دقائق قراءة" : "min read"} | <time datetime="${art.dateModified}">${
          art.dateModified
        }</time></p>
        <p>${escapeHtml(isAr ? art.introAr : art.introEn)}</p>
        ${sectionsHtml}
        ${relToolsHtml ? `<h2>${isAr ? "الأدوات المرتبطة بهذا الدليل" : "Related Tools"}</h2><ul>${relToolsHtml}</ul>` : ""}
        ${footerBar}
      </article>`;
    }

    if (resolved.guideTool) {
      const t = resolved.guideTool;
      const steps = isAr ? t.stepsAr : t.stepsEn;
      const faqs = isAr ? t.faqsAr : t.faqsEn;
      const stepsHtml = steps
        .map((s) => `<li><strong>${escapeHtml(s.title)}:</strong> ${escapeHtml(s.detail)}</li>`)
        .join("");
      const faqsHtml = buildFaqAccordionHtml(
        faqs,
        isAr ? "الأسئلة الشائعة حول الأداة" : "Tool Frequently Asked Questions"
      );
      const privacyNotice =
        t.id === "translate_pdf"
          ? isAr
            ? `استخراج النصوص وبناء الملف المترجم محلياً داخل المتصفح، بينما تتطلب الترجمة اتصالاً بالإنترنت لإرسال المقاطع النصية المستخرجة فقط عبر HTTPS مشفر إلى نموذج ${MUSNAD_APP_INFO.translationModelName} دون رفع أو تخزين ملف PDF الأصلي.`
            : `Parsing and rebuilding run locally; AI Translation requires an active internet connection and transmits only extracted plain-text segments over encrypted HTTPS to ${MUSNAD_APP_INFO.translationModelName} without uploading or storing raw PDF files.`
          : isAr
          ? "تعمل هذه الأداة محلياً 100% داخل متصفح جهازك (ودون إنترنت بعد التثبيت) دون أي رفع سحابي."
          : "100% local in-browser processing (offline-capable PWA) with zero server uploads.";

      return `<article data-route-summary="tool-guide">
        ${topBar}
        <h1>${escapeHtml(
          isAr ? `الدليل الشامل لاستخدام أداة ${t.shortTitleAr}` : `Complete Guide to ${t.shortTitleEn}`
        )}</h1>
        <p><a href="${withLangPath(`/${t.slug}`, lang)}"><strong>${escapeHtml(
          isAr ? `فتح أداة ${t.shortTitleAr} التفاعلية الآن ←` : `Launch ${t.shortTitleEn} Tool →`
        )}</strong></a></p>
        <p>${escapeHtml(isAr ? t.metaDescAr : t.metaDescEn)}</p>
        <p>${escapeHtml(isAr ? t.deepDetailsAr : t.deepDetailsEn)}</p>
        <h2>${isAr ? "الخصوصية ونموذج المعالجة" : "Privacy & Processing Architecture"}</h2>
        <p>${escapeHtml(privacyNotice)}</p>
        <h2>${isAr ? "خطوات العمل خطوة بخطوة" : "Step-by-Step Guide"}</h2>
        <ol>${stepsHtml}</ol>
        ${faqsHtml}
        ${footerBar}
      </article>`;
    }

    // Guides Hub (/guides)
    const guidesLinkLang: Language = isArOrEn ? lang : "en";
    const articlesListHtml = GUIDES_ARTICLES.map(
      (art) => `<article>
        <h3><a href="${withLangPath(`/${GUIDES_HUB_SEO.slug}/${art.slug}`, guidesLinkLang)}">${escapeHtml(
          isAr ? art.shortTitleAr : art.shortTitleEn
        )}</a></h3>
        <p>${escapeHtml(isAr ? art.metaDescAr : art.metaDescEn)}</p>
        <p><small>${escapeHtml(isAr ? art.categoryAr : art.categoryEn)} · <time datetime="${
          art.dateModified
        }">${art.dateModified}</time></small></p>
      </article>`
    ).join("");

    const toolGuidesHtml = TOOLS_SEO_CATALOG.map((t) => {
      const lt = getLocalizedToolContent(t, lang);
      return `<li>
        <a href="${withLangPath(`/${GUIDES_HUB_SEO.slug}/${t.slug}`, guidesLinkLang)}"><strong>${escapeHtml(
          isAr ? `دليل ${t.shortTitleAr}` : isEn ? `${t.shortTitleEn} Guide` : lt.shortTitle
        )}</strong></a>:
        ${escapeHtml(lt.description)}
        (<a href="${withLangPath(`/${t.slug}`, lang)}">${escapeHtml(
          isAr ? "افتح الأداة" : isEn ? "Open Tool" : pack.openToolLabel
        )}</a>)
      </li>`;
    }).join("");

    return `<section data-route-summary="guides-hub">
      ${topBar}
      <h1>${escapeHtml(
        isAr ? GUIDES_HUB_SEO.titleAr : isEn ? GUIDES_HUB_SEO.titleEn : pack.guidesHubTitle
      )}</h1>
      <p>${escapeHtml(
        isAr ? GUIDES_HUB_SEO.metaDescAr : isEn ? GUIDES_HUB_SEO.metaDescEn : pack.guidesHubDesc
      )}</p>
      <h2>${escapeHtml(
        isAr ? "المقالات والأدلة التعليمية المتخصصة" : "In-Depth Guides & Tutorials"
      )}</h2>
      ${articlesListHtml}
      <h2>${escapeHtml(
        isAr
          ? "صفحات الشرح المستقلة لجميع الأدوات (27 دليلاً)"
          : isEn
          ? "Standalone Documentation for All 27 Tools"
          : pack.allToolsLabel
      )}</h2>
      <ul>${toolGuidesHtml}</ul>
      ${buildFaqAccordionHtml(
        siteFaqs,
        isAr ? "الأسئلة الشائعة" : isEn ? "Frequently Asked Questions" : pack.faqsHeading
      )}
      ${buildLanguageLinksHtml(`/${GUIDES_HUB_SEO.slug}`, lang)}
      ${footerBar}
    </section>`;
  }

  if (resolved.kind === "info" && resolved.infoPage) {
    const p = resolved.infoPage;
    if (!isArOrEn) {
      const infoTitle =
        p.id === "about" ? pack.aboutTitle : p.id === "contact" ? pack.contactTitle : pack.privacyTitle;
      const infoDesc =
        p.id === "about" ? pack.aboutDesc : p.id === "contact" ? pack.contactDesc : pack.privacyDesc;
      const infoBody =
        p.id === "about" ? pack.aboutBody : p.id === "contact" ? pack.contactBody : pack.privacyBody;
      return `<section data-route-summary="info">
      ${topBar}
      <h1>${escapeHtml(infoTitle)}</h1>
      <p>${escapeHtml(infoDesc)}</p>
      <p>${escapeHtml(infoBody)}</p>
      <p>${escapeHtml(pack.localPrivacyNotice)} ${escapeHtml(pack.translatePrivacyNotice)}</p>
      <p>${escapeHtml(pack.developerLabel)}: ${escapeHtml(MUSNAD_APP_INFO.parentStudio)} — <a href="mailto:${escapeHtml(
        MUSNAD_APP_INFO.contactEmail
      )}">${escapeHtml(MUSNAD_APP_INFO.contactEmail)}</a></p>
      <p>${buildSocialLinksInlineHtml(lang)}</p>
      ${buildFaqAccordionHtml(siteFaqs, pack.faqsHeading)}
      ${buildLanguageLinksHtml(`/${p.slug}`, lang)}
      ${footerBar}
    </section>`;
    }

    if (p.id === "about") {
      return `<section data-route-summary="info">
      ${topBar}
      <h1>${escapeHtml(isAr ? p.titleAr : p.titleEn)}</h1>
      <p>${escapeHtml(isAr ? p.metaDescAr : p.metaDescEn)}</p>
      <p>${escapeHtml(
        isAr
          ? `منصة MusnadPDF تابعة لاستوديو ${MUSNAD_APP_INFO.parentStudio}، وتضم 27 أداة مجانية لمعالجة ملفات PDF بسرعة وخصوصية داخل المتصفح بتقنيات WebAssembly ودعم احترافي للخطوط العربية واللغات العالمية.`
          : `MusnadPDF is developed by ${MUSNAD_APP_INFO.parentStudio}, offering 27 free browser-based PDF tools powered by WebAssembly and native Arabic/multilingual typography.`
      )}</p>
      <p>${escapeHtml(
        isAr
          ? `تعمل جميع الأدوات الـ 26 الأخرى محلياً 100% داخل جهازك (وبدون إنترنت بعد التثبيت) دون رفع الملفات، باستثناء أداة ترجمة PDF التي تتطلب اتصالاً بالإنترنت وتُرسل مقاطع النص المستخرج فقط عبر اتصال مشفّر HTTPS إلى نموذج ${MUSNAD_APP_INFO.translationModelName} دون رفع ملف PDF الأصلي أو الصور أو التواقيع.`
          : `All 26 core PDF tools execute 100% locally inside your browser (offline after PWA install) without uploading files, with the sole exception of AI PDF translation which requires an internet connection and transmits only extracted plain-text segments over encrypted HTTPS to ${MUSNAD_APP_INFO.translationModelName}—never raw PDF binaries, images, or signatures.`
      )}</p>
      <p>${escapeHtml(isAr ? "البريد الرسمي:" : "Official Contact:")} <a href="mailto:${escapeHtml(
        MUSNAD_APP_INFO.contactEmail
      )}">${escapeHtml(MUSNAD_APP_INFO.contactEmail)}</a> | ${buildSocialLinksInlineHtml(lang)}</p>
      ${buildFaqAccordionHtml(siteFaqs, isAr ? "الأسئلة الشائعة" : "Frequently Asked Questions")}
      ${buildLanguageLinksHtml(`/${p.slug}`, lang)}
      ${footerBar}
    </section>`;
    }
    if (p.id === "contact") {
      return `<section data-route-summary="info">
      ${topBar}
      <h1>${escapeHtml(isAr ? p.titleAr : p.titleEn)}</h1>
      <p>${escapeHtml(isAr ? p.metaDescAr : p.metaDescEn)}</p>
      <p>${escapeHtml(
        isAr ? "فريق الدعم الرسمي — Hudlamic Studio:" : "Official Support — Hudlamic Studio:"
      )} <a href="mailto:${escapeHtml(MUSNAD_APP_INFO.contactEmail)}">${escapeHtml(
        MUSNAD_APP_INFO.contactEmail
      )}</a></p>
      <p>${buildSocialLinksInlineHtml(lang)}</p>
      ${buildFaqAccordionHtml(siteFaqs, isAr ? "الأسئلة الشائعة" : "Frequently Asked Questions")}
      ${buildLanguageLinksHtml(`/${p.slug}`, lang)}
      ${footerBar}
    </section>`;
    }
    return `<section data-route-summary="info">
      ${topBar}
      <h1>${escapeHtml(isAr ? p.titleAr : p.titleEn)}</h1>
      <p>${escapeHtml(isAr ? p.metaDescAr : p.metaDescEn)}</p>
      <h2>${escapeHtml(
        isAr ? "1. كل شيء داخل المتصفح باستثناء الترجمة" : "1. 100% In-Browser Except AI Translation"
      )}</h2>
      <p>${escapeHtml(
        isAr
          ? `جميع أدوات الدمج والتقسيم والضغط والتعديل والتوقيع والتشفير والتحويل والإصلاح الـ 26 تعمل محلياً 100% داخل المتصفح (ودون إنترنت بعد التثبيت) دون رفع ملفاتك. الاستثناء الوحيد هو أداة ترجمة PDF التي تتطلب اتصالاً بالإنترنت وتُرسل النصوص الخام المستخرجة فقط عبر HTTPS مشفر إلى نموذج ${MUSNAD_APP_INFO.translationModelName} دون إرسال أو تخزين ملف PDF الأصلي أو الصور أو التواقيع.`
          : `All 26 core PDF tools run 100% locally inside your browser (offline after PWA install) with zero file uploads. The sole exception is AI PDF Translation, which requires an active internet connection and transmits only extracted plain-text segments over encrypted HTTPS to ${MUSNAD_APP_INFO.translationModelName} without uploading or storing your raw PDF binary, images, or signatures.`
      )}</p>
      <p>${escapeHtml(isAr ? "تطوير وإشراف:" : "Developed by:")} ${escapeHtml(
        MUSNAD_APP_INFO.parentStudio
      )} — ${escapeHtml(MUSNAD_APP_INFO.contactEmail)}</p>
      ${buildFaqAccordionHtml(siteFaqs, isAr ? "الأسئلة الشائعة" : "Frequently Asked Questions")}
      ${buildLanguageLinksHtml(`/${p.slug}`, lang)}
      ${footerBar}
    </section>`;
  }

  // Rich Homepage SSR HTML across all 26 languages
  if (!isArOrEn) {
    const localizedDirectory = TOOLS_SEO_CATALOG.map((t) => {
      const lt = getLocalizedToolContent(t, lang);
      return `<article>
        <h3><a href="${withLangPath(`/${t.slug}`, lang)}">${escapeHtml(lt.shortTitle)}</a></h3>
        <p>${escapeHtml(lt.description)} ${escapeHtml(lt.deepDetails)}</p>
        <p><a href="${withLangPath(`/${t.slug}`, lang)}">${escapeHtml(pack.openToolLabel)}</a> | <a href="${withLangPath(
        `/${GUIDES_HUB_SEO.slug}/${t.slug}`,
        "en"
      )}">${escapeHtml(pack.guidesLabel)}</a></p>
      </article>`;
    }).join("");

    return `<section data-route-summary="home">
      ${topBar}
      <h1>${escapeHtml(pack.homeTitle)}</h1>
      <p>${escapeHtml(pack.homeMetaDesc)}</p>
      <p>${escapeHtml(pack.homeIntro)}</p>
      <section aria-label="${escapeHtml(pack.privacyHeading)}">
        <h2>${escapeHtml(pack.privacyHeading)}</h2>
        <ul>
          <li><strong>Software Name:</strong> MusnadPDF</li>
          <li><strong>${escapeHtml(pack.developerLabel)}:</strong> ${escapeHtml(MUSNAD_APP_INFO.parentStudio)} (<a href="mailto:${escapeHtml(
            MUSNAD_APP_INFO.contactEmail
          )}">${escapeHtml(MUSNAD_APP_INFO.contactEmail)}</a>)</li>
          <li><strong>${escapeHtml(pack.lastUpdatedLabel)}:</strong> v${escapeHtml(
            MUSNAD_APP_INFO.version
          )} — <time datetime="${SITE_LAST_UPDATED}">${SITE_LAST_UPDATED}</time></li>
          <li><strong>${escapeHtml(pack.pricingLabel)}:</strong> ${escapeHtml(pack.pricingFreeValue)}</li>
        </ul>
        <p>${escapeHtml(pack.localPrivacyNotice)} ${escapeHtml(pack.translatePrivacyNotice)}</p>
      </section>
      <h2>${escapeHtml(pack.allToolsLabel)}</h2>
      ${localizedDirectory}
      ${buildFaqAccordionHtml(siteFaqs, pack.faqsHeading)}
      ${buildLanguageLinksHtml("/", lang)}
      ${footerBar}
    </section>`;
  }

  const softwareSpecsHtml = `<section aria-label="${
    isAr ? "مواصفات التطبيق البرمجية" : "Software Application Specifications"
  }">
    <h2>${isAr ? "بطاقة التطبيق والتقنية (SoftwareApplication)" : "Application Overview & Technical Profile"}</h2>
    <ul>
      <li><strong>${isAr ? "اسم التطبيق:" : "Software Name:"}</strong> MusnadPDF (${
        isAr ? "مسند PDF" : "Sanad PDF"
      })</li>
      <li><strong>${isAr ? "الفئة البرمجية:" : "Application Category:"}</strong> WebApplication / SoftwareApplication (UtilitiesApplication)</li>
      <li><strong>${isAr ? "المطور والناشر:" : "Developer & Publisher:"}</strong> ${escapeHtml(
        MUSNAD_APP_INFO.parentStudio
      )} (<a href="mailto:${escapeHtml(MUSNAD_APP_INFO.contactEmail)}">${escapeHtml(
        MUSNAD_APP_INFO.contactEmail
      )}</a>)</li>
      <li><strong>${isAr ? "الإصدار وتاريخ التحديث:" : "Version & Last Updated:"}</strong> v${escapeHtml(
        MUSNAD_APP_INFO.version
      )} — <time datetime="${SITE_LAST_UPDATED}">${SITE_LAST_UPDATED}</time></li>
      <li><strong>${isAr ? "التسعير والترخيص:" : "Pricing:"}</strong> ${
        isAr ? "مجاني بالكامل ($0 USD) بدون علامات مائية أو قيود" : "100% Free ($0 USD), zero watermarks or subscriptions"
      }</li>
      <li><strong>${isAr ? "نموذج الخصوصية:" : "Privacy Architecture:"}</strong> ${
        isAr
          ? `26 أداة تعمل محلياً 100% داخل متصفحك (ودون إنترنت بعد التثبيت)، باستثناء أداة ترجمة PDF التي تتطلب اتصالاً بالإنترنت وتُرسل مقاطع النص المستخرج فقط عبر HTTPS إلى نموذج ${MUSNAD_APP_INFO.translationModelName} دون رفع ملف PDF الأصلي أو تخزينه.`
          : `All 26 core PDF tools run 100% locally inside your browser (offline after PWA install); only AI PDF Translation requires internet connectivity and sends solely extracted plain-text segments over HTTPS to ${MUSNAD_APP_INFO.translationModelName} without uploading raw PDF files.`
      }</li>
    </ul>
  </section>`;

  const toolsDirectoryHtml = MUSNAD_APP_INFO.categories
    .map((cat) => {
      const catName = isAr ? cat.nameAr : cat.nameEn;
      const catTools = TOOLS_SEO_CATALOG.filter(
        (t) => t.categoryAr === cat.nameAr || t.categoryEn === cat.nameEn
      );
      if (catTools.length === 0) return "";
      const itemsHtml = catTools
        .map(
          (t) => `<article>
          <h3><a href="${withLangPath(`/${t.slug}`, lang)}">${escapeHtml(
            isAr ? t.shortTitleAr : t.shortTitleEn
          )}</a></h3>
          <p>${escapeHtml(isAr ? t.metaDescAr : t.metaDescEn)} ${escapeHtml(
            isAr ? t.deepDetailsAr : t.deepDetailsEn
          )}</p>
          <p><a href="${withLangPath(`/${t.slug}`, lang)}">${
            isAr ? "فتح الأداة" : "Launch Tool"
          }</a> | <a href="${withLangPath(`/${GUIDES_HUB_SEO.slug}/${t.slug}`, lang)}">${
            isAr ? "شرح الاستخدام التفصيلي" : "Standalone Guide"
          }</a></p>
        </article>`
        )
        .join("");
      return `<section><h2>${escapeHtml(catName)}</h2>${itemsHtml}</section>`;
    })
    .join("");

  const guidesCardsHtml = GUIDES_ARTICLES.map(
    (g) => `<li><a href="${withLangPath(`/${GUIDES_HUB_SEO.slug}/${g.slug}`, lang)}"><strong>${escapeHtml(
      isAr ? g.shortTitleAr : g.shortTitleEn
    )}</strong></a> — ${escapeHtml(isAr ? g.metaDescAr : g.metaDescEn)} (<time datetime="${
      g.dateModified
    }">${g.dateModified}</time>)</li>`
  ).join("");

  const homeFaqsHtml = buildFaqAccordionHtml(
    siteFaqs,
    isAr ? "الأسئلة الشائعة حول MusnadPDF" : "Frequently Asked Questions"
  );

  return `<section data-route-summary="home">
    ${topBar}
    <h1>${
      isAr
        ? "MusnadPDF – منظومة متكاملة لدمج وضغط وتعديل وتوقيع وترجمة ملفات PDF محلياً"
        : "MusnadPDF – Complete Privacy-First In-Browser PDF Tools Suite"
    }</h1>
    <p>${escapeHtml(isAr ? MUSNAD_APP_INFO.descriptionAr : MUSNAD_APP_INFO.descriptionEn)}</p>
    <p>${
      isAr
        ? "تضم المنصة 27 أداة متخصصة تلبي كافة احتياجات الأعمال، الجامعات، المحامين، والمصممين دون الحاجة لتثبيت برامج ثقيلة أو إرسال مستنداتك الحساسة لخوادم خارجية، مع دعم كامل لتشكيل الحروف العربية والاتجاه RTL."
        : "Designed by Hudlamic Studio, MusnadPDF unifies 27 fast PDF workflows for professionals, researchers, legal teams, and students—running right inside your browser with native Arabic RTL typography and offline PWA support."
    }</p>
    ${softwareSpecsHtml}
    <h2>${
      isAr
        ? `دليل أدوات MusnadPDF الشامل (${TOOLS_SEO_CATALOG.length} أداة مستقلة)`
        : `Complete Directory of ${TOOLS_SEO_CATALOG.length} PDF Tools`
    }</h2>
    ${toolsDirectoryHtml}
    <section>
      <h2><a href="${withLangPath(`/${GUIDES_HUB_SEO.slug}`, lang)}">${escapeHtml(
        isAr ? "الأدلة والشروحات (مدونة MusnadPDF)" : "Guides, Tutorials & PDF Blog"
      )}</a></h2>
      <ul>${guidesCardsHtml}</ul>
    </section>
    ${homeFaqsHtml}
    ${buildLanguageLinksHtml("/", lang)}
    ${footerBar}
  </section>`;
}

function getRobotsMetaForRequest(req: express.Request): {
  robotsHeader: string;
  isSystemNoindex: boolean;
  lang: Language;
  resolved: ResolvedSeoRoute;
} {
  const qIndex = req.originalUrl.indexOf("?");
  const searchStr = qIndex >= 0 ? req.originalUrl.slice(qIndex) : "";
  let lang: Language = "ar";
  let isFavorites = false;
  try {
    const params = new URLSearchParams(searchStr.startsWith("?") ? searchStr.slice(1) : searchStr);
    const parsedLang = normalizeLangCode(params.get("lang"));
    if (parsedLang) {
      lang = parsedLang;
    }
    if (params.get("tool") === "favorites_page") {
      isFavorites = true;
    }
  } catch {}
  const resolved = resolveSeoRoute(req.path, searchStr, "");
  const isSystemNoindex = resolved.kind === "system" || isFavorites;
  const origin = getPublicOrigin(req);
  const meta = getRouteSeoMetadata(resolved, origin, lang);
  const robotsHeader = isSystemNoindex ? "noindex, nofollow" : meta.robots;
  return { robotsHeader, isSystemNoindex, lang, resolved };
}

function injectRouteSeoHtml(rawHtml: string, req: express.Request): string {
  const origin = getPublicOrigin(req);
  const { robotsHeader, isSystemNoindex, lang, resolved } = getRobotsMetaForRequest(req);
  const meta = getRouteSeoMetadata(resolved, origin, lang);
  const jsonLdString = JSON.stringify(meta.schemas).replace(/<\/script/gi, "<\\/script");

  let html = rawHtml;
  html = html.replace(
    /<html\s+lang="[^"]*"\s+dir="[^"]*"\s*>/i,
    `<html lang="${meta.htmlLang}" dir="${meta.htmlDir}">`
  );
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`
  );
  html = html.replace(
    /<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="keywords" content="${escapeHtml(meta.keywords)}" />`
  );
  html = html.replace(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="${escapeHtml(robotsHeader)}" />`
  );

  if (isSystemNoindex) {
    html = html.replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>\s*/gi, "");
    html = html.replace(/<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/?>\s*/gi, "");
  } else {
    html = html.replace(/<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/?>\s*/gi, "");
    const alternatesHtml =
      meta.alternates && meta.alternates.length > 0
        ? "\n    " +
          meta.alternates
            .map(
              (a) =>
                `<link rel="alternate" hreflang="${escapeHtml(a.hreflang)}" href="${escapeHtml(
                  a.href
                )}" />`
            )
            .join("\n    ") +
          `\n    <link rel="alternate" hreflang="x-default" href="${escapeHtml(
            meta.xDefaultUrl
          )}" />`
        : "";
    html = html.replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />${alternatesHtml}`
    );
  }

  html = html.replace(
    /<meta\s+property="og:locale"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:locale" content="${escapeHtml(meta.ogLocale)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:locale:alternate"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:locale:alternate" content="${escapeHtml(meta.ogLocaleAlt)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtml(meta.ogUrl)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(meta.ogTitle)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(meta.ogDescription)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(meta.ogTitle)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(meta.ogDescription)}" />`
  );

  // Inject optional Search Console / Bing Webmaster verification tags if configured
  const verificationMeta: string[] = [];
  const gsc = (process.env.GOOGLE_SITE_VERIFICATION || "").trim();
  const bing = (process.env.BING_SITE_VERIFICATION || "").trim();
  if (gsc) {
    verificationMeta.push(`<meta name="google-site-verification" content="${escapeHtml(gsc)}" />`);
  }
  if (bing) {
    verificationMeta.push(`<meta name="msvalidate.01" content="${escapeHtml(bing)}" />`);
  }
  if (verificationMeta.length > 0) {
    html = html.replace(/<\/head>/i, `    ${verificationMeta.join("\n    ")}\n  </head>`);
  }

  // Sync image URLs to active origin
  html = html.replace(/https:\/\/musnadpdf-app\.ai\.studio/g, origin);

  // Replace JSON-LD block
  html = html.replace(
    /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
    `<script type="application/ld+json">${jsonLdString}</script>`
  );

  const routeSummaryHtml = isSystemNoindex ? "" : buildRouteCrawlerSummary(resolved, lang);
  if (routeSummaryHtml) {
    html = html.replace(
      /<main\s+id="musnad-route-seo-snapshot"[^>]*>[\s\S]*?<\/main>/i,
      `<main id="musnad-route-seo-snapshot" lang="${meta.htmlLang}" dir="${meta.htmlDir}" style="padding:24px;font-family:Cairo,sans-serif;max-width:960px;margin:0 auto;">${routeSummaryHtml}</main>`
    );
    html = html.replace(
      /<noscript>[\s\S]*?<\/noscript>/i,
      `<noscript><div style="padding:24px;font-family:Cairo,sans-serif;background:#f5f5f0;color:#2d2d2d;direction:${
        meta.htmlDir
      };text-align:${meta.htmlDir === "rtl" ? "right" : "left"};">${routeSummaryHtml}</div></noscript>`
    );
  } else if (isSystemNoindex) {
    html = html.replace(
      /<main\s+id="musnad-route-seo-snapshot"[^>]*>[\s\S]*?<\/main>/i,
      `<main id="musnad-route-seo-snapshot" lang="${meta.htmlLang}" dir="${meta.htmlDir}"></main>`
    );
    html = html.replace(/<noscript>[\s\S]*?<\/noscript>/i, `<noscript></noscript>`);
  }

  return html;
}

function isHtmlPageRequest(req: express.Request): boolean {
  if (req.method !== "GET") return false;
  if (
    req.path.startsWith("/api/") ||
    req.path.startsWith("/src/") ||
    req.path.startsWith("/@") ||
    req.path.startsWith("/node_modules/") ||
    req.path.startsWith("/assets/")
  ) {
    return false;
  }
  if (req.path !== "/" && /\.[a-z0-9]{1,8}$/i.test(req.path)) {
    return false;
  }
  const accept = (req.headers.accept || "").toLowerCase();
  const ua = (req.headers["user-agent"] || "").toLowerCase();
  const secFetchDest = (req.headers["sec-fetch-dest"] || "").toLowerCase();
  const isKnownSeoRoute = req.path === "/" || resolveSeoRoute(req.path, "", "").kind !== "home";
  return (
    isKnownSeoRoute ||
    secFetchDest === "document" ||
    accept.includes("text/html") ||
    accept.includes("application/xhtml+xml") ||
    accept.includes("*/*") ||
    accept === "" ||
    /bot|crawl|spider|whatsapp|telegram|facebook|twitter|curl|wget|slurp|ahrefs|semrush|screaming/i.test(ua)
  );
}

let aiClient: GoogleGenAI | null = null;
function getAi(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Temporary cooldown tracker for models experiencing high demand or rate limits
const modelCooldown = new Map<string, number>();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "10mb" }));

  // Health check endpoint
  app.get(["/health", "/api/v1/health"], (req, res) => {
    res.json({ status: "online" });
  });

  // Translation API endpoint with Gemini 4 Flash (gemini-4-hydrogen), idiomatic non-literal rules, and validation layer
  app.post("/api/translate", async (req, res) => {
    try {
      const { text, sourceLang, targetLang } = req.body;
      if (!text || typeof text !== "string" || !text.trim()) {
        return res.json({ translatedText: text || "", success: true });
      }

      const ai = getAi();
      if (!ai) {
        return res.json({
          translatedText: "",
          fallback: true,
          missingApiKey: true,
          message: "GEMINI_API_KEY not configured",
        });
      }

      const isToAr = targetLang === "ar";
      const srcName =
        sourceLang === "ar"
          ? "Arabic"
          : sourceLang === "en"
          ? "English"
          : sourceLang || "the source language";
      const tgtName = isToAr ? "Arabic" : "English";

      // Explicit native-level translation prompt enforcing meaning-based & idiomatic translation over literal calques
      const systemInstruction = `You are an expert native-level bilingual translator (${srcName} to ${tgtName}).
Your goal is natural, idiomatic, contextually accurate translation — NEVER literal word-for-word translation.

Strict Translation Rules:
1. Source language: ${srcName}. Target language: ${tgtName}.
2. NEVER translate compound nouns, idioms, food names, slang, phrasal verbs, proverbs, or metaphors literally word-for-word:
   - Translate compounds and foods by their real-world meaning/established name (e.g., "hotdog" / "hot dog" -> "هوت دوغ" or "نقانق هوت دوغ", NEVER "كلب ساخن"; "ice cream" -> "آيس كريم"; "pineapple" -> "أناناس"; "butterfly" -> "فراشة"; "brainstorm" -> "عصف ذهني"; "deadline" -> "الموعد النهائي"; "couch potato" -> "شخص كسول مدمن على التلفاز").
   - Translate English idioms by intended meaning (e.g., "piece of cake" -> "أمر في غاية السهولة"; "break a leg" -> "بالتوفيق"; "once in a blue moon" -> "نادراً جداً"; "under the weather" -> "متوعك المزاج أو الصحة"; "spill the beans" -> "يفشي السر"; "bite the bullet" -> "يتحمل الأمر الصعب بشجاعة").
   - Translate Arabic idioms and cultural expressions into natural, fluent English equivalents rather than stiff word-by-word phrasing.
3. If PDF extraction split a word or phrase awkwardly across line breaks (e.g., "hot-\\ndog" or "hot\\ndog"), mentally rejoin it and translate its unified meaning.
4. Use natural ${tgtName} grammar, collocations, and sentence flow.
5. Do not summarize, omit, or invent information.
6. Preserve paragraph structure, numbers, dates, formulas, URLs, emails, code identifiers, and third-language snippets accurately.
7. Do not add explanations, notes, brackets, markdown fences, or preambles.
8. Do not reproduce translatable source text untranslated.
9. Return ONLY the clean, natural ${tgtName} translation.`;

      const prompt = `Translate the following ${srcName} text naturally and idiomatically into ${tgtName} (avoid any literal word-for-word translation):\n\n${text}`;

      // Candidate models: prefer gemini-4-hydrogen for superior idiomatic fluency, fallback to gemini-3.1-flash-lite
      const baseModels = ["gemini-4-hydrogen", "gemini-3.1-flash-lite"];

      const cleanModelOutput = (raw: string): string => {
        let out = raw.trim();
        // Strip accidental markdown code fences if returned
        if (/^```[a-zA-Z]*\n[\s\S]*\n```$/.test(out)) {
          out = out.replace(/^```[a-zA-Z]*\n/, "").replace(/\n```$/, "").trim();
        }
        return out;
      };

      const executeTranslationCall = async (retryNotice = "") => {
        const fullPrompt = retryNotice ? `${retryNotice}\n\n${prompt}` : prompt;
        let lastError: any = null;

        // Prioritize models that are not currently under cooldown
        const now = Date.now();
        const candidateModels = [...baseModels].sort((a, b) => {
          const aCooldown = (modelCooldown.get(a) || 0) > now ? 1 : 0;
          const bCooldown = (modelCooldown.get(b) || 0) > now ? 1 : 0;
          return aCooldown - bCooldown;
        });

        for (const modelName of candidateModels) {
          try {
            const config: any = {
              systemInstruction,
            };
            if (modelName === "gemini-4-hydrogen") {
              config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
            }

            const response = await ai.models.generateContent({
              model: modelName,
              contents: fullPrompt,
              config,
            });
            const resultText = response.text ? cleanModelOutput(response.text) : "";
            if (resultText) {
              modelCooldown.delete(modelName);
              return resultText;
            }
          } catch (modelErr: any) {
            lastError = modelErr;
            const errMsg = (modelErr?.message || String(modelErr)).toLowerCase();
            const isQuotaOrTransient =
              errMsg.includes("429") ||
              errMsg.includes("503") ||
              errMsg.includes("404") ||
              errMsg.includes("not found") ||
              errMsg.includes("quota") ||
              errMsg.includes("resource_exhausted") ||
              errMsg.includes("limit") ||
              errMsg.includes("unavailable") ||
              errMsg.includes("high demand") ||
              errMsg.includes("overloaded") ||
              errMsg.includes("freetier");

            if (isQuotaOrTransient) {
              modelCooldown.set(modelName, Date.now() + 60000);
              console.log(
                `[Translate API] Model ${modelName} hit quota or temporary limit (${errMsg.slice(0, 60)}), trying next candidate...`
              );
              continue;
            }
            throw modelErr;
          }
        }

        if (lastError) throw lastError;
        return "";
      };

      let translated = await executeTranslationCall();

      // Multi-indicator quality validation (detect empty, truncated, identical-to-source, or explanatory leaks)
      const validateQuality = (sourceText: string, outputText: string) => {
        if (!outputText || !outputText.trim()) {
          return { isValid: false, reason: "empty_output" };
        }

        const cleanSrc = sourceText.trim();
        const cleanOut = outputText.trim();

        // Check severe truncation
        if (cleanSrc.length > 50 && cleanOut.length < cleanSrc.length * 0.25) {
          return { isValid: false, reason: "severe_truncation" };
        }

        // Check if output is identical to source when source has translatable words
        const hasSourceLetters = isToAr ? /[a-zA-Z]{2,}/.test(cleanSrc) : /[\u0600-\u06FF]{2,}/.test(cleanSrc);
        if (hasSourceLetters && cleanSrc === cleanOut && cleanSrc.length > 15) {
          return { isValid: false, reason: "reproduced_source_unchanged" };
        }

        // Check if output contains unwanted conversational preamble or apology
        const unwantedPreamble =
          /^(here is the translation|translation:|sure, here|as requested|certainly|ملاحظة:|فيما يلي الترجمة:|الترجمة:)/i;
        if (unwantedPreamble.test(cleanOut)) {
          return { isValid: false, reason: "added_explanatory_commentary" };
        }

        return { isValid: true };
      };

      let quality = validateQuality(text, translated);

      // Single targeted retry if quality validation fails
      if (!quality.isValid) {
        try {
          const retryNotice = `CRITICAL CORRECTION REQUIRED:
The previous translation attempt was rejected due to: [${quality.reason}].
You MUST translate the text naturally and idiomatically from ${srcName} into ${tgtName} (NEVER word-for-word literal translation).
Do NOT repeat the source text or add any preamble. Return ONLY the translated ${tgtName} text.`;
          const retriedTranslation = await executeTranslationCall(retryNotice);
          if (retriedTranslation) {
            const retriedQuality = validateQuality(text, retriedTranslation);
            if (retriedQuality.isValid) {
              translated = retriedTranslation;
              quality = retriedQuality;
            }
          }
        } catch {
          // Proceed with best available result
        }
      }

      return res.json({
        translatedText: translated,
        success: true,
        validation: quality,
      });
    } catch (err: any) {
      const errMsg = (err?.message || String(err)).toLowerCase();
      const isQuotaOrRateLimit =
        errMsg.includes("429") ||
        errMsg.includes("503") ||
        errMsg.includes("resource_exhausted") ||
        errMsg.includes("quota") ||
        errMsg.includes("high demand") ||
        errMsg.includes("unavailable") ||
        errMsg.includes("rate-limit") ||
        errMsg.includes("limit") ||
        errMsg.includes("freetier");

      if (isQuotaOrRateLimit) {
        return res.status(429).json({
          translatedText: "",
          fallback: true,
          quotaExceeded: true,
          message: "API rate limit or quota exceeded across models",
        });
      }

      return res.status(500).json({
        translatedText: "",
        fallback: true,
        error: errMsg.slice(0, 150),
      });
    }
  });

  // SEO, Search Engine Sitelinks & AI Crawlers Indexing Endpoints
  app.get("/robots.txt", (req, res) => {
    const origin = getPublicOrigin(req);
    const robotsTxt = [
      "# MusnadPDF Robots.txt - Search Engines & AI Crawlers Indexing Rules",
      "User-agent: *",
      "Allow: /",
      "Allow: /llms.txt",
      "Allow: /sitemap.xml",
      "",
      "User-agent: Googlebot",
      "Allow: /",
      "User-agent: Bingbot",
      "Allow: /",
      "User-agent: Applebot",
      "Allow: /",
      "User-agent: GPTBot",
      "Allow: /",
      "User-agent: ChatGPT-User",
      "Allow: /",
      "User-agent: ClaudeBot",
      "Allow: /",
      "User-agent: PerplexityBot",
      "Allow: /",
      "User-agent: Google-Extended",
      "Allow: /",
      "",
      `Sitemap: ${origin}/sitemap.xml`,
    ].join("\n");
    res.type("text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(robotsTxt);
  });

  app.get("/sitemap.xml", (req, res) => {
    const origin = getPublicOrigin(req);
    res.type("application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(generateSitemapXml(origin));
  });

  app.get(["/llms.txt", "/llms-full.txt"], (req, res) => {
    const origin = getPublicOrigin(req);
    res.type("text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(generateLlmsTxt(origin));
  });

  // PWA Manifest and Service Worker Endpoints with explicit headers
  app.get("/manifest.json", (req, res) => {
    const filePath = path.join(process.cwd(), "public", "manifest.json");
    res.type("application/manifest+json; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    res.sendFile(filePath);
  });

  app.get("/sw.js", (req, res) => {
    res.type("application/javascript; charset=utf-8");
    res.setHeader("Service-Worker-Allowed", "/");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");

    // In Vite development mode, serve a self-destructing kill-switch SW so browsers with an old
    // cached SW immediately purge stale Vite module caches and unregister the SW cleanly.
    if (process.env.NODE_ENV !== "production") {
      return res.send(`
        self.addEventListener('install', () => {
          self.skipWaiting();
        });
        self.addEventListener('activate', (event) => {
          event.waitUntil((async () => {
            try {
              const keys = await caches.keys();
              await Promise.all(keys.map((k) => caches.delete(k)));
            } catch {}
            try {
              await self.registration.unregister();
            } catch {}
            try {
              const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
              for (const client of clients) {
                client.postMessage({ type: 'MUSNAD_SW_PURGED' });
              }
            } catch {}
          })());
        });
      `);
    }

    const filePath = path.join(process.cwd(), "public", "sw.js");
    res.sendFile(filePath);
  });

  app.get("/og-image.jpg", (req, res) => {
    const distImg = path.join(process.cwd(), "dist", "og-image.jpg");
    const pubImg = path.join(process.cwd(), "public", "og-image.jpg");
    const filePath = fs.existsSync(distImg) ? distImg : pubImg;
    res.type("image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.sendFile(filePath);
  });

  app.get("/og-image.png", (req, res) => {
    const distImg = path.join(process.cwd(), "dist", "og-image.png");
    const pubImg = path.join(process.cwd(), "public", "og-image.png");
    const filePath = fs.existsSync(distImg) ? distImg : pubImg;
    res.type("image/png");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.sendFile(filePath);
  });

  app.get(["/favicon.png", "/favicon-32x32.png", "/favicon.ico"], (req, res) => {
    const rel = req.path.replace(/^\//, "");
    const distIcon = path.join(process.cwd(), "dist", rel);
    const pubIcon = path.join(process.cwd(), "public", rel);
    const filePath = fs.existsSync(distIcon) ? distIcon : pubIcon;
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.sendFile(filePath);
  });

  // Canonical 301 Redirects: custom canonical domain host (when enabled), ?lang=ar removal, trailing-slash cleanup, aliases, and legacy ?tool= / ?page= query routes
  app.use((req, res, next) => {
    if (req.method !== "GET" || !isHtmlPageRequest(req)) {
      return next();
    }
    try {
      const configuredOrigin = (process.env.CANONICAL_ORIGIN || "").trim().replace(/\/+$/, "");
      const rawHost = (req.headers["x-forwarded-host"] || req.headers.host || "")
        .toString()
        .split(",")[0]
        .trim();
      const isLocalReq =
        !rawHost ||
        rawHost.startsWith("localhost") ||
        rawHost.startsWith("127.0.0.1") ||
        rawHost.startsWith("0.0.0.0");

      if (
        process.env.FORCE_CANONICAL_HOST === "true" &&
        configuredOrigin &&
        /^https?:\/\/[^/]+$/i.test(configuredOrigin) &&
        !isLocalReq
      ) {
        const canonicalHost = new URL(configuredOrigin).host.toLowerCase();
        const proto = (req.headers["x-forwarded-proto"] || "https")
          .toString()
          .split(",")[0]
          .trim()
          .toLowerCase();
        if (rawHost.toLowerCase() !== canonicalHost || proto !== "https") {
          return res.redirect(301, `${configuredOrigin}${req.originalUrl}`);
        }
      }

      const qIndex = req.originalUrl.indexOf("?");
      const rawSearch = qIndex >= 0 ? req.originalUrl.slice(qIndex + 1) : "";
      const params = new URLSearchParams(rawSearch);
      const resolved = resolveSeoRoute(req.path, rawSearch ? `?${rawSearch}` : "", "");
      const isFavorites = params.get("tool") === "favorites_page";

      // Do not 301 redirect internal noindex views (?page=settings, ?page=vault, ?tool=favorites_page)
      if (resolved.kind === "system" || isFavorites) {
        return next();
      }

      let needsRedirect = false;
      let nextPath = req.path;

      // Normalize trailing slash on non-root HTML paths
      if (nextPath.length > 1 && nextPath.endsWith("/")) {
        nextPath = nextPath.replace(/\/+$/, "");
        needsRedirect = true;
      }

      // Normalize ?lang=ar removal and BCP-47/uppercase aliases (?lang=ms-Arab -> ms_jawi, ?lang=tk-Arab -> tk_arab)
      const rawLangParam = params.get("lang");
      if (rawLangParam !== null) {
        const normalizedLang = normalizeLangCode(rawLangParam);
        if (normalizedLang === "ar") {
          params.delete("lang");
          needsRedirect = true;
        } else if (normalizedLang && rawLangParam !== normalizedLang) {
          params.set("lang", normalizedLang);
          needsRedirect = true;
        }
      }

      // Normalize tool/info/guide aliases (/merge -> /merge-pdf, /blog -> /guides) and legacy ?tool= / ?page= URLs
      if (resolved.canonicalPath && nextPath !== resolved.canonicalPath) {
        nextPath = resolved.canonicalPath;
        params.delete("tool");
        params.delete("page");
        needsRedirect = true;
      }

      if (needsRedirect) {
        const remaining = params.toString();
        const target = remaining ? `${nextPath}?${remaining}` : nextPath;
        return res.redirect(301, target);
      }
    } catch {}
    next();
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    // Prevent browsers (especially mobile WebViews/Chrome) from serving stale Vite modules or index.html from HTTP disk cache
    app.use((req, res, next) => {
      if (
        isHtmlPageRequest(req) ||
        req.path === "/index.html" ||
        req.path.startsWith("/src/") ||
        req.path.startsWith("/@")
      ) {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
        res.setHeader("Pragma", "no-cache");
        res.setHeader("Expires", "0");
      }
      next();
    });

    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });

    app.get("*", async (req, res, next) => {
      if (!isHtmlPageRequest(req)) {
        return next();
      }
      try {
        const indexPath = path.join(process.cwd(), "index.html");
        const rawHtml = fs.readFileSync(indexPath, "utf-8");
        const transformedHtml = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const { robotsHeader } = getRobotsMetaForRequest(req);
        const finalHtml = injectRouteSeoHtml(transformedHtml, req);
        res.status(200).set({
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          "X-Robots-Tag": robotsHeader,
        });
        return res.send(finalHtml);
      } catch (e) {
        return next(e);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    const indexHtmlPath = path.join(distPath, "index.html");
    let cachedIndexHtml: string | null = null;

    const sendDynamicHtml = (req: express.Request, res: express.Response) => {
      try {
        if (!cachedIndexHtml) {
          cachedIndexHtml = fs.readFileSync(indexHtmlPath, "utf-8");
        }
        const { robotsHeader } = getRobotsMetaForRequest(req);
        const html = injectRouteSeoHtml(cachedIndexHtml, req);
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
        res.setHeader("X-Robots-Tag", robotsHeader);
        res.send(html);
      } catch {
        res.sendFile(indexHtmlPath);
      }
    };

    app.get(["/", "/index.html"], sendDynamicHtml);
    app.use(express.static(distPath, { index: false, maxAge: "1h" }));
    app.get("*", sendDynamicHtml);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Server] Express + Vite running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("[Server] Fatal error starting server:", err);
});
