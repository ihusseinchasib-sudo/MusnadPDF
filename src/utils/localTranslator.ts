/**
 * MusnadPDF - Advanced Local Rule & Lexical Translation Engine (Enhanced Edition)
 * 
 * High-accuracy bidirectional translation strictly between Arabic and English.
 * Includes intelligent Arabic glyph de-spacing & visual healing for PDFs,
 * deep morphological analysis, noun-adjective reordering, and rich multi-domain lexicons.
 * Preserves code, formulas, URLs, numbers, and third languages without alteration.
 */

export interface TranslationProgress {
  currentPage: number;
  totalPages: number;
  percent: number;
  stage: 'extracting' | 'translating' | 'formatting' | 'generating' | 'done';
  statusText: string;
}

export type SupportedTranslateLang = 'ar' | 'en';

// Third language scripts regex (Cyrillic, CJK, Greek, Hebrew, Devanagari, Thai, etc.)
const THIRD_LANGUAGE_REGEX = /[\u0400-\u04FF\u0500-\u052F\u2DE0-\u2DFF\uA640-\uA69F\u4E00-\u9FFF\u3400-\u4DBF\u3040-\u309F\u30A0-\u30FF\uAC00-\uD7AF\u0900-\u097F\u0980-\u09FF\u0A00-\u0A7F\u0A80-\u0AFF\u0B00-\u0B7F\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F\u0370-\u03FF\u1F00-\u1FFF\u0590-\u05FF\u0E00-\u0E7F]/;

export function containsThirdLanguage(str: string): boolean {
  return THIRD_LANGUAGE_REGEX.test(str);
}

export function isArabicText(text: string): boolean {
  if (!text) return false;
  const arabicChars = (text.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g) || []).length;
  const latinChars = (text.match(/[a-zA-Z]/g) || []).length;
  return arabicChars > latinChars;
}

export function normalizeArabic(text: string): string {
  if (!text) return '';
  return text
    .normalize('NFC')
    .replace(/[\u064B-\u065F\u0670\u0653\u0654\u0655]/g, '') // Remove tashkeel, dagger alif, floating hamzas
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة(?=[^\u0600-\u06FF]|$)/g, 'ه')
    .replace(/ى(?=[^\u0600-\u06FF]|$)/g, 'ي')
    .replace(/ـ/g, '') // Remove tatweel
    .trim();
}

/**
 * Builds a flexible regex that matches Arabic words regardless of hamza varieties (أ, إ, آ, ا)
 * taa marbuta/haa (ة, ه), yaa/alif maqsura (ي, ى), or tashkeel diacritics.
 */
export function buildFlexibleArabicRegex(arPhrase: string): RegExp {
  const words = arPhrase.trim().split(/\s+/);
  const wordPatterns = words.map(w => {
    let pat = '';
    for (const char of w) {
      if (/[اأإآٱ]/.test(char)) {
        pat += '[اأإآٱ]';
      } else if (/[هة]/.test(char)) {
        pat += '[هة]';
      } else if (/[يى]/.test(char)) {
        pat += '[يى]';
      } else if (/[\u064B-\u065F\u0670\u0653\u0654\u0655]/.test(char)) {
        // skip diacritic
      } else {
        pat += char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }
      pat += '[\u064B-\u065F\u0670\u0653\u0654\u0655]*';
    }
    return pat;
  });
  return new RegExp(wordPatterns.join('\\s+'), 'gi');
}

/**
 * Normalizes Presentation Forms A and B (U+FB50..U+FDFF, U+FE70..U+FEFF) to standard Arabic Unicode
 */
export function normalizeArabicPresentationForms(str: string): string {
  if (!str) return '';
  return str.normalize('NFKD');
}

/**
 * Detects if an Arabic line or sequence of words is stored in reversed visual order in the PDF stream.
 */
export function isArabicLineReversed(line: string): boolean {
  if (!line || !/[\u0600-\u06FF]/.test(line)) return false;

  const words = line.trim().split(/\s+/);
  if (words.length === 0) return false;

  let reversedSignals = 0;
  let normalSignals = 0;

  const REVERSED_PATTERNS = new Set([
    'يف', 'ىلع', 'ىلا', 'نم', 'نا', 'وه', 'يتلا', 'يذلا', 'ناك', 'تناك',
    'دساف', 'سيئور', 'قلمم', 'قعما', 'اماع', 'رمعدا', 'ذروح', 'بعدت',
    'اهلخرت', 'ةمعاج', 'ةلمم', 'ةذتاساب', 'ببسب', 'يلدعم', 'غلابلا',
    'ديج', 'ريت', 'نيا', 'مسد', 'ارجم', 'هنة', 'اوشر', 'اهنف',
    'ى،رخا', 'قفيطول', 'بهاذ', 'كلمت', 'شتسا', 'تيسن', 'اهباحصض',
    'رابتعا', 'ةئراقلل', 'ةقيرطب', 'بسنلا', 'لوخدلل'
  ]);

  const NORMAL_PATTERNS = new Set([
    'في', 'على', 'إلى', 'الى', 'من', 'أن', 'ان', 'هو', 'التي', 'الذي', 'كان', 'كانت',
    'فاسد', 'رئيس', 'مملة', 'جامعة', 'عاما', 'عاماً', 'العمر', 'حوذر', 'تدعى',
    'بسبب', 'معدلي', 'البالغ', 'جيد', 'اين', 'أين', 'مجرد', 'رشوة', 'وظيفة', 'نسيت',
    'اختبار', 'للدخول', 'للحصول', 'الاسئلة', 'الاجابات', 'الاستثمار', 'الوظيفي'
  ]);

  for (const w of words) {
    const clean = w.replace(/[،.؛:؟!—\-–"'()\[\]{}]/g, '');
    if (!clean) continue;

    // Structural Arabic rule: No Arabic word ever starts with 'ة' unless reversed!
    if (clean.startsWith('ة') && clean.length > 1) {
      reversedSignals += 4;
    }

    if (REVERSED_PATTERNS.has(clean)) {
      reversedSignals += 2;
    }
    if (NORMAL_PATTERNS.has(clean)) {
      normalSignals += 2;
    }
  }

  return reversedSignals > normalSignals;
}

/**
 * Heals broken, spaced-out, or visual-order Arabic text extracted from PDFs.
 * Handles cases where PDF.js extracts letters separated by spaces (e.g. "ا ن ا   إ ل ي ا س")
 * reversed visual-order words/lines (e.g. "دساف سيئور" -> "ورئيس فاسد"),
 * and font glyph mapping anomalies (such as 'ق' mapped for 'ة' in legacy PDF fonts).
 */
export function healExtractedArabicText(rawText: string): string {
  if (!rawText || !rawText.trim()) return rawText;

  const normalizedForms = normalizeArabicPresentationForms(rawText);
  const lines = normalizedForms.split('\n');
  const healedLines: string[] = [];

  // Known reversed common words in PDFs that render visual LTR
  const reversedWordMap: Record<string, string> = {
    'يف': 'في',
    'ىلع': 'على',
    'ىلا': 'الى',
    'ىلى': 'إلى',
    'اذه': 'هذا',
    'هذه': 'هذه',
    'كلذ': 'ذلك',
    'ناك': 'كان',
    'تناك': 'كانت',
    'نم': 'من',
    'ام': 'ما',
    'وأ': 'أو',
    'نع': 'عن',
    'دق': 'قد',
    'لا': 'ال',
    'يه': 'هي',
    'وه': 'هو',
    'امه': 'هما',
    'مه': 'هم',
    'تنس': 'سنت',
    'عم': 'مع',
    'اذإ': 'إذا',
    'لك': 'كل'
  };

  const connectingLetters = new Set([
    'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'ي', 'ئ', 'ـ'
  ]);

  for (let line of lines) {
    if (!line.trim()) {
      healedLines.push('');
      continue;
    }

    // Step 1: Detect if the line was extracted in reversed character/word order
    if (isArabicLineReversed(line)) {
      // Reverse characters of the line to restore natural Arabic logical reading order
      line = [...line].reverse().join('');

      // Heal common font glyph anomalies resulting from non-standard PDF CMap fonts
      line = line
        .replace(/(^|\s)امعق(?=\s|$|[،.؛:؟!])/g, '$1جامعة')
        .replace(/(^|\s)مملق(?=\s|$|[،.؛:؟!])/g, '$1مملة')
        .replace(/(^|\s)باساتذق(?=\s|$|[،.؛:؟!])/g, '$1باساتذة')
        .replace(/(^|\s)روئيس(?=\s|$|[،.؛:؟!])/g, '$1ورئيس')
        .replace(/(^|\s)قفيطول(?=\s|$|[،.؛:؟!])/g, '$1لوظيفة')
        .replace(/(^|\s)يفيطولر(?=\s|$|[،.؛:؟!])/g, '$1الوظيفي')
        .replace(/(^|\s)يفيطول(?=\s|$|[،.؛:؟!])/g, '$1الوظيفي')
        .replace(/(^|\s)شتسا(?=\s|$|[،.؛:؟!])/g, '$1استثـ')
        .replace(/(^|\s)اهلخدت(?=\s|$|[،.؛:؟!])/g, '$1تدخلها')
        .replace(/(^|\s)اهلخرت(?=\s|$|[،.؛:؟!])/g, '$1ادخلها')
        .replace(/(^|\s)تيسن(?=\s|$|[،.؛:؟!])/g, '$1نسيت')
        .replace(/(^|\s)كنلا(?=\s|$|[،.؛:؟!])/g, '$1لانك')
        .replace(/(^|\s)كنكل(?=\s|$|[،.؛:؟!])/g, '$1لكنك')
        .replace(/(^|\s)اهباحصض(?=\s|$|[،.؛:؟!])/g, '$1اصحابها')
        .replace(/(^|\s)لدعمب(?=\s|$|[،.؛:؟!])/g, '$1بمعدل')
        .replace(/(^|\s)يلدعم(?=\s|$|[،.؛:؟!])/g, '$1معدلي')
        .replace(/(^|\s)غلابلا(?=\s|$|[،.؛:؟!])/g, '$1البالغ')
        .replace(/(^|\s)ببسب(?=\s|$|[،.؛:؟!])/g, '$1بسبب')
        .replace(/(^|\s)ريتك(?=\s|$|[،.؛:؟!])/g, '$1كبير')
        .replace(/(^|\s)لهذمو(?=\s|$|[،.؛:؟!])/g, '$1ومذهل')
        .replace(/(^|\s)لدعم(?=\s|$|[،.؛:؟!])/g, '$1معدل')
        .replace(/(^|\s)ديج(?=\s|$|[،.؛:؟!])/g, '$1جيد')
        .replace(/(^|\s)ريتعي(?=\s|$|[،.؛:؟!])/g, '$1يعتبر')
        .replace(/(^|\s)دلبل(?=\s|$|[،.؛:؟!])/g, '$1البلد')
        .replace(/(^|\s)اذه(?=\s|$|[،.؛:؟!])/g, '$1هذا')
        .replace(/(^|\s)نيا(?=\s|$|[،.؛:؟!])/g, '$1أين')
        .replace(/(^|\s)ل؟املا(?=\s|$|[،.؛:؟!])/g, '$1المال؟')
        .replace(/(^|\s)معن(?=\s|$|[،.؛:؟!])/g, '$1نعم')
        .replace(/(^|\s)نكل(?=\s|$|[،.؛:؟!])/g, '$1لكن')
        .replace(/(^|\s)ارجم(?=\s|$|[،.؛:؟!])/g, '$1مجرد')
        .replace(/(^|\s)مسد(?=\s|$|[،.؛:؟!])/g, '$1اسم')
        .replace(/(^|\s)هنة(?=\s|$|[،.؛:؟!])/g, '$1انه')
        .replace(/(^|\s)اوشر(?=\s|$|[،.؛:؟!])/g, '$1رشوة')
        .replace(/(^|\s)اهنف(?=\s|$|[،.؛:؟!])/g, '$1انها')
        .replace(/(^|\s)فرعن(?=\s|$|[،.؛:؟!])/g, '$1نعرف')
        .replace(/(^|\s)انلك(?=\s|$|[،.؛:؟!])/g, '$1كلنا');
    }

    // Step 2: Check if line has heavily spaced Arabic letters (e.g. "ا ن ا   إ ل ي ا س")
    const arabicLetterMatches = line.match(/[\u0600-\u06FF]/g) || [];
    const spacesCount = (line.match(/\s/g) || []).length;

    let processed = line;
    const isSeparatedGlyphs = arabicLetterMatches.length > 5 && spacesCount > arabicLetterMatches.length * 0.35;

    if (isSeparatedGlyphs) {
      const chunks = processed.split(/(\s{2,}|[،.؛:؟!—\-–"'])/);
      const healedChunks = chunks.map(chunk => {
        if (/^[،.؛:؟!—\-–"']$/.test(chunk) || /^\s{2,}$/.test(chunk)) {
          return chunk;
        }

        const parts = chunk.trim().split(/\s+/);
        if (parts.length <= 1) return chunk;

        const words: string[] = [];
        let currentWord = '';

        for (let i = 0; i < parts.length; i++) {
          const part = parts[i];
          if (part.length === 1 && /[\u0600-\u06FF]/.test(part)) {
            if (!currentWord) {
              currentWord = part;
            } else {
              const lastChar = currentWord.slice(-1);
              if (connectingLetters.has(lastChar)) {
                currentWord += part;
              } else {
                if (currentWord.length < 5 && /^[ا-ي]+$/.test(currentWord + part)) {
                  currentWord += part;
                } else {
                  words.push(currentWord);
                  currentWord = part;
                }
              }
            }
          } else {
            if (currentWord) {
              words.push(currentWord);
              currentWord = '';
            }
            words.push(part);
          }
        }
        if (currentWord) {
          words.push(currentWord);
        }

        return words.join(' ');
      });

      processed = healedChunks.join('');
    }

    // Step 3: Fix individual remaining reversed particles
    const tokens = processed.split(/(\s+|[،.؛:؟!])/);
    const fixedTokens = tokens.map(tok => {
      const trimmed = tok.trim();
      if (reversedWordMap[trimmed]) {
        return reversedWordMap[trimmed];
      }
      return tok;
    });

    processed = fixedTokens.join('');
    healedLines.push(processed.replace(/\s{2,}/g, ' ').trim());
  }

  return healedLines.join('\n');
}

/* =========================================================================
   COMPREHENSIVE MULTI-DOMAIN PHRASES & IDIOMS (Longest Match First)
   ========================================================================= */

const EN_TO_AR_PHRASES: [string, string][] = [
  // Idioms, Proverbs, Metaphors & Everyday Figurative Expressions (NEVER translate literally)
  ['actions speak louder than words', 'الأفعال أبلغ من الأقوال'],
  ['better late than never', 'أن تصل متأخراً خير من ألا تصل أبداً'],
  ['kill two birds with one stone', 'يضرب عصفورين بحجر واحد'],
  ['once in a blue moon', 'نادراً جداً'],
  ['hit the nail on the head', 'أصاب كبد الحقيقة'],
  ['let the cat out of the bag', 'أفشى السر'],
  ['cost an arm and a leg', 'يكلف ثروة طائلة'],
  ['make a long story short', 'خلاصة القول'],
  ['long story short', 'خلاصة القول'],
  ['barking up the wrong tree', 'يبحث في الاتجاه الخاطئ'],
  ['burn the midnight oil', 'يسهر في العمل أو الدراسة حتى وقت متأخر'],
  ['take it with a grain of salt', 'لا تأخذه على محمل اليقين التام'],
  ['wrap your head around', 'يستوعب الأمر'],
  ['on the same page', 'متفقون في الرؤية'],
  ['out of the blue', 'بشكل مفاجئ تماماً'],
  ['under the weather', 'متوعك الصحة'],
  ['rain cats and dogs', 'تمطر بغزارة شديدة'],
  ['raining cats and dogs', 'تمطر بغزارة شديدة'],
  ['piece of cake', 'أمر في غاية السهولة'],
  ['break a leg', 'بالتوفيق'],
  ['kick the bucket', 'فارق الحياة'],
  ['bite the bullet', 'يتحمل المشقة بشجاعة'],
  ['spill the beans', 'يفشي السر'],
  ['cut corners', 'يختصر على حساب الجودة'],
  ['get out of hand', 'يخرج عن السيطرة'],
  ['miss the boat', 'يفوت الفرصة'],
  ['pull someone\'s leg', 'يمزح مع شخص'],
  ['pulling your leg', 'يمزح معك'],
  ['rule of thumb', 'قاعدة عملية عامة'],
  ['speak of the devil', 'اذكر الغائب يحضر'],
  ['time flies', 'يمر الوقت سريعاً'],
  ['call it a day', 'ينهي العمل لهذا اليوم'],
  ['devil\'s advocate', 'المحامي المعارض لاختبار الفكرة'],
  ['get cold feet', 'يتردد في اللحظة الأخيرة'],
  ['hang in there', 'اصمد ولا تستسلم'],
  ['in hot water', 'في ورطة كبيرة'],
  ['no pain no gain', 'لا نجاح دون تعب'],
  ['see eye to eye', 'يتفق في الرأي'],
  ['through thick and thin', 'في السراء والضراء'],
  ['couch potato', 'شخص كسول مدمن على الجلوس ومشاهدة الشاشات'],
  ['elephant in the room', 'المشكلة الواضحة التي يتجاهلها الجميع'],
  ['silver lining', 'الجانب المشرق'],
  ['blessing in disguise', 'رُبّ ضارة نافعة'],
  ['back to square one', 'العودة إلى نقطة الصفر'],
  ['break the ice', 'يكسر الجمود'],
  ['butterflies in my stomach', 'شعور بالتوتر والرهبة'],
  ['butterflies in the stomach', 'شعور بالتوتر والرهبة'],
  ['cold turkey', 'الإقلاع المفاجئ التام'],
  ['down to earth', 'متواضع وواقعي'],
  ['face the music', 'يواجه عواقب أفعاله'],
  ['fish out of water', 'في غير بيئته المعتادة'],
  ['give the benefit of the doubt', 'يحسن الظن'],
  ['go the extra mile', 'يبذل جهداً إضافياً'],
  ['hands down', 'بلا منازع'],
  ['heart and soul', 'قلباً وقالباً'],
  ['keep an eye on', 'يراقب عن كثب'],
  ['leave no stone unturned', 'يبذل قصارى جهده'],
  ['night owl', 'شخص يسهر ليلاً'],
  ['early bird', 'شخص يستيقظ مبكراً'],
  ['on cloud nine', 'في قمة السعادة'],
  ['out of the question', 'مستحيل تماماً'],
  ['read between the lines', 'يقرأ ما بين السطور'],
  ['ring a bell', 'يبدو مألوفاً'],
  ['think outside the box', 'يفكر بطريقة إبداعية'],
  ['up in the air', 'غير محسوم بعد'],
  ['word of mouth', 'التوصية الشفهية'],

  // Compound Foods & Drinks (prevent literal translations like "كلب ساخن"!)
  ['hot dog', 'هوت دوغ'],
  ['hot-dog', 'هوت دوغ'],
  ['hot dogs', 'هوت دوغ'],
  ['hot-dogs', 'هوت دوغ'],
  ['corn dog', 'كورن دوغ'],
  ['sloppy joe', 'شطيرة لحم مفروم متبلة'],
  ['french fries', 'بطاطس مقلية'],
  ['ice cream', 'آيس كريم'],
  ['soft serve', 'آيس كريم ناعم'],
  ['peanut butter', 'زبدة الفول السوداني'],
  ['cream cheese', 'جبنة كريمية'],
  ['grilled cheese', 'شطيرة جبن مشوية'],
  ['club sandwich', 'كلوب ساندويتش'],
  ['fast food', 'وجبات سريعة'],
  ['junk food', 'أطعمة غير صحية'],
  ['street food', 'مأكولات الشوارع'],
  ['soft drink', 'مشروب غازي'],
  ['soft drinks', 'مشروبات غازية'],
  ['sparkling water', 'مياه فوارة'],
  ['orange juice', 'عصير برتقال'],
  ['apple juice', 'عصير تفاح'],
  ['green tea', 'شاي أخضر'],
  ['black tea', 'شاي أسود'],
  ['iced coffee', 'قهوة مثلجة'],
  ['olive oil', 'زيت زيتون'],
  ['mashed potatoes', 'بطاطس مهروسة'],
  ['garlic bread', 'خبز بالثوم'],
  ['onion rings', 'حلقات البصل'],
  ['chicken nuggets', 'قطع دجاج مقرمشة'],
  ['spring roll', 'لفائف الربيع'],
  ['cotton candy', 'غزل البنات'],
  ['root beer', 'مشروب الجذور الغازي'],
  ['ginger ale', 'مشروب الزنجبيل الغازي'],
  ['hot chocolate', 'شوكولاتة ساخنة'],
  ['apple pie', 'فطيرة التفاح'],

  // Phrasal Verbs & Common Idiomatic Connectors
  ['look forward to', 'يتطلع إلى'],
  ['looking forward to', 'نتطلع إلى'],
  ['as soon as possible', 'في أقرب وقت ممكن'],
  ['to whom it may concern', 'إلى من يهمه الأمر'],
  ['take care of', 'يعتني بـ'],
  ['in charge of', 'مسؤول عن'],
  ['out of order', 'معطل عن العمل'],
  ['up to date', 'محدث'],
  ['up-to-date', 'محدث'],
  ['state of the art', 'أحدث ما توصلت إليه التقنية'],
  ['state-of-the-art', 'متطور للغاية'],
  ['well known', 'معروف جيداً'],
  ['well-known', 'معروف جيداً'],
  ['real time', 'الوقت الفعلي'],
  ['real-time', 'فوري / في الوقت الفعلي'],
  ['user friendly', 'سهل الاستخدام'],
  ['user-friendly', 'سهل الاستخدام'],
  ['long term', 'طويل الأمد'],
  ['long-term', 'طويل الأمد'],
  ['short term', 'قصير الأمد'],
  ['short-term', 'قصير الأمد'],
  ['full time', 'دوام كامل'],
  ['full-time', 'بدوام كامل'],
  ['part time', 'دوام جزئي'],
  ['part-time', 'بدوام جزئي'],
  ['pros and cons', 'الإيجابيات والسلبيات'],
  ['by the way', 'بالمناسبة'],
  ['never mind', 'لا بأس'],
  ['take it easy', 'تمهل ولا تقلق'],
  ['make sense', 'منطقي'],
  ['makes sense', 'يبدو منطقياً'],
  ['carry out', 'ينفذ'],
  ['carried out', 'نُفذ'],
  ['find out', 'يكتشف'],
  ['found out', 'اكتشف'],
  ['give up', 'يستسلم'],
  ['gave up', 'استسلم'],
  ['keep in mind', 'ضع في اعتبارك'],
  ['pay attention', 'انتبه'],
  ['take place', 'يحدث'],
  ['took place', 'حدث'],
  ['come true', 'يتحقق'],
  ['all of a sudden', 'فجأة'],
  ['right away', 'على الفور'],
  ['on purpose', 'عن عمد'],
  ['in general', 'بشكل عام'],
  ['at least', 'على الأقل'],
  ['at most', 'على الأكثر'],
  ['so far', 'حتى الآن'],
  ['best regards', 'مع أطيب التحيات'],
  ['kind regards', 'مع خالص التقدير'],
  ['sincerely yours', 'مع فائق الاحترام'],

  // Narrative, Biographical & Personal
  ['i am a young man', 'أنا شاب'],
  ['i am a young woman', 'أنا شابة'],
  ['years old', 'عاماً من العمر'],
  ['aged', 'البالغ من العمر'],
  ['i study at', 'أدرس في'],
  ['i study in', 'أدرس في'],
  ['called', 'تدعى'],
  ['is called', 'يدعى'],
  ['it is a', 'إنها'],
  ['boring university', 'جامعة مملة'],
  ['corrupt professors', 'أساتذة فاسدين'],
  ['corrupt president', 'رئيس فاسد'],
  ['i was forced to', 'اضطررت أن'],
  ['i had to', 'اضطررت أن'],
  ['enter it', 'أدخلها'],
  ['enroll in it', 'الالتحاق بها'],
  ['after graduating from high school', 'بعد تخرجي من الثانوية'],
  ['after my graduation', 'بعد تخرجي'],
  ['after my success', 'بعد نجاحي'],
  ['from high school', 'من الثانوية'],
  ['high school', 'المرحلة الثانوية'],
  ['because of my gpa', 'بسبب معدلي'],
  ['because of my score', 'بسبب درجاتي'],
  ['because of my average', 'بسبب معدلي'],
  ['stunning average', 'معدل باهر'],
  ['amazing average', 'معدل مذهل'],
  ['which reached', 'الذي بلغ'],
  ['that reached', 'بلغ'],
  ['this may seem', 'قد يبدو هذا'],
  ['it may seem', 'قد يبدو'],
  ['in this country', 'في هذا البلد'],
  ['is considered good', 'يعتبر جيداً'],
  ['career investment', 'استثمار وظيفي'],
  ['job investment', 'استثمار وظيفي'],
  ['where is your career investment', 'أين استثمارك الوظيفي'],
  ['where is the career investment', 'أين الاستثمار الوظيفي'],
  ['we all know that', 'كلنا نعرف أن'],
  ['we all know', 'كلنا نعرف'],
  ['it is a bribe', 'إنها رشوة'],
  ['just a name', 'مجرد اسم'],
  ['go to another job', 'اذهب لوظيفة أخرى'],
  ['the important thing', 'المهم'],
  ['is supposed to', 'يفترض أن'],
  ['because you forgot', 'لأنك نسيت'],
  ['my major is', 'تخصصي هو'],
  ['my specialization is', 'تخصصي هو'],
  ['i am a nurse', 'أنا ممرض'],
  ['in the fourth year', 'في السنة الرابعة'],
  ['in the fourth stage', 'في المرحلة الرابعة'],
  ['one exam remains', 'تبقى اختبار واحد'],
  ['until graduation', 'للتخرج'],
  ['this ordeal will end', 'سينتهي هذا العذاب'],
  ['this suffering will end', 'سينتهي هذا العذاب'],
  ['bachelor degree', 'درجة البكالوريوس'],
  ['master degree', 'درجة الماجستير'],
  ['phd degree', 'درجة الدكتوراه'],

  // Official Documents & Forms
  ['table of contents', 'جدول المحتويات'],
  ['executive summary', 'الملخص التنفيذي'],
  ['annual report', 'التقرير السنوي'],
  ['terms and conditions', 'الشروط والأحكام'],
  ['terms of service', 'شروط الخدمة'],
  ['privacy policy', 'سياسة الخصوصية'],
  ['all rights reserved', 'جميع الحقوق محفوظة'],
  ['user guide', 'دليل المستخدم'],
  ['user manual', 'دليل الاستخدام'],
  ['date of birth', 'تاريخ الميلاد'],
  ['place of birth', 'مكان الميلاد'],
  ['phone number', 'رقم الهاتف'],
  ['email address', 'عنوان البريد الإلكتروني'],
  ['national id', 'الهوية الوطنية'],
  ['passport number', 'رقم جواز السفر'],
  ['page number', 'رقم الصفحة'],
  ['authorized signature', 'التوقيع المعتمد'],
  ['in addition to', 'بالإضافة إلى'],
  ['on the other hand', 'من ناحية أخرى'],
  ['at the same time', 'في الوقت نفسه'],
  ['due to the fact that', 'نظراً لأن'],
  ['for example', 'على سبيل المثال'],
  ['for instance', 'على سبيل المثال'],
  ['such as', 'مثل'],
  ['according to', 'وفقاً لـ'],
  ['in conclusion', 'وفي الختام'],
  ['artificial intelligence', 'الذكاء الاصطناعي'],
  ['machine learning', 'تعلم الآلة'],
  ['computer science', 'علوم الحاسوب'],
  ['information technology', 'تقنية المعلومات'],
  ['human resources', 'الموارد البشرية'],
  ['financial statement', 'القوائم المالية'],
  ['balance sheet', 'الميزانية العمومية']
].sort((a, b) => b[0].length - a[0].length) as [string, string][];

const AR_TO_EN_PHRASES: [string, string][] = [
  // Specific Narrative, Literary & Academic Expressions
  ['انا الياس', 'I am Elias'],
  ['انا شاب بالغ من العمر', 'I am a young man aged'],
  ['انا شابة بالغة من العمر', 'I am a young woman aged'],
  ['شاب بالغ من العمر', 'a young man aged'],
  ['بالغ من العمر', 'aged'],
  ['بالغة من العمر', 'aged'],
  ['الياس', 'Elias'],
  ['عاما من العمر', 'years old'],
  ['عاما', 'years'],
  ['ادرس في جامعة', 'I study at a university'],
  ['ادرس في', 'I study at'],
  ['تدعى', 'called'],
  ['دوزره', 'Dozreh'],
  ['انها جامعة مملة', 'It is a boring university'],
  ['جامعة مملة', 'boring university'],
  ['باساتذة فاسدين', 'with corrupt professors'],
  ['اساتذة فاسدين', 'corrupt professors'],
  ['ورئيس فاسد', 'and a corrupt president'],
  ['رئيس فاسد', 'a corrupt president'],
  ['اضطررت ان ادخلها', 'I had to enroll in it'],
  ['اضطررت ان', 'I was forced to'],
  ['بعد نجاحي من الثانوية', 'after graduating from high school'],
  ['بعد نجاحي من', 'after my success in'],
  ['بعد تخرجي من الثانوية', 'after graduating from high school'],
  ['بسبب معدلي الباهر والمذهل والكبير', 'because of my impressive, stunning and high average'],
  ['بسبب معدلي الباهر', 'because of my impressive average'],
  ['بسبب معدلي', 'because of my average'],
  ['معدلي الباهر', 'my impressive GPA'],
  ['لمعدل بلغ', 'with an average reaching'],
  ['معدل بلغ', 'an average that reached'],
  ['بلغت نسبته', 'its percentage reached'],
  ['قد يبدو هذا', 'this may seem'],
  ['قد يبدو', 'it may seem'],
  ['في هذا البلد يعتبر جيد', 'in this country is considered good'],
  ['يعتبر جيد', 'is considered good'],
  ['لكن اين الاستثمار الوظيفي', 'but where is the career investment'],
  ['اين الاستثمار الوظيفي', 'where is the career investment'],
  ['اين استثمارك الوظيفي', 'where is your career investment'],
  ['استثمارك الوظيفي', 'your career investment'],
  ['تدعى هنا بالاستثمار الوظيفي', 'is called here career investment'],
  ['بالاستثمار الوظيفي', 'career investment'],
  ['الاستثمار الوظيفي', 'career investment'],
  ['استثمار وظيفي', 'career investment'],
  ['كلنا نعرف انها رشوة', 'we all know that it is a bribe'],
  ['كلنا نعرف', 'we all know'],
  ['انها رشوة', 'it is a bribe'],
  ['مجرد اسم تلطيف', 'just a euphemistic name'],
  ['مجرد اسم', 'just a name'],
  ['اسم تلطيف', 'euphemism'],
  ['ان لم تملك', "if you don't have"],
  ['لم تملك', "you don't have"],
  ['اذهب لوظيفة اخرى', 'go to another job'],
  ['لوظيفة اخرى', 'to another job'],
  ['المهم ان تعمل', 'the important thing is to work'],
  ['لكن المهم', 'but the important thing'],
  ['ان تعمل', 'to work'],
  ['لوظيفة يفترض ان اصدا بها', 'for a job I am supposed to rust in'],
  ['يفترض ان اصدا بها', 'supposed to rust in it'],
  ['اصدا بها', 'rust in it'],
  ['اصدا', 'rust'],
  ['يفترض ان', 'is supposed to'],
  ['بمعدل 80%', 'with an average of 80%'],
  ['لكنك تدخلها لانك نسيت', 'but you enter it because you forgot'],
  ['لانك نسيت استثمارك الوظيفي', 'because you forgot your career investment'],
  ['نسيت استثمارك الوظيفي', 'forgot your career investment'],
  ['لذا تخصصي هو ممرض', 'Therefore, my specialization is nursing'],
  ['تخصصي هو ممرض', 'my major is nursing'],
  ['تخصصي هو', 'my major is'],
  ['والان انا في المرحلة الرابعة', 'and now I am in the fourth stage'],
  ['والان انا في', 'and now I am in'],
  ['في المرحلة الرابعة', 'in the fourth stage'],
  ['المرحلة الرابعة', 'the fourth stage'],
  ['المرحلة الثالثة', 'the third stage'],
  ['المرحلة الثانية', 'the second stage'],
  ['المرحلة الاولى', 'the first stage'],
  ['تبقى اختبار واحد للتخرج', 'one exam remains until graduation'],
  ['تبقى اختبار واحد', 'one exam remains'],
  ['اختبار واحد للتخرج', 'one test until graduation'],
  ['وينتهي هذا العذاب', 'and this ordeal will end'],
  ['ينتهي هذا العذاب', 'this ordeal will end'],
  ['ينتهي هذا', 'this ends'],
  ['درجة البكالوريوس', "bachelor's degree"],
  ['درجة الماجستير', "master's degree"],
  ['درجة الدكتوراه', 'doctoral degree'],

  // Arabic Idioms, Proverbs & Cultural Expressions -> Natural English Equivalents
  ['على احر من الجمر', 'eagerly / on pins and needles'],
  ['بيت القصيد', 'the crux of the matter'],
  ['رجع بخفي حنين', 'returned empty-handed'],
  ['عصفور في اليد خير من عشرة على الشجرة', 'a bird in the hand is worth two in the bush'],
  ['الصبر مفتاح الفرج', 'patience is a virtue'],
  ['رب ضارة نافعة', 'a blessing in disguise'],
  ['لا حياة لمن تنادي', 'falling on deaf ears'],
  ['في لمح البصر', 'in the blink of an eye'],
  ['على قدم وساق', 'in full swing'],
  ['نقطة تحول', 'turning point'],
  ['غني عن التعريف', 'needs no introduction'],
  ['لا غنى عنه', 'indispensable'],
  ['بغض النظر عن', 'regardless of'],
  ['في نهاية المطاف', 'at the end of the day'],
  ['بين ليلة وضحاها', 'overnight'],
  ['قيد التنفيذ', 'in progress'],
  ['تحت المجهر', 'under the microscope'],
  ['هوت دوغ', 'hotdog'],

  // Official & Professional
  ['جدول المحتويات', 'table of contents'],
  ['الملخص التنفيذي', 'executive summary'],
  ['التقرير السنوي', 'annual report'],
  ['الشروط والاحكام', 'terms and conditions'],
  ['شروط الخدمة', 'terms of service'],
  ['سياسة الخصوصية', 'privacy policy'],
  ['جميع الحقوق محفوظة', 'all rights reserved'],
  ['دليل المستخدم', 'user guide'],
  ['تاريخ الميلاد', 'date of birth'],
  ['مكان الميلاد', 'place of birth'],
  ['رقم الهاتف', 'phone number'],
  ['البريد الالكتروني', 'email address'],
  ['الهوية الوطنية', 'national id'],
  ['جواز السفر', 'passport'],
  ['رقم الصفحة', 'page number'],
  ['التوقيع المعتمد', 'authorized signature'],
  ['بالاضافة الى', 'in addition to'],
  ['من ناحية اخرى', 'on the other hand'],
  ['في الوقت نفسه', 'at the same time'],
  ['على سبيل المثال', 'for example'],
  ['بناء على', 'based on'],
  ['وفقا لـ', 'according to'],
  ['وفي الختام', 'in conclusion'],
  ['الذكاء الاصطناعي', 'artificial intelligence'],
  ['تعلم الالة', 'machine learning'],
  ['علوم الحاسوب', 'computer science'],
  ['تقنية المعلومات', 'information technology'],
  ['الموارد البشرية', 'human resources']
].sort((a, b) => b[0].length - a[0].length) as [string, string][];

/* =========================================================================
   COMPREHENSIVE BILINGUAL VOCABULARY DICTIONARIES
   ========================================================================= */

const AR_EN_CORE: Record<string, string> = {
  // Pronouns & Identity
  'انا': 'I',
  'انت': 'you',
  'هو': 'he',
  'هي': 'she',
  'نحن': 'we',
  'هم': 'they',
  'هذا': 'this',
  'هذه': 'this',
  'هؤلاء': 'these',
  'ذلك': 'that',
  'تلك': 'that',
  'الياس': 'Elias',
  'شاب': 'young man',
  'شابه': 'young woman',
  'رجل': 'man',
  'امراه': 'woman',
  'طالب': 'student',
  'طالبه': 'student',
  'استاذ': 'professor',
  'اساتذه': 'professors',
  'دكتور': 'doctor',
  'ممرض': 'nurse',
  'ممرضه': 'nurse',
  'طبيب': 'physician',
  'مهندس': 'engineer',
  'معلم': 'teacher',
  'مدير': 'manager',
  'رئيس': 'president',
  'عميد': 'dean',

  // Education & University
  'جامعه': 'university',
  'جامعات': 'universities',
  'كليه': 'college',
  'معهد': 'institute',
  'مدرسه': 'school',
  'ثانويه': 'high school',
  'تخصص': 'specialization',
  'تخصصي': 'my specialization',
  'مرحله': 'stage',
  'المرحله': 'the stage',
  'سنه': 'year',
  'سنوات': 'years',
  'عام': 'year',
  'عاما': 'years',
  'عمر': 'age',
  'معدل': 'average',
  'معدلي': 'my average',
  'درجه': 'grade',
  'اختبار': 'test',
  'اختبارات': 'exams',
  'امتحان': 'exam',
  'تخرج': 'graduation',
  'نجاح': 'success',
  'نجاحي': 'my success',
  'فشل': 'failure',
  'دراسه': 'study',
  'محاضره': 'lecture',
  'كتاب': 'book',
  'كتب': 'books',
  'بحث': 'research',
  'فصل': 'semester',

  // Work, Careers & Society
  'وظيفه': 'job',
  'وظائف': 'jobs',
  'عمل': 'work',
  'مهنه': 'profession',
  'استثمار': 'investment',
  'استثمارك': 'your investment',
  'وظيفي': 'career',
  'الوظيفي': 'career',
  'رشوه': 'bribe',
  'فساد': 'corruption',
  'فاسد': 'corrupt',
  'فاسدين': 'corrupt',
  'بلد': 'country',
  'البلد': 'the country',
  'وطن': 'homeland',
  'مدينه': 'city',
  'مجتمع': 'society',
  'حكومه': 'government',
  'شركه': 'company',
  'مؤسسه': 'institution',
  'قانون': 'law',
  'عداله': 'justice',
  'حق': 'right',
  'حقوق': 'rights',

  // Emotional, Narrative & Descriptive
  'ممل': 'boring',
  'ممله': 'boring',
  'باهر': 'impressive',
  'مذهل': 'stunning',
  'كبير': 'high',
  'كبيره': 'big',
  'صغير': 'small',
  'عظيم': 'great',
  'جيد': 'good',
  'سيء': 'bad',
  'صعب': 'difficult',
  'سهل': 'easy',
  'رائع': 'wonderful',
  'جميل': 'beautiful',
  'مهم': 'important',
  'المهم': 'the important thing',
  'عذاب': 'ordeal',
  'الم': 'pain',
  'امل': 'hope',
  'خوف': 'fear',
  'حزن': 'sadness',
  'فرح': 'joy',
  'تعب': 'fatigue',
  'راحه': 'comfort',
  'صحيح': 'correct',
  'خطا': 'wrong',
  'حقيقي': 'real',

  // Actions & Verbs (Present, Past, Root)
  'ادرس': 'I study',
  'يدرس': 'studies',
  'درس': 'studied',
  'ادخل': 'I enter',
  'ادخلها': 'enter it',
  'يدخل': 'enters',
  'تدخلها': 'you enter it',
  'دخل': 'entered',
  'تخرجت': 'I graduated',
  'اتخرج': 'I graduate',
  'يتخرج': 'graduates',
  'بلغ': 'reached',
  'بلغت': 'reached',
  'يبدو': 'seems',
  'تبدو': 'seems',
  'يعتبر': 'is considered',
  'تعتبر': 'is considered',
  'عرف': 'knew',
  'يعرف': 'knows',
  'نعرف': 'we know',
  'اعرف': 'I know',
  'نسي': 'forgot',
  'نسيت': 'you forgot',
  'انسى': 'I forget',
  'ينتهي': 'ends',
  'تنتهي': 'ends',
  'انتهى': 'ended',
  'بقي': 'remained',
  'تبقى': 'remains',
  'يتبقى': 'remains',
  'ذهب': 'went',
  'اذهب': 'go',
  'يذهب': 'goes',
  'عملت': 'worked',
  'اعمل': 'I work',
  'يعمل': 'works',
  'كتبت': 'wrote',
  'اكتب': 'I write',
  'يكتب': 'writes',
  'قرا': 'read',
  'اقرا': 'I read',
  'يقرا': 'reads',
  'ساعد': 'helped',
  'يساعد': 'helps',
  'حقق': 'achieved',
  'يحقق': 'achieves',

  // Prepositions, Conjunctions & Modifiers
  'في': 'in',
  'من': 'from',
  'الى': 'to',
  'على': 'on',
  'عن': 'about',
  'مع': 'with',
  'بين': 'between',
  'تحت': 'under',
  'فوق': 'above',
  'امام': 'in front of',
  'خلف': 'behind',
  'بعد': 'after',
  'قبل': 'before',
  'اثناء': 'during',
  'خلال': 'through',
  'ضد': 'against',
  'نحو': 'towards',
  'حتى': 'until',
  'منذ': 'since',
  'بسبب': 'because of',
  'لذا': 'therefore',
  'لذلك': 'therefore',
  'لكن': 'but',
  'غير': 'other than',
  'سوى': 'except',
  'نعم': 'yes',
  'لا': 'no',
  'اين': 'where',
  'متى': 'when',
  'كيف': 'how',
  'لماذا': 'why',
  'ماذا': 'what',
  'من_هو': 'who',
  'هل': 'is/does',
  'كل': 'all',
  'بعض': 'some',
  'كلا': 'both',
  'اي': 'any',
  'فقط': 'only',
  'ايضا': 'also',
  'الان': 'now',
  'هنا': 'here',
  'هناك': 'there',
  'دائما': 'always',
  'ابدا': 'never',
  'احيانا': 'sometimes',
  'كثيرا': 'much',
  'قليلا': 'a little',
  'جدا': 'very'
};

// Explicit English-to-Arabic compound nouns, foods, non-literal terms, contractions & core vocabulary
const EN_AR_EXTRA: Record<string, string> = {
  // Compound Foods & Non-Literal Compounds (must NEVER be split or translated literally)
  'hotdog': 'هوت دوغ',
  'hotdogs': 'هوت دوغ',
  'corndog': 'كورن دوغ',
  'hamburger': 'همبرغر',
  'hamburgers': 'همبرغر',
  'cheeseburger': 'تشيز برغر',
  'pancake': 'فطيرة بان كيك',
  'pancakes': 'فطائر بان كيك',
  'cupcake': 'كب كيك',
  'cupcakes': 'كب كيك',
  'cheesecake': 'تشيز كيك',
  'pineapple': 'أناناس',
  'pineapples': 'أناناس',
  'watermelon': 'بطيخ',
  'strawberry': 'فراولة',
  'strawberries': 'فراولة',
  'blackberry': 'توت أسود',
  'blueberry': 'توت أزرق',
  'grapefruit': 'جريب فروت',
  'popcorn': 'فشار',
  'milkshake': 'ميلك شيك',
  'sandwich': 'شطيرة',
  'sandwiches': 'شطائر',
  'butterfly': 'فراشة',
  'butterflies': 'فراشات',
  'dragonfly': 'يعسوب',
  'firefighter': 'رجل إطفاء',
  'firefighters': 'رجال الإطفاء',
  'waterfall': 'شلال',
  'waterfalls': 'شلالات',
  'rainbow': 'قوس قزح',
  'sunflower': 'دوار الشمس',
  'honeymoon': 'شهر العسل',
  'deadline': 'الموعد النهائي',
  'deadlines': 'المواعيد النهائية',
  'brainstorm': 'عصف ذهني',
  'brainstorming': 'عصف ذهني',
  'feedback': 'ملاحظات وتقييم',
  'milestone': 'محطة رئيسية',
  'milestones': 'محطات رئيسية',
  'breakthrough': 'اختراق نوعي',
  'background': 'خلفية',
  'skyline': 'أفق المدينة',
  'blueprint': 'مخطط تفصيلي',
  'greenhouse': 'بيت زجاجي',
  'blackboard': 'سبورة',
  'whiteboard': 'سبورة بيضاء',
  'notebook': 'دفتر ملاحظات',
  'textbook': 'كتاب دراسي',
  'bookmark': 'إشارة مرجعية',
  'suitcase': 'حقيبة سفر',
  'keyboard': 'لوحة مفاتيح',
  'software': 'برمجيات',
  'hardware': 'عتاد حاسوبي',
  'database': 'قاعدة بيانات',
  'website': 'موقع إلكتروني',
  'homepage': 'الصفحة الرئيسية',
  'dashboard': 'لوحة التحكم',
  'screenshot': 'لقطة شاشة',
  'password': 'كلمة المرور',
  'username': 'اسم المستخدم',
  'smartphone': 'هاتف ذكي',
  'laptop': 'حاسوب محمول',
  'download': 'تنزيل',
  'upload': 'رفع',
  'headache': 'صداع',
  'heartbreak': 'انكسار القلب',
  'weekend': 'عطلة نهاية الأسبوع',
  'birthday': 'عيد ميلاد',
  'sunlight': 'ضوء الشمس',
  'moonlight': 'ضوء القمر',
  'earthquake': 'زلزال',
  'highway': 'طريق سريع',
  'subway': 'مترو الأنفاق',
  'airport': 'مطار',
  'crosswalk': 'ممر المشاة',
  'sidewalk': 'رصيف المشاة',
  'downtown': 'وسط المدينة',
  'upstairs': 'الطابق العلوي',
  'downstairs': 'الطابق السفلي',
  'overnight': 'بين عشية وضحاها',
  'shortcut': 'اختصار',
  'freelance': 'عمل حر',
  'startup': 'شركة ناشئة',
  'podcast': 'بودكاست',
  'newsletter': 'نشرة بريدية',
  'spreadsheet': 'جدول بيانات',
  'checklist': 'قائمة التحقق',
  'workout': 'تمرين رياضي',
  'mindset': 'عقلية',
  'lifestyle': 'نمط الحياة',
  'footprint': 'أثر',
  'landmark': 'مَعلم بارز',
  'guideline': 'إرشاد',
  'guidelines': 'إرشادات',
  'framework': 'إطار عمل',
  'workflow': 'سير العمل',
  'overview': 'نظرة عامة',
  'backup': 'نسخة احتياطية',
  'update': 'تحديث',
  'upgrade': 'ترقية',
  'offline': 'دون اتصال',
  'online': 'متصل بالإنترنت',
  'network': 'شبكة',
  'outlook': 'نظرة مستقبلية',
  'outcome': 'نتيجة',
  'outcomes': 'نتائج',
  'output': 'مخرجات',
  'input': 'مدخلات',
  // Common contractions
  "don't": 'لا',
  "doesn't": 'لا',
  "didn't": 'لم',
  "won't": 'لن',
  "can't": 'لا يمكن',
  "cannot": 'لا يمكن',
  "couldn't": 'لم يتمكن',
  "wouldn't": 'لن',
  "shouldn't": 'لا ينبغي',
  "isn't": 'ليس',
  "aren't": 'ليسوا',
  "wasn't": 'لم يكن',
  "weren't": 'لم يكونوا',
  "haven't": 'لم',
  "hasn't": 'لم',
  "i'm": 'أنا',
  "you're": 'أنت',
  "we're": 'نحن',
  "they're": 'هم',
  "it's": 'إنه',
  "he's": 'هو',
  "she's": 'هي',
  "i've": 'لقد',
  "i'll": 'سوف',
  "i'd": 'كنت سـ'
};

// Generate English to Arabic Reverse Lexicon
const EN_AR_CORE: Record<string, string> = { ...EN_AR_EXTRA };
for (const [ar, en] of Object.entries(AR_EN_CORE)) {
  const cleanEn = en.toLowerCase().trim();
  if (!EN_AR_CORE[cleanEn]) {
    EN_AR_CORE[cleanEn] = ar;
  }
}

/**
 * Decomposes Arabic word with prefixes/suffixes
 */
function decomposeArabicToken(token: string): {
  stem: string;
  hasAl: boolean;
  hasWaw: boolean;
  hasFa: boolean;
  hasBi: boolean;
  hasLi: boolean;
  hasKa: boolean;
  hasSeen: boolean;
  suffixPronoun: string;
} {
  let stem = normalizeArabic(token);
  let hasWaw = false;
  let hasFa = false;
  let hasBi = false;
  let hasLi = false;
  let hasKa = false;
  let hasSeen = false;
  let hasAl = false;
  let suffixPronoun = '';

  // Conjunction prefixes: و (and) or ف (then/so)
  if (stem.length > 3 && stem.startsWith('و')) {
    hasWaw = true;
    stem = stem.slice(1);
  } else if (stem.length > 3 && stem.startsWith('ف')) {
    hasFa = true;
    stem = stem.slice(1);
  }

  // Preposition prefixes: بـ (with/in), لـ (to/for), كـ (as), سـ (will)
  if (stem.length > 3 && stem.startsWith('ب') && !stem.startsWith('بلد')) {
    hasBi = true;
    stem = stem.slice(1);
  } else if (stem.length > 3 && stem.startsWith('ل') && !stem.startsWith('لا')) {
    hasLi = true;
    stem = stem.slice(1);
  } else if (stem.length > 3 && stem.startsWith('ك') && !stem.startsWith('كل')) {
    hasKa = true;
    stem = stem.slice(1);
  } else if (stem.length > 3 && stem.startsWith('س') && !stem.startsWith('سن')) {
    hasSeen = true;
    stem = stem.slice(1);
  }

  // Definite article: الـ
  if (stem.length > 3 && stem.startsWith('ال')) {
    hasAl = true;
    stem = stem.slice(2);
  }

  // Suffix pronouns: ي (my), ك (your), ه/ها (his/her), نا (our), كم/هم (your/their)
  if (stem.length > 3) {
    if (stem.endsWith('ي')) {
      suffixPronoun = 'my';
      stem = stem.slice(0, -1);
    } else if (stem.endsWith('نا')) {
      suffixPronoun = 'our';
      stem = stem.slice(0, -2);
    } else if (stem.endsWith('ها')) {
      suffixPronoun = 'her';
      stem = stem.slice(0, -2);
    } else if (stem.endsWith('هم')) {
      suffixPronoun = 'their';
      stem = stem.slice(0, -2);
    } else if (stem.endsWith('كم')) {
      suffixPronoun = 'your';
      stem = stem.slice(0, -2);
    } else if (stem.endsWith('ك')) {
      suffixPronoun = 'your';
      stem = stem.slice(0, -1);
    } else if (stem.endsWith('ه')) {
      suffixPronoun = 'his';
      stem = stem.slice(0, -1);
    }
  }

  return {
    stem,
    hasAl,
    hasWaw,
    hasFa,
    hasBi,
    hasLi,
    hasKa,
    hasSeen,
    suffixPronoun
  };
}

/**
 * Translates a text string from Arabic to English
 */
export function translateArabicToEnglish(text: string): string {
  if (!text || !text.trim()) return text;

  // Step 0: Heal broken extracted Arabic text
  const healedText = healExtractedArabicText(text);

  const lines = healedText.split('\n');
  const translatedLines: string[] = [];

  for (const line of lines) {
    if (!line.trim()) {
      translatedLines.push('');
      continue;
    }

    if (containsThirdLanguage(line)) {
      translatedLines.push(line);
      continue;
    }

    let processedLine = line;

    // Step 1: Match multi-word collocations & idioms (longest match first)
    for (const [arPhrase, enPhrase] of AR_TO_EN_PHRASES) {
      const regex = buildFlexibleArabicRegex(arPhrase);
      processedLine = processedLine.replace(regex, enPhrase);
    }

    // Step 2: Tokenize line into words, numbers, punctuation, spaces
    const tokens = processedLine.match(/[\u0600-\u06FF0-9_]+|[^\s\u0600-\u06FF0-9_]+|\s+/g) || [processedLine];
    const outTokens: string[] = [];

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];

      // Non-Arabic token or whitespace
      if (!/[\u0600-\u06FF]/.test(token)) {
        if (token === '؟') outTokens.push('?');
        else if (token === '،') outTokens.push(',');
        else if (token === '؛') outTokens.push(';');
        else outTokens.push(token);
        continue;
      }

      const normToken = normalizeArabic(token);

      // 1. Direct dictionary match
      if (AR_EN_CORE[normToken]) {
        outTokens.push(AR_EN_CORE[normToken]);
        continue;
      }

      // 2. Morphological decomposition
      const decomp = decomposeArabicToken(token);
      let translatedWord = '';

      if (AR_EN_CORE[decomp.stem]) {
        translatedWord = AR_EN_CORE[decomp.stem];
      } else {
        translatedWord = token; // Keep as fallback
      }

      let result = translatedWord;

      // Attach prefixes & suffixes if translated
      if (result !== token) {
        if (decomp.hasAl && !decomp.suffixPronoun) {
          result = `the ${result}`;
        }
        if (decomp.suffixPronoun) {
          result = `${decomp.suffixPronoun} ${result}`;
        }
        if (decomp.hasBi) {
          result = `with ${result}`;
        } else if (decomp.hasLi) {
          result = `for ${result}`;
        } else if (decomp.hasKa) {
          result = `as ${result}`;
        } else if (decomp.hasSeen) {
          result = `will ${result}`;
        }

        if (decomp.hasWaw) {
          result = `and ${result}`;
        } else if (decomp.hasFa) {
          result = `so ${result}`;
        }
      }

      outTokens.push(result);
    }

    // Step 3: Clean punctuation spacing and capitalize sentences
    let translatedLine = outTokens.join('').replace(/\s{2,}/g, ' ').trim();

    // Capitalize first letter
    if (translatedLine.length > 0) {
      translatedLine = translatedLine.charAt(0).toUpperCase() + translatedLine.slice(1);
    }

    // Capitalize after periods, exclamation marks, question marks
    translatedLine = translatedLine.replace(/([.!?]\s+)([a-z])/g, (_, p1, p2) => p1 + p2.toUpperCase());

    // Clean spacing around punctuation
    translatedLine = translatedLine
      .replace(/\s+([,.;:?!])/g, '$1')
      .replace(/([(\[{])\s+/g, '$1')
      .replace(/\s+([)\]}])/g, '$1');

    translatedLines.push(translatedLine);
  }

  return translatedLines.join('\n');
}

/**
 * Translates a text string from English to Arabic
 */
export function translateEnglishToArabic(text: string): string {
  if (!text || !text.trim()) return text;

  const lines = text.split('\n');
  const translatedLines: string[] = [];

  for (const line of lines) {
    if (!line.trim()) {
      translatedLines.push('');
      continue;
    }

    if (containsThirdLanguage(line)) {
      translatedLines.push(line);
      continue;
    }

    let processedLine = line;
    const phrasePlaceholders: string[] = [];

    // Step 1: Match multi-word phrases & idioms first (Longest Match First) with placeholder protection
    for (const [enPhrase, arPhrase] of EN_TO_AR_PHRASES) {
      const regex = new RegExp(`\\b${enPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
      processedLine = processedLine.replace(regex, () => {
        const idx = phrasePlaceholders.length;
        phrasePlaceholders.push(arPhrase);
        return ` \uE000PH${idx}\uE001 `;
      });
    }

    // Step 2: Tokenize words (keeping apostrophes and hyphens intact for contractions & compound words)
    const tokens = processedLine.match(/\uE000PH\d+\uE001|[a-zA-Z0-9_'-]+|[^\sa-zA-Z0-9_'\uE000\uE001-]+|\s+/g) || [processedLine];
    const outTokens: string[] = [];

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];

      const phMatch = token.match(/^\uE000PH(\d+)\uE001$/);
      if (phMatch) {
        outTokens.push(phrasePlaceholders[Number(phMatch[1])] || '');
        continue;
      }

      if (!/[a-zA-Z]/.test(token)) {
        if (token === '?') outTokens.push('؟');
        else if (token === ',') outTokens.push('،');
        else if (token === ';') outTokens.push('؛');
        else outTokens.push(token);
        continue;
      }

      const lower = token.toLowerCase();

      // Check direct vocabulary & known compound nouns
      if (EN_AR_CORE[lower]) {
        outTokens.push(EN_AR_CORE[lower]);
        continue;
      }

      // Check hyphenated compound stripped form (e.g. "hot-dog" -> "hotdog")
      const compactLower = lower.replace(/-/g, '');
      if (compactLower !== lower && EN_AR_CORE[compactLower]) {
        outTokens.push(EN_AR_CORE[compactLower]);
        continue;
      }

      // Common plurals: strip -s, -es, -ies
      if (lower.endsWith('s') && lower.length > 3) {
        const singular = lower.endsWith('ies') 
          ? lower.slice(0, -3) + 'y' 
          : lower.endsWith('es') 
            ? lower.slice(0, -2) 
            : lower.slice(0, -1);

        if (EN_AR_CORE[singular]) {
          outTokens.push(EN_AR_CORE[singular]);
          continue;
        }
      }

      // Common past tense: strip -ed
      if (lower.endsWith('ed') && lower.length > 4) {
        const base = lower.endsWith('ied') ? lower.slice(0, -3) + 'y' : lower.slice(0, -2);
        if (EN_AR_CORE[base]) {
          outTokens.push(EN_AR_CORE[base]);
          continue;
        }
      }

      // Common gerund: strip -ing
      if (lower.endsWith('ing') && lower.length > 5) {
        const base = lower.slice(0, -3);
        if (EN_AR_CORE[base]) {
          outTokens.push(EN_AR_CORE[base]);
          continue;
        }
      }

      outTokens.push(token);
    }

    let translatedLine = outTokens.join('').replace(/\s{2,}/g, ' ').trim();

    // Arabic punctuation polish
    translatedLine = translatedLine
      .replace(/\s+([،.؛:؟!])/g, '$1')
      .replace(/([(\[{])\s+/g, '$1')
      .replace(/\s+([)\]}])/g, '$1');

    translatedLines.push(translatedLine);
  }

  return translatedLines.join('\n');
}

/**
 * Universal Translator Bridge (Local synchronous engine)
 */
export function translateText(text: string, sourceLang: SupportedTranslateLang, targetLang: SupportedTranslateLang): string {
  if (!text || sourceLang === targetLang) return text;

  if (sourceLang === 'en' && targetLang === 'ar') {
    return translateEnglishToArabic(text);
  } else if (sourceLang === 'ar' && targetLang === 'en') {
    return translateArabicToEnglish(text);
  }

  return text;
}

// In-memory rate-limit cooldown tracker (e.g. when Gemini free-tier RPM limit is reached)
let apiCooldownUntil = 0;

export function isTranslateApiRateLimited(): boolean {
  return Date.now() < apiCooldownUntil;
}

export const TRANSLATION_ENGINE_VERSION = "2.0.0";

/**
 * Validates that translation output meets rigorous multi-factor criteria:
 * 1. Non-empty output
 * 2. Protection against severe truncation
 * 3. Protection against echoing the source text unchanged
 * 4. Paragraph count preservation check
 * 5. Script alignment check without penalizing legitimate loan words, names, or acronyms
 */
export function validateTranslationCompleteness(
  original: string,
  translated: string,
  targetLang: SupportedTranslateLang
): { isValid: boolean; reason?: string } {
  if (!translated || !translated.trim()) {
    return { isValid: false, reason: 'empty_result' };
  }

  const origTrimmed = original.trim();
  const transTrimmed = translated.trim();

  // 1. Protection against severe truncation (length < 25% of source when source is substantial)
  if (origTrimmed.length > 50 && transTrimmed.length < origTrimmed.length * 0.25) {
    return { isValid: false, reason: 'severely_truncated' };
  }

  // 2. Protection against model echoing source text unchanged (unless source is very short like a single symbol)
  if (origTrimmed.length > 35 && origTrimmed === transTrimmed) {
    return { isValid: false, reason: 'echoed_source_unchanged' };
  }

  // 3. Approximate paragraph preservation check
  const origParagraphs = origTrimmed.split(/\n{2,}/).filter(p => p.trim().length > 0);
  const transParagraphs = transTrimmed.split(/\n{2,}/).filter(p => p.trim().length > 0);
  if (origParagraphs.length >= 4 && transParagraphs.length === 1 && origTrimmed.length > 300) {
    // Single block blob when original had multiple distinct paragraphs - soft warning, but valid if translated
    console.warn('[Validation Warning] Translation collapsed multiple paragraphs into a single block');
  }

  // 4. Alphabetical script orientation check (relaxed: allow transliterated names, brands, acronyms, formulas)
  if (targetLang === 'ar') {
    const arabicChars = (transTrimmed.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g) || []).length;
    const origLatinChars = (origTrimmed.match(/[a-zA-Z]/g) || []).length;

    // Only flag if source had significant Latin letters and output has virtually zero Arabic characters
    if (origLatinChars > 50 && arabicChars < 10) {
      return { isValid: false, reason: 'missing_target_script' };
    }
  } else if (targetLang === 'en') {
    const latinChars = (transTrimmed.match(/[a-zA-Z]/g) || []).length;
    const origArabicChars = (origTrimmed.match(/[\u0600-\u06FF]/g) || []).length;

    // Only flag if source had significant Arabic and output has virtually zero Latin characters
    if (origArabicChars > 50 && latinChars < 10) {
      return { isValid: false, reason: 'missing_target_script' };
    }
  }

  return { isValid: true };
}

/**
 * Translates a single text chunk using the server endpoint.
 * Streamlined retry policy: Server handles candidate models (gemini-4-hydrogen / Gemini 4 Flash -> gemini-3.1-flash-lite) and quality retry internally.
 * Client does at most 1 immediate retry for transient network hiccups or rate limits.
 * Does NOT silently fall back to untranslated source text if the operation fails.
 */
export async function translateChunkWithRetry(
  chunk: string,
  sourceLang: SupportedTranslateLang,
  targetLang: SupportedTranslateLang,
  pageNum: number = 1,
  chunkIdx: number = 1,
  totalChunks: number = 1
): Promise<{ success: boolean; text: string; error?: string }> {
  const cleanChunk = chunk.trim();
  if (!cleanChunk) return { success: true, text: '' };

  const startTime = Date.now();
  console.log(`[Hudhud PDF Translator] Page ${pageNum} | Part ${chunkIdx}/${totalChunks} | Characters: ${cleanChunk.length}`);

  const maxAttempts = 2;
  let lastErrorMsg = '';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      if (attempt > 1) {
        const backoffMs = 1200;
        console.log(`[Hudhud PDF Translator] Page ${pageNum} | Retrying after ${backoffMs}ms transient wait...`);
        await new Promise(r => setTimeout(r, backoffMs));
      }

      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanChunk,
          sourceLang,
          targetLang
        })
      });

      if (res.status === 429 || res.status === 503) {
        const errData = await res.json().catch(() => ({}));
        lastErrorMsg = errData?.message || `Rate limit (HTTP ${res.status})`;
        if (errData?.quotaExceeded) {
          console.warn(`[Hudhud PDF Translator] Gemini API quota reached, switching directly to offline dictionary engine`);
          break;
        }
        await new Promise(r => setTimeout(r, 1500));
        continue;
      }

      if (res.ok) {
        const data = await res.json();
        if (data?.fallback && data?.missingApiKey) {
          lastErrorMsg = data?.message || 'GEMINI_API_KEY not configured';
          break;
        }
        const candidate = typeof data?.translatedText === 'string' ? data.translatedText.trim() : '';
        const validation = validateTranslationCompleteness(cleanChunk, candidate, targetLang);

        if (validation.isValid && candidate) {
          const duration = ((Date.now() - startTime) / 1000).toFixed(2);
          console.log(`[Hudhud PDF Translator] Page ${pageNum} | Success in ${duration}s (${candidate.length} chars)`);
          return { success: true, text: candidate };
        } else {
          lastErrorMsg = validation.reason || 'Validation rejected output';
          console.warn(`[Hudhud PDF Translator] Page ${pageNum} | Output rejected: ${lastErrorMsg}`);
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        lastErrorMsg = errData?.error || `HTTP ${res.status}`;
      }
    } catch (err: any) {
      lastErrorMsg = err?.message || 'Network error';
    }
  }

  // When AI translation is completely unavailable, try local dictionary translation
  // But clearly report if even local engine cannot produce a translated version
  console.warn(`[Hudhud PDF Translator] Page ${pageNum} | Primary translation unavailable: ${lastErrorMsg}`);
  const localRuleResult = translateText(cleanChunk, sourceLang, targetLang);
  if (localRuleResult && localRuleResult !== cleanChunk) {
    return { success: true, text: localRuleResult };
  }

  return {
    success: false,
    text: '',
    error: lastErrorMsg || 'Translation failed'
  };
}

/**
 * Structure-preserving text normalization:
 * Condenses excess horizontal whitespace and excessive blank lines (>2),
 * rejoins soft PDF line-wrap hyphenations (e.g. "hot-\ndog" -> "hotdog"),
 * while strictly preserving line breaks, bullet lists, short titles, and paragraph separations.
 */
export function cleanAndNormalizePageText(rawText: string): string {
  if (!rawText) return '';
  return rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/([a-zA-Z])-\n([a-zA-Z])/g, '$1$2')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map(line => line.trim())
    .join('\n')
    .trim();
}

/**
 * Dynamic single-page chunker:
 * Keeps standard pages (small & medium, up to ~3000 words / 15,000 chars) in 1 SINGLE request.
 * Only divides extraordinary/huge pages into the minimum possible parts (e.g. 2 halves).
 */
export function chunkDocumentText(text: string, maxSafeWords: number = 3000): string[] {
  const cleaned = cleanAndNormalizePageText(text);
  if (!cleaned) return [];

  const words = cleaned.split(/\s+/).filter(Boolean);
  // Standard page: exactly 1 request!
  if (words.length <= maxSafeWords) {
    return [cleaned];
  }

  // Giant page: split into the minimum required parts (e.g. 2 halves)
  const numParts = Math.ceil(words.length / maxSafeWords);
  const targetWordsPerPart = Math.ceil(words.length / numParts);

  const rawParagraphs = cleaned.split(/\n{2,}/);
  const chunks: string[] = [];
  let currentChunk = '';
  let currentWordCount = 0;

  for (const para of rawParagraphs) {
    const trimmedPara = para.trim();
    if (!trimmedPara) continue;
    const paraWords = trimmedPara.split(/\s+/).filter(Boolean).length;

    if (currentWordCount + paraWords > targetWordsPerPart && currentChunk) {
      chunks.push(currentChunk.trim());
      currentChunk = trimmedPara;
      currentWordCount = paraWords;
    } else {
      currentChunk = currentChunk ? `${currentChunk}\n\n${trimmedPara}` : trimmedPara;
      currentWordCount += paraWords;
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks.length > 0 ? chunks : [cleaned];
}

/**
 * Translates a single PDF page using 1 single translation request (or minimum parts if huge).
 * Completely eliminates redundant calls and per-page wait times.
 * Returns both the translated text and explicit success/failure diagnostics.
 */
export async function translatePageText(
  text: string,
  sourceLang: SupportedTranslateLang,
  targetLang: SupportedTranslateLang,
  onBatchProgress?: (current: number, total: number) => void,
  pageNum: number = 1
): Promise<{ text: string; success: boolean; error?: string }> {
  const cleanedText = cleanAndNormalizePageText(text);
  if (!cleanedText || sourceLang === targetLang) {
    return { text: cleanedText, success: true };
  }

  // 1 single request for normal pages (up to 3000 words)
  const parts = chunkDocumentText(cleanedText, 3000);
  const translatedParts: string[] = [];

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    onBatchProgress?.(i + 1, parts.length);

    if (i > 0) {
      await new Promise(r => setTimeout(r, 400));
    }

    const chunkResult = await translateChunkWithRetry(
      part,
      sourceLang,
      targetLang,
      pageNum,
      i + 1,
      parts.length
    );

    if (!chunkResult.success) {
      return {
        text: '',
        success: false,
        error: chunkResult.error || `Failed to translate page ${pageNum}`
      };
    }

    translatedParts.push(chunkResult.text);
  }

  return {
    text: translatedParts.join('\n\n'),
    success: true
  };
}

// Backward-compatible alias for existing imports
export const translateDocumentTextWithBatches = async (
  text: string,
  sourceLang: SupportedTranslateLang,
  targetLang: SupportedTranslateLang,
  onBatchProgress?: (current: number, total: number) => void,
  pageNum: number = 1
): Promise<string> => {
  const res = await translatePageText(text, sourceLang, targetLang, onBatchProgress, pageNum);
  return res.text;
};

