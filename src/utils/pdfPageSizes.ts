export type PageSizeCategory = 'arabic_historic' | 'standard_global' | 'japanese' | 'chinese_asian' | 'asian_special' | 'iso' | 'ansi_arch';

export interface PageSizeDefinition {
  id: string;
  nameAr: string;
  nameEn: string;
  category: PageSizeCategory;
  widthMm: number;
  heightMm: number;
  descriptionAr?: string;
  descriptionEn?: string;
}

export interface PageSizeCategoryMeta {
  id: PageSizeCategory | 'all' | 'custom';
  nameAr: string;
  nameEn: string;
  shortNameAr: string;
  descriptionAr: string;
  descriptionEn: string;
}

export const PAGE_SIZE_CATEGORIES_META: PageSizeCategoryMeta[] = [
  {
    id: 'all',
    nameAr: 'جميع المقاسات والقطوع',
    nameEn: 'All Sizes & Cuts',
    shortNameAr: 'الكل',
    descriptionAr: 'استعراض كافة المقاسات والقطوع الإسلامية والعالمية واليابانية والـ ISO',
    descriptionEn: 'Browse all available sizes, Islamic, global, Japanese, and ISO formats.'
  },
  {
    id: 'arabic_historic',
    nameAr: 'القطوع الإسلامية والتراثية المعتمدة',
    nameEn: 'Islamic & Heritage Manuscript Cuts',
    shortNameAr: 'الإسلامية والتراثية',
    descriptionAr: 'قطوع المصاحف الشريفة والمخطوطات الإسلامية والدواوين (المصحف، الثمن، الربع، الروعي، الوزيري...)',
    descriptionEn: 'Historic Islamic manuscripts, Quran formats, and classical book cuts.'
  },
  {
    id: 'standard_global',
    nameAr: 'المقاسات القياسية والعالمية',
    nameEn: 'Standard & Global Sizes',
    shortNameAr: 'القياسية والعالمية',
    descriptionAr: 'المقاسات المكتبية المعتمدة عالمياً للطباعة والنشر والمستندات (A4, Letter, Legal, Tabloid...)',
    descriptionEn: 'Globally recognized standard office, document, and publication formats.'
  },
  {
    id: 'asian_special',
    nameAr: 'المقاسات اليابانية والآسيوية (JIS)',
    nameEn: 'Japanese & Asian Sizes (JIS)',
    shortNameAr: 'اليابانية والآسيوية',
    descriptionAr: 'المقاسات اليابانية JIS التقليدية والحديثة وأظرف وبطاقات البريد (JIS B, Shiroku-ban, Hagaki...)',
    descriptionEn: 'Japanese Industrial Standards (JIS) and Asian book and envelope formats.'
  },
  {
    id: 'iso',
    nameAr: 'مقاسات المنظمة الدولية ISO (A / B / C)',
    nameEn: 'ISO International Standards (A / B / C)',
    shortNameAr: 'مقاسات ISO الدولية',
    descriptionAr: 'معايير المنظمة الدولية ISO لسلاسل الورق A و B والمظاريف الرسمية C',
    descriptionEn: 'Official ISO 216 paper sizes including A, B series and C envelopes.'
  },
  {
    id: 'ansi_arch',
    nameAr: 'المقاسات الهندسية والمعمارية (ANSI & ARCH)',
    nameEn: 'Engineering & Architectural (ANSI / ARCH)',
    shortNameAr: 'الهندسية والمعمارية',
    descriptionAr: 'المخططات الهندسية ورسومات البناء والمعمار القياسية الأمريكية والدولية',
    descriptionEn: 'Standard North American engineering and architectural drawing formats.'
  },
  {
    id: 'custom',
    nameAr: 'تحديد مخصص يدوي',
    nameEn: 'Custom Dimensions',
    shortNameAr: 'تحديد مخصص',
    descriptionAr: 'إدخال أبعاد وقياسات مخصصة بدقة بالسم أو الملم أو البوصة أو النقاط',
    descriptionEn: 'Set custom width and height with real-time conversion across all units.'
  }
];

export function getCategoryBadgeLabel(category: PageSizeCategory | string, lang: string = 'ar'): string {
  switch (category) {
    case 'arabic_historic':
      return lang === 'en' ? 'Islamic & Heritage' : 'إسلامي وتراثي';
    case 'standard_global':
      return lang === 'en' ? 'Global Standard' : 'عالمي وقياسي';
    case 'asian_special':
      return lang === 'en' ? 'Japanese & Asian' : 'ياباني وآسيوي';
    case 'iso':
      return lang === 'en' ? 'ISO Standard' : 'ISO دولي';
    case 'ansi_arch':
      return lang === 'en' ? 'ANSI & Arch' : 'هندسي ومعماري';
    default:
      return category;
  }
}

export const PAGE_SIZES: PageSizeDefinition[] = [
  // ==================== 1. القطوع الإسلامية والتراثية المعتمدة (Islamic & Heritage Cuts) ====================
  {
    id: 'AR_THUMUN',
    nameAr: 'قطع الثمن الإسلامي التراثي (17 × 25 سم)',
    nameEn: 'Thumun Islamic Cut (17 x 25 cm)',
    category: 'arabic_historic',
    widthMm: 170,
    heightMm: 250,
    descriptionAr: 'القطع القياسي الأشهر للكتب الإسلامية والدراسات التراثية والدواوين وتفاسير القرآن.',
    descriptionEn: 'The most popular standard Islamic book size for scholarly texts and collections.'
  },
  {
    id: 'AR_RAWAI_MUSHAFF',
    nameAr: 'قطع الروعي / المصحف الشريفي الكبير (35 × 50 سم)',
    nameEn: 'Rawai / Grand Quran Cut (35 x 50 cm)',
    category: 'arabic_historic',
    widthMm: 350,
    heightMm: 500,
    descriptionAr: 'المقاس المعتمد لكتابة وتذهيب المصاحف الشريفة والمجلدات الفقهية الكبيرة.',
    descriptionEn: 'Traditional size for grand Qurans and heavy encyclopedic volumes.'
  },
  {
    id: 'AR_QURAN_POCKET',
    nameAr: 'مصحف الجيب الإسلامي (8 × 12 سم)',
    nameEn: 'Pocket Quran Size (8 x 12 cm)',
    category: 'arabic_historic',
    widthMm: 80,
    heightMm: 120,
    descriptionAr: 'مقاس مصحف الجيب الصغير المعتمد للأذكار والأسفار والحفظ الفردي.',
    descriptionEn: 'Classic portable Islamic pocket Quran size for travel and memorization.'
  },
  {
    id: 'AR_QURAN_JAWAMI',
    nameAr: 'قطع المصحف الجوامعي الكبير (28 × 40 سم)',
    nameEn: 'Grand Jawami Quran Cut (28 x 40 cm)',
    category: 'arabic_historic',
    widthMm: 280,
    heightMm: 400,
    descriptionAr: 'مقاس المصاحف الجوامعية الكبيرة المخصصة للمساجد والمحاريب ودور العلم.',
    descriptionEn: 'Large Jawami size dedicated to mosque pulpits and grand recitation stands.'
  },
  {
    id: 'AR_NISFI',
    nameAr: 'قطع النصفي (50 × 70 سم)',
    nameEn: 'Nisfi Cut (50 x 70 cm)',
    category: 'arabic_historic',
    widthMm: 500,
    heightMm: 700,
    descriptionAr: 'من أكبر القطوع التراثية للمخطوطات والخرائط السلطانية والكتب الجليلة.',
    descriptionEn: 'Large traditional cut for manuscripts, royal maps, and grand books.'
  },
  {
    id: 'AR_MUTHAMMAN',
    nameAr: 'قطع المثمّن التراثي (14 × 21 سم)',
    nameEn: 'Muthamman Cut (14 x 21 cm)',
    category: 'arabic_historic',
    widthMm: 140,
    heightMm: 210,
    descriptionAr: 'قطع تراثي متناسب دقيق اعتُمد للمتون الفقهية وشروح أصول الدين.',
    descriptionEn: 'Traditional Islamic proportional cut for legal compendiums and treatises.'
  },
  {
    id: 'AR_THULUTH',
    nameAr: 'قطع الثلث (33 × 50 سم)',
    nameEn: 'Thuluth Cut (33 x 50 cm)',
    category: 'arabic_historic',
    widthMm: 330,
    heightMm: 500,
    descriptionAr: 'قطع تاريخي متناسب مع خط الثلث واللوحات الخطية الفاخرة.',
    descriptionEn: 'Historic size optimized for Thuluth calligraphy and artworks.'
  },
  {
    id: 'AR_RUBA',
    nameAr: 'قطع الربع (25 × 35 سم)',
    nameEn: 'Ruba Cut (25 x 35 cm)',
    category: 'arabic_historic',
    widthMm: 250,
    heightMm: 350,
    descriptionAr: 'قطع مستخدم في المخطوطات والمدونات التراثية الكبيرة.',
    descriptionEn: 'Widespread size in heritage manuscripts and scholarly volumes.'
  },
  {
    id: 'AR_SUDUS',
    nameAr: 'قطع السدس (22 × 33 سم)',
    nameEn: 'Sudus Cut (22 x 33 cm)',
    category: 'arabic_historic',
    widthMm: 220,
    heightMm: 330,
    descriptionAr: 'مقاس متوازن بين الطول والعرض للكتب التعليمية والمؤلفات.',
    descriptionEn: 'Balanced historic ratio for educational and scientific works.'
  },
  {
    id: 'AR_NISF_THUMUN',
    nameAr: 'قطع نصف الثمن (12.5 × 17.5 سم)',
    nameEn: 'Half-Thumun Cut (12.5 x 17.5 cm)',
    category: 'arabic_historic',
    widthMm: 125,
    heightMm: 175,
    descriptionAr: 'قطع متوسط ومريح للقراءة الفردية والرسائل المختصرة.',
    descriptionEn: 'Medium comfortable size for personal reading and treatises.'
  },
  {
    id: 'AR_MURABBA',
    nameAr: 'القطع المربّع التراثي (20 × 20 سم)',
    nameEn: 'Square Heritage Cut (20 x 20 cm)',
    category: 'arabic_historic',
    widthMm: 200,
    heightMm: 200,
    descriptionAr: 'قطع مربع متناسق يكثر استخدامه في كتب التصوف والقصائد والخط العربي.',
    descriptionEn: 'Symmetrical square layout used for poetry, art, and geometry.'
  },
  {
    id: 'AR_BAGHDADI',
    nameAr: 'قطع البغدادي (24 × 34 سم)',
    nameEn: 'Baghdadi Cut (24 x 34 cm)',
    category: 'arabic_historic',
    widthMm: 240,
    heightMm: 340,
    descriptionAr: 'قطع تاريخي منسوب لمدونات بغداد التراثية والمكتبات العباسية.',
    descriptionEn: 'Historic size named after Abbasid Baghdad manuscript traditions.'
  },
  {
    id: 'AR_SHAMI',
    nameAr: 'قطع الشامي (22 × 30 سم)',
    nameEn: 'Shami Cut (22 x 30 cm)',
    category: 'arabic_historic',
    widthMm: 220,
    heightMm: 300,
    descriptionAr: 'قطع المخطوطات الشامية والمجلدات التاريخية في دمشق وحلب.',
    descriptionEn: 'Levantine manuscript tradition size from Damascus and Aleppo.'
  },
  {
    id: 'AR_MISRI',
    nameAr: 'قطع المصري (20 × 28 سم)',
    nameEn: 'Egyptian Cut (20 x 28 cm)',
    category: 'arabic_historic',
    widthMm: 200,
    heightMm: 280,
    descriptionAr: 'قطع مطابع القاهرة التراثية والموسوعات الفقهية والأدبية.',
    descriptionEn: 'Traditional Cairo printing presses and scholarly encyclopedias.'
  },
  {
    id: 'AR_MAJARI',
    nameAr: 'قطع المجري (18 × 26 سم)',
    nameEn: 'Majari Cut (18 x 26 cm)',
    category: 'arabic_historic',
    widthMm: 180,
    heightMm: 260,
    descriptionAr: 'قطع كلاسيكي معتمد في دواوين الشعر والمجموعات العلمية.',
    descriptionEn: 'Classic proportion for poetry collections and scientific notes.'
  },
  {
    id: 'AR_DASHT',
    nameAr: 'قطع الدشت (15 × 22 سم)',
    nameEn: 'Dasht Cut (15 x 22 cm)',
    category: 'arabic_historic',
    widthMm: 150,
    heightMm: 220,
    descriptionAr: 'قطع لطيف للأوراق والمذكرات والشروح والتفاسير الميسرة.',
    descriptionEn: 'Handy size for commentaries, notes, and simplified texts.'
  },
  {
    id: 'AR_WAZIRI',
    nameAr: 'قطع الوزيري (17 × 24 سم)',
    nameEn: 'Waziri Cut (17 x 24 cm)',
    category: 'arabic_historic',
    widthMm: 170,
    heightMm: 240,
    descriptionAr: 'المقاس الوزيري الأنيق المعتمد في المكاتبات الرسمية والكتب المرموقة.',
    descriptionEn: 'Elegantly proportioned size for official correspondence and books.'
  },
  {
    id: 'AR_JAIB',
    nameAr: 'قطع الجيب التراثي (10 × 15 سم)',
    nameEn: 'Pocket Cut (10 x 15 cm)',
    category: 'arabic_historic',
    widthMm: 100,
    heightMm: 150,
    descriptionAr: 'قطع صغير محمول للمتون والمناسك والأذكار والكتيبات.',
    descriptionEn: 'Compact portable size for prayer books, treatises, and guides.'
  },
  {
    id: 'AR_MAKHTOOT_STANDARD',
    nameAr: 'قطع المخطوط المعتاد (16 × 24 سم)',
    nameEn: 'Standard Manuscript Cut (16 x 24 cm)',
    category: 'arabic_historic',
    widthMm: 160,
    heightMm: 240,
    descriptionAr: 'المقاس الأكثر شيوعاً في المخطوطات العربية المحفوظة بالمكتبات العالمية.',
    descriptionEn: 'The most common standard for Arabic manuscripts worldwide.'
  },
  {
    id: 'AR_SIJILL',
    nameAr: 'قطع السجل الطولي (15 × 40 سم)',
    nameEn: 'Scroll / Sijill Cut (15 x 40 cm)',
    category: 'arabic_historic',
    widthMm: 150,
    heightMm: 400,
    descriptionAr: 'قطع طولي ممتد يحاكي السجلات والمراسيم واللفائف العثمانية والتاريخية.',
    descriptionEn: 'Elongated scroll format matching Ottoman registers and royal decrees.'
  },
  {
    id: 'AR_RIQAA',
    nameAr: 'قطع الرقاع (10 × 20 سم)',
    nameEn: 'Riqaa Cut (10 x 20 cm)',
    category: 'arabic_historic',
    widthMm: 100,
    heightMm: 200,
    descriptionAr: 'قطع مستطيل مرن مخصص للرقاع والإجازات والوثائق العرفية.',
    descriptionEn: 'Rectangular size traditionally used for certificates and decrees.'
  },
  {
    id: 'AR_HAWASHI',
    nameAr: 'قطع الحواشي والتعليقات (12 × 24 سم)',
    nameEn: 'Marginal Notes Cut (12 x 24 cm)',
    category: 'arabic_historic',
    widthMm: 120,
    heightMm: 240,
    descriptionAr: 'مصمم خصيصاً مع هامش واسع يستوعب الشروح والحواشي الجانبية.',
    descriptionEn: 'Designed with wide side margins for extensive commentaries.'
  },

  // ==================== 2. المقاسات القياسية والعالمية (Standard & Global Sizes) ====================
  { id: 'ISO_A4', nameAr: 'ISO A4 (210 × 297 مم)', nameEn: 'A4 Standard (210 x 297 mm)', category: 'standard_global', widthMm: 210, heightMm: 297 },
  { id: 'US_LETTER', nameAr: 'US Letter (215.9 × 279.4 مم)', nameEn: 'US Letter (8.5 x 11 in)', category: 'standard_global', widthMm: 215.9, heightMm: 279.4 },
  { id: 'US_LEGAL', nameAr: 'US Legal (215.9 × 355.6 مم)', nameEn: 'US Legal (8.5 x 14 in)', category: 'standard_global', widthMm: 215.9, heightMm: 355.6 },
  { id: 'ISO_A3', nameAr: 'ISO A3 (297 × 420 مم)', nameEn: 'A3 Standard (297 x 420 mm)', category: 'standard_global', widthMm: 297, heightMm: 420 },
  { id: 'ISO_A5', nameAr: 'ISO A5 (148 × 210 مم)', nameEn: 'A5 Notebook (148 x 210 mm)', category: 'standard_global', widthMm: 148, heightMm: 210 },
  { id: 'ISO_A0', nameAr: 'ISO A0 (841 × 1189 مم)', nameEn: 'A0 Poster (841 x 1189 mm)', category: 'iso', widthMm: 841, heightMm: 1189 },
  { id: 'ISO_A1', nameAr: 'ISO A1 (594 × 841 مم)', nameEn: 'A1 Plan (594 x 841 mm)', category: 'iso', widthMm: 594, heightMm: 841 },
  { id: 'ISO_A2', nameAr: 'ISO A2 (420 × 594 مم)', nameEn: 'A2 Drawing (420 x 594 mm)', category: 'iso', widthMm: 420, heightMm: 594 },
  { id: 'ISO_A6', nameAr: 'ISO A6 (105 × 148 مم)', nameEn: 'A6 Postcard (105 x 148 mm)', category: 'iso', widthMm: 105, heightMm: 148 },
  { id: 'ISO_A7', nameAr: 'ISO A7 (74 × 105 مم)', nameEn: 'A7 Card (74 x 105 mm)', category: 'iso', widthMm: 74, heightMm: 105 },
  { id: 'ISO_A8', nameAr: 'ISO A8 (52 × 74 مم)', nameEn: 'A8 Pocket (52 x 74 mm)', category: 'iso', widthMm: 52, heightMm: 74 },
  { id: 'ISO_A9', nameAr: 'ISO A9 (37 × 52 مم)', nameEn: 'A9 Micro (37 x 52 mm)', category: 'iso', widthMm: 37, heightMm: 52 },
  { id: 'ISO_A10', nameAr: 'ISO A10 (26 × 37 مم)', nameEn: 'A10 Label (26 x 37 mm)', category: 'iso', widthMm: 26, heightMm: 37 },

  { id: 'ISO_B0', nameAr: 'ISO B0 (1000 × 1414 مم)', nameEn: 'B0 Size (1000 x 1414 mm)', category: 'iso', widthMm: 1000, heightMm: 1414 },
  { id: 'ISO_B1', nameAr: 'ISO B1 (707 × 1000 مم)', nameEn: 'B1 Size (707 x 1000 mm)', category: 'iso', widthMm: 707, heightMm: 1000 },
  { id: 'ISO_B2', nameAr: 'ISO B2 (500 × 707 مم)', nameEn: 'B2 Size (500 x 707 mm)', category: 'iso', widthMm: 500, heightMm: 707 },
  { id: 'ISO_B3', nameAr: 'ISO B3 (353 × 500 مم)', nameEn: 'B3 Size (353 x 500 mm)', category: 'iso', widthMm: 353, heightMm: 500 },
  { id: 'ISO_B4', nameAr: 'ISO B4 (250 × 353 مم)', nameEn: 'B4 Size (250 x 353 mm)', category: 'iso', widthMm: 250, heightMm: 353 },
  { id: 'ISO_B5', nameAr: 'ISO B5 (176 × 250 مم)', nameEn: 'B5 Size (176 x 250 mm)', category: 'iso', widthMm: 176, heightMm: 250 },
  { id: 'ISO_B6', nameAr: 'ISO B6 (125 × 176 مم)', nameEn: 'B6 Size (125 x 176 mm)', category: 'iso', widthMm: 125, heightMm: 176 },
  { id: 'ISO_B7', nameAr: 'ISO B7 (88 × 125 مم)', nameEn: 'B7 Size (88 x 125 mm)', category: 'iso', widthMm: 88, heightMm: 125 },
  { id: 'ISO_B8', nameAr: 'ISO B8 (62 × 88 مم)', nameEn: 'B8 Size (62 x 88 mm)', category: 'iso', widthMm: 62, heightMm: 88 },
  { id: 'ISO_B9', nameAr: 'ISO B9 (44 × 62 مم)', nameEn: 'B9 Size (44 x 62 mm)', category: 'iso', widthMm: 44, heightMm: 62 },
  { id: 'ISO_B10', nameAr: 'ISO B10 (31 × 44 مم)', nameEn: 'B10 Size (31 x 44 mm)', category: 'iso', widthMm: 31, heightMm: 44 },

  { id: 'ISO_C0', nameAr: 'ISO C0 (917 × 1297 مم)', nameEn: 'C0 Envelope (917 x 1297 mm)', category: 'iso', widthMm: 917, heightMm: 1297 },
  { id: 'ISO_C1', nameAr: 'ISO C1 (648 × 917 مم)', nameEn: 'C1 Envelope (648 x 917 mm)', category: 'iso', widthMm: 648, heightMm: 917 },
  { id: 'ISO_C2', nameAr: 'ISO C2 (458 × 648 مم)', nameEn: 'C2 Envelope (458 x 648 mm)', category: 'iso', widthMm: 458, heightMm: 648 },
  { id: 'ISO_C3', nameAr: 'ISO C3 (324 × 458 مم)', nameEn: 'C3 Envelope (324 x 458 mm)', category: 'iso', widthMm: 324, heightMm: 458 },
  { id: 'ISO_C4', nameAr: 'ISO C4 (229 × 324 مم)', nameEn: 'C4 Envelope (229 x 324 mm)', category: 'iso', widthMm: 229, heightMm: 324 },
  { id: 'ISO_C5', nameAr: 'ISO C5 (162 × 229 مم)', nameEn: 'C5 Envelope (162 x 229 mm)', category: 'iso', widthMm: 162, heightMm: 229 },
  { id: 'ISO_C6', nameAr: 'ISO C6 (114 × 162 مم)', nameEn: 'C6 Envelope (114 x 162 mm)', category: 'iso', widthMm: 114, heightMm: 162 },
  { id: 'ISO_C7', nameAr: 'ISO C7 (81 × 114 مم)', nameEn: 'C7 Envelope (81 x 114 mm)', category: 'iso', widthMm: 81, heightMm: 114 },

  { id: 'ANSI_A', nameAr: 'ANSI A / Letter (215.9 × 279.4 مم)', nameEn: 'ANSI A (8.5 x 11 in)', category: 'ansi_arch', widthMm: 215.9, heightMm: 279.4 },
  { id: 'ANSI_B', nameAr: 'ANSI B / Ledger (279.4 × 431.8 مم)', nameEn: 'ANSI B (11 x 17 in)', category: 'ansi_arch', widthMm: 279.4, heightMm: 431.8 },
  { id: 'ANSI_C', nameAr: 'ANSI C (432 × 559 مم)', nameEn: 'ANSI C (17 x 22 in)', category: 'ansi_arch', widthMm: 432, heightMm: 559 },
  { id: 'ANSI_D', nameAr: 'ANSI D (559 × 864 مم)', nameEn: 'ANSI D (22 x 34 in)', category: 'ansi_arch', widthMm: 559, heightMm: 864 },
  { id: 'ANSI_E', nameAr: 'ANSI E (864 × 1118 مم)', nameEn: 'ANSI E (34 x 44 in)', category: 'ansi_arch', widthMm: 864, heightMm: 1118 },
  { id: 'ANSI_F', nameAr: 'ANSI F (711 × 1016 مم)', nameEn: 'ANSI F (28 x 40 in)', category: 'ansi_arch', widthMm: 711, heightMm: 1016 },

  { id: 'ARCH_A', nameAr: 'Arch A (229 × 305 مم)', nameEn: 'Arch A (9 x 12 in)', category: 'ansi_arch', widthMm: 229, heightMm: 305 },
  { id: 'ARCH_B', nameAr: 'Arch B (305 × 457 مم)', nameEn: 'Arch B (12 x 18 in)', category: 'ansi_arch', widthMm: 305, heightMm: 457 },
  { id: 'ARCH_C', nameAr: 'Arch C (457 × 610 مم)', nameEn: 'Arch C (18 x 24 in)', category: 'ansi_arch', widthMm: 457, heightMm: 610 },
  { id: 'ARCH_D', nameAr: 'Arch D (610 × 914 مم)', nameEn: 'Arch D (24 x 36 in)', category: 'ansi_arch', widthMm: 610, heightMm: 914 },
  { id: 'ARCH_E', nameAr: 'Arch E (914 × 1219 مم)', nameEn: 'Arch E (36 x 48 in)', category: 'ansi_arch', widthMm: 914, heightMm: 1219 },
  { id: 'ARCH_E1', nameAr: 'Arch E1 (762 × 1067 مم)', nameEn: 'Arch E1 (30 x 42 in)', category: 'ansi_arch', widthMm: 762, heightMm: 1067 },

  { id: 'US_TABLOID', nameAr: 'Tabloid / Ledger (279.4 × 431.8 مم)', nameEn: 'Tabloid / Ledger (11 x 17 in)', category: 'standard_global', widthMm: 279.4, heightMm: 431.8 },
  { id: 'JUNIOR_LEGAL', nameAr: 'Junior Legal (127 × 203.2 مم)', nameEn: 'Junior Legal (5 x 8 in)', category: 'standard_global', widthMm: 127, heightMm: 203.2 },
  { id: 'GOVERNMENT', nameAr: 'Government Legal (203.2 × 266.7 مم)', nameEn: 'Government (8 x 10.5 in)', category: 'standard_global', widthMm: 203.2, heightMm: 266.7 },
  { id: 'MONARCH', nameAr: 'Monarch (98.4 × 190.5 مم)', nameEn: 'Monarch Envelope (3.875 x 7.5 in)', category: 'standard_global', widthMm: 98.4, heightMm: 190.5 },
  { id: 'QUARTO', nameAr: 'Quarto (203.2 × 254 مم)', nameEn: 'Quarto (8 x 10 in)', category: 'standard_global', widthMm: 203.2, heightMm: 254 },
  { id: 'SUPER_B', nameAr: 'Super B (330.2 × 482.6 مم)', nameEn: 'Super B (13 x 19 in)', category: 'standard_global', widthMm: 330.2, heightMm: 482.6 },
  { id: 'FOOLSCAP', nameAr: 'Foolscap (203.2 × 330.2 مم)', nameEn: 'Foolscap (8 x 13 in)', category: 'standard_global', widthMm: 203.2, heightMm: 330.2 },
  { id: 'INDEX_CARD_3X5', nameAr: 'بطاقة فهرسة 3×5 بوصة (76.2 × 127 مم)', nameEn: 'Index Card 3x5 in', category: 'standard_global', widthMm: 76.2, heightMm: 127 },
  { id: 'INDEX_CARD_4X6', nameAr: 'بطاقة فهرسة 4×6 بوصة (101.6 × 152.4 مم)', nameEn: 'Index Card 4x6 in', category: 'standard_global', widthMm: 101.6, heightMm: 152.4 },
  { id: 'INDEX_CARD_5X8', nameAr: 'بطاقة فهرسة 5×8 بوصة (127 × 203.2 مم)', nameEn: 'Index Card 5x8 in', category: 'standard_global', widthMm: 127, heightMm: 203.2 },

  // ==================== 4. المقاسات اليابانية (Japanese Sizes) ====================
  { id: 'JIS_B0', nameAr: 'JIS B0 الياباني (1030 × 1456 مم)', nameEn: 'JIS B0 (1030 x 1456 mm)', category: 'japanese', widthMm: 1030, heightMm: 1456, descriptionAr: 'المقاس الياباني الصناعي الأكبر للخرائط والملصقات الضخمة.' },
  { id: 'JIS_B1', nameAr: 'JIS B1 الياباني (728 × 1030 مم)', nameEn: 'JIS B1 (728 x 1030 mm)', category: 'japanese', widthMm: 728, heightMm: 1030, descriptionAr: 'مقاس الملصقات والإعلانات اليابانية الكبرى.' },
  { id: 'JIS_B2', nameAr: 'JIS B2 الياباني (515 × 728 مم)', nameEn: 'JIS B2 (515 x 728 mm)', category: 'japanese', widthMm: 515, heightMm: 728, descriptionAr: 'مقاس الملصقات الإعلانية والتقويمات الجدارية في اليابان.' },
  { id: 'JIS_B3', nameAr: 'JIS B3 الياباني (364 × 515 مم)', nameEn: 'JIS B3 (364 x 515 mm)', category: 'japanese', widthMm: 364, heightMm: 515, descriptionAr: 'مقاس الصحف والرسوم التخطيطية اليابانية.' },
  { id: 'JIS_B4', nameAr: 'JIS B4 الياباني (257 × 364 مم)', nameEn: 'JIS B4 (257 x 364 mm)', category: 'japanese', widthMm: 257, heightMm: 364, descriptionAr: 'المقاس الرسمي المعتمد في المدارس والصحف والمانغا في اليابان.' },
  { id: 'JIS_B5', nameAr: 'JIS B5 الياباني (182 × 257 مم)', nameEn: 'JIS B5 (182 x 257 mm)', category: 'japanese', widthMm: 182, heightMm: 257, descriptionAr: 'المقاس الأكثر شعبية واستخداماً في الكتب والدفاتر والمجلات اليابانية.' },
  { id: 'JIS_SHIROKU_BAN', nameAr: 'قطع شيروكوبان الياباني Shiroku-ban (127 × 188 مم)', nameEn: 'Shiroku-ban (127 x 188 mm)', category: 'japanese', widthMm: 127, heightMm: 188, descriptionAr: 'المقاس الياباني التقليدي الأشهر لطباعة الروايات والكتب الأدبية (四六判).' },
  { id: 'JIS_KIKU_BAN', nameAr: 'قطع كيكوبان الياباني Kiku-ban (152 × 218 مم)', nameEn: 'Kiku-ban (152 x 218 mm)', category: 'japanese', widthMm: 152, heightMm: 218, descriptionAr: 'المقاس الإمبراطوري الياباني المعتمد للمجلات الثقافية والكتب العلمية (菊判).' },
  { id: 'JIS_SHINSHO_BAN', nameAr: 'قطع شينشوبان الياباني Shinsho-ban (105 × 173 مم)', nameEn: 'Shinsho-ban (105 x 173 mm)', category: 'japanese', widthMm: 105, heightMm: 173, descriptionAr: 'قطع كتب الجيب والكتيبات الفكرية والمانغا في اليابان (新書判).' },
  { id: 'JIS_BUNKOBON', nameAr: 'قطع بونكوبون الياباني Bunkobon (105 × 148 مم)', nameEn: 'Bunkobon A6 (105 x 148 mm)', category: 'japanese', widthMm: 105, heightMm: 148, descriptionAr: 'مقاس كتب الجيب اليابانية الاقتصادية الفاخرة المعتمدة في طوكيو (文庫本).' },
  { id: 'JIS_EXEC', nameAr: 'JIS Executive الياباني (182 × 257 مم)', nameEn: 'JIS Exec (182 x 257 mm)', category: 'japanese', widthMm: 182, heightMm: 257 },
  { id: 'CHOU2', nameAr: 'ظرف Chou2 الياباني (119 × 277 مم)', nameEn: 'Chou2 envelope', category: 'japanese', widthMm: 119, heightMm: 277 },
  { id: 'CHOU3', nameAr: 'ظرف Chou3 الياباني (120 × 235 مم)', nameEn: 'Chou3 envelope', category: 'japanese', widthMm: 120, heightMm: 235 },
  { id: 'CHOU4', nameAr: 'ظرف Chou4 الياباني (90 × 205 مم)', nameEn: 'Chou4 envelope', category: 'japanese', widthMm: 90, heightMm: 205 },
  { id: 'HAGAKI', nameAr: 'بطاقة Hagaki اليابانية البريدية (100 × 148 مم)', nameEn: 'Hagaki Postcard (100 x 148 mm)', category: 'japanese', widthMm: 100, heightMm: 148, descriptionAr: 'بطاقة بريدية وبطاقة تهنئة يابانية قياسية رسمية.' },
  { id: 'OUFUKU', nameAr: 'بطاقة Oufuku Hagaki المزدوجة (148 × 200 مم)', nameEn: 'Oufuku Hagaki', category: 'japanese', widthMm: 148, heightMm: 200 },
  { id: 'YOU4', nameAr: 'ظرف You4 الياباني (105 × 235 مم)', nameEn: 'You4 envelope', category: 'japanese', widthMm: 105, heightMm: 235 },

  // ==================== 5. المقاسات الصينية والآسيوية (Chinese & Asian Sizes) ====================
  { id: 'PRC_16K', nameAr: 'PRC 16K الصيني (146 × 215 مم)', nameEn: 'PRC 16K (146 x 215 mm)', category: 'chinese_asian', widthMm: 146, heightMm: 215 },
  { id: 'PA_KAI', nameAr: 'Pa Kai الآسيوي (260 × 368 مم)', nameEn: 'Pa Kai (260 x 368 mm)', category: 'chinese_asian', widthMm: 260, heightMm: 368 },
  { id: 'DAI_PA_KAI', nameAr: 'Dai Pa Kai (275 × 395 مم)', nameEn: 'Dai Pa Kai (275 x 395 mm)', category: 'chinese_asian', widthMm: 275, heightMm: 395 },
  { id: 'JURRO_KU_KAI', nameAr: 'Jurro Ku Kai (197 × 273 مم)', nameEn: 'Jurro Ku Kai', category: 'chinese_asian', widthMm: 197, heightMm: 273 },
  { id: 'ROC_16K', nameAr: 'ROC 16K (195 × 270 مم)', nameEn: 'ROC 16K', category: 'chinese_asian', widthMm: 195, heightMm: 270 },
  { id: 'ROC_8K', nameAr: 'ROC 8K (270 × 390 مم)', nameEn: 'ROC 8K', category: 'chinese_asian', widthMm: 270, heightMm: 390 },

  // ==================== 6. مقاسات الكتب الكلاسيكية (Classic Book Sizes) ====================
  { id: 'ROYAL', nameAr: 'قطع رويال للكتب Royal Book Cut (152 × 229 مم)', nameEn: 'Royal Book (152 x 229 mm)', category: 'standard_global', widthMm: 152, heightMm: 229 },
  { id: 'CROWN', nameAr: 'قطع كراون للكتب Crown Book Cut (127 × 190 مم)', nameEn: 'Crown Book (127 x 190 mm)', category: 'standard_global', widthMm: 127, heightMm: 190 },
  { id: 'DEMY', nameAr: 'قطع ديمي للكتب Demy Book Cut (140 × 216 مم)', nameEn: 'Demy Book (140 x 216 mm)', category: 'standard_global', widthMm: 140, heightMm: 216 },
  { id: 'IMPERIAL', nameAr: 'قطع إمبريال Imperial Cut (190 × 279 مم)', nameEn: 'Imperial Cut (190 x 279 mm)', category: 'standard_global', widthMm: 190, heightMm: 279 },
  { id: 'OCTAVO', nameAr: 'قطع أوكتافو Octavo Book Cut (127 × 203 مم)', nameEn: 'Octavo Cut (127 x 203 mm)', category: 'standard_global', widthMm: 127, heightMm: 203 }
];

export type PageSizeUnit = 'cm' | 'mm' | 'in' | 'pt';

export interface UnitDefinition {
  key: PageSizeUnit;
  nameAr: string;
  nameEn: string;
  min: number;
  max: number;
  step: number;
  decimals: number;
}

export const PAGE_SIZE_UNITS: Record<PageSizeUnit, UnitDefinition> = {
  cm: {
    key: 'cm',
    nameAr: 'سم',
    nameEn: 'cm',
    min: 0.26,
    max: 55.87,
    step: 0.1,
    decimals: 2,
  },
  mm: {
    key: 'mm',
    nameAr: 'ملم',
    nameEn: 'mm',
    min: 2.6,
    max: 558.7,
    step: 1,
    decimals: 1,
  },
  in: {
    key: 'in',
    nameAr: 'بوصة',
    nameEn: 'inch',
    min: 0.1,
    max: 22,
    step: 0.05,
    decimals: 2,
  },
  pt: {
    key: 'pt',
    nameAr: 'نقطة',
    nameEn: 'point',
    min: 7.2,
    max: 1584,
    step: 1,
    decimals: 1,
  },
};

export function convertUnitToMm(val: number, unit: PageSizeUnit): number {
  switch (unit) {
    case 'cm':
      return val * 10;
    case 'mm':
      return val;
    case 'in':
      return val * 25.4;
    case 'pt':
      return (val * 25.4) / 72;
    default:
      return val * 10;
  }
}

export function convertMmToUnit(mm: number, unit: PageSizeUnit): number {
  let raw = 0;
  switch (unit) {
    case 'cm':
      raw = mm / 10;
      break;
    case 'mm':
      raw = mm;
      break;
    case 'in':
      raw = mm / 25.4;
      break;
    case 'pt':
      raw = (mm * 72) / 25.4;
      break;
    default:
      raw = mm / 10;
  }
  const config = PAGE_SIZE_UNITS[unit] || PAGE_SIZE_UNITS.cm;
  const factor = Math.pow(10, config.decimals);
  return Math.round(raw * factor) / factor;
}

export function clampUnitValue(val: number, unit: PageSizeUnit): number {
  const config = PAGE_SIZE_UNITS[unit] || PAGE_SIZE_UNITS.cm;
  if (isNaN(val) || val < config.min) return config.min;
  if (val > config.max) return config.max;
  return val;
}

export function getPageSizeById(id: string): PageSizeDefinition {
  if (id === 'CUSTOM') {
    return {
      id: 'CUSTOM',
      nameAr: 'تحديد مخصص',
      nameEn: 'Custom Dimensions',
      category: 'standard_global',
      widthMm: 210,
      heightMm: 297,
      descriptionAr: 'مقاس مخصص محدد يدوياً بالأبعاد والوحدة المختارة.',
      descriptionEn: 'Custom user-specified dimensions in selected unit.'
    };
  }
  const a4 = PAGE_SIZES.find((p) => p.id === 'ISO_A4');
  return PAGE_SIZES.find((p) => p.id === id) || a4 || PAGE_SIZES[0];
}
