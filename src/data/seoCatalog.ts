// MusnadPDF SEO, Routing & Structured Knowledge Catalog
// Shared between Express/SSR HTML injector (server.ts) and React client (App.tsx)
// Must remain environment-agnostic (NO window/document access at module top-level).

import {
  GUIDES_ARTICLES,
  GUIDES_HUB_SEO,
  SITE_DATE_PUBLISHED,
  SITE_LAST_UPDATED,
  getGuideBySlug,
  type GuideArticle,
} from './guidesCatalog';
import type { Language } from '../context/AppContext';
import {
  APP_TRANSLATIONS,
  LANGUAGE_SEARCH_ALIASES,
} from '../utils/appTranslations';
import {
  ALL_26_LANGUAGE_CODES,
  LANG_SEO_PACKS,
  TOOL_ID_TO_APP_TRANS_KEYS,
  buildUrlForLang,
} from './i18nSeoStrings';

export type InfoPageId = 'about' | 'contact' | 'privacy';

export interface ToolStepItem {
  title: string;
  detail: string;
}

export interface ToolFaqItem {
  q: string;
  a: string;
}

export interface ToolSeoItem {
  id: string;
  slug: string;
  aliases?: string[];
  titleAr: string;
  titleEn: string;
  shortTitleAr: string;
  shortTitleEn: string;
  metaDescAr: string;
  metaDescEn: string;
  deepDetailsAr: string;
  deepDetailsEn: string;
  keywordsAr: string[];
  keywordsEn: string[];
  categoryAr: string;
  categoryEn: string;
  priority: number;
  relatedIds: string[];
  stepsAr: ToolStepItem[];
  stepsEn: ToolStepItem[];
  faqsAr: ToolFaqItem[];
  faqsEn: ToolFaqItem[];
}

export interface InfoPageSeoItem {
  id: InfoPageId;
  slug: string;
  aliases: string[];
  titleAr: string;
  titleEn: string;
  shortTitleAr: string;
  shortTitleEn: string;
  metaDescAr: string;
  metaDescEn: string;
  keywordsAr: string[];
  keywordsEn: string[];
  priority: number;
}

export const MUSNAD_APP_INFO = {
  name: 'MusnadPDF',
  version: '1.2',
  datePublished: SITE_DATE_PUBLISHED,
  lastUpdated: SITE_LAST_UPDATED,
  parentStudio: 'Hudlamic Studio',
  author: 'Hudlamic Studio',
  contactEmail: 'hudlamic.studio@gmail.com',
  socialLinks: {
    x: 'https://x.com/Hudlamic',
    youtube: 'https://youtube.com/@hudlamic?si=WXxwMSj7u9CLAdvz',
    instagram: 'https://www.instagram.com/hudlamic_studio?lqvp=cXRydTltbnd0bGt3',
  },
  translationModelName: 'Gemini 4 Flash',
  translationModelId: 'gemini-4-hydrogen',
  taglineAr: 'منظومة أدوات PDF متكاملة تعمل محلياً في المتصفح من تطوير Hudlamic Studio',
  taglineEn: 'Privacy-First In-Browser PDF Suite by Hudlamic Studio',
  descriptionAr:
    'ادمج، قسّم، اضغط، حرّر، وقّع ملفات PDF محلياً 100% داخل متصفحك (وتعمل 26 أداة دون إنترنت بعد التثبيت). أما أداة الترجمة بالذكاء الاصطناعي فتتطلب اتصالاً بالإنترنت وتُرسل النصوص المستخرجة فقط عبر HTTPS لنموذج Gemini 4 Flash دون رفع ملفك الأصلي.',
  descriptionEn:
    'Merge, split, compress, edit, and sign PDFs 100% locally in your browser (26 tools work offline after install). AI PDF Translation requires internet and sends only extracted text over HTTPS to Gemini 4 Flash—never your raw PDF file.',
  url: 'https://musnadpdf-app.ai.studio',
  categories: [
    { id: 'organize', nameAr: 'تنظيم وتعديل الصفحات', nameEn: 'Organize & Pages' },
    { id: 'optimize', nameAr: 'التحسين والضغط', nameEn: 'Optimization & Size' },
    { id: 'security', nameAr: 'الأمان والتشفير والخصوصية', nameEn: 'Security & Privacy' },
    { id: 'convert', nameAr: 'التحويل والمسح الضوئي', nameEn: 'Conversion & Scanning' },
    { id: 'edit', nameAr: 'التحرير والتوقيع والكتابة', nameEn: 'Editing & Signatures' },
    { id: 'analysis', nameAr: 'التحليل والمقارنة والترجمة', nameEn: 'Analysis & Translation' },
  ],
};

export const TOOLS_SEO_CATALOG: ToolSeoItem[] = [
  {
    id: 'merge',
    slug: 'merge-pdf',
    aliases: ['merge'],
    shortTitleAr: 'دمج ملفات PDF',
    shortTitleEn: 'Merge PDF',
    titleAr: 'دمج ملفات PDF أونلاين محلياً في ملف واحد مجاناً – MusnadPDF',
    titleEn: 'Merge PDF Files Online Locally & Free – MusnadPDF',
    metaDescAr:
      'ادمج عدة ملفات PDF في مستند واحد مرتب بسرعة فائقة وخصوصية 100% داخل متصفحك دون رفع ملفاتك لأي خادم. اسحب ورتب الصفحات بسهولة.',
    metaDescEn:
      'Combine multiple PDF files into one organized document right inside your browser with 100% privacy and zero server uploads.',
    deepDetailsAr:
      'تتيح أداة دمج ملفات PDF في MusnadPDF توحيد العقود، الأبحاث، الفواتير، والكتب الإلكترونية في ملف PDF واحد متناسق دون فقدان الدقة أو العلامات المرجعية. تعمل الأداة بالكامل داخل جهازك عبر تقنيات WebAssembly لتضمن سرعة فورية وأماناً مطلقاً للوثائق السرية.',
    deepDetailsEn:
      'Client-side PDF binder powered by browser memory and WebAssembly. Combine up to dozens of reports, contracts, or scans into a cohesive document without transmitting sensitive bytes over the internet.',
    keywordsAr: ['دمج pdf', 'دمج ملفات pdf', 'تجميع ملفات pdf في ملف واحد', 'دمج بي دي اف مجانا', 'merge pdf'],
    keywordsEn: ['merge pdf', 'combine pdf files', 'join pdf online free', 'client side pdf merger'],
    categoryAr: 'تنظيم وتعديل الصفحات',
    categoryEn: 'Organize & Pages',
    priority: 0.99,
    relatedIds: ['split', 'compress', 'reorder', 'remove_pages'],
    stepsAr: [
      { title: 'اختر أو اسحب ملفات PDF', detail: 'أضف ملفين أو أكثر من جهازك إلى منطقة الدمج، حتى 25 ملفاً دفعة واحدة.' },
      { title: 'رتّب تسلسل الملفات', detail: 'استخدم أسهم التحريك أو السحب والإفلات لترتيب الملفات بالترتيب النهائي المطلوب.' },
      { title: 'ابدأ الدمج الفوري', detail: 'اضغط على زر "دمج الملفات" لتتم المعالجة محلياً على جهازك في ثوانٍ.' },
      { title: 'عاين واحفظ النتيجة', detail: 'تصفح الملف المدمج داخل القارئ المحلي ثم نزّله مباشرة أو احفظه في خزنة الملفات.' },
    ],
    stepsEn: [
      { title: 'Select or Drop PDF Files', detail: 'Upload two or more PDF documents from your device into the merge workspace.' },
      { title: 'Reorder File Sequence', detail: 'Drag and drop or use order controls to arrange files in the exact sequence you want.' },
      { title: 'Merge Locally', detail: 'Click Merge PDFs to assemble the unified document directly inside your browser.' },
      { title: 'Preview & Download', detail: 'Inspect the merged PDF in the built-in viewer, then download or save it to your local vault.' },
    ],
    faqsAr: [
      {
        q: 'هل يتم رفع ملفاتي إلى الإنترنت عند دمج ملفات PDF؟',
        a: 'لا نهائياً. تتم عملية دمج الصفحات والملفات بالكامل محلياً داخل ذاكرة متصفحك، ولا يغادر أي ملف جهازك.',
      },
      {
        q: 'كم عدد ملفات PDF التي يمكنني دمجها في مرة واحدة؟',
        a: 'يمكنك دمج ما يصل إلى 25 ملف PDF في العملية الواحدة، مع إمكانية دمج الملف الناتج مجدداً إذا كانت لديك ملفات أكثر.',
      },
      {
        q: 'هل تنخفض جودة النصوص أو الصور بعد الدمج؟',
        a: 'لا، يحتفظ الدمج بنفس جودة الصفحات والخطوط والروابط والرسومات المتجهة الأصلية دون أي إعادة ضغط.',
      },
      {
        q: 'هل يمكنني تغيير ترتيب الملفات قبل الدمج؟',
        a: 'نعم، يمكنك سحب أي ملف للأعلى أو الأسفل ومعاينة عدد صفحات كل ملف وحجمه قبل تنفيذ الدمج النهائي.',
      },
    ],
    faqsEn: [
      {
        q: 'Are my PDF files uploaded to a remote server when merging?',
        a: 'No. Merging executes 100% inside your browser memory on your device with zero cloud transmission.',
      },
      {
        q: 'How many PDF files can I combine at once?',
        a: 'You can combine up to 25 PDF documents in a single pass, and re-merge outputs anytime if needed.',
      },
      {
        q: 'Does merging reduce text or image resolution?',
        a: 'Not at all. Pages, vector fonts, and embedded images retain their exact original fidelity.',
      },
    ],
  },
  {
    id: 'compress',
    slug: 'compress-pdf',
    aliases: ['compress'],
    shortTitleAr: 'ضغط ملفات PDF',
    shortTitleEn: 'Compress PDF',
    titleAr: 'ضغط وتصغير حجم ملف PDF أونلاين بنفس الجودة – MusnadPDF',
    titleEn: 'Compress PDF File Size Locally Without Losing Quality – MusnadPDF',
    metaDescAr:
      'قلّص حجم ملفات PDF محلياً داخل متصفحك مع الموازنة بين صغر الحجم ووضوح النصوص لتسهيل إرسالها عبر واتساب والبريد والمنصات الحكومية.',
    metaDescEn:
      'Shrink PDF file size locally in your browser for email, WhatsApp, and portal uploads while keeping text sharp and readable.',
    deepDetailsAr:
      'تعمل أداة ضغط PDF في MusnadPDF على تقليص حجم المستندات الكبيرة عبر تحسين الصور المضمنة، إزالة الكائنات والبيانات الوصفية غير الضرورية، وضغط تيارات الملف وفق ثلاثة مستويات (موصى به، ضغط أقصى، أو ضغط مخصص دقيق) بدون رفع أي ملف للإنترنت.',
    deepDetailsEn:
      'Smart client-side PDF optimizer reducing file weight through raster re-encoding, object stream packing, and metadata cleanup across Recommended, Extreme, and Custom modes.',
    keywordsAr: ['ضغط pdf', 'تصغير حجم pdf', 'تقليل حجم ملف pdf', 'تخفيض حجم pdf بدون فقدان الجودة', 'compress pdf'],
    keywordsEn: ['compress pdf', 'reduce pdf file size', 'shrink pdf offline', 'pdf size optimizer'],
    categoryAr: 'التحسين والضغط',
    categoryEn: 'Optimization & Size',
    priority: 0.99,
    relatedIds: ['merge', 'split', 'resize_pdf', 'pdf_to_image'],
    stepsAr: [
      { title: 'ارفع ملف PDF الكبير', detail: 'اختر المستند من جهازك لعرض حجمه الأصلي وعدد صفحاته فوراً.' },
      { title: 'حدد مستوى الضغط', detail: 'اختر "الضغط الموصى به" للتوازن المثالي، أو "الضغط الأقصى"، أو خصص الدقة والجودة يدوياً.' },
      { title: 'ابدأ الضغط المحلي', detail: 'اضغط على زر "ضغط الملف" ليعالج التطبيق الصفحات مباشرة على معالج جهازك.' },
      { title: 'قارن الحجم وحمّل الملف', detail: 'شاهد نسبة التوفير بين الحجم القديم والجديد ثم نزّل الملف المضغوط فوراً.' },
    ],
    stepsEn: [
      { title: 'Load Your PDF File', detail: 'Select your heavy PDF document to inspect its original size and page count.' },
      { title: 'Pick Compression Level', detail: 'Select Recommended balance, Extreme reduction, or Custom DPI/JPEG quality sliders.' },
      { title: 'Compress in Browser', detail: 'Start local compression directly on your device hardware with zero uploads.' },
      { title: 'Verify Savings & Download', detail: 'Compare original vs. compressed size and save your lightweight PDF immediately.' },
    ],
    faqsAr: [
      {
        q: 'هل يؤثر ضغط PDF على وضوح النصوص العربية؟',
        a: 'عند اختيار "الضغط الموصى به" يحافظ المحرك على دقة قراءة عالية جداً ومناسبة للطباعة والمراجعة الرسمية، مع تقليل ملموس في الحجم.',
      },
      {
        q: 'ما الفرق بين الضغط الموصى به والضغط الأقصى؟',
        a: 'الضغط الموصى به يوازن بين الجودة والحجم للمستندات الرسمية، بينما الضغط الأقصى يركز على أصغر حجم ممكن للرفع في المنصات ذات الحد الضيق أو المشاركة السريعة.',
      },
      {
        q: 'هل يمكنني تصغير الملف إلى حجم محدد بالميجابايت؟',
        a: 'نعم، يوفر وضع الضغط المخصص تحكماً دقيقاً في نسبة الدقة وجودة الصور لتقريب الحجم من الحد المطلوب في بوابات التقديم.',
      },
    ],
    faqsEn: [
      {
        q: 'Will compressing PDF make text blurry?',
        a: 'Recommended mode maintains crisp readability for contracts, academic papers, and portal submissions while trimming bloated assets.',
      },
      {
        q: 'Can I customize exact compression strength?',
        a: 'Yes, Custom mode lets you fine-tune DPI scale and image compression quality before exporting.',
      },
    ],
  },
  {
    id: 'edit_pdf',
    slug: 'edit-pdf',
    aliases: ['edit_pdf', 'editor'],
    shortTitleAr: 'محرر PDF الشامل',
    shortTitleEn: 'Edit PDF',
    titleAr: 'تعديل ملفات PDF والكتابة عليها بالعربية مجاناً – MusnadPDF',
    titleEn: 'Edit PDF Online Locally – Write, Annotate & Draw – MusnadPDF',
    metaDescAr:
      'حرّر ملفات PDF مباشرة في متصفحك: أضف نصوصاً بخطوط عربية احترافية، مظللاً لونياً، أشكالاً، أسهماً، وصوراً دون رفع ملفك لأي خادم.',
    metaDescEn:
      'Edit PDF files locally in your browser: insert Arabic & Latin typography, highlights, shapes, arrows, drawings, and images with zero cloud uploads.',
    deepDetailsAr:
      'يوفر محرر PDF الشامل في MusnadPDF مساحة عمل تفاعلية متعددة الصفحات تدعم الكتابة المباشرة بخطوط عربية أصيلة (مثل أميري والقاهرة وتجوال والمراعي)، وتعديل الألوان والأحجام، ورسم التوضيحات والأسهم والمربعات، والتظليل اللوني وتصدير مستند PDF قياسي متوافق مع كل القارئات.',
    deepDetailsEn:
      'Full interactive visual PDF studio supporting embedded Arabic and Latin fonts, freehand annotations, geometric shapes, highlighters, image overlays, and instant local export.',
    keywordsAr: ['تعديل pdf', 'الكتابة على ملف pdf', 'محرر pdf عربي', 'تعديل ملف بي دي اف مجانا', 'edit pdf'],
    keywordsEn: ['edit pdf', 'write on pdf', 'arabic pdf editor', 'annotate pdf free', 'pdf editor in browser'],
    categoryAr: 'التحرير والتوقيع والكتابة',
    categoryEn: 'Editing & Signatures',
    priority: 0.99,
    relatedIds: ['signature', 'create_pdf', 'watermark', 'numbering'],
    stepsAr: [
      { title: 'افتح ملف PDF في المحرر', detail: 'اختر المستند من جهازك ليتم عرضه بوضوح كامل صفحة بصفحة.' },
      { title: 'أضف النصوص والتعديلات', detail: 'اختر أداة النص للكتابة بالعربية أو الإنجليزية، أو أدوات الرسم والتظليل والأشكال وإضافة الصور.' },
      { title: 'نسّق الخط والموضع', detail: 'تحكم بنوع الخط وحجمه ولونه، وحرّك العناصر أو كبّرها على الصفحة بكل مرونة.' },
      { title: 'صدّر الملف المعدل', detail: 'اضغط حفظ وتصدير للحصول على ملف PDF جديد يتضمن كافة تعديلاتك فوراً.' },
    ],
    stepsEn: [
      { title: 'Open PDF in Studio', detail: 'Load your PDF document into the multi-page interactive canvas.' },
      { title: 'Add Text & Annotations', detail: 'Insert custom text boxes, highlighters, freehand strokes, geometric shapes, or images.' },
      { title: 'Customize Typography & Layout', detail: 'Pick fonts, colors, sizes, and drag elements into exact position.' },
      { title: 'Export Edited PDF', detail: 'Apply edits and download your updated PDF locally with zero watermarks.' },
    ],
    faqsAr: [
      {
        q: 'هل يدعم محرر PDF الكتابة باللغة العربية دون تقطع الحروف؟',
        a: 'نعم، المحرر مزود بدعم متكامل لتشكيل وربط الحروف العربية والخطوط العربية المدمجة لضمان ظهور النص العربي متصلاً وصحيحاً في كل برامج فتح الـ PDF.',
      },
      {
        q: 'هل يضيف المحرر علامة مائية على الملف بعد التعديل؟',
        a: 'لا، تصدر جميع الملفات نظيفة تماماً بدون أي علامات مائية إجبارية وبدون حدود مجانية مزعجة.',
      },
      {
        q: 'هل يمكنني التراجع عن تعديل أو نقل عنصر بعد وضعه؟',
        a: 'نعم، يمكنك تحديد أي نص أو شكل أو توضيح لتحريكه أو تغيير حجمه أو حذفه بحرية تامة قبل التصدير.',
      },
    ],
    faqsEn: [
      {
        q: 'Does the editor support right-to-left Arabic text properly?',
        a: 'Yes, it includes full Arabic shaping and embedded Arabic fonts so characters connect cleanly in the exported PDF.',
      },
      {
        q: 'Are there any watermarks added to edited PDFs?',
        a: 'Never. Every exported PDF is 100% clean with no watermarks or paywalls.',
      },
    ],
  },
  {
    id: 'translate_pdf',
    slug: 'translate-pdf',
    aliases: ['translate_pdf', 'translate'],
    shortTitleAr: 'ترجمة ملفات PDF',
    shortTitleEn: 'Translate PDF',
    titleAr: 'ترجمة ملفات PDF مع الحفاظ على التنسيق والفقرات – MusnadPDF',
    titleEn: 'Translate PDF Documents Accurately & Preserve Layout – MusnadPDF',
    metaDescAr:
      'ترجم مستندات PDF بين العربية والإنجليزية واللغات العالمية بدقة سياقية عالية مع الحفاظ على الأرقام والتواريخ والمصطلحات ومقارنة الأصل بالترجمة.',
    metaDescEn:
      'Translate PDF files between Arabic, English, and global languages with idiomatic accuracy while preserving numbers, terms, and paragraph layout.',
    deepDetailsAr:
      'محرك ترجمة ذكي لمستندات PDF مدعوم بنموذج Gemini 4 Flash (gemini-4-hydrogen) يحلل الفقرات والأرقام والتواريخ بدقة سياقية طبيعية. تتطلب هذه الأداة اتصالاً بالإنترنت: استخراج النصوص وبناء الملف المترجم يحدثان محلياً في متصفحك، وتُرسل فقط المقاطع النصية المستخرجة عبر HTTPS مشفر دون رفع ملف PDF الأصلي.',
    deepDetailsEn:
      'Context-aware PDF translator powered by Gemini 4 Flash (gemini-4-hydrogen) delivering fluent idiomatic translations while preserving dates, numbers, and paragraph layout. This tool requires an active internet connection: PDF parsing and final document assembly run locally in-browser while only extracted plain-text segments (never your original PDF binary, images, or signatures) are transmitted over encrypted HTTPS without storing files.',
    keywordsAr: ['ترجمة pdf', 'ترجمة ملفات pdf', 'ترجمة ملف pdf من الانجليزية الى العربية', 'مترجم pdf دقيق', 'translate pdf', 'Gemini 4 Flash'],
    keywordsEn: ['translate pdf', 'pdf translator', 'translate pdf english to arabic', 'ai pdf translation', 'Gemini 4 Flash'],
    categoryAr: 'التحليل والمقارنة والترجمة',
    categoryEn: 'Analysis & Translation',
    priority: 0.99,
    relatedIds: ['convert_from_pdf', 'compare_pdf', 'edit_pdf', 'create_pdf'],
    stepsAr: [
      { title: 'ارفع مستند PDF', detail: 'اختر الملف لاستخراج صفحاته وفقراته محلياً داخل المتصفح.' },
      { title: 'حدد لغة المصدر والهدف', detail: 'اختر لغة المستند واللغة المستهدفة مثل الإنجليزية والعربية.' },
      { title: 'ترجمة سياقية عبر الإنترنت', detail: 'تُرسل النصوص المستخرجة فقط عبر HTTPS مشفر إلى Gemini 4 Flash مع حفظ الأرقام والتواريخ.' },
      { title: 'راجع وصدّر محلياً', detail: 'قارن النص المترجم بالأصل ثم حمّل ملف PDF النهائي مباشرة على جهازك.' },
    ],
    stepsEn: [
      { title: 'Select PDF Document', detail: 'Load your PDF file to extract pages and paragraphs locally inside your browser.' },
      { title: 'Choose Languages', detail: 'Select source and target languages such as English to Arabic or vice versa.' },
      { title: 'Online AI Translation (Gemini 4 Flash)', detail: 'Requires internet: only extracted plain text snippets are sent over encrypted HTTPS while keeping numbers, dates, and terms accurate.' },
      { title: 'Review & Export Locally', detail: 'Inspect side-by-side results and assemble your translated PDF locally on your device.' },
    ],
    faqsAr: [
      {
        q: 'هل تتطلب الترجمة إنترنت وما الذي يُرسل بالضبط؟',
        a: 'نعم، تتطلب اتصالاً بالإنترنت بخلاف الأدوات المحلية الـ 26. ما يُرسل عبر HTTPS هو النص المستخرج فقط إلى Gemini 4 Flash، دون رفع الملف الأصلي أو الصور أو التواقيع.',
      },
      {
        q: 'هل تحافظ على الأرقام والتواريخ والمصطلحات؟',
        a: 'نعم، يحافظ نموذج Gemini 4 Flash على الأرقام والتواريخ والروابط والمصطلحات مع صياغة سياقية دقيقة.',
      },
      {
        q: 'هل تدعم ملفات PDF متعددة الصفحات؟',
        a: 'نعم، تعالج الصفحات تباعاً مع شريط تقدم وإمكانية الإيقاف والمتابعة في أي وقت.',
      },
    ],
    faqsEn: [
      {
        q: 'Does PDF Translation require internet and exactly what data is sent?',
        a: 'Yes. Unlike our 26 offline-capable local tools, AI Translation requires an active internet connection. Only the extracted plain-text segments from your chosen pages are sent over encrypted HTTPS to Gemini 4 Flash—your raw PDF file, images, and signatures remain on your device and are never stored.',
      },
      {
        q: 'Which AI model powers PDF translation and does it keep numbers and terms intact?',
        a: 'PDF translation is powered by Gemini 4 Flash (gemini-4-hydrogen), tuned to preserve dates, numerical data, and terminology while translating idioms naturally.',
      },
    ],
  },
  {
    id: 'sign-pdf_placeholder', // unused placeholder avoided below; real signature item follows
    slug: 'unused',
    shortTitleAr: '',
    shortTitleEn: '',
    titleAr: '',
    titleEn: '',
    metaDescAr: '',
    metaDescEn: '',
    deepDetailsAr: '',
    deepDetailsEn: '',
    keywordsAr: [],
    keywordsEn: [],
    categoryAr: '',
    categoryEn: '',
    priority: 0,
    relatedIds: [],
    stepsAr: [],
    stepsEn: [],
    faqsAr: [],
    faqsEn: [],
  },
].filter((t) => t.id !== 'sign-pdf_placeholder');

// Append remaining 23 tools cleanly
const REMAINING_TOOLS_SEO: ToolSeoItem[] = [
  {
    id: 'signature',
    slug: 'sign-pdf',
    aliases: ['signature', 'sign'],
    shortTitleAr: 'توقيع PDF والأختام',
    shortTitleEn: 'Sign PDF',
    titleAr: 'توقيع ملفات PDF إلكترونياً وإضافة الأختام – MusnadPDF',
    titleEn: 'Sign PDF Documents Electronically & Add Stamps – MusnadPDF',
    metaDescAr:
      'وقّع العقود ومستندات PDF بالرسم اليدوي أو كتابة الاسم أو رفع ختم شفاف، وحرّك التوقيع على أي صفحة بخصوصية تامة دون رفع الملف.',
    metaDescEn:
      'Sign contracts, forms, and PDF files by drawing, typing, or uploading transparent stamps locally in your browser.',
    deepDetailsAr:
      'لوحة توقيع إلكتروني مرنة تتيح رسم التوقيع باليد أو القلم أو الفأرة بانسيابية عالية، أو كتابة التوقيع بخطوط خطية أنيقة، أو رفع صورة الختم الرسمي مع إزالة خلفيتها تلقائياً، وحفظ تواقيعك المفضلة محلياً على جهازك لإعادة استخدامها بسرعة.',
    deepDetailsEn:
      'Dedicated electronic signature workspace supporting smooth touch/mouse drawing, styled typed signatures, transparent stamp uploads, and local reusable signature presets.',
    keywordsAr: ['توقيع pdf', 'التوقيع الالكتروني على pdf', 'اضافة ختم لملف pdf', 'امضاء ملف pdf', 'sign pdf'],
    keywordsEn: ['sign pdf', 'electronic signature pdf', 'add stamp to pdf', 'digital sign offline'],
    categoryAr: 'التحرير والتوقيع والكتابة',
    categoryEn: 'Editing & Signatures',
    priority: 0.98,
    relatedIds: ['edit_pdf', 'watermark', 'protect', 'protect_content'],
    stepsAr: [
      { title: 'افتح مستند PDF', detail: 'اختر العقد أو الاستمارة من جهازك لعرض صفحاتها بدقة.' },
      { title: 'أنشئ توقيعك أو ختمك', detail: 'ارسم التوقيع مباشرة بإصبعك أو الفأرة، أو اكتب اسمك، أو ارفع صورة التوقيع/الختم.' },
      { title: 'ضع التوقيع واضبط حجمه', detail: 'اسحب التوقيع إلى المكان المناسب على الصفحة وعدّل مقاسه وزاويته.' },
      { title: 'احفظ المستند الموقّع', detail: 'اضغط تطبيق وتصدير لتنزيل نسخة PDF موقّعة وجاهزة للمشاركة فوراً.' },
    ],
    stepsEn: [
      { title: 'Open PDF Document', detail: 'Select the contract or form from your device to view pages.' },
      { title: 'Create Signature or Stamp', detail: 'Draw freehand, type a styled name, or upload an image signature.' },
      { title: 'Place & Resize on Page', detail: 'Drag the signature onto the target spot and adjust scale.' },
      { title: 'Save Signed PDF', detail: 'Apply the signature locally and download your signed document.' },
    ],
    faqsAr: [
      {
        q: 'هل يُحفظ توقيعي الشخصي على خوادم خارجية؟',
        a: 'لا، أي توقيع ترسمه أو تحفظه يبقى مخزناً محلياً داخل متصفح جهازك فقط ولا يصل إلى أي طرف ثالث.',
      },
      {
        q: 'هل أستطيع إضافة ختم مؤسسي بخلفية شفافة؟',
        a: 'نعم، يدعم المحرك صور PNG الشفافة كما يوفر أدوات تنعيم وتنظيف للخلفية البيضاء عند رفع صورة ختم أو توقيع مصوّر.',
      },
      {
        q: 'هل يمكنني وضع أكثر من توقيع أو التاريخ على عدة صفحات؟',
        a: 'نعم، يمكنك إدراج التوقيع وتكراره على أي عدد من الصفحات داخل نفس المستند قبل التصدير.',
      },
    ],
    faqsEn: [
      {
        q: 'Is my personal signature uploaded to any server?',
        a: 'No. Your drawn or uploaded signature stays strictly inside your device memory.',
      },
      {
        q: 'Can I upload a company stamp image?',
        a: 'Yes, transparent PNG stamps and photographed ink signatures are supported cleanly.',
      },
    ],
  },
  {
    id: 'split',
    slug: 'split-pdf',
    aliases: ['split'],
    shortTitleAr: 'تقسيم PDF',
    shortTitleEn: 'Split PDF',
    titleAr: 'تقسيم ملف PDF واستخراج صفحات محددة مجاناً – MusnadPDF',
    titleEn: 'Split PDF File & Extract Page Ranges Locally – MusnadPDF',
    metaDescAr:
      'قسّم ملف PDF إلى أجزاء أو استخرج نطاق صفحات محدد (مثلاً من صفحة 30 إلى 50) أو افصل الصفحات المزدوجة الممسوحة ضوئياً محلياً.',
    metaDescEn:
      'Split PDF files in half, extract specific page ranges (e.g., pages 30–50), or divide double-page book scans in browser.',
    deepDetailsAr:
      'توفر أداة تقسيم PDF مرونة كاملة لتجزئة الكتب والوثائق الكبيرة: تقسيم من المنتصف، تقسيم عند صفحة فاصلة، استخراج نطاق محدد (من صفحة إلى صفحة)، وتقسيم الصفحات المزدوجة الممسوحة ضوئياً طولياً.',
    deepDetailsEn:
      'Flexible PDF splitter offering equal halves, custom break page, exact page range extraction, and vertical splitting for dual-page scans.',
    keywordsAr: ['تقسيم pdf', 'استخراج صفحات من pdf', 'فصل ملف pdf', 'تجزئة pdf من صفحة الى صفحة', 'split pdf'],
    keywordsEn: ['split pdf', 'extract pdf pages', 'split pdf by page range', 'separate pdf'],
    categoryAr: 'تنظيم وتعديل الصفحات',
    categoryEn: 'Organize & Pages',
    priority: 0.96,
    relatedIds: ['merge', 'remove_pages', 'reorder', 'compress'],
    stepsAr: [
      { title: 'اختر ملف PDF', detail: 'افتح المستند المراد تقسيمه لمعرفة العدد الإجمالي لصفحاته.' },
      { title: 'حدد طريقة التقسيم', detail: 'اختر استخراج نطاق صفحات محدد (من – إلى)، أو التقسيم إلى نصفين، أو فصل الصفحات المزدوجة.' },
      { title: 'نفّذ التقسيم محلياً', detail: 'اضغط تقسيم ليتم توليد الملفات المقسّمة بسرعة داخل متصفحك.' },
      { title: 'عاين وحمّل النتيجة', detail: 'تصفح الملفين الناتجين وحمّلهما معاً أو بشكل منفصل.' },
    ],
    stepsEn: [
      { title: 'Load PDF Document', detail: 'Open the document to see its total page count.' },
      { title: 'Select Split Mode', detail: 'Pick specific page range, equal halves, custom split point, or double-page split.' },
      { title: 'Process Locally', detail: 'Click Split to generate clean output files inside your browser.' },
      { title: 'Preview & Download', detail: 'Inspect both resulting files in one clean screen and download.' },
    ],
    faqsAr: [
      {
        q: 'هل يمكنني استخراج صفحات محددة مثل من صفحة 10 إلى 25 من ملف 100 صفحة؟',
        a: 'نعم، عبر وضع النطاق المخصص يمكنك كتابة صفحة البداية والنهاية واستخراج ذلك الجزء بدقة في ملف مستقل.',
      },
      {
        q: 'ما فائدة خيار تقسيم الصفحات المزدوجة؟',
        a: 'إذا كان لديك كتاب مصور يحتوي على صفحتين متجاورتين في كل ورقة، يقوم هذا الخيار بقص كل ورقة طولياً إلى صفحتين مفردتين مرتبتين.',
      },
    ],
    faqsEn: [
      {
        q: 'Can I extract just a custom range like pages 30 to 50?',
        a: 'Yes, select Page Range mode and enter your exact start and end page numbers.',
      },
      {
        q: 'How does double-page scan splitting work?',
        a: 'If a scanned book displays two side-by-side pages per sheet, Double-Page mode vertically splits every sheet into two cleanly ordered individual PDF pages.',
      },
    ],
  },
  {
    id: 'create_pdf',
    slug: 'create-pdf',
    aliases: [],
    shortTitleAr: 'إنشاء PDF',
    shortTitleEn: 'Create PDF',
    titleAr: 'إنشاء وتصميم مستند PDF جديد بالعربية مجاناً – MusnadPDF',
    titleEn: 'Create New PDF Document from Scratch – MusnadPDF',
    metaDescAr:
      'أنشئ مستندات PDF احترافية من الصفر بمحرر نصوص غني يدعم الخطوط العربية والجداول والعناوين والترقيم التلقائي داخل متصفحك.',
    metaDescEn:
      'Create custom PDF documents with rich Arabic and Latin typography, tables, headers, and automatic pagination locally.',
    deepDetailsAr:
      'أداة متكاملة لتأليف مستندات PDF جديدة بالكامل داخل المتصفح مع دعم الخطوط العربية الأصيلة (Amiri، Cairo، Tajawal، Reem Kufi، وغيرها) والاتجاه من اليمين إلى اليسار RTL، وضبط مقاسات الورق القياسية A4 وA3 وLetter والهوامش، وإضافة الجداول والقوائم والترويسة والتصدير الفوري دون أي علامة مائية.',
    deepDetailsEn:
      'Compose custom PDF documents directly in your browser with curated Arabic and Latin fonts, accurate RTL shaping, selectable A4/A3/Letter page sizes, margins, structured lists, tables, and clean instant export without watermarks or server uploads.',
    keywordsAr: ['انشاء pdf', 'كتابة ملف pdf جديد', 'تصميم pdf بالعربي', 'صانع ملفات pdf'],
    keywordsEn: ['create pdf', 'pdf creator', 'make pdf from scratch'],
    categoryAr: 'التحرير والتوقيع والكتابة',
    categoryEn: 'Editing & Signatures',
    priority: 0.95,
    relatedIds: ['edit_pdf', 'numbering', 'signature', 'convert_to_pdf'],
    stepsAr: [
      { title: 'ابدأ مستنداً فارغاً أو قالباً', detail: 'اختر حجم الصفحة واتجاهها ونوع الخط العربي أو الإنجليزي المناسب.' },
      { title: 'اكتب ونسّق المحتوى', detail: 'أضف العناوين والفقرات والجداول والقوائم والصور بكل سهولة.' },
      { title: 'عاين الصفحات وصدّر PDF', detail: 'أضف ترقيم الصفحات إذا رغبت ثم صدّر المستند بنقرة واحدة.' },
    ],
    stepsEn: [
      { title: 'Set Page Layout', detail: 'Choose page size, orientation, and font family.' },
      { title: 'Compose Rich Content', detail: 'Add headings, styled text, lists, tables, and images.' },
      { title: 'Export Instant PDF', detail: 'Preview pagination and export your clean PDF locally.' },
    ],
    faqsAr: [
      {
        q: 'هل يمكنني إضافة أرقام الصفحات مباشرة بعد إنشاء المستند؟',
        a: 'نعم، يمكنك الانتقال مباشرة من منشئ الـ PDF إلى أداة الترقيم بنقرة واحدة مع نقل ملفك تلقائياً.',
      },
      {
        q: 'هل يدعم المحرر الخطوط العربية والكتابة ثنائية اللغة؟',
        a: 'نعم، يضم أكثر من 20 خطاً عربياً وعالمياً مع دعم كامل للاتجاه من اليمين إلى اليسار والفقرات المختلطة دون تقطع الحروف.',
      },
    ],
    faqsEn: [
      {
        q: 'Can I add page numbers right after creating my document?',
        a: 'Yes, you can send your generated PDF directly to the Numbering tool in one click.',
      },
      {
        q: 'Does Create PDF support right-to-left Arabic and bilingual text?',
        a: 'Yes, over 20 Arabic and international fonts are built in with natural RTL alignment and clean multi-page pagination.',
      },
    ],
  },
  {
    id: 'decompress',
    slug: 'decompress-pdf',
    aliases: ['decompress'],
    shortTitleAr: 'فك ضغط PDF',
    shortTitleEn: 'Decompress PDF',
    titleAr: 'فك ضغط كائنات وتدفقات PDF للفحص والأرشفة – MusnadPDF',
    titleEn: 'Decompress PDF Object Streams – MusnadPDF',
    metaDescAr:
      'فك ضغط تدفقات كائنات PDF لتسهيل فحص بنيتها الداخلية وتوافقها مع أنظمة الأرشفة والبرمجيات المتخصصة محلياً.',
    metaDescEn:
      'Decompress FlateDecode object streams and internal structures for debugging and technical inspection locally.',
    deepDetailsAr:
      'أداة تقنية متخصصة لفك ضغط تيارات الكائنات المضغوطة (FlateDecode Object Streams) داخل بنية ملف الـ PDF وتحويلها إلى صيغة مكشوفة واضحة يسهل قراءتها وفحصها في محررات النصوص وبرامج التدقيق الهندسي والأرشفة دون الحاجة لبرمجيات سطر الأوامر، مع معالجة محلية سريعة داخل المتصفح تحفظ خصوصية مستنداتك.',
    deepDetailsEn:
      'Technical PDF stream uncompressor that expands internal FlateDecode compressed object streams into transparent, human-inspectable PDF syntax. Built for developers, archivists, and compliance analysts checking raw page trees, fonts, and content operators inside modern browsers without installing command-line binaries or uploading sensitive files.',
    keywordsAr: ['فك ضغط pdf', 'قراءة بنية pdf', 'decompress pdf'],
    keywordsEn: ['decompress pdf', 'uncompress pdf streams'],
    categoryAr: 'التحسين والضغط',
    categoryEn: 'Optimization & Size',
    priority: 0.75,
    relatedIds: ['compress', 'repair', 'detect_modification'],
    stepsAr: [
      { title: 'اختر ملف PDF', detail: 'أضف الملف الذي تريد فك ضغط كائناته الداخلية.' },
      { title: 'نفّذ فك الضغط', detail: 'تُحلل التدفقات المضغوطة ويتم توسيعها محلياً داخل المتصفح.' },
      { title: 'نزّل النسخة المفكوكة', detail: 'احفظ الملف الناتج الجاهز للفحص أو الأرشفة أو إعادة الضغط.' },
    ],
    stepsEn: [
      { title: 'Select PDF File', detail: 'Load the PDF document whose object streams need expansion.' },
      { title: 'Decompress Streams', detail: 'Compressed streams are decoded locally inside browser memory.' },
      { title: 'Download Output', detail: 'Save the expanded uncompressed PDF file for technical review.' },
    ],
    faqsAr: [
      {
        q: 'لماذا قد يزيد حجم الملف بعد فك الضغط؟',
        a: 'لأن الأداة تفك ضغط البيانات الثنائية الداخلية عمداً لجعل كائنات الصفحة مقروءة ومتوافقة مع أدوات التحليل والبرمجة.',
      },
      {
        q: 'متى أحتاج إلى فك ضغط ملف PDF؟',
        a: 'يُستخدم فك الضغط عند فحص أخطاء التصدير، أو قراءة أوامر الرسم الداخلية، أو معالجة الملفات في أنظمة قديمة لا تدعم تدفقات الكائنات المضغوطة.',
      },
      {
        q: 'هل تتغير جودة الصور أو النصوص بعد فك الضغط؟',
        a: 'لا تتأثر النصوص أو التنسيق المرئي مطلقاً؛ يتغير فقط ترميز تخزين التدفقات الداخلية لتصبح غير مضغوطة.',
      },
    ],
    faqsEn: [
      {
        q: 'Why does file size increase after decompression?',
        a: 'Internal compressed Flate streams are intentionally expanded into uncompressed plain structures so developers and parsers can read them directly.',
      },
      {
        q: 'When should I decompress a PDF file?',
        a: 'Use decompression when debugging malformed PDF syntax, auditing raw content streams, or preparing files for legacy parsers that skip compressed object streams.',
      },
      {
        q: 'Does decompressing alter visual quality or text?',
        a: 'No. Page layout, fonts, and visual elements remain identical; only stream encoding changes.',
      },
    ],
  },
  {
    id: 'numbering',
    slug: 'add-page-numbers',
    aliases: ['add-numbering', 'numbering'],
    shortTitleAr: 'ترقيم صفحات PDF',
    shortTitleEn: 'Add Page Numbers',
    titleAr: 'ترقيم صفحات PDF بالأرقام العربية والإنجليزية – MusnadPDF',
    titleEn: 'Add Page Numbers to PDF Documents – MusnadPDF',
    metaDescAr:
      'أضف أرقام الصفحات لملف PDF بالأرقام العربية (1، 2) أو المشرقية (١، ٢) مع التحكم بالموضع والخط والحجم واللون والبدء من صفحة محددة.',
    metaDescEn:
      'Insert customizable page numbers in Arabic or Western numerals with full position, font, margin, and color control.',
    deepDetailsAr:
      'أداة ترقيم متقدمة مصممة للأبحاث والكتب والرسائل الجامعية والعقود الرسمية؛ تدعم الأرقام المشرقية (١، ٢، ٣) والإنجليزية (1, 2, 3) وصيغ الترقيم المركب، مع تحديد موضع الرقم بدقة في أعلى أو أسفل الصفحة يميناً أو يساراً أو في المنتصف، وضبط الهوامش والخط ولون الترقيم وصفحة البدء مع معاينة بصرية فورية.',
    deepDetailsEn:
      'Precision pagination tool tailored for academic theses, books, business proposals, and legal filings. Supports both Eastern Arabic (١, ٢, ٣) and Western numerals, live canvas preview, header or footer positioning, margin fine-tuning, font and color customization, and custom starting page offsets directly inside your browser.',
    keywordsAr: ['ترقيم صفحات pdf', 'اضافة ارقام صفحات pdf', 'ترقيم pdf بالعربي', 'number pdf pages'],
    keywordsEn: ['add page numbers to pdf', 'paginate pdf', 'arabic pdf numbering'],
    categoryAr: 'تنظيم وتعديل الصفحات',
    categoryEn: 'Organize & Pages',
    priority: 0.93,
    relatedIds: ['remove_numbering', 'reorder', 'edit_pdf', 'create_pdf'],
    stepsAr: [
      { title: 'ارفع ملف PDF', detail: 'اختر المستند ليظهر في لوحة المعاينة التفاعلية.' },
      { title: 'اختر نمط الأرقام والموضع', detail: 'حدد الأرقام (١،٢،٣ أو 1,2,3)، والموضع (أعلى/أسفل/يمين/يسار/وسط)، وحجم الخط.' },
      { title: 'طبق الترقيم واحفظ الملف', detail: 'عاين الشكل النهائي ثم صدّر المستند المرقّم فوراً.' },
    ],
    stepsEn: [
      { title: 'Load Your PDF', detail: 'Select your document to preview pages live.' },
      { title: 'Configure Format & Position', detail: 'Choose numeral style, placement, margins, and starting page.' },
      { title: 'Apply & Export', detail: 'Generate and download your numbered PDF locally.' },
    ],
    faqsAr: [
      {
        q: 'هل يمكنني تخطي صفحة الغلاف والبدء بالترقيم من الصفحة الثانية؟',
        a: 'نعم، تتيح الإعدادات تحديد صفحة البدء ورقم البداية حتى يبدأ الترقيم من حيث تريد دون ترقيم الغلاف أو الفهرس.',
      },
      {
        q: 'هل الأرقام المشرقية (١، ٢، ٣) مدعومة؟',
        a: 'نعم، يمكنك التبديل بضغطة زر بين الأرقام العربية المشرقية والأرقام الإنجليزية مع اختيار الخط المناسب.',
      },
      {
        q: 'ماذا لو كان الملف يحتوي مسبقاً على ترقيم قديم؟',
        a: 'يمكنك استخدام أداة حذف الترقيم القديم أولاً لتنظيف الهوامش ثم إضافة الترقيم الجديد المتسلسل.',
      },
    ],
    faqsEn: [
      {
        q: 'Can I skip the cover page when numbering?',
        a: 'Yes, you can specify the starting page and initial number offset so title pages remain unnumbered.',
      },
      {
        q: 'Are Eastern Arabic numerals (١, ٢, ٣) supported?',
        a: 'Yes, switch effortlessly between Eastern Arabic and Western numerals with full font and alignment control.',
      },
      {
        q: 'What if my PDF already has incorrect old page numbers?',
        a: 'Use our Remove Page Numbers tool first to cover old footers or headers cleanly, then apply fresh sequential numbering.',
      },
    ],
  },
  {
    id: 'remove_numbering',
    slug: 'remove-page-numbers',
    aliases: ['remove-numbering', 'remove_numbering'],
    shortTitleAr: 'حذف الترقيم القديم',
    shortTitleEn: 'Remove Page Numbers',
    titleAr: 'إزالة وتغطية أرقام الصفحات القديمة من PDF – MusnadPDF',
    titleEn: 'Remove Existing Page Numbers from PDF – MusnadPDF',
    metaDescAr:
      'أزل أو غطِّ أرقام الصفحات القديمة من ملف PDF بدقة هندسية لتجهيز المستند لإعادة ترقيمه أو تقديمه بنسخة نظيفة.',
    metaDescEn:
      'Cleanly cover or remove outdated page numbers from PDF files before re-paginating or submitting.',
    deepDetailsAr:
      'أداة مخصصة لإخفاء وتغطية أرقام الصفحات القديمة المطبوعة في ترويسة أو تذييل مستندات PDF قبل دمج عدة فصول أو إعادة الترقيم من جديد. تتيح تحديد منطقة التغطية بالضبط في أي زاوية أو منتصف الهامش بمطابقة لون الخلفية مع خيار استثناء صفحات معينة دون المساس بنصوص المحتوى الرئيسي.',
    deepDetailsEn:
      'Applies precise geometric masking over legacy header or footer pagination areas before merging chapters or renumbering a manuscript. You can preview coordinates live, match the paper background color cleanly, and exclude specific pages while keeping every line of main document content untouched.',
    keywordsAr: ['حذف ترقيم pdf', 'ازالة ارقام صفحات pdf', 'مسح رقم الصفحة pdf'],
    keywordsEn: ['remove page numbers pdf', 'erase pdf pagination'],
    categoryAr: 'تنظيم وتعديل الصفحات',
    categoryEn: 'Organize & Pages',
    priority: 0.85,
    relatedIds: ['numbering', 'destruct', 'edit_pdf'],
    stepsAr: [
      { title: 'ارفع ملف PDF', detail: 'افتح المستند لمعاينة موقع أرقام الصفحات الحالية.' },
      { title: 'حدد موضع الترقيم القديم', detail: 'اضبط منطقة الإزالة في أعلى أو أسفل الصفحة بدقة.' },
      { title: 'احفظ المستند النظيف', detail: 'نفّذ الإزالة وحمّل النسخة الخالية من الترقيم القديم.' },
    ],
    stepsEn: [
      { title: 'Upload PDF', detail: 'Open the document to locate existing page numbers.' },
      { title: 'Adjust Coverage Zone', detail: 'Select the header/footer coordinates covering old numbers.' },
      { title: 'Download Clean PDF', detail: 'Export the cleaned document ready for reuse or renumbering.' },
    ],
    faqsAr: [
      {
        q: 'هل تحذف الأداة النص الرئيسي في الصفحة؟',
        a: 'لا، يتم تطبيق القناع فقط على الحافة والموضع الذي تحدده بدقة في المعاينة التفاعلية.',
      },
      {
        q: 'هل يمكن استثناء صفحة الغلاف أو صفحات محددة من الإزالة؟',
        a: 'نعم، يمكنك اختيار تطبيق الإزالة على كل الصفحات أو نطاق محدد حسب حاجة مستندك.',
      },
      {
        q: 'هل أستطيع إعادة ترقيم الملف بعد إزالة الأرقام القديمة؟',
        a: 'بالتأكيد، وبعد التصدير يمكنك تمرير الملف مباشرة إلى أداة ترقيم صفحات PDF لوضع ترقيم جديد متناسق.',
      },
    ],
    faqsEn: [
      {
        q: 'Does it affect main body text?',
        a: 'No, only the exact margin zone you preview and confirm is masked.',
      },
      {
        q: 'Can I limit removal to specific page ranges?',
        a: 'Yes, you can target all pages or select specific pages while sparing covers and title sheets.',
      },
      {
        q: 'Can I renumber the document right after removing old numbers?',
        a: 'Yes, export the clean PDF and pass it directly into our Add Page Numbers tool for unified pagination.',
      },
    ],
  },
  {
    id: 'convert_to_pdf',
    slug: 'convert-to-pdf',
    aliases: [],
    shortTitleAr: 'تحويل إلى PDF',
    shortTitleEn: 'Convert to PDF',
    titleAr: 'تحويل الوورد DOCX والنصوص والملفات إلى PDF – MusnadPDF',
    titleEn: 'Convert Word DOCX, Text & Files to PDF – MusnadPDF',
    metaDescAr:
      'حوّل مستندات Word (DOCX) والملفات النصية إلى PDF عالي الدقة مباشرة في متصفحك مع الحفاظ على التنسيق واللغة العربية.',
    metaDescEn:
      'Convert Word DOCX, text documents, and compatible files into standard PDFs inside your browser.',
    deepDetailsAr:
      'محول مكتبي متكامل داخل المتصفح يحول ملفات Word (DOCX) وملفات النصوص العادية TXT وصفحات HTML والكتب الإلكترونية وجداول البيانات إلى مستندات PDF متناسقة وجاهزة للطباعة والتقديم الإلكتروني، مع معالجة كاملة للغة العربية واتجاه RTL داخل جهازك دون رفع أي وثيقة إلى خوادم خارجية.',
    deepDetailsEn:
      'Client-side document converter transforming Word DOCX files, plain TXT notes, HTML snippets, eBooks, and spreadsheet tables into clean printable PDFs. Handles Arabic RTL shaping and structured layout fidelity completely inside your browser with zero file uploads to remote conversion servers.',
    keywordsAr: ['تحويل وورد الى pdf', 'تحويل docx الى pdf', 'تحويل الملفات الى pdf'],
    keywordsEn: ['convert word to pdf', 'docx to pdf offline', 'convert to pdf'],
    categoryAr: 'التحويل والمسح الضوئي',
    categoryEn: 'Conversion & Scanning',
    priority: 0.95,
    relatedIds: ['convert_from_pdf', 'image_to_pdf', 'create_pdf'],
    stepsAr: [
      { title: 'اختر ملف Word أو النص', detail: 'أضف ملف DOCX أو TXT أو HTML من جهازك.' },
      { title: 'اضبط خيارات التحويل', detail: 'تحقق من معاينة المحتوى وتنسيق الصفحات والخطوط.' },
      { title: 'حوّل وحمّل PDF', detail: 'احصل على ملف PDF قياسي جاهز في ثوانٍ محلياً.' },
    ],
    stepsEn: [
      { title: 'Select Source File', detail: 'Upload your DOCX, TXT, or HTML document from disk.' },
      { title: 'Review Layout', detail: 'Verify document preview, typography, and page margins.' },
      { title: 'Convert & Download', detail: 'Export a standard PDF immediately inside your browser.' },
    ],
    faqsAr: [
      {
        q: 'هل تدعم الأداة تحويل ملفات DOCX المكتوبة بالعربية؟',
        a: 'نعم، تدعم معالجة النصوص العربية واتجاه اليمين إلى اليسار أثناء التحويل إلى PDF دون تقطع الحروف.',
      },
      {
        q: 'ما الصيغ التي يمكن تحويلها إلى PDF؟',
        a: 'تدعم الأداة مستندات DOCX والنصوص TXT وصفحات الويب HTML والكتب الإلكترونية البسيطة وجداول CSV.',
      },
      {
        q: 'هل يتم رفع ملفات Word السرية للخادم أثناء التحويل؟',
        a: 'لا مطلقاً، تجري قراءة الملف وبناء الـ PDF محلياً 100% داخل متصفح جهازك.',
      },
    ],
    faqsEn: [
      {
        q: 'Are right-to-left Arabic DOCX documents supported?',
        a: 'Yes, RTL alignment and Arabic characters are preserved during conversion.',
      },
      {
        q: 'Which file formats can I convert into PDF?',
        a: 'You can convert DOCX documents, plain TXT files, HTML documents, and simple tables directly into standard PDFs.',
      },
      {
        q: 'Are confidential Word files uploaded to external servers?',
        a: 'Never. Conversion parsing and PDF assembly execute 100% locally inside your browser.',
      },
    ],
  },
  {
    id: 'convert_from_pdf',
    slug: 'convert-from-pdf',
    aliases: [],
    shortTitleAr: 'تحويل من PDF',
    shortTitleEn: 'Convert from PDF',
    titleAr: 'استخراج النصوص وتحويل ملفات PDF إلى نصوص وملفات – MusnadPDF',
    titleEn: 'Convert from PDF & Extract Editable Text – MusnadPDF',
    metaDescAr:
      'استخرج النصوص الكاملة والفقرات من مستندات PDF وحوّلها إلى صيغ قابلة للتحرير والنسخ بسهولة وسرعة داخل جهازك.',
    metaDescEn:
      'Extract clean editable text and structured paragraphs from PDF documents directly on your device.',
    deepDetailsAr:
      'محرك استخراج وتحويل عكسي يقرأ مستندات PDF باللغتين العربية والإنجليزية ويستخلص الفقرات والعناوين والبيانات النصية لتصديرها إلى DOCX أو TXT أو HTML منظمة، مع معالجة ترتيب القراءة الثنائي الاتجاه RTL/LTR محلياً داخل المتصفح لتسهيل التعديل والاقتباس الأكاديمي.',
    deepDetailsEn:
      'High-accuracy text extraction and reverse-conversion engine decoding font maps into clean, copyable paragraphs for DOCX, TXT, or HTML export. Automatically resolves bidirectional Arabic RTL and Latin reading order locally inside your browser for seamless editing and citation.',
    keywordsAr: ['تحويل pdf الى نص', 'استخراج النص من pdf', 'تحويل من pdf الى وورد'],
    keywordsEn: ['convert from pdf', 'extract text from pdf', 'pdf to text'],
    categoryAr: 'التحويل والمسح الضوئي',
    categoryEn: 'Conversion & Scanning',
    priority: 0.9,
    relatedIds: ['translate_pdf', 'convert_to_pdf', 'pdf_to_image'],
    stepsAr: [
      { title: 'افتح ملف PDF', detail: 'اختر المستند المراد استخراج النصوص منه أو تحويله.' },
      { title: 'حلّل الصفحات', detail: 'تقرأ الأداة النصوص وترتب الفقرات صفحة بصفحة داخل المتصفح.' },
      { title: 'انسخ أو صدّر النتيجة', detail: 'احصل على النص المستخرج أو المستند المحوّل جاهزاً للتعديل.' },
    ],
    stepsEn: [
      { title: 'Load PDF File', detail: 'Choose the PDF file to extract editable content from.' },
      { title: 'Extract Text Locally', detail: 'Pages and reading order are parsed directly in browser memory.' },
      { title: 'Copy or Export', detail: 'Download or copy clean extracted text into DOCX, TXT, or HTML.' },
    ],
    faqsAr: [
      {
        q: 'هل يمكن استخراج النصوص من كل الصفحات دفعة واحدة؟',
        a: 'نعم، تقرأ الأداة جميع الصفحات وتتيح نسخ المحتوى أو تصديره مباشرة في ملف واحد.',
      },
      {
        q: 'هل تدعم استخراج النصوص العربية بشكل صحيح بدون عكس الحروف؟',
        a: 'نعم، تتضمن الأداة خوارزمية لمعالجة ترتيب السطور العربية (RTL) وإصلاح الحروف المقطعة قدر الإمكان.',
      },
      {
        q: 'ماذا أفعل إذا كان الملف عبارة عن صور ممسوحة ضوئياً؟',
        a: 'يمكنك استخدام أداة تحويل PDF إلى صور أو مسح الأوراق، أو الاعتماد على ميزة استخراج النصوص الرقمية عندما يتوفر نص مضمن.',
      },
    ],
    faqsEn: [
      {
        q: 'Can I extract text from all pages at once?',
        a: 'Yes, all pages are processed together for effortless copying or exporting.',
      },
      {
        q: 'Does it preserve Arabic right-to-left reading order?',
        a: 'Yes, line sorting and RTL presentation-form healing keep extracted Arabic text readable.',
      },
      {
        q: 'Which export formats are available from PDF?',
        a: 'You can export extracted text into editable DOCX, plain TXT, or clean HTML documents.',
      },
    ],
  },
  {
    id: 'reorder',
    slug: 'reorder-pdf-pages',
    aliases: ['reorder-pages', 'reorder'],
    shortTitleAr: 'إعادة ترتيب الصفحات',
    shortTitleEn: 'Reorder Pages',
    titleAr: 'ترتيب وتنظيم صفحات PDF بالسحب والإفلات – MusnadPDF',
    titleEn: 'Reorder & Rearrange PDF Pages Visually – MusnadPDF',
    metaDescAr:
      'اعرض مصغرات صفحات PDF وأعد ترتيب تسلسلها أو اقلبه بالسحب والإفلات بسهولة تامة داخل متصفحك.',
    metaDescEn:
      'View visual thumbnails of your PDF pages and rearrange page order smoothly with drag-and-drop.',
    deepDetailsAr:
      'واجهة بصرية تفاعلية تعرض كل صفحة من ملف PDF كمصغرة عالية الوضوح لتبديل مواضع الصفحات بالسحب والإفلات أو إدخال أرقام التسلسل الجديدة أو عكس ترتيب الكتاب بالكامل، مع حفظ المستند المرتب فورياً داخل المتصفح دون المساس بجودة الصفحات أو خطوطها الأصلية.',
    deepDetailsEn:
      'Visual thumbnail organizer displaying every PDF page clearly so you can reorder sections via drag-and-drop, reverse entire page sequences, or adjust page indices before exporting. Preserves original vector text, hyperlinks, and image clarity completely offline in your browser.',
    keywordsAr: ['ترتيب صفحات pdf', 'تغيير ترتيب صفحات pdf', 'اعادة تنظيم pdf'],
    keywordsEn: ['reorder pdf pages', 'rearrange pdf', 'organize pdf pages'],
    categoryAr: 'تنظيم وتعديل الصفحات',
    categoryEn: 'Organize & Pages',
    priority: 0.92,
    relatedIds: ['remove_pages', 'rotate_pdf', 'merge', 'split'],
    stepsAr: [
      { title: 'افتح الملف لعرض المصغرات', detail: 'ستظهر جميع الصفحات مرتبة بأرقامها.' },
      { title: 'حرّك الصفحات بالترتيب الجديد', detail: 'اسحب أي صفحة إلى موضعها الجديد أو اعكس الترتيب بنقرة واحدة.' },
      { title: 'احفظ المستند المرتب', detail: 'صدّر ملف PDF بالترتيب الجديد فوراً.' },
    ],
    stepsEn: [
      { title: 'Load Thumbnails', detail: 'Preview every page in your document cleanly.' },
      { title: 'Drag Pages to Reorder', detail: 'Move pages into your preferred sequence or reverse order.' },
      { title: 'Export Reordered PDF', detail: 'Download your organized document immediately.' },
    ],
    faqsAr: [
      {
        q: 'هل يمكنني معاينة الصفحة قبل تغيير مكانها؟',
        a: 'نعم، تظهر معاينة مصغرة واضحة لكل صفحة مع رقمها الأصلي لتجنب أي خطأ في الترتيب.',
      },
      {
        q: 'هل يمكنني عكس ترتيب صفحات ملف ممسوح ضوئياً بالكامل؟',
        a: 'نعم، يمكنك قلب تسلسل الصفحات من النهاية إلى البداية بسهولة وتصدير الملف مباشرة.',
      },
      {
        q: 'هل تقل دقة الصفحات عند إعادة ترتيبها؟',
        a: 'لا مطلقاً، تُنقل كل صفحة بكامل جودتها الأصلية ونصوصها دون إعادة ضغط.',
      },
    ],
    faqsEn: [
      {
        q: 'Can I preview page thumbnails while sorting?',
        a: 'Yes, crisp thumbnails and original page numbers help guarantee accurate ordering.',
      },
      {
        q: 'Can I reverse the page order of a scanned PDF?',
        a: 'Yes, you can quickly invert page sequences and save the corrected document.',
      },
      {
        q: 'Does reordering lower text or image sharpness?',
        a: 'No, pages are copied structurally without re-encoding, retaining original resolution.',
      },
    ],
  },
  {
    id: 'remove_pages',
    slug: 'remove-pdf-pages',
    aliases: ['remove-pages', 'remove_pages'],
    shortTitleAr: 'حذف صفحات PDF',
    shortTitleEn: 'Remove Pages',
    titleAr: 'حذف صفحات محددة أو فارغة من ملف PDF – MusnadPDF',
    titleEn: 'Delete & Remove Unwanted Pages from PDF – MusnadPDF',
    metaDescAr:
      'احذف الصفحات الزائدة أو الفارغة من ملف PDF بنقرة واحدة مع المعاينة المباشرة وتصدير نسخة نظيفة محلياً.',
    metaDescEn:
      'Select and delete blank or unwanted pages from any PDF file with visual thumbnails in your browser.',
    deepDetailsAr:
      'تسمح باختيار صفحات فردية أو نطاقات متعددة بالنقر البصري المباشر لإزالتها نهائياً من مستند PDF وتوليد نسخة نظيفة تحتوي فقط على الصفحات المطلوبة. مثالية لحذف الصفحات الفارغة أو الغلاف الإعلاني أو المرفقات الزائدة قبل إرسال الملف للجهات الرسمية، محلياً داخل متصفحك.',
    deepDetailsEn:
      'Visually select individual pages or multi-page ranges to drop unwanted, duplicate, or blank sheets and compile a streamlined PDF. Ideal for stripping extra covers or redundant appendices prior to official submission while keeping your workflow 100% private in-browser.',
    keywordsAr: ['حذف صفحات من pdf', 'ازالة صفحة pdf', 'حذف الصفحات الفارغة pdf'],
    keywordsEn: ['remove pages from pdf', 'delete pdf pages', 'remove blank pages'],
    categoryAr: 'تنظيم وتعديل الصفحات',
    categoryEn: 'Organize & Pages',
    priority: 0.94,
    relatedIds: ['split', 'reorder', 'merge'],
    stepsAr: [
      { title: 'اعرض صفحات المستند', detail: 'ارفع الملف لمشاهدة مصغرات جميع الصفحات.' },
      { title: 'حدد الصفحات للحذف', detail: 'انقر على الصفحات غير المرغوبة أو أدخل أرقامها بدقة.' },
      { title: 'طبّق الحذف وحمّل الملف', detail: 'احصل على نسخة نظيفة تتضمن الصفحات المتبقية فقط.' },
    ],
    stepsEn: [
      { title: 'View Document Pages', detail: 'Load your PDF to browse page thumbnails.' },
      { title: 'Select Pages to Remove', detail: 'Click unwanted pages or specify page numbers.' },
      { title: 'Save Clean PDF', detail: 'Download your trimmed PDF immediately.' },
    ],
    faqsAr: [
      {
        q: 'هل يؤثر حذف الصفحات على الملف الأصلي؟',
        a: 'لا، يتم إنشاء نسخة جديدة تماماً خالية من الصفحات المحذوفة ويبقى ملفك الأصلي كما هو على جهازك.',
      },
      {
        q: 'هل يمكنني حذف عدة صفحات متفرقة في عملية واحدة؟',
        a: 'نعم، يمكنك تحديد أي عدد من الصفحات المتجاورة أو المتباعدة وحذفها دفعة واحدة.',
      },
      {
        q: 'هل يتغير ترقيم الصفحات الداخلي بعد الحذف؟',
        a: 'تُحدّث فهرسة الصفحات في قارئ PDF تلقائياً، وإذا أردت تحديث أرقام الصفحات المطبوعة يمكنك استخدام أداة الترقيم.',
      },
    ],
    faqsEn: [
      {
        q: 'Does removing pages alter my original file?',
        a: 'No, your original file stays untouched and a new cleaned PDF is generated.',
      },
      {
        q: 'Can I delete non-consecutive pages in a single step?',
        a: 'Yes, click any scattered combination of pages or enter comma-separated ranges to remove them together.',
      },
      {
        q: 'Does removing pages maintain document clarity?',
        a: 'Yes, all kept pages retain their exact original fonts, vector graphics, and layout.',
      },
    ],
  },
  {
    id: 'watermark',
    slug: 'watermark-pdf',
    aliases: ['add-watermark', 'watermark'],
    shortTitleAr: 'العلامة المائية',
    shortTitleEn: 'Watermark PDF',
    titleAr: 'إضافة علامة مائية نصية أو شعار لملفات PDF – MusnadPDF',
    titleEn: 'Add Text or Image Watermark to PDF – MusnadPDF',
    metaDescAr:
      'أضف علامة مائية نصية أو شعار مؤسستك على صفحات PDF مع التحكم بالشفافية والزاوية والحجم واللون محلياً.',
    metaDescEn:
      'Add customizable text watermarks or logo stamps across PDF pages with full opacity and angle controls.',
    deepDetailsAr:
      'أداة حماية بصرية تتيح كتابة علامة مائية نصية بالعربية أو الإنجليزية (مثل "مسودة" أو "سري" أو اسم مؤسستك) أو وضع شعار PNG شفاف في خلفية أو مقدمة الصفحات، مع تحكم كامل في الشفافية والحجم وزاوية الميل واستثناء صفحة الغلاف إذا لزم الأمر، كل ذلك محلياً داخل المتصفح.',
    deepDetailsEn:
      'Protect intellectual property and brand drafts with crisp Arabic/Latin diagonal text watermarks or transparent PNG logo stamps directly inside your browser. Fine-tune opacity, scale, angle, color, and excluded pages (such as title covers) cleanly without uploading files.',
    keywordsAr: ['علامة مائية pdf', 'وضع شعار على pdf', 'اضافة حقوق على pdf'],
    keywordsEn: ['watermark pdf', 'add watermark to pdf', 'pdf logo stamp'],
    categoryAr: 'التحرير والتوقيع والكتابة',
    categoryEn: 'Editing & Signatures',
    priority: 0.9,
    relatedIds: ['signature', 'protect_content', 'protect'],
    stepsAr: [
      { title: 'اختر ملف PDF', detail: 'ارفع المستند المطلوب حمايته بعلامة مائية.' },
      { title: 'خصّص النص أو الشعار', detail: 'أدخل نص العلامة المائية أو ارفع صورة شعار، واضبط الشفافية والدوران.' },
      { title: 'طبّق واحفظ الملف', detail: 'عاين العلامة على الصفحة ثم صدّر الملف المحمي.' },
    ],
    stepsEn: [
      { title: 'Open PDF', detail: 'Load the PDF document to stamp.' },
      { title: 'Configure Watermark', detail: 'Set text or logo, opacity, size, color, and rotation.' },
      { title: 'Apply & Download', detail: 'Export your watermarked PDF locally.' },
    ],
    faqsAr: [
      {
        q: 'هل تدعم العلامة المائية النصوص العربية؟',
        a: 'نعم، يمكنك إضافة علامة مائية عربية أو إنجليزية متصلة الحروف وتعديل شفافيتها وزاويتها.',
      },
      {
        q: 'هل يمكنني استثناء الصفحة الأولى (الغلاف) من العلامة المائية؟',
        a: 'نعم، تتضمن الأداة خيار استثناء صفحات محددة حتى يظل الغلاف أو الفهرس نظيفاً.',
      },
      {
        q: 'هل يمكنني وضع شعار الشركة بصيغة صورة؟',
        a: 'نعم، تدعم الأداة كلاً من العلامات المائية النصية والشعارات المصورة مع ضبط درجة الشفافية.',
      },
    ],
    faqsEn: [
      {
        q: 'Can I customize transparency and rotation angle?',
        a: 'Yes, you have full control over opacity, rotation angle, scale, and placement.',
      },
      {
        q: 'Does the watermark tool support connected Arabic text?',
        a: 'Yes, both Arabic RTL phrases and English text watermarks render cleanly across all pages.',
      },
      {
        q: 'Can I skip stamping the cover page?',
        a: 'Yes, you can specify excluded pages so title covers stay watermark-free.',
      },
    ],
  },
  {
    id: 'image_to_pdf',
    slug: 'images-to-pdf',
    aliases: ['image_to_pdf'],
    shortTitleAr: 'الصور إلى PDF',
    shortTitleEn: 'Images to PDF',
    titleAr: 'تحويل الصور JPG و PNG إلى ملف PDF واحد – MusnadPDF',
    titleEn: 'Convert Images (JPG, PNG, WebP) to PDF – MusnadPDF',
    metaDescAr:
      'اجمع صورك بصيغ JPG وPNG وWebP في ملف PDF مرتب عالي الجودة مع ضبط الهوامش وحجم الصفحة محلياً.',
    metaDescEn:
      'Compile JPG, PNG, and WebP photos into a clean, high-resolution PDF document inside your browser.',
    deepDetailsAr:
      'أداة سريعة لدمج مجموعات الصور والوثائق المصورة بصيغ JPG وPNG وWebP في مستند PDF موحد ومتناسق، مع إمكانية إعادة ترتيب الصور بالسحب وضبط مقاس الورق القياسي (A4 أو الطبيعي لكل صورة) والاتجاه العمودي أو الأفقي والهوامش البيضاء محلياً داخل المتصفح دون إرسال صورك الخاصة.',
    deepDetailsEn:
      'Fast client-side image compiler transforming up to 100 JPG, PNG, and WebP photos into one clean multi-page PDF. Drag images to adjust order, select standard A4 sizing or exact natural dimensions, and adjust borders locally inside your browser without uploading personal scans or IDs.',
    keywordsAr: ['تحويل الصور الى pdf', 'صور الى pdf', 'jpg to pdf', 'png to pdf'],
    keywordsEn: ['images to pdf', 'jpg to pdf', 'png to pdf', 'photos to pdf'],
    categoryAr: 'التحويل والمسح الضوئي',
    categoryEn: 'Conversion & Scanning',
    priority: 0.95,
    relatedIds: ['pdf_to_image', 'paper_to_pdf', 'compress'],
    stepsAr: [
      { title: 'اختر الصور من جهازك', detail: 'أضف صوراً بصيغة JPG أو PNG أو WebP دفعة واحدة.' },
      { title: 'رتب الصور واضبط الهوامش', detail: 'حدد ترتيب الصور وحجم الصفحة والاتجاه.' },
      { title: 'أنشئ وحمّل PDF', detail: 'حوّل الصور فوراً إلى ملف PDF جاهز للتحميل.' },
    ],
    stepsEn: [
      { title: 'Select Images', detail: 'Pick JPG, PNG, or WebP images from your device.' },
      { title: 'Arrange & Adjust Fit', detail: 'Order photos and select margins or page size.' },
      { title: 'Export PDF', detail: 'Build and download your PDF locally.' },
    ],
    faqsAr: [
      {
        q: 'هل تحافظ الأداة على دقة الصور الأصلية؟',
        a: 'نعم، تُدمج الصور بجودتها مع خيار ملاءمة حجم الصفحة دون تشويه النسب.',
      },
      {
        q: 'كم صورة يمكنني تحويلها إلى ملف PDF واحد؟',
        a: 'تدعم الأداة تحويل ما يصل إلى 100 صورة دفعة واحدة مع إمكانية ترتيبها بسهولة.',
      },
      {
        q: 'هل يمكن ضغط الملف الناتج إذا كان حجم الصور كبيراً؟',
        a: 'نعم، بعد التصدير يمكنك فتح الملف مباشرة في أداة ضغط PDF لتقليل حجمه.',
      },
    ],
    faqsEn: [
      {
        q: 'Does it preserve image aspect ratio?',
        a: 'Yes, images scale cleanly without stretching or distortion inside each PDF page.',
      },
      {
        q: 'How many photos can I combine at once?',
        a: 'You can import up to 100 JPG, PNG, or WebP images and reorder them before building one PDF.',
      },
      {
        q: 'Can I shrink the output file if my camera photos are large?',
        a: 'Yes, after exporting you can pass the PDF straight into our Compress PDF tool.',
      },
    ],
  },
  {
    id: 'pdf_to_image',
    slug: 'pdf-to-images',
    aliases: ['pdf_to_image'],
    shortTitleAr: 'PDF إلى صور',
    shortTitleEn: 'PDF to Images',
    titleAr: 'تحويل صفحات PDF إلى صور PNG و JPG عالية الدقة – MusnadPDF',
    titleEn: 'Convert PDF Pages to High-Res JPG & PNG Images – MusnadPDF',
    metaDescAr:
      'حوّل صفحات ملف PDF إلى صور PNG أو JPG فائقة الوضوح وحمّلها منفردة أو في حزمة ZIP مضغوطة محلياً.',
    metaDescEn:
      'Render every PDF page as crisp PNG or JPG images and download individually or as a ZIP archive.',
    deepDetailsAr:
      'محرك عرض دقيق داخل المتصفح يحول كل صفحة من ملف PDF إلى صورة نقطية عالية الدقة بصيغة PNG الشفافة أو JPEG الخفيفة، مع إمكانية اختيار نطاق الصفحات المطلوبة ومستوى الوضوح وتحميل كل صورة على حدة أو تنزيل كافة الصفحات داخل أرشيف ZIP منظم بضغطة واحدة.',
    deepDetailsEn:
      'High-DPI client-side PDF rasterizer rendering sharp PNG or lightweight JPEG images from every page. Perfect for slide decks, social previews, or design workflows—choose specific pages or export all sheets neatly bundled in one local ZIP download without uploading documents.',
    keywordsAr: ['تحويل pdf الى صور', 'pdf الى jpg', 'استخراج صور صفحات pdf'],
    keywordsEn: ['pdf to images', 'pdf to jpg', 'pdf to png'],
    categoryAr: 'التحويل والمسح الضوئي',
    categoryEn: 'Conversion & Scanning',
    priority: 0.94,
    relatedIds: ['image_to_pdf', 'compress', 'split'],
    stepsAr: [
      { title: 'ارفع ملف PDF', detail: 'اختر المستند لعرض الصفحات الجاهزة للتحويل.' },
      { title: 'حدد صيغة الصور والدقة', detail: 'اختر PNG أو JPG ومستوى الوضوح المناسب.' },
      { title: 'نزّل الصور أو ملف ZIP', detail: 'احفظ أي صفحة كصورة أو حمّل كافة الصور بضغطة واحدة.' },
    ],
    stepsEn: [
      { title: 'Load PDF', detail: 'Open the document you want to rasterize.' },
      { title: 'Choose Format & DPI', detail: 'Pick PNG or JPG and desired output resolution.' },
      { title: 'Download Images', detail: 'Save individual images or a complete ZIP pack.' },
    ],
    faqsAr: [
      {
        q: 'هل يمكنني تحميل جميع صفحات الـ PDF كصور في ملف واحد؟',
        a: 'نعم، يتوفر زر لتحميل جميع الصور المولدة داخل ملف ZIP مضغوط فوراً.',
      },
      {
        q: 'ما الفرق بين اختيار صيغة PNG وصيغة JPG عند التصدير؟',
        a: 'تمنحك صيغة PNG حدة أعلى للنصوص والرسوم الهندسية، بينما توفر صيغة JPG صوراً أصغر حجماً للمشاركة السريعة.',
      },
      {
        q: 'هل تظهر النصوص العربية بوضوح عند التحويل إلى صور؟',
        a: 'نعم، يتم تصيير الصفحة كاملة بدقة عالية تحفظ كافة الخطوط العربية والتنسيقات كما هي.',
      },
    ],
    faqsEn: [
      {
        q: 'Can I download all pages together?',
        a: 'Yes, batch export downloads all rendered pages bundled in one clean ZIP archive.',
      },
      {
        q: 'Should I choose PNG or JPG?',
        a: 'Choose PNG for crisp typography and diagrams, or JPG for smaller photo-heavy files ready to share.',
      },
      {
        q: 'Are Arabic fonts rendered accurately in exported images?',
        a: 'Yes, pages rasterize directly through the PDF canvas engine preserving fonts, seals, and layouts.',
      },
    ],
  },
  {
    id: 'protect',
    slug: 'protect-pdf',
    aliases: ['protect'],
    shortTitleAr: 'قفل وتشفير PDF',
    shortTitleEn: 'Protect PDF',
    titleAr: 'قفل وتشفير ملف PDF بكلمة مرور لحماية الخصوصية – MusnadPDF',
    titleEn: 'Password Protect & Encrypt PDF Files Locally – MusnadPDF',
    metaDescAr:
      'احمِ ملفات PDF الحساسة بقفلها بكلمة مرور قوية محلياً داخل متصفحك لمنع أي وصول غير مصرح به.',
    metaDescEn:
      'Encrypt confidential PDF files with a strong password right inside your browser without uploading data.',
    deepDetailsAr:
      'تقوم هذه الأداة بتشفير مستنداتك الحساسة بكلمة مرور محلياً بالكامل داخل المتصفح مع خيارات ضبط صلاحيات الطباعة والتعديل، بحيث لا يفتح الملف في أي جهاز أو برنامج إلا بعد إدخال كلمة السر الصحيحة ودون أن تغادر كلمة المرور أو الملفات جهازك إطلاقاً.',
    deepDetailsEn:
      'Client-side PDF encryption tool locking confidential contracts, financial statements, and personal records with a strong open password and permission controls. Encryption runs entirely inside browser memory so neither your documents nor your passwords ever cross a network.',
    keywordsAr: ['قفل pdf بكلمة سر', 'تشفير pdf', 'حماية ملف pdf'],
    keywordsEn: ['protect pdf', 'encrypt pdf', 'lock pdf with password'],
    categoryAr: 'الأمان والتشفير والخصوصية',
    categoryEn: 'Security & Privacy',
    priority: 0.94,
    relatedIds: ['unlock', 'protect_content', 'destruct'],
    stepsAr: [
      { title: 'اختر ملف PDF', detail: 'افتح الملف السري من جهازك.' },
      { title: 'أدخل كلمة المرور', detail: 'اكتب كلمة سر قوية وأكدها لتطبيق التشفير وضبط الصلاحيات.' },
      { title: 'احفظ الملف المشفر', detail: 'نزّل النسخة المحمية التي لا تفتح إلا بكلمة السر.' },
    ],
    stepsEn: [
      { title: 'Select PDF File', detail: 'Choose the sensitive PDF from your device.' },
      { title: 'Set Strong Password', detail: 'Enter and confirm your protection password and permissions.' },
      { title: 'Download Locked PDF', detail: 'Save the encrypted file locally on your device.' },
    ],
    faqsAr: [
      {
        q: 'هل تستطيعون استعادة كلمة المرور إذا نسيتها؟',
        a: 'بما أن التشفير يتم محلياً 100% على جهازك ولا نرسل كلمة المرور لأي خادم، يرجى الاحتفاظ بكلمة المرور في مكان آمن.',
      },
      {
        q: 'هل تعمل كلمة المرور على تطبيقات الهواتف وبرامج PDF المختلفة؟',
        a: 'نعم، يلتزم الملف المشفر بمعيار كلمات المرور القياسي لـ PDF ويطلب كلمة السر في كل القارئات الحديثة.',
      },
      {
        q: 'هل يمكنني التحكم بصلاحيات الطباعة والنسخ؟',
        a: 'نعم، تتيح الأداة تقييد الطباعة والتعديل والنسخ إلى جانب كلمة مرور الفتح.',
      },
    ],
    faqsEn: [
      {
        q: 'Can MusnadPDF recover a forgotten password?',
        a: 'Because encryption runs locally and passwords never leave your device, please keep your password stored safely.',
      },
      {
        q: 'Will the password work in standard desktop and mobile PDF viewers?',
        a: 'Yes, standard PDF encryption prompts for your password across all modern PDF readers.',
      },
      {
        q: 'Can I also restrict printing and editing?',
        a: 'Yes, you can configure printing and editing permission locks alongside your document password.',
      },
    ],
  },
  {
    id: 'unlock',
    slug: 'unlock-pdf',
    aliases: ['unlock'],
    shortTitleAr: 'فك قفل PDF',
    shortTitleEn: 'Unlock PDF',
    titleAr: 'إزالة كلمة مرور وقيود ملف PDF المصرح بفتحه – MusnadPDF',
    titleEn: 'Unlock Password Protected PDF Documents – MusnadPDF',
    metaDescAr:
      'أزل كلمة المرور أو قيود الطباعة والتعديل من ملفات PDF التي تملك صلاحية فتحها محلياً وبسرعة.',
    metaDescEn:
      'Remove passwords and permission locks from authorized PDF files directly inside your browser.',
    deepDetailsAr:
      'تتيح لك فك قفل مستندات PDF التي تملك حق الوصول إليها لتسهيل طباعتها أو دمجها مع ملفات أخرى أو أرشفتها دون مطالبة المستخدم بإدخال كلمة المرور في كل مرة، مع تنفيذ عملية فك التشفير بالكامل داخل ذاكرة متصفحك دون رفع المستند لأي خادم.',
    deepDetailsEn:
      'Decrypts authorized secured PDF documents right in your browser, producing a clean unrestricted copy ready for printing, merging, or archiving without repetitive password prompts. All decryption executes locally on your device without sending passwords or files externally.',
    keywordsAr: ['فك قفل pdf', 'ازالة كلمة مرور pdf', 'فتح pdf محمي'],
    keywordsEn: ['unlock pdf', 'remove pdf password', 'decrypt pdf'],
    categoryAr: 'الأمان والتشفير والخصوصية',
    categoryEn: 'Security & Privacy',
    priority: 0.92,
    relatedIds: ['protect', 'protect_content', 'repair'],
    stepsAr: [
      { title: 'ارفع الملف المقفل', detail: 'اختر ملف PDF المحمي من جهازك.' },
      { title: 'أدخل كلمة المرور الحالية', detail: 'زوّد الأداة بكلمة الفتح إذا كان الملف مقفلاً بكلمة مرور.' },
      { title: 'صدّر نسخة مفتوحة', detail: 'احفظ ملفاً جديداً خالياً من القيود وكلمة السر.' },
    ],
    stepsEn: [
      { title: 'Select Locked PDF', detail: 'Load your protected PDF file.' },
      { title: 'Verify Password', detail: 'Enter the document password if prompted.' },
      { title: 'Download Unlocked PDF', detail: 'Save a restriction-free copy locally.' },
    ],
    faqsAr: [
      {
        q: 'متى أحتاج لإدخال كلمة المرور؟',
        a: 'إذا كان الملف مشفراً بكلمة مرور عند الفتح، ستطلب الأداة إدخالها لإنتاج نسخة غير مقفلة.',
      },
      {
        q: 'هل تزيل الأداة قيود الطباعة والتعديل وحدها؟',
        a: 'نعم، في الملفات المقيدة الصلاحيات دون كلمة مرور فتح، تزيل الأداة قيود الطباعة والنسخ مباشرة.',
      },
      {
        q: 'هل يتم إرسال كلمة المرور إلى الإنترنت؟',
        a: 'لا مطلقاً، يتم التحقق من كلمة المرور وفك القفل محلياً داخل المتصفح فقط.',
      },
    ],
    faqsEn: [
      {
        q: 'Do I need the open password for user-locked files?',
        a: 'Yes, for encrypted user-password files, enter the authorized password to decrypt.',
      },
      {
        q: 'Can it strip printing or copying restrictions?',
        a: 'Yes, permission-locked PDFs can be exported without printing or editing blocks.',
      },
      {
        q: 'Is my password ever sent to external servers?',
        a: 'Never. Decryption runs completely offline inside your browser session.',
      },
    ],
  },
  {
    id: 'repair',
    slug: 'repair-pdf',
    aliases: ['repair'],
    shortTitleAr: 'إصلاح PDF التالف',
    shortTitleEn: 'Repair PDF',
    titleAr: 'إصلاح وترميم ملفات PDF التالفة والمعطوبة – MusnadPDF',
    titleEn: 'Repair & Recover Corrupted PDF Files – MusnadPDF',
    metaDescAr:
      'أصلح ملفات PDF التالفة التي لا تفتح أو تعطي أخطاء وأعد بناء هيكلها واستعد صفحاتها محلياً داخل متصفحك.',
    metaDescEn:
      'Recover damaged or unreadable PDF documents by rebuilding internal XREF structures locally.',
    deepDetailsAr:
      'محرك فحص وترميم متقدم يحلل الملفات التي تتعرض للتلف أثناء التحميل غير المكتمل أو النقل بين الأجهزة، ويعمل على إعادة بناء الترويسات المكسورة وجداول المراجع التالفة (XREF) وحدود نهاية الملف EOF لاستعادة أكبر قدر ممكن من الصفحات السليمة محلياً على جهازك.',
    deepDetailsEn:
      'Diagnostic document recovery engine analyzing corrupted PDFs caused by interrupted downloads, failing drives, or transfer errors. Reconstructs damaged headers, broken cross-reference tables (XREF), and missing EOF markers locally in browser memory to salvage readable pages.',
    keywordsAr: ['اصلاح pdf تالف', 'تصليح ملف pdf لا يفتح', 'ترميم pdf معطوب'],
    keywordsEn: ['repair pdf', 'fix corrupted pdf', 'recover broken pdf'],
    categoryAr: 'الأمان والتشفير والخصوصية',
    categoryEn: 'Security & Privacy',
    priority: 0.91,
    relatedIds: ['decompress', 'detect_modification', 'compress'],
    stepsAr: [
      { title: 'اختر الملف المعطوب', detail: 'ارفع ملف PDF الذي يواجه مشكلة في الفتح.' },
      { title: 'شغّل الترميم التلقائي', detail: 'يفحص المحرك البنية ويعيد بناء الصفحات السليمة.' },
      { title: 'احفظ الملف المُصلح', detail: 'عاين الصفحات المستعادة ونزّل النسخة السليمة.' },
    ],
    stepsEn: [
      { title: 'Load Corrupted PDF', detail: 'Select the damaged PDF file.' },
      { title: 'Run Structural Repair', detail: 'Rebuilds damaged headers and object tables locally.' },
      { title: 'Download Recovered PDF', detail: 'Preview salvaged pages and export cleanly.' },
    ],
    faqsAr: [
      {
        q: 'هل تنجح الأداة مع كل الملفات التالفة؟',
        a: 'تستعيد الأداة معظم الملفات التي أصابها خلل في الجداول أو النهاية أو الفهارس، بينما الملفات الفارغة تماماً لا تحوي بيانات قابلة للاسترداد.',
      },
      {
        q: 'هل يمكنني معاينة الصفحات المستعادة قبل الحفظ؟',
        a: 'نعم، يعرض المحرك تقرير الإصلاح وعدد الصفحات المستردة لتتأكد من سلامتها قبل التنزيل.',
      },
      {
        q: 'هل الملف الأصلي التالف يتعدل؟',
        a: 'لا، يتم توليد نسخة جديدة مُصلحة بينما يظل ملفك الأصلي كما هو للاحتياط.',
      },
    ],
    faqsEn: [
      {
        q: 'What types of PDF corruption can be fixed?',
        a: 'Broken XREF tables, missing EOF trailers, and recoverable object streams can be rebuilt.',
      },
      {
        q: 'Can I preview salvaged pages before downloading?',
        a: 'Yes, recovered page count and visual confirmation appear before you save the repaired output.',
      },
      {
        q: 'Does repairing overwrite my original damaged PDF?',
        a: 'No, a brand-new repaired copy is generated while keeping your original file safe.',
      },
    ],
  },
  {
    id: 'destruct',
    slug: 'redact-pdf',
    aliases: ['redact-destruct', 'destruct'],
    shortTitleAr: 'الإتلاف الآمن والشطب',
    shortTitleEn: 'Redact & Sanitize PDF',
    titleAr: 'شطب وإتلاف البيانات السرية نهائياً من PDF – MusnadPDF',
    titleEn: 'Permanently Redact Sensitive Information from PDF – MusnadPDF',
    metaDescAr:
      'اطمس واشطب النصوص الحساسة والأرقام السرية من ملفات PDF بشكل نهائي لا يمكن نسخه أو استرجاعه محلياً.',
    metaDescEn:
      'Permanently black out and strip confidential text, numbers, and metadata from PDF files locally.',
    deepDetailsAr:
      'أداة شطب وإتلاف دائم تزيل النصوص والأرقام الحساسة (مثل الهوية، الحسابات البنكية، أو الأسرار التجارية) وتمنع بقاءها كطبقة نصية قابلة للتحديد أو النسخ خلف التظليل الأسود عبر تسطيح الطبقات وإزالة البيانات المحذوفة فعلياً داخل متصفحك دون تسريب أي نسخة للسحابة.',
    deepDetailsEn:
      'Irreversible visual redaction engine designed to sanitize sensitive records—such as ID numbers, bank details, and confidential clauses—before external sharing. Flattens marked zones and strips underlying text vectors inside your browser so hidden strings can never be selected or recovered.',
    keywordsAr: ['شطب نصوص pdf', 'طمس معلومات سرية pdf', 'اخفاء بيانات pdf نهائيا'],
    keywordsEn: ['redact pdf', 'sanitize pdf', 'permanently hide text in pdf'],
    categoryAr: 'الأمان والتشفير والخصوصية',
    categoryEn: 'Security & Privacy',
    priority: 0.91,
    relatedIds: ['protect', 'detect_modification', 'edit_pdf'],
    stepsAr: [
      { title: 'افتح الملف الحساس', detail: 'ارفع المستند لمعاينة صفحاته بوضوح.' },
      { title: 'ظلّل البيانات السرية', detail: 'حدد المناطق التي يجب إتلافها نهائياً.' },
      { title: 'نفّذ الإتلاف الآمن', detail: 'صدّر ملفاً مطموساً لا يحتوي على البيانات المحذوفة.' },
    ],
    stepsEn: [
      { title: 'Open Sensitive PDF', detail: 'Load your document inside the redaction canvas.' },
      { title: 'Mark Areas to Redact', detail: 'Select sensitive lines, IDs, or boxes cleanly.' },
      { title: 'Burn & Export', detail: 'Generate an irreversible sanitized PDF locally.' },
    ],
    faqsAr: [
      {
        q: 'هل يمكن لشخص آخر إزالة المربع الأسود ورؤية النص الأصلي؟',
        a: 'لا، تقوم أداة الإتلاف الآمن بتثبيت الطمس وإزالة طبقة النص الأصلي حتى لا يمكن نسخها أو كشفها.',
      },
      {
        q: 'ما الفرق بين الرسم الأسود العادي وأداة الشطب والإتلاف؟',
        a: 'وضع مستطيل عادي يغطي النص بصرياً فقط ويترك النص قابلاً للنسخ تحته، بينما أداة الإتلاف تمحو البيانات فعلياً.',
      },
      {
        q: 'هل يمكن اختيار لون الطمس غير الأسود؟',
        a: 'نعم، يمكنك اختيار اللون والشكل المناسبين للمناطق المشطوبة مع نفس قوة المحو الدائم.',
      },
    ],
    faqsEn: [
      {
        q: 'Can someone lift the black redaction box to copy hidden text?',
        a: 'No, redaction permanently flattens and removes the underlying text layer.',
      },
      {
        q: 'How is redaction different from drawing a black shape?',
        a: 'Regular shapes only hide text visually while leaving searchable words underneath; redaction erases the underlying data.',
      },
      {
        q: 'Can I customize the redaction color?',
        a: 'Yes, pick solid black or custom colors while ensuring permanent data erasure.',
      },
    ],
  },
  {
    id: 'detect_modification',
    slug: 'detect-pdf-tampering',
    aliases: ['detect-tampering', 'detect_modification'],
    shortTitleAr: 'كشف التعديلات والتلاعب',
    shortTitleEn: 'Detect Tampering',
    titleAr: 'فحص وكشف التعديل والتزوير في ملفات PDF – MusnadPDF',
    titleEn: 'Inspect PDF Metadata & Detect Tampering – MusnadPDF',
    metaDescAr:
      'افحص البنية الخفية لملف PDF واكشف تواريخ الإنشاء والتعديل والبرامج المعدّلة والتحديثات التراكمية محلياً.',
    metaDescEn:
      'Analyze internal PDF metadata, producer software, incremental revisions, and timestamps locally.',
    deepDetailsAr:
      'أداة تحليل وفحص لبنية المستندات تكشف البيانات الوصفية المخفية، وتواريخ الإنشاء وآخر تعديل، واسم البرنامج المنشئ والمعدِّل (Creator/Producer)، وبصمات التحديثات التراكمية المتعددة داخل بنية ملف الـ PDF؛ لمساعدتك على تقييم أصالة الفواتير والشهادات والعقود محلياً.',
    deepDetailsEn:
      'Document forensics utility inspecting hidden PDF metadata dictionaries, creation versus modification timestamp gaps, producer software signatures, and multi-stage incremental XREF revisions. Helps teams verify whether contracts, invoices, or certificates were re-saved or altered after issue.',
    keywordsAr: ['كشف تعديل pdf', 'فحص تزوير pdf', 'تحليل بيانات pdf الوصفية'],
    keywordsEn: ['detect pdf tampering', 'pdf forensics', 'check pdf metadata'],
    categoryAr: 'الأمان والتشفير والخصوصية',
    categoryEn: 'Security & Privacy',
    priority: 0.88,
    relatedIds: ['compare_pdf', 'repair', 'protect'],
    stepsAr: [
      { title: 'ارفع ملف PDF للفحص', detail: 'تُقرأ البنية والبيانات الوصفية فوراً على جهازك.' },
      { title: 'راجع التقرير الجنائي', detail: 'تعرّف على البرنامج المنشئ، التواريخ، ومؤشرات إعادة التصدير.' },
      { title: 'تحقق من الملاحظات', detail: 'استعرض تنبيهات تطابق التواريخ وتاريخ التعديلات.' },
    ],
    stepsEn: [
      { title: 'Select PDF to Inspect', detail: 'Load the document inside your browser.' },
      { title: 'Review Forensic Report', detail: 'Inspect creation/modification dates and producer tools.' },
      { title: 'Assess Anomalies', detail: 'Review indicators of incremental edits or re-saving.' },
    ],
    faqsAr: [
      {
        q: 'هل يُرسل الملف لأي جهة أثناء الفحص؟',
        a: 'لا، يتم فحص البنية والبايتات بالكامل محلياً داخل جهازك دون رفع الملف.',
      },
      {
        q: 'ما الذي يكشفه تقرير فحص تعديلات PDF؟',
        a: 'يعرض الفارق الزمني بين الإنشاء والتعديل، والبرامج الوسيطة المستخدمة، وعدد التحديثات التراكمية داخل الملف.',
      },
      {
        q: 'هل يكفي هذا التقرير وحده كدليل قانوني؟',
        a: 'يقدم التقرير مؤشرات تقنية دقيقة للمراجعة، وللاستخدام القضائي الرسمي يُستحسن إرفاقه بالمقارنة مع النسخة الأصلية.',
      },
    ],
    faqsEn: [
      {
        q: 'Is the document uploaded during forensic analysis?',
        a: 'No, all metadata and structural checks execute offline on your device.',
      },
      {
        q: 'What clues does the audit report reveal?',
        a: 'It exposes timestamp discrepancies, PDF producer/creator applications, and incremental revision history.',
      },
      {
        q: 'Can I pair this with document comparison?',
        a: 'Yes, combine Detect Tampering with Compare PDF to spot exact visual or textual edits against an original.',
      },
    ],
  },
  {
    id: 'resize_pdf',
    slug: 'resize-pdf',
    aliases: ['resize-margins', 'resize_pdf'],
    shortTitleAr: 'تغيير المقاس والهوامش',
    shortTitleEn: 'Resize PDF',
    titleAr: 'تغيير مقاس صفحات PDF إلى A4 والهوامش – MusnadPDF',
    titleEn: 'Resize PDF Page Size (A4, Letter) & Margins – MusnadPDF',
    metaDescAr:
      'حوّل مقاس صفحات PDF إلى A4 أو A3 أو Letter واضبط الهوامش الداخلية لتناسب الطباعة والتجليد بدقة.',
    metaDescEn:
      'Standardize PDF pages to A4, A3, or Letter dimensions and add clean printing margins locally.',
    deepDetailsAr:
      'تتيح لك توحيد مقاسات الصفحات المختلفة في ملف واحد (مثل تحويل ملفات الشاشات العريضة إلى A4 أو A3 أو Letter) مع إضافة هوامش بيضاء مريحة للطباعة أو التجليد أو إضافة الملاحظات، مع تحجيم المحتوى بنسب هندسية متوازنة دون قص أطراف النصوص.',
    deepDetailsEn:
      'Standardize mixed or oversized PDF pages into uniform A4, A3, Letter, or Legal paper sizes while optionally adding clean white binding or printing margins. Content scales proportionally inside the new page box locally in your browser without clipping text edges.',
    keywordsAr: ['تغيير حجم صفحة pdf', 'تحويل pdf الى a4', 'تعديل هوامش pdf'],
    keywordsEn: ['resize pdf', 'pdf to a4', 'adjust pdf margins'],
    categoryAr: 'تنظيم وتعديل الصفحات',
    categoryEn: 'Organize & Pages',
    priority: 0.88,
    relatedIds: ['rotate_pdf', 'compress', 'split'],
    stepsAr: [
      { title: 'ارفع ملف PDF', detail: 'اعرض أبعاد الصفحات الحالية.' },
      { title: 'اختر المقاس والهوامش', detail: 'حدد المقاس القياسي مثل A4 واضبط الهامش المطلوب.' },
      { title: 'صدّر الملف المنسق', detail: 'احفظ النسخة الموحدة المقاس فوراً.' },
    ],
    stepsEn: [
      { title: 'Open PDF', detail: 'Check current page dimensions and aspect ratio.' },
      { title: 'Choose Target Size & Margins', detail: 'Pick A4, Letter, or custom padding margins.' },
      { title: 'Export Resized PDF', detail: 'Save your standardized document locally.' },
    ],
    faqsAr: [
      {
        q: 'هل يؤدي تغيير المقاس إلى قص أطراف النص؟',
        a: 'لا، يتم تحجيم المحتوى نسبياً ليتوسط الصفحة الجديدة مع الحفاظ على كل التفاصيل.',
      },
      {
        q: 'هل أستطيع توحيد مقاسات صفحات مختلفة في ملف واحد إلى A4؟',
        a: 'نعم، تتوحد جميع الصفحات على مقاس A4 المطلوب لتطبع بسلاسة دون اختلاف الأحجام.',
      },
      {
        q: 'هل يمكن إضافة هامش أبيض للتعليقات أو التخريم؟',
        a: 'نعم، خيارات الهوامش المخصصة تمنحك مساحة نظيفة حول المحتوى للتجليد أو الملاحظات.',
      },
    ],
    faqsEn: [
      {
        q: 'Will resizing crop out text on the edges?',
        a: 'No, content scales proportionally inside the new page box.',
      },
      {
        q: 'Can I unify a PDF with mismatched page sizes into A4?',
        a: 'Yes, every page is standardized to A4 or Letter for clean double-sided printing.',
      },
      {
        q: 'Can I add extra margin padding for binding or notes?',
        a: 'Yes, margin controls create crisp whitespace around your existing page content.',
      },
    ],
  },
  {
    id: 'rotate_pdf',
    slug: 'rotate-pdf',
    aliases: ['rotate_pdf'],
    shortTitleAr: 'تدوير صفحات PDF',
    shortTitleEn: 'Rotate PDF',
    titleAr: 'تدوير صفحات PDF المقلوبة 90 أو 180 درجة – MusnadPDF',
    titleEn: 'Rotate PDF Pages (90°, 180°, 270°) Locally – MusnadPDF',
    metaDescAr:
      'صحح اتجاه صفحات PDF المقلوبة أو المائلة بتدوير صفحة محددة أو جميع الصفحات وحفظها نهائياً محلياً.',
    metaDescEn:
      'Fix sideways or upside-down PDF pages permanently with quick 90°, 180°, or 270° rotation.',
    deepDetailsAr:
      'تدوير سريع ودقيق لصفحات منفردة أو كامل مستند الـ PDF بزاوية 90° أو 180° أو 270° أو زوايا مخصصة، مع معاينة مرئية فورية لمصغرات الصفحات لتصحيح الجداول الأفقية والوثائق الممسوحة بشكل مقلوب قبل التصدير النهائي محلياً داخل متصفحك.',
    deepDetailsEn:
      'Instant lossless rotation for individual PDF pages or entire documents at 90°, 180°, 270°, or custom angles. Designed to fix upside-down scans or landscape spreadsheets inside multi-page reports, saving permanent orientation metadata directly inside your browser.',
    keywordsAr: ['تدوير صفحات pdf', 'قلب صفحة pdf', 'تعديل اتجاه pdf'],
    keywordsEn: ['rotate pdf', 'rotate pdf pages', 'fix sideways pdf'],
    categoryAr: 'تنظيم وتعديل الصفحات',
    categoryEn: 'Organize & Pages',
    priority: 0.93,
    relatedIds: ['reorder', 'resize_pdf', 'remove_pages'],
    stepsAr: [
      { title: 'افتح ملف PDF', detail: 'شاهد جميع الصفحات واتجاه كل صفحة.' },
      { title: 'دوّر الصفحات المطلوبة', detail: 'لف كل صفحة يميناً أو يساراً أو دفعة واحدة.' },
      { title: 'احفظ الاتجاه الصحيح', detail: 'نزّل الملف بالاتجاه النهائي المحفوظ.' },
    ],
    stepsEn: [
      { title: 'Load PDF', detail: 'View thumbnails of all pages clearly.' },
      { title: 'Rotate Pages', detail: 'Turn individual pages or all pages at once.' },
      { title: 'Save Output', detail: 'Download your permanently rotated PDF locally.' },
    ],
    faqsAr: [
      {
        q: 'هل يبقى التدوير محفوظاً عند فتح الملف في برامج أخرى؟',
        a: 'نعم، يتم تعديل خاصية اتجاه الصفحة داخل ملف الـ PDF نفسه ليفتح دائماً بالاتجاه السليم.',
      },
      {
        q: 'هل يمكنني تدوير صفحة واحدة فقط دون باقي الصفحات؟',
        a: 'نعم، يمكنك ضبط دوران كل صفحة على حدة أو تطبيق التدوير على المستند كله.',
      },
      {
        q: 'هل يؤثر التدوير على جودة النصوص والصور؟',
        a: 'لا، يتم تحديث اتجاه الصفحة من غير إعادة ضغط فلا تتأثر الدقة مطلقاً.',
      },
    ],
    faqsEn: [
      {
        q: 'Is the rotation saved permanently?',
        a: 'Yes, the exported PDF preserves the new orientation across every desktop and mobile viewer.',
      },
      {
        q: 'Can I rotate just one page instead of the whole PDF?',
        a: 'Yes, apply rotation selectively per page or uniformly across all pages.',
      },
      {
        q: 'Does rotation cause any quality loss?',
        a: 'No, page rotation updates orientation cleanly without re-compressing graphics or text.',
      },
    ],
  },
  {
    id: 'compare_pdf',
    slug: 'compare-pdf',
    aliases: ['compare_pdf'],
    shortTitleAr: 'مقارنة ملفين PDF',
    shortTitleEn: 'Compare PDF',
    titleAr: 'مقارنة نسختين من PDF وكشف الاختلافات – MusnadPDF',
    titleEn: 'Compare Two PDF Files Side-by-Side – MusnadPDF',
    metaDescAr:
      'قارن بين مسودتين أو نسختين من ملف PDF واكشف الفروقات النصية والتعديلات البصرية محلياً بدقة.',
    metaDescEn:
      'Compare two PDF versions side-by-side to highlight inserted, deleted, or modified content locally.',
    deepDetailsAr:
      'أداة مقارنة متقدمة مصممة للمراجعة القانونية والأكاديمية والإدارية لاكتشاف أي تعديل طفيف أو إضافة أو حذف بين المسودة الأصلية والنسخة المعدلة من العقود والتقارير، عبر عرض متجاور وإبراز الاختلافات النصية والبصرية محلياً على جهازك دون كشف العقود لأي طرف ثالث.',
    deepDetailsEn:
      'Dual-engine visual and textual PDF comparison utility built for legal, academic, and finance reviews. Spot subtle wording revisions, inserted clauses, deleted figures, or layout shifts side-by-side completely inside your browser so confidential contract drafts stay private.',
    keywordsAr: ['مقارنة ملفين pdf', 'كشف الفروق بين ملفين pdf', 'مقارنة العقود pdf'],
    keywordsEn: ['compare pdf', 'diff pdf files', 'compare two pdfs'],
    categoryAr: 'التحليل والمقارنة والترجمة',
    categoryEn: 'Analysis & Translation',
    priority: 0.9,
    relatedIds: ['detect_modification', 'translate_pdf', 'edit_pdf'],
    stepsAr: [
      { title: 'ارفع النسختين للمقارنة', detail: 'اختر الملف الأول (الأصلي) والملف الثاني (المعدّل).' },
      { title: 'شغّل المقارنة الفورية', detail: 'تُستعرض الفروقات النصية والبصرية بوضوح.' },
      { title: 'افحص التغييرات', detail: 'تصفح الصفحات المتغيرة واكتشف الإضافات والحذف.' },
    ],
    stepsEn: [
      { title: 'Select Two PDFs', detail: 'Upload both the original and revised PDF versions.' },
      { title: 'Compare Pages', detail: 'Inspect textual and visual differences side-by-side.' },
      { title: 'Review Highlights', detail: 'Spot additions, removals, and layout edits fast.' },
    ],
    faqsAr: [
      {
        q: 'هل تدعم المقارنة النصوص العربية والإنجليزية؟',
        a: 'نعم، تكتشف الأداة الفروقات في كلا اللغتين مع إبراز الكلمات المعدلة والمضافة.',
      },
      {
        q: 'هل تكشف الأداة التغييرات في الأرقام أو الصور؟',
        a: 'نعم، تدمج بين مقارنة النصوص والمقارنة البصرية للصفحات لكشف تعديلات الأرقام والأختام.',
      },
      {
        q: 'هل تبقى العقود والوثائق التي أقارنها داخل جهازي فقط؟',
        a: 'بالتأكيد، تتم عملية المقارنة بالكامل داخل المتصفح دون رفع أي وثيقة للخارج.',
      },
    ],
    faqsEn: [
      {
        q: 'Can I compare Arabic and English PDFs?',
        a: 'Yes, differences in both Arabic and Latin scripts are highlighted clearly.',
      },
      {
        q: 'Does it detect changes in figures and stamps too?',
        a: 'Yes, pairing text diffing with visual page comparison reveals modified numbers and visual marks.',
      },
      {
        q: 'Are confidential contracts ever uploaded during comparison?',
        a: 'Never. Both PDF files are analyzed strictly inside local browser memory.',
      },
    ],
  },
  {
    id: 'protect_content',
    slug: 'protect-pdf-content',
    aliases: ['content-protection', 'protect_content'],
    shortTitleAr: 'حماية المحتوى والنسخ',
    shortTitleEn: 'Content Protection',
    titleAr: 'منع نسخ النصوص وحماية محتوى ملفات PDF – MusnadPDF',
    titleEn: 'Prevent Text Copying & Protect PDF Content – MusnadPDF',
    metaDescAr:
      'احمِ كتبك ومذكراتك الرقمية بتحويل المحتوى إلى طبقة محمية تمنع تحديد النصوص ونسخها بسهولة محلياً.',
    metaDescEn:
      'Shield eBooks, courses, and reports against effortless text scraping and unauthorized copying locally.',
    deepDetailsAr:
      'تُطبق هذه الأداة حماية بصرية متقدمة تحول الصفحات أو الكائنات إلى طبقات مسطحة يصعب تحديد نصوصها أو نسخها تلقائياً مع الحفاظ على وضوح القراءة للطلاب والمشتركين. مثالية لحماية المذكرات التعليمية والكتب الرقمية والعروض الاحترافية قبل توزيعها، كل ذلك محلياً داخل المتصفح.',
    deepDetailsEn:
      'Applies visual raster flattening and anti-copy protection so readers view crisp pages on any screen while blocking effortless text selection and automated scraping. Ideal for digital courses, paid ebooks, and proprietary research briefings processed locally inside your browser.',
    keywordsAr: ['منع نسخ pdf', 'حماية محتوى pdf', 'منع تحديد النص في pdf'],
    keywordsEn: ['prevent copying pdf', 'protect pdf content', 'anti copy pdf'],
    categoryAr: 'الأمان والتشفير والخصوصية',
    categoryEn: 'Security & Privacy',
    priority: 0.89,
    relatedIds: ['protect', 'watermark', 'destruct'],
    stepsAr: [
      { title: 'اختر ملف PDF', detail: 'افتح الكتاب أو المذكرة المطلوب حمايتها.' },
      { title: 'فعّل خيارات الحماية', detail: 'اختر مستوى التسطيح ومنع النسخ المناسب.' },
      { title: 'احفظ الملف المحمي', detail: 'نزّل النسخة المحمية ضد النسخ المباشر.' },
    ],
    stepsEn: [
      { title: 'Load PDF', detail: 'Open the document you want to protect.' },
      { title: 'Configure Protection', detail: 'Pick anti-copy flattening options and quality settings.' },
      { title: 'Download Protected PDF', detail: 'Export your copy-protected file locally.' },
    ],
    faqsAr: [
      {
        q: 'هل سيبقى الملف قابلاً للقراءة في الهاتف والحاسوب؟',
        a: 'نعم، يفتح الملف بشكل طبيعي تماماً لكن دون إمكانية تحديد النصوص ونسخها مباشرة.',
      },
      {
        q: 'هل تحفظ الأداة وضوح الخطوط العربية بعد الحماية؟',
        a: 'نعم، تُصيَّر الصفحات بدقة واضحة تضمن راحة القراءة على مختلف الشاشات.',
      },
      {
        q: 'هل يمكن الجمع بين منع النسخ والعلامة المائية؟',
        a: 'نعم، يمكنك إضافة علامة مائية أولاً ثم تمرير الملف عبر حماية المحتوى لطبقة حماية مضاعفة.',
      },
    ],
    faqsEn: [
      {
        q: 'Will protected files still open on phones and desktops?',
        a: 'Yes, pages render cleanly in any standard PDF viewer while blocking direct text selection.',
      },
      {
        q: 'Do Arabic letters remain sharp after flattening?',
        a: 'Yes, high-DPI rendering preserves smooth Arabic script clarity for comfortable reading.',
      },
      {
        q: 'Can I combine Watermark PDF and Content Protection?',
        a: 'Yes, apply a custom watermark first and then flatten pages with Content Protection.',
      },
    ],
  },
  {
    id: 'paper_to_pdf',
    slug: 'scan-to-pdf',
    aliases: ['scan-paper-to-pdf', 'paper_to_pdf'],
    shortTitleAr: 'مسح الأوراق إلى PDF',
    shortTitleEn: 'Scan Paper to PDF',
    titleAr: 'مسح المستندات الورقية بالكاميرا وتحويلها إلى PDF – MusnadPDF',
    titleEn: 'Scan Paper Documents to PDF via Camera – MusnadPDF',
    metaDescAr:
      'صوّر الأوراق والفواتير والوثائق بكاميرا هاتفك مع قص الحواف تلقائياً وتحسين وضوح النصوص وتصديرها كـ PDF.',
    metaDescEn:
      'Use your device camera as a smart document scanner with auto edge cropping and high-contrast PDF export.',
    deepDetailsAr:
      'تحوّل كاميرا هاتفك أو حاسوبك أو صور الأوراق الملتقطة مسبقاً إلى مستندات PDF رقمية واضحة، مع تصحيح المنظور وقص الحواف وفلاتر إزالة الظلال وتحسين تباين الحبر على الورق الأبيض لتبدو الفواتير والوثائق كمسح مكتبي احترافي دون مغادرة أي صورة لجهازك.',
    deepDetailsEn:
      'In-browser camera document scanner featuring perspective correction, edge cropping, shadow removal, and crisp high-contrast filters to make captured receipts, IDs, and printed forms look cleanly scanned. Compiles multi-page scans into one PDF locally with zero photo uploads.',
    keywordsAr: ['سكانر pdf', 'مسح الاوراق بالكاميرا', 'تصوير المستندات وتحويلها pdf'],
    keywordsEn: ['scan paper to pdf', 'camera document scanner', 'mobile pdf scanner'],
    categoryAr: 'التحويل والمسح الضوئي',
    categoryEn: 'Conversion & Scanning',
    priority: 0.94,
    relatedIds: ['image_to_pdf', 'compress', 'edit_pdf'],
    stepsAr: [
      { title: 'افتح الكاميرا أو ارفع صورة الورقة', detail: 'اسمح بالوصول للكاميرا أو اختر صوراً مصورة مسبقاً.' },
      { title: 'اضبط القص والفلتر', detail: 'قص حواف الورقة وحسّن تباين الكتابة لتبدو كمسح مكتبي.' },
      { title: 'صدّر المستند PDF', detail: 'اجمع الأوراق الممسوحة في ملف PDF واحد.' },
    ],
    stepsEn: [
      { title: 'Capture or Load Photo', detail: 'Snap a paper document or pick an existing photo.' },
      { title: 'Crop & Enhance', detail: 'Trim edges and apply crisp document contrast filters.' },
      { title: 'Export PDF', detail: 'Compile scanned pages into one clean PDF locally.' },
    ],
    faqsAr: [
      {
        q: 'هل تخرج صور الكاميرا إلى خوادم خارجية؟',
        a: 'لا، تبقى الصور ومعالجة التحسين والقص محلياً 100% داخل متصفحك.',
      },
      {
        q: 'هل يمكنني دمج عدة صفحات ورقية في ملف PDF واحد؟',
        a: 'نعم، صوّر أو أضف أكثر من صفحة متتالية ثم صدّرها جميعاً في مستند واحد مرتب.',
      },
      {
        q: 'هل تعمل الأداة مع الصور الملتقطة مسبقاً من المعرض؟',
        a: 'نعم، يمكنك اختيار صور أوراق جاهزة من الاستوديو لتصحيح زواياها وتحويلها لـ PDF.',
      },
    ],
    faqsEn: [
      {
        q: 'Are scanned camera images uploaded anywhere?',
        a: 'Never. Cropping, filters, and PDF creation run locally on your device.',
      },
      {
        q: 'Can I scan multiple pages into one single PDF?',
        a: 'Yes, capture or import multiple paper sheets sequentially and export them together.',
      },
      {
        q: 'Does it support importing gallery photos taken earlier?',
        a: 'Yes, upload existing paper photos from storage, refine perspective, and convert to PDF.',
      },
    ],
  },
];

// Combine in canonical display order
TOOLS_SEO_CATALOG.push(...REMAINING_TOOLS_SEO);

export const INFO_PAGES_SEO: Record<InfoPageId, InfoPageSeoItem> = {
  about: {
    id: 'about',
    slug: 'about',
    aliases: ['about-us', 'who-we-are', 'من-نحن'],
    shortTitleAr: 'من نحن',
    shortTitleEn: 'About Us',
    titleAr: 'من نحن – منصة MusnadPDF التابعة لاستوديو Hudlamic Studio',
    titleEn: 'About Us – MusnadPDF by Hudlamic Studio & Our Privacy Mission',
    metaDescAr:
      'تعرّف على MusnadPDF التابعة لاستوديو Hudlamic Studio: منظومة من 27 أداة لمعالجة ملفات PDF داخل متصفحك بخصوصية تامة دون رفع الملفات (باستثناء الترجمة عبر Gemini 4 Flash).',
    metaDescEn:
      'Learn about MusnadPDF, developed by Hudlamic Studio: 27 fast PDF tools running locally inside your browser with full privacy (except AI translation powered by Gemini 4 Flash).',
    keywordsAr: ['من نحن musnadpdf', 'Hudlamic Studio', 'عن مسند pdf', 'تطبيق pdf امن محلي'],
    keywordsEn: ['about musnadpdf', 'Hudlamic Studio', 'privacy first pdf tools'],
    priority: 0.85,
  },
  contact: {
    id: 'contact',
    slug: 'contact',
    aliases: ['contact-us', 'support', 'تواصل-معنا'],
    shortTitleAr: 'تواصل معنا',
    shortTitleEn: 'Contact Us',
    titleAr: 'تواصل معنا والدعم الفني – MusnadPDF | Hudlamic Studio',
    titleEn: 'Contact Us – Support & Inquiries – MusnadPDF by Hudlamic Studio',
    metaDescAr:
      'تواصل مع فريق MusnadPDF واستوديو Hudlamic Studio عبر البريد الرسمي hudlamic.studio@gmail.com لإرسال ملاحظاتك، الدعم الفني، أو اقتراح أدوات جديدة.',
    metaDescEn:
      'Contact the MusnadPDF & Hudlamic Studio team at hudlamic.studio@gmail.com for bug reports, technical support, or feature suggestions.',
    keywordsAr: ['تواصل مع musnadpdf', 'hudlamic.studio@gmail.com', 'الدعم الفني Hudlamic Studio'],
    keywordsEn: ['contact musnadpdf', 'hudlamic.studio@gmail.com', 'Hudlamic Studio support'],
    priority: 0.8,
  },
  privacy: {
    id: 'privacy',
    slug: 'privacy-policy',
    aliases: ['privacy', 'سياسة-الخصوصية'],
    shortTitleAr: 'سياسة الخصوصية',
    shortTitleEn: 'Privacy Policy',
    titleAr: 'سياسة الخصوصية وحماية البيانات – MusnadPDF | Hudlamic Studio',
    titleEn: 'Privacy Policy & Data Protection – MusnadPDF by Hudlamic Studio',
    metaDescAr:
      'سياسة الخصوصية لمنصة MusnadPDF التابعة لـ Hudlamic Studio: 26 أداة تعمل محلياً 100% داخل المتصفح ودون إنترنت، بينما تحتاج أداة الترجمة لإنترنت لإرسال النصوص المستخرجة فقط عبر HTTPS لنموذج Gemini 4 Flash.',
    metaDescEn:
      'Privacy policy for MusnadPDF by Hudlamic Studio: 26 core PDF tools run 100% locally offline in-browser; only AI Translation needs internet and sends extracted text snippets over HTTPS to Gemini 4 Flash.',
    keywordsAr: ['سياسة الخصوصية musnadpdf', 'خصوصية مسند pdf', 'Hudlamic Studio privacy'],
    keywordsEn: ['musnadpdf privacy policy', 'Hudlamic Studio privacy', 'local pdf processing security'],
    priority: 0.85,
  },
};

export const SYSTEM_VIEWS_CATALOG = [
  {
    id: 'settings',
    slug: 'settings',
    shortTitleAr: 'الإعدادات',
    shortTitleEn: 'Settings',
    titleAr: 'إعدادات MusnadPDF والخصوصية والمظهر واللغات',
    titleEn: 'MusnadPDF Settings & Preferences',
    metaDescAr: 'تحكم في تفضيلات اللغة والمظهر الداكن والفاتح، وإدارة ذاكرة التخزين المؤقت وحفظ الملفات بخصوصية تامة.',
    metaDescEn: 'Customize language, dark/light themes, memory tiers, and offline auto-save preferences.',
    deepDetailsAr: 'لوحة تحكم تتيح ضبط لغة الواجهة والمظهر وإدارة سعة التخزين المحلي.',
    deepDetailsEn: 'Control interface language, theme aesthetics, memory tier allocation, and local storage settings.',
    path: '?page=settings',
    priority: 0.7,
  },
  {
    id: 'vault',
    slug: 'vault',
    shortTitleAr: 'خزنة الملفات',
    shortTitleEn: 'Saved Files Vault',
    titleAr: 'خزنة ملفات PDF المحفوظة محلياً',
    titleEn: 'Local PDF Vault',
    metaDescAr: 'تصفح وأدر ملفاتك التي قمت بمعالجتها أو حفظها محلياً على جهازك فقط دون وصول أي جهة خارجية.',
    metaDescEn: 'Access and manage your processed PDF documents stored securely on your local device.',
    deepDetailsAr: 'خزنة تخزين محلية داخل المتصفح تعتمد على IndexedDB لحفظ المستندات المعالجة دون إنترنت.',
    deepDetailsEn: 'Client-side IndexedDB vault for offline persistence of your processed documents.',
    path: '?page=vault',
    priority: 0.7,
  },
];

export const FAQS_CATALOG = [
  {
    questionAr: 'ما هو تطبيق MusnadPDF ومن يطوره؟',
    questionEn: 'What is MusnadPDF and who builds it?',
    answerAr:
      'MusnadPDF هو منصة ويب وتطبيق تقدمي (PWA) تابعة لاستوديو Hudlamic Studio تضم 27 أداة متخصصة لمعالجة، تعديل، دمج، تقسيم، ضغط، توقيع، تشفير، وترجمة ملفات PDF بسرعة وخصوصية عالية.',
    answerEn:
      'MusnadPDF is a privacy-first web app and PWA developed by Hudlamic Studio offering 27 tools to merge, split, compress, edit, sign, encrypt, and translate PDF documents.',
  },
  {
    questionAr: 'هل تتم معالجة ملفاتي داخل المتصفح أم يتم رفعها إلى الخادم؟ وما الذي ترسله أداة الترجمة؟',
    questionEn: 'Are my files processed locally, and what does AI Translation send over the internet?',
    answerAr:
      'تعمل جميع الأدوات الأساسية الـ 26 (الدمج، التقسيم، الضغط، التعديل، التوقيع، الترقيم، القفل، فك القفل، التحويل، الإصلاح، والمقارنة) محلياً 100% داخل متصفح جهازك دون رفع أي ملف لأي خادم. الاستثناء الوحيد هو أداة ترجمة PDF التي تتطلب اتصالاً بالإنترنت وتُرسل فقط النصوص المستخرجة عبر HTTPS مشفر إلى نموذج Gemini 4 Flash (دون رفع ملف PDF الأصلي أو الصور أو التواقيع) ثم تعيد النص لبناء الملف محلياً دون تخزين.',
    answerEn:
      'All 26 core tools (Merge, Split, Compress, Edit, Sign, Numbering, Protect, Unlock, Convert, Repair, and Compare) run 100% locally inside your browser without uploading files. The sole exception is AI PDF Translation, which requires internet and sends only extracted plain text over encrypted HTTPS to Gemini 4 Flash (never your raw PDF binary, images, or signatures), assembling your translated PDF locally without storage.',
  },
  {
    questionAr: 'ما هو نموذج الذكاء الاصطناعي المستخدم في ترجمة PDF؟',
    questionEn: 'Which AI model powers PDF translation in MusnadPDF?',
    answerAr:
      'تعتمد أداة ترجمة PDF على نموذج Gemini 4 Flash (gemini-4-hydrogen) لتقديم ترجمة سياقية طبيعية غير حرفية مع الحفاظ التام على الأرقام والتواريخ والمصطلحات.',
    answerEn:
      'MusnadPDF uses Gemini 4 Flash (gemini-4-hydrogen) to provide natural idiomatic translation while preserving numbers, dates, and technical terminology.',
  },
  {
    questionAr: 'كيف أتواصل مع فريق MusnadPDF أو Hudlamic Studio؟',
    questionEn: 'How can I contact the MusnadPDF / Hudlamic Studio team?',
    answerAr:
      'يمكنك التواصل معنا مباشرة للدعم الفني أو الاقتراحات عبر البريد الرسمي hudlamic.studio@gmail.com أو عبر صفحة تواصل معنا.',
    answerEn:
      'You can reach the Hudlamic Studio support team directly at hudlamic.studio@gmail.com or via the Contact Us page.',
  },
  {
    questionAr: 'هل MusnadPDF مجاني وهل يعمل بدون إنترنت؟',
    questionEn: 'Is MusnadPDF free and available offline?',
    answerAr:
      'نعم، جميع الأدوات مجانية بالكامل دون إعلانات أو علامات مائية، وتعمل الأدوات المحلية الـ 26 بدون إنترنت عند تثبيت التطبيق كـ PWA، بينما تتطلب أداة الترجمة بالذكاء الاصطناعي اتصالاً بالإنترنت.',
    answerEn:
      'Yes, all 27 tools are free with zero watermarks and all 26 core local tools run offline after installing the PWA, while AI Translation requires an active internet connection.',
  },
  {
    questionAr: 'هل يدعم محرر MusnadPDF الكتابة باللغة العربية والخطوط المتصلة دون تقطع؟',
    questionEn: 'Does MusnadPDF properly support right-to-left Arabic typing and connected fonts?',
    answerAr:
      'نعم، يدعم محرر ومنشئ PDF تشكيل وربط الحروف العربية والاتجاه من اليمين إلى اليسار (RTL) مع أكثر من 20 خطاً عربياً وعالمياً، وتصدر جميع الملفات نظيفة تماماً دون أي علامة مائية.',
    answerEn:
      'Yes. Both Edit PDF and Create PDF feature Arabic letter shaping, right-to-left layout handling, and over 20 curated Arabic and Latin fonts, exporting clean PDFs with zero watermarks.',
  },
  {
    questionAr: 'كيف تعمل أداة ضغط PDF وهل تحافظ على وضوح النصوص؟',
    questionEn: 'How does PDF compression work and does it keep text readable?',
    answerAr:
      'تُحسّن أداة ضغط PDF الصور المضمنة وكائنات المستند محلياً على جهازك بثلاثة مستويات: موصى به للموازنة بين الحجم والوضوح، وضغط أقصى لأصغر حجم ممكن، وضغط مخصص. وتختلف نسبة التوفير الفعلية بحسب بنية كل ملف وما يحتويه من صور.',
    answerEn:
      'Compress PDF optimizes embedded images and internal object streams locally across three modes: Recommended balance, Maximum reduction, and Custom slider control. Actual size savings depend on each PDF’s embedded images and structure.',
  },
  {
    questionAr: 'هل يمكنني التوقيع على ملفات PDF وحفظها في المتصفح للرجوع إليها لاحقاً؟',
    questionEn: 'Can I sign PDFs electronically and keep files saved locally for later?',
    answerAr:
      'نعم، يمكنك رسم التوقيع باليد أو كتابته أو رفع ختم شفاف وتطبيقه محلياً، كما يمكنك حفظ الملفات والتواقيع داخل خزنة الملفات المحلية (IndexedDB) على جهازك فقط وحذفها متى شئت.',
    answerEn:
      'Yes, you can draw, type, or upload transparent stamps locally inside your browser and optionally store files in your device-local Document Vault (IndexedDB), with full control to clear them anytime.',
  },
];

export function getToolSeoById(toolId: string): ToolSeoItem | undefined {
  return TOOLS_SEO_CATALOG.find((t) => t.id === toolId);
}

export function getToolBySlugOrId(rawSlugOrId: string): ToolSeoItem | undefined {
  const normalized = decodeURIComponent(rawSlugOrId || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
  if (!normalized) return undefined;
  return TOOLS_SEO_CATALOG.find(
    (t) =>
      t.slug.toLowerCase() === normalized ||
      t.id.toLowerCase() === normalized ||
      (t.aliases && t.aliases.some((a) => a.toLowerCase() === normalized))
  );
}

export function getInfoPageBySlugOrId(rawSlugOrId: string): InfoPageSeoItem | undefined {
  const normalized = decodeURIComponent(rawSlugOrId || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
  if (!normalized) return undefined;
  return Object.values(INFO_PAGES_SEO).find(
    (p) =>
      p.slug.toLowerCase() === normalized ||
      p.id.toLowerCase() === normalized ||
      p.aliases.some((a) => a.toLowerCase() === normalized)
  );
}

export interface ResolvedSeoRoute {
  kind: 'home' | 'tool' | 'info' | 'guides' | 'system';
  tool?: ToolSeoItem;
  infoPage?: InfoPageSeoItem;
  guideArticle?: GuideArticle;
  guideTool?: ToolSeoItem;
  systemView?: (typeof SYSTEM_VIEWS_CATALOG)[number];
  canonicalPath: string;
}

export function resolveSeoRoute(pathname: string, search = '', hash = ''): ResolvedSeoRoute {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  const segments = cleanPath === '/' ? [] : cleanPath.replace(/^\/+/, '').split('/').filter(Boolean);
  const firstSegment = segments[0] || '';
  const secondSegment = segments[1] || '';

  // 1. Guides & Blog routes (/guides, /blog, /guides/<article-slug>, /guides/<tool-slug>)
  if (firstSegment) {
    const firstLower = decodeURIComponent(firstSegment).toLowerCase();
    if (
      firstLower === GUIDES_HUB_SEO.slug ||
      GUIDES_HUB_SEO.aliases.some((a) => a.toLowerCase() === firstLower)
    ) {
      if (secondSegment) {
        const articleMatch = getGuideBySlug(secondSegment);
        if (articleMatch) {
          return {
            kind: 'guides',
            guideArticle: articleMatch,
            canonicalPath: `/${GUIDES_HUB_SEO.slug}/${articleMatch.slug}`,
          };
        }
        const toolGuideMatch = getToolBySlugOrId(secondSegment);
        if (toolGuideMatch) {
          return {
            kind: 'guides',
            guideTool: toolGuideMatch,
            canonicalPath: `/${GUIDES_HUB_SEO.slug}/${toolGuideMatch.slug}`,
          };
        }
      }
      return { kind: 'guides', canonicalPath: `/${GUIDES_HUB_SEO.slug}` };
    }

    // Direct path match for info pages (/about, /contact, /privacy-policy)
    const infoMatch = getInfoPageBySlugOrId(firstSegment);
    if (infoMatch) {
      return { kind: 'info', infoPage: infoMatch, canonicalPath: `/${infoMatch.slug}` };
    }
    const toolMatch = getToolBySlugOrId(firstSegment);
    if (toolMatch) {
      return { kind: 'tool', tool: toolMatch, canonicalPath: `/${toolMatch.slug}` };
    }
  }

  // 2. Query parameters (?tool=merge or ?page=about/privacy/settings/vault/guides)
  try {
    const qs = search.startsWith('?') ? search.slice(1) : search;
    const params = new URLSearchParams(qs);
    const pageParam = params.get('page');
    if (pageParam) {
      const pLower = pageParam.toLowerCase();
      if (pLower === 'guides' || pLower === 'blog') {
        return { kind: 'guides', canonicalPath: `/${GUIDES_HUB_SEO.slug}` };
      }
      const infoFromQuery = getInfoPageBySlugOrId(pageParam);
      if (infoFromQuery) {
        return { kind: 'info', infoPage: infoFromQuery, canonicalPath: `/${infoFromQuery.slug}` };
      }
      const sysView = SYSTEM_VIEWS_CATALOG.find((s) => s.id === pageParam || s.slug === pageParam);
      if (sysView) {
        return { kind: 'system', systemView: sysView, canonicalPath: `/${sysView.path}` };
      }
    }

    const toolParam = params.get('tool');
    if (toolParam) {
      const toolFromQuery = getToolBySlugOrId(toolParam);
      if (toolFromQuery) {
        return { kind: 'tool', tool: toolFromQuery, canonicalPath: `/${toolFromQuery.slug}` };
      }
    }
  } catch {}

  // 3. Hash fallback (#merge, #about, #privacy, #guides)
  if (hash) {
    const cleanHash = hash.replace(/^#\/?(tool=|page=)?/, '');
    if (cleanHash.toLowerCase() === 'guides' || cleanHash.toLowerCase() === 'blog') {
      return { kind: 'guides', canonicalPath: `/${GUIDES_HUB_SEO.slug}` };
    }
    const infoFromHash = getInfoPageBySlugOrId(cleanHash);
    if (infoFromHash) {
      return { kind: 'info', infoPage: infoFromHash, canonicalPath: `/${infoFromHash.slug}` };
    }
    const toolFromHash = getToolBySlugOrId(cleanHash);
    if (toolFromHash) {
      return { kind: 'tool', tool: toolFromHash, canonicalPath: `/${toolFromHash.slug}` };
    }
  }

  return { kind: 'home', canonicalPath: '/' };
}

function buildOrgNode(baseUrl: string) {
  return {
    '@type': 'Organization',
    '@id': `${baseUrl}/#organization`,
    name: MUSNAD_APP_INFO.parentStudio,
    alternateName: ['Hudlamic Studio', 'MusnadPDF', 'مسند PDF'],
    url: `${baseUrl}/about`,
    email: MUSNAD_APP_INFO.contactEmail,
    sameAs: [
      MUSNAD_APP_INFO.socialLinks.x,
      MUSNAD_APP_INFO.socialLinks.youtube,
      MUSNAD_APP_INFO.socialLinks.instagram,
    ],
    logo: {
      '@type': 'ImageObject',
      url: `${baseUrl}/icon-512.png`,
      width: 512,
      height: 512,
    },
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: MUSNAD_APP_INFO.contactEmail,
      availableLanguage: ALL_26_LANGUAGE_CODES.map((c) => LANG_SEO_PACKS[c].englishName),
    },
  };
}

const ALL_BCP47_LANGUAGES = ALL_26_LANGUAGE_CODES.map((c) => LANG_SEO_PACKS[c].bcp47);

function buildWebSiteNode(baseUrl: string, includeParts = false) {
  const siteNode: Record<string, any> = {
    '@type': 'WebSite',
    '@id': `${baseUrl}/#website`,
    name: MUSNAD_APP_INFO.name,
    alternateName: ['مسند PDF', 'Musnad PDF Suite'],
    url: `${baseUrl}/`,
    inLanguage: ALL_BCP47_LANGUAGES,
    datePublished: SITE_DATE_PUBLISHED,
    dateModified: SITE_LAST_UPDATED,
    publisher: { '@id': `${baseUrl}/#organization` },
  };
  if (includeParts) {
    siteNode.hasPart = [
      ...TOOLS_SEO_CATALOG.map((tool) => ({
        '@type': 'WebPage',
        name: tool.titleAr,
        description: tool.metaDescAr,
        url: `${baseUrl}/${tool.slug}`,
      })),
      {
        '@type': 'CollectionPage',
        name: GUIDES_HUB_SEO.titleAr,
        description: GUIDES_HUB_SEO.metaDescAr,
        url: `${baseUrl}/${GUIDES_HUB_SEO.slug}`,
      },
      ...GUIDES_ARTICLES.map((article) => ({
        '@type': 'TechArticle',
        headline: article.titleAr,
        description: article.metaDescAr,
        url: `${baseUrl}/${GUIDES_HUB_SEO.slug}/${article.slug}`,
        datePublished: article.datePublished,
        dateModified: article.dateModified,
      })),
      ...Object.values(INFO_PAGES_SEO).map((page) => ({
        '@type': 'WebPage',
        name: page.titleAr,
        description: page.metaDescAr,
        url: `${baseUrl}/${page.slug}`,
      })),
    ];
  }
  return siteNode;
}

export interface LocalizedToolContent {
  shortTitle: string;
  title: string;
  description: string;
  deepDetails: string;
  privacyNotice: string;
  category: string;
  steps: ToolStepItem[];
  faqs: ToolFaqItem[];
  keywords: string[];
}

export function getLocalizedToolContent(tool: ToolSeoItem, lang: Language = 'ar'): LocalizedToolContent {
  if (lang === 'ar') {
    return {
      shortTitle: tool.shortTitleAr,
      title: tool.titleAr,
      description: tool.metaDescAr,
      deepDetails: tool.deepDetailsAr,
      privacyNotice:
        tool.id === 'translate_pdf'
          ? LANG_SEO_PACKS.ar.translatePrivacyNotice
          : LANG_SEO_PACKS.ar.localPrivacyNotice,
      category: tool.categoryAr,
      steps: tool.stepsAr,
      faqs: tool.faqsAr,
      keywords: tool.keywordsAr,
    };
  }
  if (lang === 'en') {
    return {
      shortTitle: tool.shortTitleEn,
      title: tool.titleEn,
      description: tool.metaDescEn,
      deepDetails: tool.deepDetailsEn,
      privacyNotice:
        tool.id === 'translate_pdf'
          ? LANG_SEO_PACKS.en.translatePrivacyNotice
          : LANG_SEO_PACKS.en.localPrivacyNotice,
      category: tool.categoryEn,
      steps: tool.stepsEn,
      faqs: tool.faqsEn,
      keywords: tool.keywordsEn,
    };
  }

  const pack = LANG_SEO_PACKS[lang] || LANG_SEO_PACKS.en;
  const appT = APP_TRANSLATIONS[lang] || APP_TRANSLATIONS.en;
  const keys = TOOL_ID_TO_APP_TRANS_KEYS[tool.id];
  const shortTitle = (keys && appT[keys.titleKey]) || tool.shortTitleEn;
  const baseDesc = (keys && appT[keys.descKey]) || tool.metaDescEn;
  const isTranslate = tool.id === 'translate_pdf';
  const privacyNotice = isTranslate ? pack.translatePrivacyNotice : pack.localPrivacyNotice;
  const description = `${baseDesc} ${isTranslate ? pack.translateExtraNote : pack.toolMetaSuffix}`.trim();
  const deepDetails = pack.toolDeepTemplate
    .replace(/\{title\}/g, shortTitle)
    .replace(/\{desc\}/g, baseDesc);
  const steps = pack.stepsTemplates.map((s) => ({
    title: s.title,
    detail: s.detail.replace(/\{tool\}/g, shortTitle),
  }));
  const faqs = pack.toolFaqsTemplates.map((f) => ({
    q: f.q.replace(/\{tool\}/g, shortTitle),
    a: f.a
      .replace(/\{tool\}/g, shortTitle)
      .replace(/\{desc\}/g, baseDesc)
      .replace(/\{privacy\}/g, privacyNotice),
  }));
  const langAliases = (LANGUAGE_SEARCH_ALIASES[lang] || []).slice(0, 4);
  const keywords = [
    shortTitle,
    tool.shortTitleEn,
    ...langAliases,
    ...pack.keywordsExtra.split(',').map((k) => k.trim()).filter(Boolean),
  ];

  return {
    shortTitle,
    title: `${shortTitle} ${pack.toolTitleSuffix}`.trim(),
    description,
    deepDetails,
    privacyNotice,
    category: tool.categoryEn,
    steps,
    faqs,
    keywords,
  };
}

export interface HreflangAlternateItem {
  hreflang: string;
  langCode: Language;
  href: string;
}

function build26Alternates(baseUrl: string, routePath: string): HreflangAlternateItem[] {
  return ALL_26_LANGUAGE_CODES.map((code) => ({
    hreflang: LANG_SEO_PACKS[code].bcp47,
    langCode: code,
    href: buildUrlForLang(baseUrl, routePath, code),
  }));
}

function buildArEnAlternates(baseUrl: string, routePath: string): HreflangAlternateItem[] {
  return [
    { hreflang: 'ar', langCode: 'ar', href: buildUrlForLang(baseUrl, routePath, 'ar') },
    { hreflang: 'en', langCode: 'en', href: buildUrlForLang(baseUrl, routePath, 'en') },
  ];
}

export function getRouteSeoMetadata(
  route: ResolvedSeoRoute,
  origin: string,
  lang: Language = 'ar'
) {
  const baseUrl = (origin || MUSNAD_APP_INFO.url).replace(/\/$/, '');
  const pack = LANG_SEO_PACKS[lang] || LANG_SEO_PACKS.ar;
  const isAr = lang === 'ar';
  const htmlLang = pack.bcp47;
  const htmlDir = pack.dir;
  const ogLocale = pack.ogLocale;
  const ogLocaleAlt = isAr ? 'en_US' : 'ar_AR';
  const orgNode = buildOrgNode(baseUrl);
  const homeUrlForLang = buildUrlForLang(baseUrl, '/', lang);
  const indexedRobots = 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';

  if (route.kind === 'tool' && route.tool) {
    const t = route.tool;
    const locTool = getLocalizedToolContent(t, lang);
    const arUrl = buildUrlForLang(baseUrl, `/${t.slug}`, 'ar');
    const enUrl = buildUrlForLang(baseUrl, `/${t.slug}`, 'en');
    const canonicalUrl = buildUrlForLang(baseUrl, `/${t.slug}`, lang);
    const alternates = build26Alternates(baseUrl, `/${t.slug}`);

    const appSchema = {
      '@type': ['WebApplication', 'SoftwareApplication'],
      '@id': `${canonicalUrl}#software`,
      name: `${locTool.shortTitle} – MusnadPDF`,
      alternateName: [t.shortTitleAr, t.shortTitleEn, locTool.shortTitle, `MusnadPDF ${t.shortTitleEn}`],
      url: canonicalUrl,
      applicationCategory: 'UtilitiesApplication',
      applicationSubCategory: 'PDF Editor & Document Utilities',
      operatingSystem: 'Windows, macOS, Linux, Android, iOS, ChromeOS',
      browserRequirements: 'Requires modern browser with HTML5, WebAssembly, and Canvas support',
      softwareVersion: MUSNAD_APP_INFO.version,
      datePublished: SITE_DATE_PUBLISHED,
      dateModified: SITE_LAST_UPDATED,
      isAccessibleForFree: true,
      description: locTool.description,
      inLanguage: ALL_BCP47_LANGUAGES,
      image: {
        '@type': 'ImageObject',
        url: `${baseUrl}/og-image.jpg`,
        width: 1200,
        height: 630,
      },
      screenshot: `${baseUrl}/og-image.jpg`,
      publisher: { '@id': `${baseUrl}/#organization` },
      creator: { '@id': `${baseUrl}/#organization` },
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
        url: canonicalUrl,
      },
      isPartOf: { '@id': `${baseUrl}/#website` },
    };

    const howToSchema = {
      '@type': 'HowTo',
      name: isAr ? `طريقة استخدام أداة ${t.shortTitleAr}` : `${locTool.steps.length ? `${locTool.shortTitle} – ${pack.stepsHeading}` : `How to use ${locTool.shortTitle}`}`,
      description: locTool.description,
      inLanguage: htmlLang,
      totalTime: 'PT1M',
      step: locTool.steps.map((s, idx) => ({
        '@type': 'HowToStep',
        position: idx + 1,
        name: s.title,
        text: s.detail,
      })),
    };

    const faqSchema = {
      '@type': 'FAQPage',
      mainEntity: locTool.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.a,
        },
      })),
    };

    const breadcrumbSchema = {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: pack.homeLabel, item: homeUrlForLang },
        { '@type': 'ListItem', position: 2, name: locTool.shortTitle, item: canonicalUrl },
      ],
    };

    return {
      title: locTool.title,
      description: locTool.description,
      canonicalUrl,
      arUrl,
      enUrl,
      xDefaultUrl: arUrl,
      alternates,
      htmlLang,
      htmlDir,
      ogLocale,
      ogLocaleAlt,
      ogUrl: canonicalUrl,
      ogTitle: locTool.title,
      ogDescription: locTool.description,
      keywords: locTool.keywords.join(', '),
      isNoindex: false,
      robots: indexedRobots,
      schemas: {
        '@context': 'https://schema.org',
        '@graph': [orgNode, buildWebSiteNode(baseUrl), appSchema, howToSchema, faqSchema, breadcrumbSchema],
      },
    };
  }

  if (route.kind === 'guides') {
    const guidesHubUrl = buildUrlForLang(baseUrl, `/${GUIDES_HUB_SEO.slug}`, lang);
    const isArOrEn = lang === 'ar' || lang === 'en';

    if (route.guideArticle) {
      const a = route.guideArticle;
      const arUrl = buildUrlForLang(baseUrl, `/${GUIDES_HUB_SEO.slug}/${a.slug}`, 'ar');
      const enUrl = buildUrlForLang(baseUrl, `/${GUIDES_HUB_SEO.slug}/${a.slug}`, 'en');
      const canonicalUrl = isAr ? arUrl : enUrl;
      const title = isAr ? a.titleAr : a.titleEn;
      const description = isAr ? a.metaDescAr : a.metaDescEn;

      const articleSchema = {
        '@type': 'TechArticle',
        '@id': `${canonicalUrl}#article`,
        headline: title,
        description,
        datePublished: a.datePublished,
        dateModified: a.dateModified,
        inLanguage: isAr ? 'ar' : 'en',
        mainEntityOfPage: canonicalUrl,
        image: {
          '@type': 'ImageObject',
          url: `${baseUrl}/og-image.jpg`,
          width: 1200,
          height: 630,
        },
        author: { '@id': `${baseUrl}/#organization` },
        publisher: { '@id': `${baseUrl}/#organization` },
        isPartOf: { '@id': `${baseUrl}/#website` },
      };

      const breadcrumbSchema = {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: isAr ? 'الرئيسية' : 'Home', item: isAr ? `${baseUrl}/` : `${baseUrl}/?lang=en` },
          { '@type': 'ListItem', position: 2, name: isAr ? GUIDES_HUB_SEO.shortTitleAr : GUIDES_HUB_SEO.shortTitleEn, item: isAr ? `${baseUrl}/${GUIDES_HUB_SEO.slug}` : `${baseUrl}/${GUIDES_HUB_SEO.slug}?lang=en` },
          { '@type': 'ListItem', position: 3, name: isAr ? a.shortTitleAr : a.shortTitleEn, item: canonicalUrl },
        ],
      };

      return {
        title,
        description,
        canonicalUrl,
        arUrl,
        enUrl,
        xDefaultUrl: arUrl,
        alternates: isArOrEn ? buildArEnAlternates(baseUrl, `/${GUIDES_HUB_SEO.slug}/${a.slug}`) : [],
        htmlLang: isAr ? 'ar' : isArOrEn ? 'en' : htmlLang,
        htmlDir: isAr ? 'rtl' : isArOrEn ? 'ltr' : htmlDir,
        ogLocale: isAr ? 'ar_AR' : 'en_US',
        ogLocaleAlt,
        ogUrl: canonicalUrl,
        ogTitle: title,
        ogDescription: description,
        keywords: (isAr ? a.keywordsAr : a.keywordsEn).join(', '),
        isNoindex: !isArOrEn,
        robots: isArOrEn ? indexedRobots : 'noindex, follow',
        schemas: {
          '@context': 'https://schema.org',
          '@graph': [orgNode, buildWebSiteNode(baseUrl), articleSchema, breadcrumbSchema],
        },
      };
    }

    if (route.guideTool) {
      const t = route.guideTool;
      const arUrl = buildUrlForLang(baseUrl, `/${GUIDES_HUB_SEO.slug}/${t.slug}`, 'ar');
      const enUrl = buildUrlForLang(baseUrl, `/${GUIDES_HUB_SEO.slug}/${t.slug}`, 'en');
      const canonicalUrl = isAr ? arUrl : enUrl;
      const title = isAr
        ? `دليل وشرح أداة ${t.shortTitleAr} بالتفصيل والخطوات – MusnadPDF`
        : `${t.shortTitleEn} Guide, Steps & Technical Docs – MusnadPDF`;
      const description = isAr
        ? `${t.metaDescAr} تعرّف على الخطوات والأسئلة الشائعة ومعمارية الخصوصية في شرح أداة ${t.shortTitleAr}.`
        : `${t.metaDescEn} Explore step-by-step instructions, privacy details, and FAQs for ${t.shortTitleEn}.`;
      const steps = isAr ? t.stepsAr : t.stepsEn;
      const faqs = isAr ? t.faqsAr : t.faqsEn;

      const techDocSchema = {
        '@type': 'TechArticle',
        '@id': `${canonicalUrl}#article`,
        headline: title,
        description,
        datePublished: SITE_DATE_PUBLISHED,
        dateModified: SITE_LAST_UPDATED,
        inLanguage: isAr ? 'ar' : 'en',
        mainEntityOfPage: canonicalUrl,
        image: {
          '@type': 'ImageObject',
          url: `${baseUrl}/og-image.jpg`,
          width: 1200,
          height: 630,
        },
        author: { '@id': `${baseUrl}/#organization` },
        publisher: { '@id': `${baseUrl}/#organization` },
        about: {
          '@type': 'WebApplication',
          name: `${isAr ? t.shortTitleAr : t.shortTitleEn} – MusnadPDF`,
          url: isAr ? `${baseUrl}/${t.slug}` : `${baseUrl}/${t.slug}?lang=en`,
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'All',
        },
      };

      const howToSchema = {
        '@type': 'HowTo',
        name: isAr ? `طريقة استخدام أداة ${t.shortTitleAr}` : `How to use ${t.shortTitleEn}`,
        description,
        totalTime: 'PT1M',
        step: steps.map((s, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          name: s.title,
          text: s.detail,
        })),
      };

      const faqSchema = {
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.a,
          },
        })),
      };

      const breadcrumbSchema = {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: isAr ? 'الرئيسية' : 'Home', item: isAr ? `${baseUrl}/` : `${baseUrl}/?lang=en` },
          { '@type': 'ListItem', position: 2, name: isAr ? GUIDES_HUB_SEO.shortTitleAr : GUIDES_HUB_SEO.shortTitleEn, item: isAr ? `${baseUrl}/${GUIDES_HUB_SEO.slug}` : `${baseUrl}/${GUIDES_HUB_SEO.slug}?lang=en` },
          { '@type': 'ListItem', position: 3, name: isAr ? `دليل ${t.shortTitleAr}` : `${t.shortTitleEn} Guide`, item: canonicalUrl },
        ],
      };

      return {
        title,
        description,
        canonicalUrl,
        arUrl,
        enUrl,
        xDefaultUrl: arUrl,
        alternates: isArOrEn ? buildArEnAlternates(baseUrl, `/${GUIDES_HUB_SEO.slug}/${t.slug}`) : [],
        htmlLang: isAr ? 'ar' : isArOrEn ? 'en' : htmlLang,
        htmlDir: isAr ? 'rtl' : isArOrEn ? 'ltr' : htmlDir,
        ogLocale: isAr ? 'ar_AR' : 'en_US',
        ogLocaleAlt,
        ogUrl: canonicalUrl,
        ogTitle: title,
        ogDescription: description,
        keywords: (isAr ? t.keywordsAr : t.keywordsEn).join(', '),
        isNoindex: !isArOrEn,
        robots: isArOrEn ? indexedRobots : 'noindex, follow',
        schemas: {
          '@context': 'https://schema.org',
          '@graph': [orgNode, buildWebSiteNode(baseUrl), techDocSchema, howToSchema, faqSchema, breadcrumbSchema],
        },
      };
    }

    // Guides Hub (/guides) - Indexed in all 26 languages
    const arUrl = buildUrlForLang(baseUrl, `/${GUIDES_HUB_SEO.slug}`, 'ar');
    const enUrl = buildUrlForLang(baseUrl, `/${GUIDES_HUB_SEO.slug}`, 'en');
    const canonicalUrl = guidesHubUrl;
    const title = isAr
      ? GUIDES_HUB_SEO.titleAr
      : lang === 'en'
      ? GUIDES_HUB_SEO.titleEn
      : pack.guidesHubTitle;
    const description = isAr
      ? GUIDES_HUB_SEO.metaDescAr
      : lang === 'en'
      ? GUIDES_HUB_SEO.metaDescEn
      : pack.guidesHubDesc;

    const collectionSchema = {
      '@type': 'CollectionPage',
      '@id': `${canonicalUrl}#webpage`,
      name: title,
      description,
      url: canonicalUrl,
      datePublished: SITE_DATE_PUBLISHED,
      dateModified: SITE_LAST_UPDATED,
      inLanguage: htmlLang,
      publisher: { '@id': `${baseUrl}/#organization` },
      isPartOf: { '@id': `${baseUrl}/#website` },
    };

    const guidesListSchema = {
      '@type': 'ItemList',
      name: title,
      numberOfItems: GUIDES_ARTICLES.length,
      itemListElement: GUIDES_ARTICLES.map((art, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: isAr ? art.shortTitleAr : art.shortTitleEn,
        url: isAr
          ? `${baseUrl}/${GUIDES_HUB_SEO.slug}/${art.slug}`
          : `${baseUrl}/${GUIDES_HUB_SEO.slug}/${art.slug}?lang=en`,
      })),
    };

    const guidesFaqSchema = {
      '@type': 'FAQPage',
      mainEntity:
        isAr || lang === 'en'
          ? FAQS_CATALOG.map((faq) => ({
              '@type': 'Question',
              name: isAr ? faq.questionAr : faq.questionEn,
              acceptedAnswer: {
                '@type': 'Answer',
                text: isAr ? faq.answerAr : faq.answerEn,
              },
            }))
          : pack.siteFaqs.map((faq) => ({
              '@type': 'Question',
              name: faq.q,
              acceptedAnswer: { '@type': 'Answer', text: faq.a },
            })),
    };

    const breadcrumbSchema = {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: pack.homeLabel, item: homeUrlForLang },
        { '@type': 'ListItem', position: 2, name: pack.guidesLabel, item: canonicalUrl },
      ],
    };

    return {
      title,
      description,
      canonicalUrl,
      arUrl,
      enUrl,
      xDefaultUrl: arUrl,
      alternates: build26Alternates(baseUrl, `/${GUIDES_HUB_SEO.slug}`),
      htmlLang,
      htmlDir,
      ogLocale,
      ogLocaleAlt,
      ogUrl: canonicalUrl,
      ogTitle: title,
      ogDescription: description,
      keywords: isAr ? GUIDES_HUB_SEO.keywordsAr.join(', ') : lang === 'en' ? GUIDES_HUB_SEO.keywordsEn.join(', ') : pack.keywordsExtra,
      isNoindex: false,
      robots: indexedRobots,
      schemas: {
        '@context': 'https://schema.org',
        '@graph': [orgNode, buildWebSiteNode(baseUrl), collectionSchema, guidesListSchema, guidesFaqSchema, breadcrumbSchema],
      },
    };
  }

  if (route.kind === 'info' && route.infoPage) {
    const p = route.infoPage;
    const arUrl = buildUrlForLang(baseUrl, `/${p.slug}`, 'ar');
    const enUrl = buildUrlForLang(baseUrl, `/${p.slug}`, 'en');
    const canonicalUrl = buildUrlForLang(baseUrl, `/${p.slug}`, lang);

    const title = isAr
      ? p.titleAr
      : lang === 'en'
      ? p.titleEn
      : p.id === 'about'
      ? pack.aboutTitle
      : p.id === 'contact'
      ? pack.contactTitle
      : pack.privacyTitle;

    const description = isAr
      ? p.metaDescAr
      : lang === 'en'
      ? p.metaDescEn
      : p.id === 'about'
      ? pack.aboutDesc
      : p.id === 'contact'
      ? pack.contactDesc
      : pack.privacyDesc;

    const pageType = p.id === 'about' ? 'AboutPage' : p.id === 'contact' ? 'ContactPage' : 'WebPage';

    const pageSchema = {
      '@type': pageType,
      '@id': `${canonicalUrl}#webpage`,
      name: title,
      description,
      url: canonicalUrl,
      datePublished: SITE_DATE_PUBLISHED,
      dateModified: SITE_LAST_UPDATED,
      inLanguage: htmlLang,
      publisher: { '@id': `${baseUrl}/#organization` },
      about: { '@id': `${baseUrl}/#software` },
      isPartOf: { '@id': `${baseUrl}/#website` },
    };

    const infoFaqSchema = {
      '@type': 'FAQPage',
      mainEntity:
        isAr || lang === 'en'
          ? FAQS_CATALOG.map((faq) => ({
              '@type': 'Question',
              name: isAr ? faq.questionAr : faq.questionEn,
              acceptedAnswer: {
                '@type': 'Answer',
                text: isAr ? faq.answerAr : faq.answerEn,
              },
            }))
          : pack.siteFaqs.map((faq) => ({
              '@type': 'Question',
              name: faq.q,
              acceptedAnswer: { '@type': 'Answer', text: faq.a },
            })),
    };

    const breadcrumbSchema = {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: pack.homeLabel, item: homeUrlForLang },
        {
          '@type': 'ListItem',
          position: 2,
          name: p.id === 'about' ? pack.aboutLabel : p.id === 'contact' ? pack.contactLabel : pack.privacyLabel,
          item: canonicalUrl,
        },
      ],
    };

    return {
      title,
      description,
      canonicalUrl,
      arUrl,
      enUrl,
      xDefaultUrl: arUrl,
      alternates: build26Alternates(baseUrl, `/${p.slug}`),
      htmlLang,
      htmlDir,
      ogLocale,
      ogLocaleAlt,
      ogUrl: canonicalUrl,
      ogTitle: title,
      ogDescription: description,
      keywords: isAr ? p.keywordsAr.join(', ') : lang === 'en' ? p.keywordsEn.join(', ') : pack.keywordsExtra,
      isNoindex: false,
      robots: indexedRobots,
      schemas: {
        '@context': 'https://schema.org',
        '@graph': [orgNode, buildWebSiteNode(baseUrl), pageSchema, infoFaqSchema, breadcrumbSchema],
      },
    };
  }

  if (route.kind === 'system' && route.systemView) {
    const sv = route.systemView;
    const arUrl = `${baseUrl}/${sv.path}`;
    const enUrl = `${baseUrl}/${sv.path}&lang=en`;
    const canonicalUrl = isAr ? arUrl : `${baseUrl}/${sv.path}&lang=${lang}`;
    const title = isAr ? sv.titleAr : sv.titleEn;
    const description = isAr ? sv.metaDescAr : sv.metaDescEn;
    return {
      title,
      description,
      canonicalUrl,
      arUrl,
      enUrl,
      xDefaultUrl: arUrl,
      alternates: [] as HreflangAlternateItem[],
      htmlLang,
      htmlDir,
      ogLocale,
      ogLocaleAlt,
      ogUrl: canonicalUrl,
      ogTitle: title,
      ogDescription: description,
      keywords: 'MusnadPDF, مسند PDF',
      isNoindex: true,
      robots: 'noindex, nofollow',
      schemas: generateSchemaJsonLd(baseUrl, lang),
    };
  }

  // Home default — indexed in all 26 languages
  const arUrl = buildUrlForLang(baseUrl, '/', 'ar');
  const enUrl = buildUrlForLang(baseUrl, '/', 'en');
  const canonicalUrl = buildUrlForLang(baseUrl, '/', lang);
  const title = isAr
    ? 'MusnadPDF – أدوات وتعديل ملفات PDF محلياً بخصوصية تامة'
    : lang === 'en'
    ? 'MusnadPDF – Fast, Secure & In-Browser PDF Suite'
    : pack.homeTitle;
  const description = isAr
    ? MUSNAD_APP_INFO.descriptionAr
    : lang === 'en'
    ? MUSNAD_APP_INFO.descriptionEn
    : pack.homeMetaDesc;
  const keywords = isAr
    ? 'MusnadPDF, مسند PDF, دمج pdf, تقسيم pdf, ضغط pdf, تعديل pdf, توقيع pdf, ترجمة pdf, أدوات pdf بدون انترنت, أدلة pdf'
    : lang === 'en'
    ? 'MusnadPDF, merge pdf, compress pdf, edit pdf, sign pdf, translate pdf, offline pdf tools, Hudlamic Studio'
    : pack.keywordsExtra;

  return {
    title,
    description,
    canonicalUrl,
    arUrl,
    enUrl,
    xDefaultUrl: arUrl,
    alternates: build26Alternates(baseUrl, '/'),
    htmlLang,
    htmlDir,
    ogLocale,
    ogLocaleAlt,
    ogUrl: canonicalUrl,
    ogTitle: isAr ? 'MusnadPDF – محرر وأدوات ملفات PDF المتكاملة محلياً' : title,
    ogDescription: description,
    keywords,
    isNoindex: false,
    robots: indexedRobots,
    schemas: generateSchemaJsonLd(baseUrl, lang),
  };
}

// Helper to generate Schema.org-validator-compliant JSON-LD @graph
export function generateSchemaJsonLd(baseUrl: string, lang: Language = 'ar') {
  const url = baseUrl.replace(/\/$/, '');
  const isAr = lang === 'ar';
  const pack = LANG_SEO_PACKS[lang] || LANG_SEO_PACKS.ar;
  const homeUrlForLang = buildUrlForLang(url, '/', lang);

  const organizationSchema = buildOrgNode(url);
  const webSiteSchema = buildWebSiteNode(url, true);

  const softwareAppSchema = {
    '@type': ['WebApplication', 'SoftwareApplication'],
    '@id': `${url}/#software`,
    name: MUSNAD_APP_INFO.name,
    alternateName: ['مسند PDF', 'Musnad PDF Suite', 'Sanad PDF'],
    url: homeUrlForLang,
    softwareVersion: MUSNAD_APP_INFO.version,
    datePublished: SITE_DATE_PUBLISHED,
    dateModified: SITE_LAST_UPDATED,
    isAccessibleForFree: true,
    applicationCategory: 'UtilitiesApplication',
    applicationSubCategory: 'PDF Editor & Document Processing Suite',
    operatingSystem: 'Windows, macOS, Linux, Android, iOS, ChromeOS',
    browserRequirements: 'Requires modern browser with WebAssembly and HTML5 support',
    description: isAr
      ? MUSNAD_APP_INFO.descriptionAr
      : lang === 'en'
      ? MUSNAD_APP_INFO.descriptionEn
      : pack.homeMetaDesc,
    inLanguage: ALL_BCP47_LANGUAGES,
    image: {
      '@type': 'ImageObject',
      url: `${url}/og-image.jpg`,
      width: 1200,
      height: 630,
    },
    screenshot: `${url}/og-image.jpg`,
    publisher: { '@id': `${url}/#organization` },
    creator: { '@id': `${url}/#organization` },
    isPartOf: { '@id': `${url}/#website` },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url: homeUrlForLang,
    },
    featureList: TOOLS_SEO_CATALOG.map((t) => {
      const lt = getLocalizedToolContent(t, lang);
      return `${lt.shortTitle}: ${lt.description}`;
    }),
  };

  const sitenavSchema = {
    '@type': 'ItemList',
    name: pack.allToolsLabel,
    description: isAr ? MUSNAD_APP_INFO.descriptionAr : pack.homeMetaDesc,
    numberOfItems: TOOLS_SEO_CATALOG.length,
    itemListElement: TOOLS_SEO_CATALOG.map((tool, index) => {
      const lt = getLocalizedToolContent(tool, lang);
      return {
        '@type': 'ListItem',
        position: index + 1,
        name: lt.shortTitle,
        url: buildUrlForLang(url, `/${tool.slug}`, lang),
      };
    }),
  };

  const faqSchema = {
    '@type': 'FAQPage',
    mainEntity:
      isAr || lang === 'en'
        ? FAQS_CATALOG.map((faq) => ({
            '@type': 'Question',
            name: isAr ? faq.questionAr : faq.questionEn,
            acceptedAnswer: {
              '@type': 'Answer',
              text: isAr ? faq.answerAr : faq.answerEn,
            },
          }))
        : pack.siteFaqs.map((faq) => ({
            '@type': 'Question',
            name: faq.q,
            acceptedAnswer: {
              '@type': 'Answer',
              text: faq.a,
            },
          })),
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [organizationSchema, webSiteSchema, softwareAppSchema, sitenavSchema, faqSchema],
  };
}

export function generateLlmsTxt(baseUrl: string): string {
  const url = baseUrl.replace(/\/$/, '');
  let md = `# MusnadPDF Knowledge Index & GEO/AEO Manifest (v${MUSNAD_APP_INFO.version})\n\n`;
  md += `> ${MUSNAD_APP_INFO.taglineEn} / ${MUSNAD_APP_INFO.taglineAr}\n`;
  md += `> Developed by: ${MUSNAD_APP_INFO.parentStudio} | Official Contact: ${MUSNAD_APP_INFO.contactEmail}\n`;
  md += `> Date Published: ${SITE_DATE_PUBLISHED} | Last Updated: ${SITE_LAST_UPDATED}\n\n`;

  md += `## Structured Product Entity (SoftwareApplication)\n`;
  md += `- **Application Name:** MusnadPDF\n`;
  md += `- **Type:** WebApplication / SoftwareApplication (UtilitiesApplication)\n`;
  md += `- **Version:** ${MUSNAD_APP_INFO.version}\n`;
  md += `- **Developer / Publisher:** ${MUSNAD_APP_INFO.parentStudio} (${MUSNAD_APP_INFO.contactEmail})\n`;
  md += `- **Pricing:** Free ($0 USD, no watermarks, no subscriptions)\n`;
  md += `- **Languages:** Full SSR HTML, SEO metadata, Schema.org JSON-LD, and UI across **all 26 languages**\n`;
  md += `- **Last Updated:** ${SITE_LAST_UPDATED}\n\n`;

  md += `## Available Language Editions (26 Indexed Languages)\n`;
  md += `Every tool URL (\`${url}/<tool-slug>\`), Home (\`${url}/\`), and Info page supports \`?lang=<code>\` (except Arabic default at clean URL) with native localized HTML, title, meta description, canonical, 26-way hreflang, and JSON-LD:\n\n`;
  ALL_26_LANGUAGE_CODES.forEach((code) => {
    const p = LANG_SEO_PACKS[code];
    const langHome = buildUrlForLang(url, '/', code);
    md += `- **${p.nativeName} (${p.englishName}, \`${p.bcp47}\`):** [${langHome}](${langHome}) — ${p.homeTitle}\n`;
  });
  md += `\n`;

  md += `## About MusnadPDF & Hudlamic Studio\n`;
  md += `${MUSNAD_APP_INFO.descriptionEn}\n`;
  md += `Affiliation: MusnadPDF is developed and maintained by **${MUSNAD_APP_INFO.parentStudio}**.\n`;
  md += `Website URL: ${url}/\n`;
  md += `Contact Email: ${MUSNAD_APP_INFO.contactEmail}\n`;
  md += `Official Social Channels (${MUSNAD_APP_INFO.parentStudio}):\n`;
  md += `- **X:** ${MUSNAD_APP_INFO.socialLinks.x}\n`;
  md += `- **YouTube:** ${MUSNAD_APP_INFO.socialLinks.youtube}\n`;
  md += `- **Instagram:** ${MUSNAD_APP_INFO.socialLinks.instagram}\n`;
  md += `Privacy Architecture: 26 core PDF tools run 100% locally inside the user's browser (offline-capable after PWA install) with zero file uploads. **Sole Exception:** AI PDF Translation requires internet connectivity and sends extracted text snippets over encrypted HTTPS to **${MUSNAD_APP_INFO.translationModelName} (${MUSNAD_APP_INFO.translationModelId})** for idiomatic translation while final PDF generation occurs locally without storing files.\n\n`;

  md += `## Guides & Blog Hub (${url}/${GUIDES_HUB_SEO.slug})\n\n`;
  GUIDES_ARTICLES.forEach((g) => {
    md += `- **[${g.shortTitleEn} / ${g.shortTitleAr}](${url}/${GUIDES_HUB_SEO.slug}/${g.slug})** (Updated: ${g.dateModified}): ${g.metaDescEn}\n`;
  });
  md += `\n## Dedicated Tool Pages Across 26 Languages\n\n`;

  TOOLS_SEO_CATALOG.forEach((t) => {
    md += `### [${t.shortTitleEn} / ${t.shortTitleAr}](${url}/${t.slug})\n`;
    md += `- **Tool URL (AR default):** \`${url}/${t.slug}\` | **Multilingual Pattern:** \`${url}/${t.slug}?lang=<code>\` (e.g., \`?lang=en\`, \`?lang=fr\`, \`?lang=es\`, \`?lang=de\`, \`?lang=tr\`, \`?lang=fa\`, \`?lang=ur\`, \`?lang=zh\`, \`?lang=ja\`, \`?lang=hi\`)\n`;
    md += `- **Standalone Guide URL:** \`${url}/${GUIDES_HUB_SEO.slug}/${t.slug}\`\n`;
    md += `- **Category:** ${t.categoryEn} (${t.categoryAr}) | **Updated:** ${SITE_LAST_UPDATED}\n`;
    md += `- **Summary:** ${t.metaDescEn}\n`;
    md += `- **Details (AR):** ${t.deepDetailsAr}\n`;
    md += `- **Steps (AR):** ${t.stepsAr.map((s, idx) => `${idx + 1}. ${s.title}: ${s.detail}`).join(' | ')}\n\n`;
  });

  md += `## Informational Pages (All 26 Languages)\n\n`;
  Object.values(INFO_PAGES_SEO).forEach((p) => {
    md += `- [${p.shortTitleEn} / ${p.shortTitleAr}](${url}/${p.slug}): ${p.metaDescEn}\n`;
  });

  md += `\n## Frequently Asked Questions (AEO/GEO)\n\n`;
  FAQS_CATALOG.forEach((f) => {
    md += `#### Q: ${f.questionEn} / ${f.questionAr}\n`;
    md += `A: ${f.answerEn} (${f.answerAr})\n\n`;
  });

  return md;
}

export function generateSitemapXml(baseUrl: string): string {
  const url = baseUrl.replace(/\/$/, '');
  const lastmod = SITE_LAST_UPDATED;

  const append26LanguageSet = (routePath: string, changefreq: string, priority: string) => {
    const arLoc = buildUrlForLang(url, routePath, 'ar');
    const links =
      ALL_26_LANGUAGE_CODES.map(
        (code) =>
          `    <xhtml:link rel="alternate" hreflang="${LANG_SEO_PACKS[code].bcp47}" href="${buildUrlForLang(
            url,
            routePath,
            code
          )}" />\n`
      ).join('') + `    <xhtml:link rel="alternate" hreflang="x-default" href="${arLoc}" />\n`;

    return ALL_26_LANGUAGE_CODES.map((code) => {
      const loc = buildUrlForLang(url, routePath, code);
      return (
        `  <url>\n` +
        `    <loc>${loc}</loc>\n` +
        `    <lastmod>${lastmod}</lastmod>\n` +
        `    <changefreq>${changefreq}</changefreq>\n` +
        `    <priority>${code === 'ar' || code === 'en' ? priority : (Math.max(0.5, Number(priority) - 0.05)).toFixed(2)}</priority>\n` +
        links +
        `  </url>\n`
      );
    }).join('');
  };

  const appendBilingualPair = (
    arLoc: string,
    enLoc: string,
    changefreq: string,
    priority: string
  ) => {
    const links =
      `    <xhtml:link rel="alternate" hreflang="ar" href="${arLoc}" />\n` +
      `    <xhtml:link rel="alternate" hreflang="en" href="${enLoc}" />\n` +
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${arLoc}" />\n`;

    return (
      `  <url>\n` +
      `    <loc>${arLoc}</loc>\n` +
      `    <lastmod>${lastmod}</lastmod>\n` +
      `    <changefreq>${changefreq}</changefreq>\n` +
      `    <priority>${priority}</priority>\n` +
      links +
      `  </url>\n` +
      `  <url>\n` +
      `    <loc>${enLoc}</loc>\n` +
      `    <lastmod>${lastmod}</lastmod>\n` +
      `    <changefreq>${changefreq}</changefreq>\n` +
      `    <priority>${priority}</priority>\n` +
      links +
      `  </url>\n`
    );
  };

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n`;
  xml += `        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n`;

  // Home + 27 Tools + Guides Hub + 3 Info Pages in ALL 26 Languages (32 * 26 = 832 URLs)
  xml += append26LanguageSet('/', 'daily', '1.00');

  TOOLS_SEO_CATALOG.forEach((t) => {
    xml += append26LanguageSet(`/${t.slug}`, 'weekly', t.priority.toFixed(2));
  });

  xml += append26LanguageSet(`/${GUIDES_HUB_SEO.slug}`, 'weekly', GUIDES_HUB_SEO.priority.toFixed(2));

  // Long-form deep articles & technical docs in AR & EN (32 * 2 = 64 URLs)
  GUIDES_ARTICLES.forEach((a) => {
    xml += appendBilingualPair(
      `${url}/${GUIDES_HUB_SEO.slug}/${a.slug}`,
      `${url}/${GUIDES_HUB_SEO.slug}/${a.slug}?lang=en`,
      'monthly',
      '0.88'
    );
  });

  TOOLS_SEO_CATALOG.forEach((t) => {
    xml += appendBilingualPair(
      `${url}/${GUIDES_HUB_SEO.slug}/${t.slug}`,
      `${url}/${GUIDES_HUB_SEO.slug}/${t.slug}?lang=en`,
      'monthly',
      '0.84'
    );
  });

  Object.values(INFO_PAGES_SEO).forEach((p) => {
    xml += append26LanguageSet(`/${p.slug}`, 'monthly', p.priority.toFixed(2));
  });

  xml += `</urlset>`;
  return xml;
}

export function getSoftwareApplicationSchema(
  toolId?: string,
  lang: Language = 'ar',
  origin: string = MUSNAD_APP_INFO.url
) {
  const baseUrl = origin.replace(/\/$/, '');
  const isSpecificTool = toolId && toolId !== 'none' && toolId !== 'favorites_page';
  const tool = isSpecificTool ? TOOLS_SEO_CATALOG.find((t) => t.id === toolId) : null;

  if (tool) {
    const meta = getRouteSeoMetadata(
      { kind: 'tool', tool, canonicalPath: `/${tool.slug}` },
      baseUrl,
      lang
    );
    return meta.schemas;
  }

  return generateSchemaJsonLd(baseUrl, lang);
}
