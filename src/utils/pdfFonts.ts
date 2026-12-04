export interface FontDefinition {
  id: string;
  nameAr: string;
  nameEn: string;
  fontFamily: string;
  category: 'arabic' | 'latin' | 'cjk' | 'regional' | 'custom';
  cssUrl?: string;
  isCustom?: boolean;
}

export const FONT_ECOSYSTEM: FontDefinition[] = [
  // Arabic & Islamic Fonts
  {
    id: 'NOTO_NASKH',
    nameAr: 'خط النسخ',
    nameEn: 'Naskh Font',
    fontFamily: "'Noto Naskh Arabic', serif",
    category: 'arabic',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;600;700&display=swap'
  },
  {
    id: 'AREF_RUQAA',
    nameAr: 'خط الرقعة',
    nameEn: 'Ruqaa Font',
    fontFamily: "'Aref Ruqaa', serif",
    category: 'arabic',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Aref+Ruqaa:wght@400;700&display=swap'
  },
  {
    id: 'KATIBEH',
    nameAr: 'خط الثلث والكتيبة',
    nameEn: 'Thuluth & Katibeh',
    fontFamily: "'Katibeh', cursive, serif",
    category: 'arabic',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Katibeh&display=swap'
  },
  {
    id: 'REEM_KUFI',
    nameAr: 'الخط الكوفي',
    nameEn: 'Kufi Font',
    fontFamily: "'Reem Kufi', sans-serif",
    category: 'arabic',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Reem+Kufi:wght@400;500;600;700&display=swap'
  },
  {
    id: 'AMIRI',
    nameAr: 'الخط الأميري',
    nameEn: 'Amiri Font',
    fontFamily: "'Amiri', serif",
    category: 'arabic',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400;1,700&display=swap'
  },
  {
    id: 'CAIRO',
    nameAr: 'خط القاهرة',
    nameEn: 'Cairo Font',
    fontFamily: "'Cairo', sans-serif",
    category: 'arabic',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;600;700;800;900&display=swap'
  },
  {
    id: 'CHANGA',
    nameAr: 'خط تشانغا',
    nameEn: 'Changa Font',
    fontFamily: "'Changa', sans-serif",
    category: 'arabic',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Changa:wght@400;600;700;800&display=swap'
  },
  {
    id: 'TAJAWAL',
    nameAr: 'خط تجوال',
    nameEn: 'Tajawal Font',
    fontFamily: "'Tajawal', sans-serif",
    category: 'arabic',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap'
  },
  {
    id: 'ALEXANDRIA',
    nameAr: 'خط الإسكندرية',
    nameEn: 'Alexandria Font',
    fontFamily: "'Alexandria', sans-serif",
    category: 'arabic',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Alexandria:wght@400;600;700;800&display=swap'
  },
  {
    id: 'ALMARAI',
    nameAr: 'خط المرعي',
    nameEn: 'Almarai Font',
    fontFamily: "'Almarai', sans-serif",
    category: 'arabic',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Almarai:wght@400;700;800&display=swap'
  },
  {
    id: 'SCHEHERAZADE',
    nameAr: 'خط شهرزاد',
    nameEn: 'Scheherazade Font',
    fontFamily: "'Scheherazade New', serif",
    category: 'arabic',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Scheherazade+New:wght@400;700&display=swap'
  },
  {
    id: 'NOTO_NASTALIQ',
    nameAr: 'الخط الفارسي النستعليق',
    nameEn: 'Nastaliq Font',
    fontFamily: "'Noto Nastaliq Urdu', serif",
    category: 'arabic',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@400;700&display=swap'
  },

  // Latin / European Fonts
  {
    id: 'TIMES_NEW_ROMAN',
    nameAr: 'Times New Roman',
    nameEn: 'Times New Roman',
    fontFamily: "'Times New Roman', Times, serif",
    category: 'latin'
  },
  {
    id: 'ARIAL',
    nameAr: 'Arial',
    nameEn: 'Arial',
    fontFamily: "Arial, Helvetica, sans-serif",
    category: 'latin'
  },
  {
    id: 'GARAMOND',
    nameAr: 'Garamond',
    nameEn: 'Garamond',
    fontFamily: "Garamond, 'EB Garamond', serif",
    category: 'latin',
    cssUrl: 'https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,700;1,400&display=swap'
  },
  {
    id: 'PLAYFAIR_DISPLAY',
    nameAr: 'Playfair Display',
    nameEn: 'Playfair Display',
    fontFamily: "'Playfair Display', serif",
    category: 'latin',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;0,800;1,400&display=swap'
  },
  {
    id: 'INTER',
    nameAr: 'Inter',
    nameEn: 'Inter',
    fontFamily: "'Inter', sans-serif",
    category: 'latin',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&display=swap'
  },
  {
    id: 'COURIER_NEW',
    nameAr: 'Courier New (Monospace)',
    nameEn: 'Courier New',
    fontFamily: "'Courier New', Courier, monospace",
    category: 'latin'
  },

  // Regional & CJK Fonts
  {
    id: 'NASTALIQ_URDU',
    nameAr: 'خط النستعليق (أردو / فارسی)',
    nameEn: 'Noto Nastaliq Urdu (Persian/Urdu)',
    fontFamily: "'Noto Nastaliq Urdu', serif",
    category: 'regional',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@400;700&display=swap'
  },
  {
    id: 'NOTO_HEBREW',
    nameAr: 'الخط العبري (Hebrew)',
    nameEn: 'Noto Sans Hebrew',
    fontFamily: "'Noto Sans Hebrew', sans-serif",
    category: 'regional',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Hebrew:wght@400;700&display=swap'
  },
  {
    id: 'NOTO_CJK_SC',
    nameAr: 'الخط الصيني المبسط (Chinese SC)',
    nameEn: 'Noto Sans SC (Simplified Chinese)',
    fontFamily: "'Noto Sans SC', sans-serif",
    category: 'cjk',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;700&display=swap'
  },
  {
    id: 'NOTO_CJK_JP',
    nameAr: 'الخط الياباني (Japanese)',
    nameEn: 'Noto Sans JP (Japanese)',
    fontFamily: "'Noto Sans JP', sans-serif",
    category: 'cjk',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700&display=swap'
  },
  {
    id: 'NOTO_CJK_KR',
    nameAr: 'الخط الكوري (Korean)',
    nameEn: 'Noto Sans KR (Korean)',
    fontFamily: "'Noto Sans KR', sans-serif",
    category: 'cjk',
    cssUrl: 'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;700&display=swap'
  }
];

const loadedFontCssUrls = new Set<string>();

/**
 * Ensures Google Fonts CSS stylesheet or custom font is attached to document head
 */
export function loadFontResource(font: FontDefinition): void {
  if (font.cssUrl && !loadedFontCssUrls.has(font.cssUrl)) {
    loadedFontCssUrls.add(font.cssUrl);
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = font.cssUrl;
    document.head.appendChild(link);
  }
}

/**
 * Registers a custom uploaded font file (.ttf / .woff / .woff2) dynamically
 */
export async function registerCustomFontFile(file: File): Promise<FontDefinition> {
  // Use a sanitized unique identifier to guarantee FontFace parser compatibility
  const cleanId = 'UserFont_' + Date.now();
  const fontBuffer = await file.arrayBuffer();
  
  const fontFace = new FontFace(cleanId, fontBuffer);
  await fontFace.load();
  document.fonts.add(fontFace);

  const displayName = file.name.replace(/\.[^/.]+$/, '');
  const customFontDef: FontDefinition = {
    id: `CUSTOM_${Date.now()}_${cleanId}`,
    nameAr: `خط مخصص: ${displayName}`,
    nameEn: `Custom: ${displayName}`,
    fontFamily: `'${cleanId}', sans-serif`,
    category: 'custom',
    isCustom: true
  };

  FONT_ECOSYSTEM.push(customFontDef);
  return customFontDef;
}
