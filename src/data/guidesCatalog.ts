// MusnadPDF Guides & Blog Catalog
// Shared between server.ts (SSR HTML), seoCatalog.ts (routing/sitemap/schema), and GuidesView.tsx (React UI)

export interface GuideSection {
  headingAr: string;
  headingEn: string;
  bodyAr: string;
  bodyEn: string;
  bulletsAr?: string[];
  bulletsEn?: string[];
}

export interface GuideArticle {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  shortTitleAr: string;
  shortTitleEn: string;
  metaDescAr: string;
  metaDescEn: string;
  categoryAr: string;
  categoryEn: string;
  readTimeMin: number;
  datePublished: string;
  dateModified: string;
  relatedToolIds: string[];
  keywordsAr: string[];
  keywordsEn: string[];
  introAr: string;
  introEn: string;
  sections: GuideSection[];
}

export const SITE_DATE_PUBLISHED = '2026-01-15';
export const SITE_LAST_UPDATED = '2026-12-03';

export const GUIDES_HUB_SEO = {
  slug: 'guides',
  aliases: ['blog', 'articles', 'tutorials', 'المدونة', 'الادلة', 'الشروحات'],
  shortTitleAr: 'الأدلة والشروحات',
  shortTitleEn: 'Guides & Blog',
  titleAr: 'الأدلة والشروحات التعليمية لمعالجة ملفات PDF – مدونة MusnadPDF',
  titleEn: 'PDF Guides, Tutorials & Privacy Documentation – MusnadPDF Blog',
  metaDescAr:
    'مكتبة الأدلة والشروحات التفصيلية من Hudlamic Studio لتعلّم دمج وضغط وتعديل وتوقيع وترجمة وحماية ملفات PDF محلياً داخل المتصفح.',
  metaDescEn:
    'In-depth guides and tutorials from Hudlamic Studio covering local PDF merging, compression, Arabic editing, e-signatures, security, and Gemini 4 Flash translation.',
  keywordsAr: [
    'أدلة pdf',
    'شرح أدوات pdf',
    'مدونة MusnadPDF',
    'تعلم تعديل pdf بالعربي',
    'ضغط ودمج pdf',
    'Hudlamic Studio',
  ],
  keywordsEn: [
    'pdf guides',
    'pdf tutorials',
    'MusnadPDF blog',
    'local pdf processing guide',
    'Hudlamic Studio',
  ],
  priority: 0.92,
};

export const GUIDES_ARTICLES: GuideArticle[] = [
  {
    id: 'merge-and-split-pdf-guide',
    slug: 'merge-and-split-pdf-guide',
    shortTitleAr: 'دليل دمج وتقسيم وترتيب ملفات PDF',
    shortTitleEn: 'Merge, Split & Reorder PDF Guide',
    titleAr: 'الدليل الشامل لدمج وتقسيم وإعادة ترتيب ملفات PDF محلياً – MusnadPDF',
    titleEn: 'Complete Guide to Merging, Splitting & Reordering PDF Files Locally – MusnadPDF',
    metaDescAr:
      'تعلّم كيفية تجميع العقود والأبحاث في ملف PDF واحد، أو استخراج نطاق صفحات محدد وفصل الصفحات المزدوجة بسرعة وخصوصية 100% على جهازك.',
    metaDescEn:
      'Learn how to combine reports and contracts into one cohesive PDF, extract custom page ranges, and split dual-page book scans locally in your browser.',
    categoryAr: 'تنظيم الصفحات',
    categoryEn: 'Page Organization',
    readTimeMin: 5,
    datePublished: '2026-01-18',
    dateModified: SITE_LAST_UPDATED,
    relatedToolIds: ['merge', 'split', 'reorder', 'remove_pages'],
    keywordsAr: ['دليل دمج pdf', 'شرح تقسيم pdf', 'ترتيب صفحات pdf', 'حذف صفحات pdf'],
    keywordsEn: ['how to merge pdf', 'split pdf pages guide', 'reorder pdf locally'],
    introAr:
      'تُعد عمليات دمج المستندات وتقسيمها وإعادة ترتيب صفحاتها أكثر المهام اليومية شيوعاً في الأعمال الجامعية والإدارية والقانونية. بدلاً من رفع ملفاتك الحساسة إلى خوادم سحابية بطيئة أو مقيدة بعدد الملفات، تتيح لك منظومة MusnadPDF من Hudlamic Studio تنفيذ كافة هذه العمليات داخل ذاكرة متصفحك بسرعة فورية.',
    introEn:
      'Merging reports, splitting massive chapters, and rearranging pages are among the most frequent document workflows in business and academia. Instead of uploading private contracts to remote clouds with strict file limits, MusnadPDF by Hudlamic Studio executes every structural edit inside browser memory.',
    sections: [
      {
        headingAr: '1. متى تستخدم أداة دمج ملفات PDF؟',
        headingEn: '1. When and How to Merge PDF Files Cleanly',
        bodyAr:
          'تجمع أداة دمج PDF حتى 25 مستنداً دفعة واحدة مع الحفاظ الكامل على الخطوط المتجهة، الروابط التشعبية، ودقة الصور الأصلية دون أي إعادة ترميز تفقد الجودة.',
        bodyEn:
          'The Merge PDF workspace combines up to 25 documents in one pass while keeping original vector fonts, hyperlinks, and embedded high-resolution images completely lossless.',
        bulletsAr: [
          'توحيد السيرة الذاتية مع الشهادات والوثائق الداعمة في ملف تقديم وظيفي واحد.',
          'تجميع فواتير المشاريع الشهرية أو ملاحق العقود بترتيب تسلسلي دقيق.',
          'سحب وإفلات البطاقات لضبط التسلسل ومعاينة عدد الصفحات قبل التصدير النهائي.',
        ],
        bulletsEn: [
          'Combine resumes, academic transcripts, and cover letters into a single application packet.',
          'Bundle monthly project invoices or contract appendices in exact reading sequence.',
          'Drag and drop files to adjust order and verify page counts before clicking Merge.',
        ],
      },
      {
        headingAr: '2. تقسيم الملفات واستخراج النطاقات المخصصة والصفحات المزدوجة',
        headingEn: '2. Splitting Ranges & Separating Dual-Page Scans',
        bodyAr:
          'تقدم أداة تقسيم PDF أربعة أوضاع متقدمة: التقسيم من المنتصف، التحديد عند صفحة فاصلة، استخراج نطاق محدد (مثل صفحات 30 إلى 50)، وفصل الصفحات المزدوجة للكتب المصورة طولياً إلى صفحتين مفردتين.',
        bodyEn:
          'Split PDF provides four specialized modes: equal halves, custom breakpoint page, exact range extraction (e.g., pages 30–50), and vertical slicing for dual-page book scans.',
        bulletsAr: [
          'استخراج فصل دراسي واحد من مرجع ضخم لتقليل حجم الملف المرسل للطلاب.',
          'فصل صفحات الكتب المصورة على الماسح الضوئي بحيث تصبح كل صفحة مستقلة ومرتبة.',
        ],
        bulletsEn: [
          'Extract a single chapter from a textbook to share lightweight study material.',
          'Split double-page flat scans vertically into crisp sequential single pages.',
        ],
      },
      {
        headingAr: '3. إعادة الترتيب وحذف الصفحات الزائدة قبل المشاركة',
        headingEn: '3. Visual Reordering & Removing Blank Pages',
        bodyAr:
          'بعد الدمج أو المسح الضوئي، قد تظهر صفحات فارغة أو بترتيب معكوس. استخدم أداة إعادة ترتيب الصفحات وأداة حذف الصفحات عبر المصغرات التفاعلية لتنظيف المستند نهائياً في ثوانٍ.',
        bodyEn:
          'After combining or scanning documents, stray blank sheets or inverted pages can sneak in. Use visual thumbnails in Reorder Pages and Remove Pages to polish your final PDF in seconds.',
      },
    ],
  },
  {
    id: 'compress-pdf-without-losing-quality',
    slug: 'compress-pdf-without-losing-quality',
    shortTitleAr: 'دليل ضغط PDF وتصغير الحجم دون فقدان الجودة',
    shortTitleEn: 'Compress PDF Without Losing Quality',
    titleAr: 'كيفية ضغط وتصغير حجم ملفات PDF دون فقدان وضوح النصوص – MusnadPDF',
    titleEn: 'How to Compress & Shrink PDF File Size Without Losing Readability – MusnadPDF',
    metaDescAr:
      'دليل عملي يشرح الفرق بين الضغط الموصى به والأقصى والمخصص لتصغير حجم ملفات PDF للمنصات الحكومية والبريد والواتساب مع الحفاظ على وضوح النصوص.',
    metaDescEn:
      'Practical guide explaining Recommended, Extreme, and Custom PDF compression modes to shrink oversized PDFs for portals, email, and messaging while keeping text sharp.',
    categoryAr: 'تحسين الحجم والأداء',
    categoryEn: 'Optimization & Size',
    readTimeMin: 4,
    datePublished: '2026-01-24',
    dateModified: SITE_LAST_UPDATED,
    relatedToolIds: ['compress', 'resize_pdf', 'pdf_to_image', 'decompress'],
    keywordsAr: ['تقليل حجم pdf', 'ضغط pdf بدون فقدان الجودة', 'رفع ملف pdf للجامعات'],
    keywordsEn: ['compress pdf guide', 'shrink pdf size', 'reduce pdf mb without blur'],
    introAr:
      'تشترط معظم البوابات الحكومية ومنصات التوظيف والجامعات ألا يتجاوز حجم ملف الـ PDF حد 2 أو 5 ميجابايت. تعالج أداة ضغط PDF في MusnadPDF الصور المضمنة وتدفقات الكائنات محلياً على معالج جهازك لتحقيق أصغر حجم ممكن مع بقاء النص واضحاً للقراءة والطباعة.',
    introEn:
      'Government portals, university portals, and email clients often enforce strict 2 MB or 5 MB limits. MusnadPDF Compress PDF optimizes embedded raster assets and internal streams directly on your device hardware so documents stay sharp and compliant.',
    sections: [
      {
        headingAr: '1. اختيار وضع الضغط المناسب لمستندك',
        headingEn: '1. Choosing the Right Compression Preset',
        bodyAr:
          'يتيح التطبيق ثلاثة مستويات مرنة للتحكم بالتوازن بين الحجم والدقة:',
        bodyEn:
          'Choose between three compression tiers tailored to different submission requirements:',
        bulletsAr: [
          'الضغط الموصى به: مثالي للعقود والسير الذاتية والكتب مع الحفاظ على حدة الخطوط.',
          'الضغط الأقصى: يقلص الدقة النقطية لتمرير الملفات الكبيرة جداً عبر الواتساب أو البوابات المحدودة.',
          'الضغط المخصص: يمنحك تحكماً يدوياً في مقياس الدقة (DPI) وجودة الضغط للوصول لحجم محدد.',
        ],
        bulletsEn: [
          'Recommended Mode: Best balance for contracts, resumes, and official forms.',
          'Extreme Mode: Maximizes byte savings for large photo-heavy scans and quick messaging.',
          'Custom Mode: Fine-tune render scale and image quality sliders to hit strict MB caps.',
        ],
      },
      {
        headingAr: '2. نصائح إضافية لتقليل الحجم قبل الضغط',
        headingEn: '2. Extra Optimization Tips',
        bodyAr:
          'يمكنك قبل الضغط حذف الصفحات المكررة بأداة حذف الصفحات أو توحيد الأبعاد الضخمة إلى مقاس A4 القياسي عبر أداة تغيير المقاس والهوامش لتحسين القابلية للطباعة.',
        bodyEn:
          'Before compressing, trim unneeded appendix pages using Remove Pages or standardize oversized scans to A4 dimensions using Resize PDF.',
      },
    ],
  },
  {
    id: 'arabic-pdf-editing-and-creation',
    slug: 'arabic-pdf-editing-and-creation',
    shortTitleAr: 'دليل تعديل وإنشاء وترقيم PDF بالعربية',
    shortTitleEn: 'Arabic PDF Editing, Creation & Numbering Guide',
    titleAr: 'دليل الكتابة على ملفات PDF وإنشاء المستندات بالخطوط العربية – MusnadPDF',
    titleEn: 'Complete Guide to Arabic PDF Editing, Document Creation & Page Numbering – MusnadPDF',
    metaDescAr:
      'تعرّف على كيفية الكتابة بالعربية المتصلة داخل ملفات PDF دون تقطع الحروف، تصميم مستندات جديدة، وإضافة ترقيم الصفحات المشرقي أو العربي.',
    metaDescEn:
      'Learn how to edit PDFs with proper right-to-left Arabic letter shaping, create rich documents from scratch, and insert Arabic or Western page numbers.',
    categoryAr: 'التحرير والخطوط العربية',
    categoryEn: 'Arabic Editing & Creation',
    readTimeMin: 6,
    datePublished: '2026-02-05',
    dateModified: SITE_LAST_UPDATED,
    relatedToolIds: ['edit_pdf', 'create_pdf', 'numbering', 'remove_numbering'],
    keywordsAr: ['تعديل pdf عربي', 'الكتابة على pdf بدون تقطع', 'ترقيم صفحات pdf بالعربي'],
    keywordsEn: ['arabic pdf editor guide', 'rtl pdf typography', 'add arabic page numbers pdf'],
    introAr:
      'تعاني الكثير من أدوات تحرير الـ PDF العالمية من تقطع الحروف العربية أو انعكاس اتجاه الجمل عند التصدير. صُمم محرر MusnadPDF ومنشئ المستندات من Hudlamic Studio من الأساس بمحرك تشكيل عربي وتضمين مباشر لأجمل الخطوط العربية.',
    introEn:
      'Many international PDF editors break Arabic ligatures or reverse RTL punctuation during export. MusnadPDF’s Editor and PDF Creator by Hudlamic Studio feature native Arabic shaping, bidirectional text handling, and embedded Arabic typefaces.',
    sections: [
      {
        headingAr: '1. التحرير المرئي الشامل وإدراج النصوص والأشكال',
        headingEn: '1. Interactive Editing, Callouts & Typography',
        bodyAr:
          'افتح أي ملف في محرر PDF الشامل لإضافة حقول نصية جديدة بخطوط مثل أميري والقاهرة وتجوال والمراعي، أو استخدام قلم الرسم الحر، المظلل اللوني، الأسهم، والمربعات وتصدير نسخة نظيفة خالية من العلامات المائية.',
        bodyEn:
          'Load any PDF into Edit PDF to place crisp text boxes in Amiri, Cairo, Tajawal, or Almarai, draw freehand annotations, highlight clauses, insert arrows or shapes, and export completely watermark-free.',
      },
      {
        headingAr: '2. تصميم مستندات من الصفر وترقيم الصفحات بمرونة',
        headingEn: '2. Authoring From Scratch & Smart Pagination',
        bodyAr:
          'يتيح منشئ PDF كتابة البحوث والتقارير والجداول مع نقل الملف بنقرة واحدة إلى أداة ترقيم الصفحات لاختيار الأرقام العربية (1، 2) أو الهندية المشرقية (١، ٢) وتخطي صفحة الغلاف إذا لزم الأمر.',
        bodyEn:
          'Use Create PDF to draft formatted reports and tables, then send your file in one click to Add Page Numbers for Western or Eastern Arabic numerals with custom cover-page skipping.',
      },
    ],
  },
  {
    id: 'electronic-signature-and-pdf-security',
    slug: 'electronic-signature-and-pdf-security',
    shortTitleAr: 'دليل التوقيع الإلكتروني وأمان وتشفير PDF',
    shortTitleEn: 'E-Signatures, Encryption, Redaction & Forensics Guide',
    titleAr: 'دليل حماية ملفات PDF: التوقيع الإلكتروني، التشفير، الشطب الآمن، وكشف التلاعب',
    titleEn: 'PDF Security Guide: Electronic Signatures, Encryption, Permanent Redaction & Forensics',
    metaDescAr:
      'كيف تحمي عقودك ووثائقك السرية بالكامل داخل المتصفح عبر التوقيع والأختام الشفافة، كلمة المرور، الإتلاف الآمن للنصوص، وفحص البيانات الوصفية.',
    metaDescEn:
      'Protect confidential contracts locally in-browser using transparent stamps, password encryption, irreversible text redaction, and tampering forensics.',
    categoryAr: 'الأمان والتوقيع',
    categoryEn: 'Security & Signatures',
    readTimeMin: 6,
    datePublished: '2026-02-14',
    dateModified: SITE_LAST_UPDATED,
    relatedToolIds: ['signature', 'protect', 'destruct', 'detect_modification', 'protect_content', 'watermark'],
    keywordsAr: ['توقيع pdf', 'تشفير pdf بكلمة سر', 'شطب معلومات سرية pdf', 'كشف تزوير pdf'],
    keywordsEn: ['sign pdf securely', 'redact pdf permanently', 'pdf forensics tampering check'],
    introAr:
      'تتطلب الوثائق القانونية والمالية أقصى درجات السرية. في MusnadPDF تتم كافة أدوات الحماية والتوقيع والتشفير والإتلاف محلياً 100% دون أن يغادر أي توقيع أو كلمة مرور جهازك.',
    introEn:
      'Legal agreements, identity records, and financial statements demand uncompromising security. All signing, encryption, redaction, and forensic inspection tools in MusnadPDF run 100% locally so signatures and passwords never touch external servers.',
    sections: [
      {
        headingAr: '1. التوقيع الإلكتروني والأختام الشفافة والعلامة المائية',
        headingEn: '1. Electronic Signatures, Transparent Stamps & Watermarks',
        bodyAr:
          'ارسم توقيعك باليد أو القلم، أو اكتب اسمك، أو ارفع صورة ختم مؤسسي مع إزالة الخلفية البيضاء تلقائياً. ولحماية حقوق الملكية، أضف علامة مائية نصية أو شعاراً شفافاً على جميع الصفحات.',
        bodyEn:
          'Draw fluid freehand signatures, generate styled typed signatures, or upload photographed stamps with automatic white-background cleanup. Brand documents further using diagonal Watermark PDF overlays.',
      },
      {
        headingAr: '2. الفرق بين التشفير والشطب النهائي (الإتلاف الآمن)',
        headingEn: '2. Password Encryption vs. Irreversible Redaction',
        bodyAr:
          'يمنع التشفير فتح الملف بدون كلمة المرور، بينما تُزيل أداة الإتلاف الآمن (Redact) البيانات السرية نهائياً من طبقة النص نفسها بحيث لا يمكن نسخها أو إزالة التظليل الأسود من فوقها أبداً.',
        bodyEn:
          'Encryption locks file access behind a password, whereas Redact PDF permanently strips underlying text vectors behind black boxes so sensitive IDs or amounts can never be copied or recovered.',
      },
      {
        headingAr: '3. الفحص الجنائي وكشف التعديلات التراكمية',
        headingEn: '3. Metadata Forensics & Tampering Detection',
        bodyAr:
          'تقرأ أداة كشف التعديلات تواريخ الإنشاء وآخر تعديل والبرنامج المنشئ وسجل التحديثات الداخلية (XREF) لمساعدتك في التحقق من سلامة الوثائق المستلمة.',
        bodyEn:
          'Detect Tampering inspects internal creation/modification timestamps, producer software tags, and incremental XREF revisions to surface signs of post-export editing.',
      },
    ],
  },
  {
    id: 'ai-pdf-translation-gemini-4-flash',
    slug: 'ai-pdf-translation-gemini-4-flash',
    shortTitleAr: 'دليل ترجمة PDF عبر Gemini 4 Flash والخصوصية',
    shortTitleEn: 'AI PDF Translation with Gemini 4 Flash & Privacy Guide',
    titleAr: 'ترجمة مستندات PDF بدقة سياقية عبر Gemini 4 Flash وآلية الخصوصية – MusnadPDF',
    titleEn: 'Idiomatic PDF Translation Powered by Gemini 4 Flash & Privacy Architecture',
    metaDescAr:
      'شرح آلية ترجمة ملفات PDF بالذكاء الاصطناعي في MusnadPDF عبر نموذج Gemini 4 Flash، ولماذا تُعد الأداة الوحيدة المتصلة سحابياً مع عدم تخزين الملفات.',
    metaDescEn:
      'Learn how MusnadPDF translates PDF documents idiomatically using Gemini 4 Flash while parsing and rebuilding PDFs locally with zero file storage.',
    categoryAr: 'الترجمة والذكاء الاصطناعي',
    categoryEn: 'AI Translation & Privacy',
    readTimeMin: 5,
    datePublished: '2026-03-01',
    dateModified: SITE_LAST_UPDATED,
    relatedToolIds: ['translate_pdf', 'convert_from_pdf', 'compare_pdf'],
    keywordsAr: ['ترجمة pdf Gemini 4 Flash', 'ترجمة ملفات pdf بدقة', 'خصوصية ترجمة pdf'],
    keywordsEn: ['translate pdf Gemini 4 Flash', 'idiomatic pdf translation', 'MusnadPDF translation privacy'],
    introAr:
      'تجمع أداة ترجمة PDF بين القراءة والتصدير المحلي داخل متصفحك وبين قوة الفهم السياقي لنموذج Gemini 4 Flash لتقديم ترجمة طبيعية تتجنب الترجمة الحرفية وتصون الأرقام والتواريخ والمصطلحات.',
    introEn:
      'MusnadPDF Translate combines local in-browser PDF parsing and document reconstruction with the contextual intelligence of Gemini 4 Flash to deliver fluent idiomatic translations that preserve figures, dates, and domain terms.',
    sections: [
      {
        headingAr: '1. ترجمة طبيعية سياقية لا حرفية',
        headingEn: '1. Context-Aware Idiomatic Translation',
        bodyAr:
          'بدلاً من ترجمة المصطلحات والتعابير المجازية كلمة بكلمة، يضبط المحرك صياغة الجمل بما يلائم اللغة الهدف مع فحص آلي لجودة المخرجات لضمان عدم اقتصاص أي فقرة أو بقاء نص غير مترجم.',
        bodyEn:
          'Rather than word-for-word literal substitution, the translation pipeline translates idioms and compound terms by real-world meaning and validates output completeness automatically.',
      },
      {
        headingAr: '2. شفافية الخصوصية: الاستثناء الوحيد في المنصة',
        headingEn: '2. Transparent Privacy: The Sole Cloud Exception',
        bodyAr:
          'تعمل الأدوات الـ 26 الأخرى في MusnadPDF محلياً بالكامل بدون إنترنت. أما في أداة ترجمة PDF فقط، فيجري استخراج النصوص وبناء الـ PDF النهائي محلياً داخل متصفحك، بينما تُرسل المقاطع النصية فقط مؤقتاً عبر HTTPS مشفر إلى نموذج Gemini 4 Flash للترجمة دون تخزين أو أرشفة ملفاتك.',
        bodyEn:
          'The other 26 core tools in MusnadPDF execute 100% locally offline. Solely for AI PDF Translation, extracted text snippets are sent over encrypted HTTPS to Gemini 4 Flash for translation while parsing and final PDF generation happen locally without storing your documents.',
      },
    ],
  },
  {
    id: 'scan-convert-and-repair-pdf',
    slug: 'scan-convert-and-repair-pdf',
    shortTitleAr: 'دليل المسح الضوئي وتحويل الوورد والصور وإصلاح PDF',
    shortTitleEn: 'Scanning, Word/Image Conversion & PDF Repair Guide',
    titleAr: 'تحويل الوورد والصور، مسح الأوراق بالكاميرا، وإصلاح ملفات PDF المعطوبة – MusnadPDF',
    titleEn: 'Convert Word & Images, Scan Paper via Camera & Repair Corrupted PDFs Locally',
    metaDescAr:
      'حوّل مستندات Word (DOCX) والصور إلى PDF أو استخرج النصوص والصور بدقة عالية، وصوّر أوراقك بالكاميرا، ورمّم الملفات التالفة محلياً.',
    metaDescEn:
      'Convert DOCX and images into PDF, export high-DPI page renders, scan documents with camera auto-cropping, and recover broken PDF files offline.',
    categoryAr: 'التحويل والإصلاح',
    categoryEn: 'Conversion & Recovery',
    readTimeMin: 5,
    datePublished: '2026-03-10',
    dateModified: SITE_LAST_UPDATED,
    relatedToolIds: ['convert_to_pdf', 'convert_from_pdf', 'image_to_pdf', 'pdf_to_image', 'paper_to_pdf', 'repair'],
    keywordsAr: ['تحويل وورد الى pdf', 'مسح الاوراق بالكاميرا pdf', 'اصلاح ملف pdf تالف', 'صور الى pdf'],
    keywordsEn: ['word docx to pdf', 'scan paper to pdf camera', 'repair broken pdf offline'],
    introAr:
      'سواء كنت بحاجة إلى تحويل تقرير Word أو لقطات صور إلى ملف PDF جاهز للطباعة، أو أرشفة أوراق فواتير بكاميرا الهاتف، أو استعادة ملف PDF تالف توقف عن الفتح، تجمع هذه الأدوات كل الحلول في واجهة محلية واحدة.',
    introEn:
      'Whether converting Word reports or photos into print-ready PDFs, digitizing paper receipts with your mobile camera, or salvaging a damaged PDF file that refuses to open, these offline utilities handle the full lifecycle cleanly.',
    sections: [
      {
        headingAr: '1. التحويل المتبادل بين PDF والوورد والصور',
        headingEn: '1. Seamless Word, Text & Image Conversions',
        bodyAr:
          'استخدم تحويل إلى PDF لمستندات DOCX والنصوص، وتحويل الصور إلى PDF لجمع JPG وPNG وWebP، أو تحويل PDF إلى صور وحزم ZIP مضغوطة بدقة واضحة.',
        bodyEn:
          'Turn DOCX documents into PDFs, compile JPG/PNG/WebP images into organized multi-page PDFs, or export high-DPI images bundled cleanly as a ZIP archive.',
      },
      {
        headingAr: '2. الماسح الضوئي بالكاميرا وإصلاح الملفات التالفة',
        headingEn: '2. Camera Paper Scanner & Corrupted PDF Recovery',
        bodyAr:
          'يوفر مسح الأوراق بالكاميرا قصاً ذكياً للحواف وفلاتر تحسين التباين، بينما تعيد أداة إصلاح PDF بناء جداول المراجع التالفة (XREF) لاستعادة الصفحات القابلة للقراءة.',
        bodyEn:
          'Scan to PDF trims edges and boosts document contrast like an office scanner, while Repair PDF rebuilds damaged cross-reference tables to recover readable pages.',
      },
    ],
  },
];

export function getGuideBySlug(rawSlug: string): GuideArticle | undefined {
  const normalized = decodeURIComponent(rawSlug || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
  if (!normalized) return undefined;
  return GUIDES_ARTICLES.find(
    (g) => g.slug.toLowerCase() === normalized || g.id.toLowerCase() === normalized
  );
}
