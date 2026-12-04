import React, { useState, useRef, useEffect } from 'react';
import { 
  ArrowRight, 
  Upload, 
  Camera, 
  FileText, 
  Image as ImageIcon, 
  Layers, 
  Sparkles, 
  RotateCw, 
  Check, 
  X, 
  Download, 
  RefreshCw, 
  AlertCircle, 
  Info, 
  Copy, 
  Layout, 
  Bold, 
  Italic, 
  Frame, 
  CheckCircle2, 
  ExternalLink,
  ScanText,
  Save,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Sun,
  Sliders,
  Eye,
  SlidersHorizontal,
  Maximize2
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isRTL } from '../utils/appTranslations';
import { ToolGuideButton } from './HowToGuideModal';
import { ResultPreviewModal } from './ResultPreviewModal';
import { DocumentCameraModal } from './DocumentCameraModal';
import { PAGE_SIZES, getPageSizeById } from '../utils/pdfPageSizes';
import { FONT_ECOSYSTEM } from '../utils/pdfFonts';
import { saveToVault } from '../utils/savedFilesVault';
import {
  extractFilesFromChangeEvent,
  extractFilesFromDropEvent,
  isImageFile,
  IMAGE_INPUT_ACCEPT
} from '../utils/fileUploadHelper';
import { 
  ScannedDocument, 
  ScannedPage,
  QuadCorners, 
  ExtractedLayers, 
  LayerToggleState, 
  PageDimensions,
  PaperFilterMode 
} from '../types/paperToPdf';
import { 
  warpPerspective, 
  applyPaperFilter, 
  segmentDocumentComponents, 
  performOcrExtraction, 
  renderReconstructedPdf,
  renderMultiPageScannedPdf
} from '../utils/paperProcessor';

interface PaperToPdfPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

type WizardStep = 'capture_crop' | 'separation_ocr' | 'layer_toggles' | 'page_sizing' | 'export_result';

export const PaperToPdfPanel: React.FC<PaperToPdfPanelProps> = ({ onBack }) => {
  const { lang, theme } = useApp();
  const isRtl = isRTL(lang);

  // Multi-Page Scanner State
  const [pages, setPages] = useState<ScannedPage[]>([]);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);

  // Active Page Interaction State
  const activePage: ScannedPage | undefined = pages[activePageIndex];
  const [activeCornerDrag, setActiveCornerDrag] = useState<keyof QuadCorners | null>(null);
  const [activeCornerSelected, setActiveCornerSelected] = useState<keyof QuadCorners | null>(null);
  const [livePreviewProcessed, setLivePreviewProcessed] = useState<boolean>(false);
  const [processedPreviewUrl, setProcessedPreviewUrl] = useState<string | null>(null);

  // Workflow State
  const [currentStep, setCurrentStep] = useState<WizardStep>('capture_crop');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [ocrStatusText, setOcrStatusText] = useState<string>('');
  const [ocrLang, setOcrLang] = useState<string>('ara+eng');

  // DOM Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);

  // Layer & Sizing States
  const [extractedLayers, setExtractedLayers] = useState<ExtractedLayers>({
    text: {
      rawText: '',
      paragraphs: [],
      confidence: 0,
      rtl: true,
      fontSizePt: 12,
      fontFamily: 'Amiri',
      fontColor: '#1e293b',
      textAlign: 'right',
      lineHeight: 1.6,
      isBold: false,
      isItalic: false
    },
    images: [],
    frames: {
      dataUrl: '',
      hasBorders: true,
      borderStyle: 'solid',
      borderColor: '#334155',
      borderWidthPt: 0.8,
      paddingPt: 6
    }
  });

  const [layerToggles, setLayerToggles] = useState<LayerToggleState>({
    textLayer: true,
    imageLayer: true,
    framesLayer: true
  });

  const [layerValidationNotice, setLayerValidationNotice] = useState<string | null>(null);

  // Page Dimensions & Layout
  const [selectedPresetId, setSelectedPresetId] = useState<string>('iso_a4');
  const [pageDimensions, setPageDimensions] = useState<PageDimensions>({
    presetId: 'iso_a4',
    nameAr: 'A4 القياسي',
    nameEn: 'A4 Standard',
    widthMm: 210,
    heightMm: 297,
    orientation: 'portrait',
    unit: 'mm',
    marginsMm: { top: 12, bottom: 12, left: 12, right: 12 },
    backgroundColor: '#ffffff'
  });

  // PDF Export Result State
  const [exportedPdf, setExportedPdf] = useState<{ blob: Blob; blobUrl: string; name: string; size: string; pageCount: number } | null>(null);
  const [isSavedToVault, setIsSavedToVault] = useState<boolean>(false);
  const [copySuccess, setCopySuccess] = useState<boolean>(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Translations
  const t = {
    ar: {
      title: 'تحويل ورقة إلى PDF (Document Scanner)',
      subtitle: 'مسح المستندات والأوراق المادية متعددة الصفحات، ضبط الحواف، تحسين التباين، وعزل النصوص وتوليد PDF رقمي نقي.',
      step1: '1. ضبط الحدود والتباين',
      step2: '2. تفكيك العناصر والـ OCR',
      step3: '3. تحديد الطبقات النشطة',
      step4: '4. مقاس الصفحة والتصدير',
      cameraBtn: 'مسح ضوئي بالكاميرا',
      uploadBtn: 'اختيار صور الورق',
      dropzoneTitle: 'اسحب صور المستند أو الأوراق هنا أو اختر مصدر الإدخال',
      dropzoneSubtitle: 'يدعم تصوير عدة أوراق متتالية أو رفع مستندات وصور متعددة (JPG, PNG, WebP)',
      dragHandlesHint: 'اسحب الدوائر الأربع لضبط زوايا وحدود الورقة وتصحيح ميلان التصوير.',
      autoDetect: 'ضبط تلقائي للحواف',
      resetBounds: 'كامل الإطار',
      rotate90: 'تدوير 90°',
      filters: 'فلتر تنقية الورقة:',
      filterCleanWhite: 'أبيض رقمي نقي',
      filterMagicColor: 'ألوان زاهية وواضحة',
      filterEnhanced: 'تحسين التباين',
      filterGrayscale: 'تدرج رمادي',
      filterHighContrast: 'أبيض وأسود',
      filterOriginal: 'الصورة الأصلية',
      contrastLabel: 'شريط تباين الحبر:',
      brightnessLabel: 'شريط السطوع والإضاءة:',
      applyAllPages: 'تطبيق الإعدادات على جميع الصفحات',
      applyAllSuccess: 'تم تطبيق الفلتر والتباين على كافة الصفحات!',
      processAndExtract: 'متابعة واستخراج الطبقات والـ OCR',
      buildDirectPdf: 'توليد مستند PDF مباشر',
      textLayerTitle: 'طبقة النصوص (Text Layer)',
      textLayerDesc: 'نصوص مستخرجة بالتعرف الضوئي قابلة للتحرير والتصحيح وتغيير الخط.',
      imageLayerTitle: 'طبقة الصور والرسومات (Image Layer)',
      imageLayerDesc: 'الرسومات والأشكال والجداول المعزولة بدقة دون شوائب الورقة.',
      framesLayerTitle: 'طبقة الإطارات والحدود (Frames Layer)',
      framesLayerDesc: 'إطارات وهوامش وحدود الصفحة المنظمة.',
      validationRuleError: 'تنبيه: يجب إبقاء طبقة واحدة نشطة على الأقل لتوليد ملف الـ PDF.',
      pageSizePreset: 'اختر مقاس صفحة الـ PDF:',
      orientation: 'الاتجاه:',
      portrait: 'طولي (Portrait)',
      landscape: 'عرضي (Landscape)',
      bgColor: 'لون الخلفية:',
      whiteBg: 'أبيض ناصع',
      parchmentBg: 'ورق دافئ',
      transparentBg: 'شفاف',
      generatePdf: 'توليد وتصدير مستند PDF',
      downloadPdf: 'تحميل ملف PDF',
      previewPdf: 'فتح ورؤية النتيجة',
      saveVault: 'حفظ في خزينة الملفات',
      savedSuccess: 'تم الحفظ في الخزينة بنجاح!',
      copyText: 'نسخ النص المستخرج',
      scanAnother: 'مسح مستند آخر',
      back: 'رجوع',
      next: 'التالي',
      page: 'صفحة',
      of: 'من',
      addPage: 'إضافة صفحة',
      deletePage: 'حذف الصفحة',
      movePrev: 'تحريك للخلف',
      moveNext: 'تحريك للأمام',
      previewProcessed: 'معاينة النقاء بعد المعالجة',
      showOriginal: 'إظهار الأصل',
      nudgeTitle: 'تحريك دقيق للزاوية المحددة:',
      batchPagesCount: 'عدد الصفحات الملتقطة'
    },
    en: {
      title: 'Paper to PDF (Document Scanner)',
      subtitle: 'Scan multi-page documents, adjust page bounds, enhance contrast, isolate layers, and build clean digital PDFs.',
      step1: '1. Page Bounds & Contrast',
      step2: '2. Component OCR & Edit',
      step3: '3. Layer Selection',
      step4: '4. Page Size & Export',
      cameraBtn: 'Scan with Camera',
      uploadBtn: 'Choose Paper Photos',
      dropzoneTitle: 'Drag and drop your document photos here or select input',
      dropzoneSubtitle: 'Supports multi-page sequential scanning or uploading multiple images (JPG, PNG, WebP)',
      dragHandlesHint: 'Drag the 4 corner handles to isolate paper bounds and correct perspective.',
      autoDetect: 'Auto Detect Bounds',
      resetBounds: 'Full Image',
      rotate90: 'Rotate 90°',
      filters: 'Paper Purification Filter:',
      filterCleanWhite: 'Digital Clean White',
      filterMagicColor: 'Magic Color',
      filterEnhanced: 'Enhanced Contrast',
      filterGrayscale: 'Grayscale',
      filterHighContrast: 'High-Contrast B&W',
      filterOriginal: 'Original Photo',
      contrastLabel: 'Ink Contrast Tuning:',
      brightnessLabel: 'Brightness & Illumination:',
      applyAllPages: 'Apply Settings to All Pages',
      applyAllSuccess: 'Filter and contrast applied to all pages!',
      processAndExtract: 'Process & Extract Layers via OCR',
      buildDirectPdf: 'Quick Build Multi-Page PDF',
      textLayerTitle: 'Text Layer',
      textLayerDesc: 'Clean OCR extracted text, fully editable in rich text editor.',
      imageLayerTitle: 'Image Layer',
      imageLayerDesc: 'Clean isolated graphics and diagrams without background flaws.',
      framesLayerTitle: 'Frames Layer',
      framesLayerDesc: 'Clean structured page border frames and margins.',
      validationRuleError: 'Notice: At least one active layer must remain enabled to render PDF.',
      pageSizePreset: 'Select PDF Page Size:',
      orientation: 'Orientation:',
      portrait: 'Portrait',
      landscape: 'Landscape',
      bgColor: 'Background Color:',
      whiteBg: 'Pure White',
      parchmentBg: 'Warm Parchment',
      transparentBg: 'Transparent',
      generatePdf: 'Render & Export PDF Document',
      downloadPdf: 'Download PDF File',
      previewPdf: 'Preview Result',
      saveVault: 'Save to File Vault',
      savedSuccess: 'Saved to Vault Successfully!',
      copyText: 'Copy Extracted Text',
      scanAnother: 'Scan Another Document',
      back: 'Back',
      next: 'Next',
      page: 'Page',
      of: 'of',
      addPage: 'Add Page',
      deletePage: 'Delete Page',
      movePrev: 'Move Backward',
      moveNext: 'Move Forward',
      previewProcessed: 'Preview Processed Filter',
      showOriginal: 'Show Original',
      nudgeTitle: 'Fine-tune selected corner:',
      batchPagesCount: 'Pages Scanned'
    },
    ms_jawi: {
      title: 'توکر کرتس ک PDF (ڤڠيمبس دوکومن)',
      subtitle: 'ايمبس دوکومن دان کرتس فيزيکل باڽق موک سورت، لارلسکن تڤي، تيڠکتکن ککونتراسن، بيسيسکن تيک س، دان حاصيلکن PDF ديݢيتل برسييه.',
      step1: '1. لارلسکن سمڤادن دان کونترس',
      step2: '2. اورايکن عنصور دان OCR',
      step3: '3. تنتوکن لاڤيسن اکتيف',
      step4: '4. ساءيز موک سورت دان اکسڤورت',
      cameraBtn: 'ايمبس دڠن کيميرا',
      uploadBtn: 'ڤيليه ݢمبر کرتس',
      dropzoneTitle: 'تاريق ݢمبر دوکومن اتاو کرتس ک سيني اتاو ڤيليه سومبر ايمڤوت',
      dropzoneSubtitle: 'مڽوکوڠ ڤڠيمبسن باڽق موک سورت برتوروت-توروت اتاو مموات ناءيق باڽق ݢمبر (JPG, PNG, WebP)',
      dragHandlesHint: 'تاريق 4 ڤمݢڠ سودوت اونتوق مڽلارلسکن سمڤادن کرتس دان ممبتولکن ڤرسڤيکتيف.',
      autoDetect: 'کسن سمڤادن سچارا اوتوماتيک',
      resetBounds: 'کسلوروهن بيڠکاي',
      rotate90: 'Putar 90°',
      filters: 'ڤنيلاين ڤموتيهن کرتس:',
      filterCleanWhite: 'ڤوتيه ديݢيتل برسييه',
      filterMagicColor: 'ورنا هيدوڤ دان تراڠ',
      filterEnhanced: 'تيڠکتکن کونترس',
      filterGrayscale: 'سکالا کلابو',
      filterHighContrast: 'هيتام ڤوتيه کونترس تيڠݢي',
      filterOriginal: 'ݢمبر اصل',
      contrastLabel: 'لارلسکن کونترس داكوات:',
      brightnessLabel: 'کچرهن دان ڤنچهاياءن:',
      applyAllPages: 'تراڤکن تتڤن ک سموا موک سورت',
      applyAllSuccess: 'ڤنيلاين دان کونترس تله دتراڤکن ک سموا موک سورت!',
      processAndExtract: 'تروسکن دان ايکسترق لاڤيسن سرتا OCR',
      buildDirectPdf: 'حاصيلکن مستند PDF لڠسوڠ',
      textLayerTitle: 'لاڤيسن تيک س (Text Layer)',
      textLayerDesc: 'تيک س مستخرج دڠن OCR بوليه دسيلک دان داوبه.',
      imageLayerTitle: 'لاڤيسن ݢمبر (Image Layer)',
      imageLayerDesc: 'لوکيسن دان ݢمبر يڠ دببسکن درڤد شواءيب کرتس.',
      framesLayerTitle: 'لاڤيسن بيڠکاي (Frames Layer)',
      framesLayerDesc: 'بيڠکاي دان مارهين موک سورت يڠ ترسوسون.',
      validationRuleError: 'ڤريڠاتن: سکورڠ-کورڠڽ ساتو لاڤيسن مساتي دککلکن اکتيف اونتوق مڠحاصيلکن PDF.',
      pageSizePreset: 'ڤيليه ساءيز موک سورت PDF:',
      orientation: 'اره:',
      portrait: 'ممنجڠ (Portrait)',
      landscape: 'مليبار (Landscape)',
      bgColor: 'ورنا لاتر بلاکڠ:',
      whiteBg: 'ڤوتيه برسيه',
      parchmentBg: 'کرتس سواهم',
      transparentBg: 'لوينڠ (تلوس)',
      generatePdf: 'حاصيلکن دان اکسڤورت مستند PDF',
      downloadPdf: 'موات تورون فاءيل PDF',
      previewPdf: 'ليهت حاصيل',
      saveVault: 'سيمڤن د خزانه فاءيل',
      savedSuccess: 'برجاي دسيمڤن د خزانه!',
      copyText: 'سالين تيک س',
      scanAnother: 'ايمبس دوکومن لاءين',
      back: 'کيمبالي',
      next: 'ستروسڽ',
      page: 'موک سورت',
      of: 'درڤد',
      addPage: 'تمبه موک سورت',
      deletePage: 'ڤادم موک سورت',
      movePrev: 'ݢرق ک بلاکڠ',
      moveNext: 'ݢرق ک هادڤن',
      previewProcessed: 'ڤراتونجوک حاصيل راوتن',
      showOriginal: 'تونجوق اصل',
      nudgeTitle: 'لارلسکن سودوت دڤيليه سچارا تليني:',
      batchPagesCount: 'جومله موک سورت دتڠکڤ'
    },
    id: {
      title: 'Kertas ke PDF (Pemindai Dokumen)',
      subtitle: 'Pindai dokumen fisik multi-halaman, sesuaikan sudut batas, tingkatkan kontras, dan buat PDF digital jernih.',
      step1: '1. Batas Halaman & Kontras',
      step2: '2. Ekstraksi OCR & Komponen',
      step3: '3. Pilihan Lapisan',
      step4: '4. Ukuran Halaman & Ekspor',
      cameraBtn: 'Pindai dengan Kamera',
      uploadBtn: 'Pilih Foto Dokumen',
      dropzoneTitle: 'Tarik & lepas foto dokumen di sini atau pilih sumber',
      dropzoneSubtitle: 'Mendukung pemindaian berurutan banyak halaman atau mengunggah banyak berkas (JPG, PNG, WebP)',
      dragHandlesHint: 'Tarik 4 titik sudut untuk menyesuaikan batas kertas dan memperbaiki perspektif.',
      autoDetect: 'Deteksi Batas Otomatis',
      resetBounds: 'Seluruh Gambar',
      rotate90: 'Putar 90°',
      filters: 'Filter Penjernih Kertas:',
      filterCleanWhite: 'Putih Digital Bersih',
      filterMagicColor: 'Warna Jelas & Cerah',
      filterEnhanced: 'Tingkatkan Kontras',
      filterGrayscale: 'Skala Abu-abu',
      filterHighContrast: 'Hitam Putih Kontras Tinggi',
      filterOriginal: 'Foto Asli',
      contrastLabel: 'Pengaturan Kontras Tinta:',
      brightnessLabel: 'Kecerahan & Pencahayaan:',
      applyAllPages: 'Terapkan ke Semua Halaman',
      applyAllSuccess: 'Filter dan kontras berhasil diterapkan ke seluruh halaman!',
      processAndExtract: 'Lanjutkan & Ekstrak Lapisan OCR',
      buildDirectPdf: 'Buat PDF Cepat Langsung',
      textLayerTitle: 'Lapisan Teks (Text Layer)',
      textLayerDesc: 'Teks hasil OCR bersih yang dapat diedit langsung.',
      imageLayerTitle: 'Lapisan Gambar (Image Layer)',
      imageLayerDesc: 'Grafik dan diagram terisolasi tanpa noda kertas.',
      framesLayerTitle: 'Lapisan Bingkai (Frames Layer)',
      framesLayerDesc: 'Bingkai dan margin dokumen terstruktur.',
      validationRuleError: 'Pemberitahuan: Setidaknya satu lapisan harus tetap aktif untuk membuat PDF.',
      pageSizePreset: 'Pilih Ukuran Halaman PDF:',
      orientation: 'Orientasi:',
      portrait: 'Tegak (Portrait)',
      landscape: 'Mendatar (Landscape)',
      bgColor: 'Warna Latar:',
      whiteBg: 'Putih Murni',
      parchmentBg: 'Kertas Hangat',
      transparentBg: 'Transparan',
      generatePdf: 'Buat & Ekspor Dokumen PDF',
      downloadPdf: 'Unduh Berkas PDF',
      previewPdf: 'Pratinjau Hasil',
      saveVault: 'Simpan ke Brankas Berkas',
      savedSuccess: 'Berhasil disimpan ke Brankas!',
      copyText: 'Salin Teks',
      scanAnother: 'Pindai Dokumen Lain',
      back: 'Kembali',
      next: 'Lanjut',
      page: 'Halaman',
      of: 'dari',
      addPage: 'Tambah Halaman',
      deletePage: 'Hapus Halaman',
      movePrev: 'Geser Mundur',
      moveNext: 'Geser Maju',
      previewProcessed: 'Pratinjau Hasil Filter',
      showOriginal: 'Tampilkan Asli',
      nudgeTitle: 'Sesuaikan titik sudut terpilih:',
      batchPagesCount: 'Halaman Terpindai'
    }
  }[lang === 'ar' ? 'ar' : lang === 'ms_jawi' ? 'ms_jawi' : lang === 'id' ? 'id' : 'en'];

  // Helper to initialize a ScannedPage object
  const createScannedPage = (dataUrl: string, index: number, total: number): Promise<ScannedPage> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const nw = img.naturalWidth || 1200;
        const nh = img.naturalHeight || 1600;
        const padX = Math.round(nw * 0.05);
        const padY = Math.round(nh * 0.05);

        const newPage: ScannedPage = {
          id: `page-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 4)}`,
          pageNumber: index + 1,
          originalImageBlobUrl: dataUrl,
          originalWidth: nw,
          originalHeight: nh,
          corners: {
            topLeft: { x: padX, y: padY },
            topRight: { x: nw - padX, y: padY },
            bottomRight: { x: nw - padX, y: nh - padY },
            bottomLeft: { x: padX, y: nh - padY }
          },
          rotationDegrees: 0,
          filterMode: 'clean_white',
          contrastValue: 0,
          brightnessValue: 0,
          flattenedImageBlobUrl: null,
          extractedLayers: null
        };
        resolve(newPage);
      };
      img.onerror = () => resolve({
        id: `page-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 4)}`,
        pageNumber: index + 1,
        originalImageBlobUrl: dataUrl,
        originalWidth: 1200,
        originalHeight: 1600,
        corners: {
          topLeft: { x: 60, y: 80 },
          topRight: { x: 1140, y: 80 },
          bottomRight: { x: 1140, y: 1520 },
          bottomLeft: { x: 60, y: 1520 }
        },
        rotationDegrees: 0,
        filterMode: 'clean_white',
        contrastValue: 0,
        brightnessValue: 0,
        flattenedImageBlobUrl: null,
        extractedLayers: null
      });
      img.src = dataUrl;
    });
  };

  // Batch Image Loading
  const loadBatchImages = async (dataUrls: string[], append: boolean = false) => {
    if (!dataUrls || dataUrls.length === 0) return;
    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const startIndex = append ? pages.length : 0;
      const loadedPages: ScannedPage[] = [];

      for (let i = 0; i < dataUrls.length; i++) {
        const p = await createScannedPage(dataUrls[i], startIndex + i, dataUrls.length);
        loadedPages.push(p);
      }

      if (append) {
        setPages(prev => [...prev, ...loadedPages]);
      } else {
        setPages(loadedPages);
        setActivePageIndex(0);
      }
      setCurrentStep('capture_crop');
    } catch (err: any) {
      setErrorMsg(err.message || 'Error processing images');
    } finally {
      setIsProcessing(false);
    }
  };

  const processSelectedImages = async (rawFiles: File[]) => {
    if (rawFiles.length === 0) return;

    setErrorMsg(null);
    setIsProcessing(true);

    try {
      const checks = await Promise.all(rawFiles.map((f) => isImageFile(f)));
      const validFiles = rawFiles.filter((_, idx) => checks[idx]);
      if (validFiles.length === 0) {
        setErrorMsg(lang === 'ar' ? 'يرجى اختيار ملفات صور صالحة (JPG, PNG, WebP).' : 'Please choose valid image files.');
        setIsProcessing(false);
        return;
      }

      const readers = validFiles.map((file) => {
        return new Promise<string | null>((resolve) => {
          const reader = new FileReader();
          reader.onload = (event) => resolve(typeof event.target?.result === 'string' ? event.target.result : null);
          reader.onerror = () => resolve(null);
          try {
            reader.readAsDataURL(file);
          } catch {
            resolve(null);
          }
        });
      });

      const results = await Promise.all(readers);
      const dataUrls = results.filter((u): u is string => Boolean(u));
      if (dataUrls.length === 0) {
        setErrorMsg(lang === 'ar' ? 'تعذر قراءة ملفات الصور المحددة. يرجى المحاولة مجدداً.' : 'Could not read the selected image files. Please try again.');
        setIsProcessing(false);
        return;
      }

      await loadBatchImages(dataUrls, pages.length > 0);
    } catch (err: any) {
      setErrorMsg(err?.message || (lang === 'ar' ? 'تعذر تحميل الصور.' : 'Failed to load images.'));
      setIsProcessing(false);
    }
  };

  // Upload handler (supports multiple images)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = extractFilesFromChangeEvent(e);
    if (selectedFiles.length === 0) return;
    void processSelectedImages(selectedFiles);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const droppedFiles = extractFilesFromDropEvent(e);
    if (droppedFiles.length > 0) {
      void processSelectedImages(droppedFiles);
    }
  };

  // Updates active page property
  const updateActivePage = (updater: (prev: ScannedPage) => ScannedPage) => {
    setPages(prev => {
      if (!prev[activePageIndex]) return prev;
      const next = [...prev];
      next[activePageIndex] = updater(next[activePageIndex]);
      return next;
    });
  };

  // Reordering & Page Deletion
  const deletePage = (index: number) => {
    if (pages.length <= 1) {
      setPages([]);
      setActivePageIndex(0);
      return;
    }
    setPages(prev => {
      const next = prev.filter((_, idx) => idx !== index).map((p, i) => ({ ...p, pageNumber: i + 1 }));
      return next;
    });
    if (activePageIndex >= pages.length - 1) {
      setActivePageIndex(Math.max(0, pages.length - 2));
    }
  };

  const movePage = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= pages.length) return;
    setPages(prev => {
      const copy = [...prev];
      const [item] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, item);
      return copy.map((p, idx) => ({ ...p, pageNumber: idx + 1 }));
    });
    setActivePageIndex(toIndex);
  };

  // Corner drag & adjust handlers
  const handlePointerDownCorner = (cornerKey: keyof QuadCorners, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveCornerDrag(cornerKey);
    setActiveCornerSelected(cornerKey);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!activeCornerDrag || !imageContainerRef.current || !activePage) return;

    const rect = imageContainerRef.current.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    const scaleX = activePage.originalWidth / rect.width;
    const scaleY = activePage.originalHeight / rect.height;

    const clampedX = Math.max(0, Math.min(activePage.originalWidth, clientX * scaleX));
    const clampedY = Math.max(0, Math.min(activePage.originalHeight, clientY * scaleY));

    updateActivePage(page => ({
      ...page,
      corners: {
        ...page.corners,
        [activeCornerDrag]: { x: Math.round(clampedX), y: Math.round(clampedY) }
      }
    }));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (activeCornerDrag) {
      setActiveCornerDrag(null);
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
    }
  };

  // Nudge selected corner by delta (pixels)
  const nudgeSelectedCorner = (dx: number, dy: number) => {
    if (!activeCornerSelected || !activePage) return;
    updateActivePage(page => {
      const cur = page.corners[activeCornerSelected];
      const nx = Math.max(0, Math.min(page.originalWidth, cur.x + dx));
      const ny = Math.max(0, Math.min(page.originalHeight, cur.y + dy));
      return {
        ...page,
        corners: {
          ...page.corners,
          [activeCornerSelected]: { x: Math.round(nx), y: Math.round(ny) }
        }
      };
    });
  };

  // Quick Boundary Presets
  const autoDetectPaperBounds = () => {
    if (!activePage) return;
    const nw = activePage.originalWidth;
    const nh = activePage.originalHeight;
    updateActivePage(page => ({
      ...page,
      corners: {
        topLeft: { x: Math.round(nw * 0.05), y: Math.round(nh * 0.05) },
        topRight: { x: Math.round(nw * 0.95), y: Math.round(nh * 0.05) },
        bottomRight: { x: Math.round(nw * 0.95), y: Math.round(nh * 0.95) },
        bottomLeft: { x: Math.round(nw * 0.05), y: Math.round(nh * 0.95) }
      }
    }));
  };

  const resetToFullFrame = () => {
    if (!activePage) return;
    const nw = activePage.originalWidth;
    const nh = activePage.originalHeight;
    updateActivePage(page => ({
      ...page,
      corners: {
        topLeft: { x: 0, y: 0 },
        topRight: { x: nw, y: 0 },
        bottomRight: { x: nw, y: nh },
        bottomLeft: { x: 0, y: nh }
      }
    }));
  };

  const rotatePage90 = () => {
    updateActivePage(page => ({
      ...page,
      rotationDegrees: (page.rotationDegrees + 90) % 360
    }));
  };

  // Apply active page settings to ALL pages
  const handleApplyToAllPages = () => {
    if (!activePage) return;
    setPages(prev => prev.map(p => ({
      ...p,
      filterMode: activePage.filterMode,
      contrastValue: activePage.contrastValue,
      brightnessValue: activePage.brightnessValue
    })));
    setErrorMsg(t.applyAllSuccess);
    setTimeout(() => setErrorMsg(null), 3000);
  };

  // Update live preview when filter / contrast sliders change
  useEffect(() => {
    if (!activePage || !livePreviewProcessed) {
      setProcessedPreviewUrl(null);
      return;
    }

    let isMounted = true;
    const renderPreview = async () => {
      try {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = async () => {
          if (!isMounted) return;
          const warped = await warpPerspective(img, activePage.corners);
          const filtered = applyPaperFilter(
            warped,
            activePage.filterMode,
            activePage.contrastValue,
            activePage.brightnessValue
          );
          if (isMounted) {
            setProcessedPreviewUrl(filtered.toDataURL('image/jpeg', 0.9));
          }
        };
        img.src = activePage.originalImageBlobUrl;
      } catch (e) {
        console.warn('Error generating live preview:', e);
      }
    };

    renderPreview();
    return () => {
      isMounted = false;
    };
  }, [
    activePage?.corners,
    activePage?.filterMode,
    activePage?.contrastValue,
    activePage?.brightnessValue,
    activePage?.rotationDegrees,
    livePreviewProcessed
  ]);

  // Pre-process all pages (warp + filter) into flattened blobs
  const prepareAllPagesProcessed = async (): Promise<ScannedPage[]> => {
    const updatedPages: ScannedPage[] = [];

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      setOcrStatusText(
        lang === 'ar' 
          ? `جاري معالجة وتصحيح الصفحة ${i + 1} من ${pages.length}...` 
          : `Processing & warping page ${i + 1} of ${pages.length}...`
      );
      setOcrProgress(Math.round(((i + 0.5) / pages.length) * 100));

      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise((res) => {
        img.onload = res;
        img.src = page.originalImageBlobUrl;
      });

      const warped = await warpPerspective(img, page.corners);
      const filtered = applyPaperFilter(
        warped,
        page.filterMode,
        page.contrastValue,
        page.brightnessValue
      );
      const flattenedUrl = filtered.toDataURL('image/jpeg', 0.95);

      updatedPages.push({
        ...page,
        flattenedImageBlobUrl: flattenedUrl
      });
    }

    setPages(updatedPages);
    return updatedPages;
  };

  // Quick Direct Multi-Page PDF Build
  const handleQuickBuildPdf = async () => {
    if (pages.length === 0) return;
    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const processedPages = await prepareAllPagesProcessed();
      setOcrStatusText(lang === 'ar' ? 'جاري تجميع ملف الـ PDF متعدد الصفحات...' : 'Assembling multi-page PDF document...');
      setOcrProgress(95);

      const result = await renderMultiPageScannedPdf(
        processedPages,
        pageDimensions,
        { textLayer: false, imageLayer: true, framesLayer: true }
      );

      const defaultFileName = `MusnadPDF_Scanned_Doc_${pages.length}Pages.pdf`;
      const sizeKb = (result.blob.size / 1024).toFixed(1) + ' KB';

      setExportedPdf({
        blob: result.blob,
        blobUrl: result.blobUrl,
        name: defaultFileName,
        size: sizeKb,
        pageCount: pages.length
      });
      setCurrentStep('export_result');
    } catch (err: any) {
      setErrorMsg(err.message || 'Error generating PDF');
    } finally {
      setIsProcessing(false);
    }
  };

  // Step 2: Component Separation & OCR Execution for Active Page
  const processAndSeparateLayers = async () => {
    if (!activePage) return;
    setIsProcessing(true);
    setCurrentStep('separation_ocr');
    setOcrProgress(15);
    setOcrStatusText(lang === 'ar' ? 'جاري تصحيح المنظور وتطبيق فلتر النقاء...' : 'Warping perspective & applying paper filter...');

    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise((res) => {
        img.onload = res;
        img.src = activePage.originalImageBlobUrl;
      });

      const warpedCanvas = await warpPerspective(img, activePage.corners);
      const filteredCanvas = applyPaperFilter(
        warpedCanvas,
        activePage.filterMode,
        activePage.contrastValue,
        activePage.brightnessValue
      );

      setOcrProgress(40);
      setOcrStatusText(lang === 'ar' ? 'جاري فحص وعزل الصور والرسومات والإطارات...' : 'Segmenting graphics and frames...');

      const { images, frame } = segmentDocumentComponents(filteredCanvas);

      setOcrProgress(60);
      setOcrStatusText(lang === 'ar' ? 'جاري التعرف على النصوص واستخراج الطبقات...' : 'Extracting text layer via OCR...');

      const ocrResult = await performOcrExtraction(filteredCanvas, (p, status) => {
        setOcrProgress(Math.min(95, Math.round(60 + (p * 0.35))));
        setOcrStatusText(status);
      }, ocrLang);

      const newLayers: ExtractedLayers = {
        text: {
          rawText: ocrResult.text || (lang === 'ar' ? 'نص المستند المنقى والمستخرج من الورقة.' : 'Clean document text extracted from paper.'),
          paragraphs: (ocrResult.text || '').split('\n'),
          confidence: ocrResult.confidence,
          rtl: ocrResult.rtl,
          fontSizePt: 12,
          fontFamily: ocrResult.rtl ? 'Amiri' : 'Arial',
          fontColor: '#1e293b',
          textAlign: ocrResult.rtl ? 'right' : 'left',
          lineHeight: 1.6,
          isBold: false,
          isItalic: false
        },
        images: images,
        frames: {
          dataUrl: frame.dataUrl,
          hasBorders: frame.hasBorders,
          borderStyle: 'solid',
          borderColor: '#334155',
          borderWidthPt: 0.8,
          paddingPt: 6
        }
      };

      setExtractedLayers(newLayers);
      updateActivePage(p => ({
        ...p,
        flattenedImageBlobUrl: filteredCanvas.toDataURL('image/jpeg', 0.95),
        extractedLayers: newLayers
      }));

    } catch (err: any) {
      console.error('Error during paper separation:', err);
      setErrorMsg(err.message || 'Error processing layers');
    } finally {
      setIsProcessing(false);
    }
  };

  // Layer Toggle State with Validation Rule
  const handleToggleLayer = (layerKey: keyof LayerToggleState) => {
    setLayerValidationNotice(null);
    setLayerToggles(prev => {
      const willBeActive = !prev[layerKey];
      const futureState = { ...prev, [layerKey]: willBeActive };
      const activeCount = Object.values(futureState).filter(Boolean).length;

      if (activeCount === 0) {
        setLayerValidationNotice(t.validationRuleError);
        return prev;
      }

      return futureState;
    });
  };

  // Page Size Preset Change
  const handlePagePresetChange = (presetId: string) => {
    setSelectedPresetId(presetId);
    const def = getPageSizeById(presetId);
    setPageDimensions(prev => ({
      ...prev,
      presetId,
      nameAr: def.nameAr,
      nameEn: def.nameEn,
      widthMm: def.widthMm,
      heightMm: def.heightMm
    }));
  };

  // PDF Generation from Step 4 (Wizard Flow)
  const handleGeneratePdf = async () => {
    setIsProcessing(true);
    setOcrStatusText(lang === 'ar' ? 'جاري بناء وتوليد ملف الـ PDF الرقمي...' : 'Rendering clean digital PDF...');

    try {
      if (pages.length > 1) {
        // Multi-page export
        const processedPages = await prepareAllPagesProcessed();
        const result = await renderMultiPageScannedPdf(processedPages, pageDimensions, layerToggles);
        const defaultFileName = `MusnadPDF_Clean_Doc_${pages.length}Pages.pdf`;
        const sizeKb = (result.blob.size / 1024).toFixed(1) + ' KB';
        setExportedPdf({
          blob: result.blob,
          blobUrl: result.blobUrl,
          name: defaultFileName,
          size: sizeKb,
          pageCount: pages.length
        });
      } else {
        // Single page reconstructed export
        const result = await renderReconstructedPdf(extractedLayers, layerToggles, pageDimensions);
        const defaultFileName = 'MusnadPDF_Clean_Document.pdf';
        const sizeKb = (result.blob.size / 1024).toFixed(1) + ' KB';
        setExportedPdf({
          blob: result.blob,
          blobUrl: result.blobUrl,
          name: defaultFileName,
          size: sizeKb,
          pageCount: 1
        });
      }
      setCurrentStep('export_result');
    } catch (err: any) {
      setErrorMsg(err.message || 'Error creating PDF');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveToVault = async () => {
    if (!exportedPdf) return;
    try {
      await saveToVault(
        exportedPdf.blob,
        exportedPdf.name,
        'paper_to_pdf',
        'تحويل ورقة إلى PDF',
        'Paper to PDF',
        'application/pdf'
      );
      setIsSavedToVault(true);
    } catch (e) {
      console.warn('Error saving to vault:', e);
    }
  };

  const handleCopyExtractedText = () => {
    if (extractedLayers.text.rawText) {
      navigator.clipboard.writeText(extractedLayers.text.rawText);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2500);
    }
  };

  return (
    <div className="w-full flex flex-col gap-6" id="paper-to-pdf-panel">
      
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b pb-4 mb-2" id="paper-to-pdf-header">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => onBack ? onBack(Boolean(pages.length > 0 || isProcessing || exportedPdf)) : undefined}
            className={`p-2 rounded-lg transition cursor-pointer flex items-center justify-center ${
              theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
            }`}
            title={lang === 'ar' ? 'رجوع للرئيسية' : 'Return to Home'}
          >
            <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
          </button>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
              <ScanText className="w-5 h-5 text-brand-500" />
              <span>{t.title}</span>
              <ToolGuideButton toolId="paper_to_pdf" />
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              {t.subtitle}
            </p>
          </div>
        </div>

        {pages.length > 0 && currentStep !== 'export_result' && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">
              {t.batchPagesCount}: {pages.length}
            </span>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl flex items-start gap-3" id="error-banner">
          <Info className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <div className="text-sm text-red-600 dark:text-red-400 font-semibold">{errorMsg}</div>
        </div>
      )}

      {/* SUCCESS RESULT VIEW */}
      {currentStep === 'export_result' && exportedPdf ? (
        <div className="border rounded-2xl p-6 md:p-8 flex flex-col items-center text-center shadow-lg animate-fade-in max-w-2xl mx-auto w-full bg-white dark:bg-stone-900 border-brand-300 dark:border-stone-800" id="success-view">
          <div className="w-16 h-16 bg-green-50 dark:bg-green-950/50 text-green-500 rounded-full flex items-center justify-center mb-5 border border-green-200 dark:border-green-800 shadow-xs">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h3 className="text-lg md:text-xl font-bold mb-2">
            {lang === 'ar' ? 'تم مسح الورق وتوليد مستند PDF النقي بنجاح!' : 'Document scanned and digital PDF built successfully!'}
          </h3>
          <p className="text-xs text-stone-400 max-w-md leading-relaxed mb-6">
            {lang === 'ar' 
              ? 'تم تصحيح حدود كافة الصفحات وضبط التباين وإزالة الشوائب وتجميع المستند في ملف PDF رقمي متكامل.' 
              : 'Corrected page bounds, enhanced contrast, cleaned impurities, and built a high-grade PDF document.'}
          </p>

          <div className="w-full border rounded-xl p-4 mb-6 text-right flex items-center justify-between bg-stone-50 dark:bg-stone-950 border-stone-200 dark:border-stone-800">
            <div className="flex items-center gap-3">
              <FileText className="w-9 h-9 text-brand-500" />
              <div className="text-right rtl:text-right ltr:text-left">
                <div className="text-sm font-bold truncate max-w-xs">{exportedPdf.name}</div>
                <div className="text-[10px] text-stone-400 flex items-center gap-2 mt-0.5">
                  <span>{exportedPdf.size}</span>
                  <span>•</span>
                  <span>{exportedPdf.pageCount} {lang === 'ar' ? 'صفحة' : 'pages'}</span>
                </div>
              </div>
            </div>
            <div className="text-xs bg-brand-500 text-white px-2.5 py-1 rounded-md font-mono font-bold">PDF</div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full">
            <a 
              href={exportedPdf.blobUrl}
              download={exportedPdf.name}
              className="flex-1 py-3 px-5 bg-brand-500 hover:bg-brand-600 text-white text-sm font-bold rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t.downloadPdf}</span>
            </a>

            <button 
              type="button"
              onClick={() => setIsPreviewOpen(true)}
              className="py-3 px-5 border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-sm font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{t.previewPdf}</span>
            </button>

            <button 
              type="button"
              onClick={handleSaveToVault}
              disabled={isSavedToVault}
              className={`py-3 px-5 border text-sm font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer ${
                isSavedToVault 
                  ? 'bg-emerald-500/20 text-emerald-600 border-emerald-500/30 cursor-default' 
                  : 'border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>{isSavedToVault ? t.savedSuccess : t.saveVault}</span>
            </button>
          </div>

          <ResultPreviewModal
            isOpen={isPreviewOpen}
            onClose={() => setIsPreviewOpen(false)}
            fileUrl={exportedPdf.blobUrl}
            fileName={exportedPdf.name}
            lang={lang === 'ku' ? 'ar' : lang}
          />

          <button 
            onClick={() => {
              setPages([]);
              setActivePageIndex(0);
              setExportedPdf(null);
              setCurrentStep('capture_crop');
            }}
            className="mt-6 text-xs font-bold text-brand-500 hover:underline cursor-pointer"
          >
            {t.scanAnother}
          </button>
        </div>
      ) : pages.length === 0 ? (
        /* UPLOAD & INPUT DROPZONE */
        <div className="w-full flex flex-col gap-4">
          <input 
            type="file" 
            ref={fileInputRef} 
            onClick={(e) => e.stopPropagation()}
            onChange={handleFileUpload} 
            accept={IMAGE_INPUT_ACCEPT} 
            multiple
            className="hidden" 
          />
          <input 
            type="file" 
            ref={cameraInputRef} 
            onClick={(e) => e.stopPropagation()}
            onChange={handleFileUpload} 
            accept={IMAGE_INPUT_ACCEPT} 
            capture="environment" 
            className="hidden" 
          />

          <div 
            onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-3xl p-10 md:p-14 text-center transition-all duration-300 flex flex-col items-center justify-center gap-5 ${
              theme === 'dark' 
                ? 'bg-stone-900/60 border-stone-700 hover:border-brand-500/50 hover:bg-stone-900' 
                : 'bg-stone-50/60 border-stone-300 hover:border-brand-500/50 hover:bg-brand-50/20'
            }`}
            id="dropzone-paper-upload"
          >
            {isProcessing ? (
              <div className="flex flex-col items-center gap-3 py-4">
                <RefreshCw className="w-10 h-10 text-brand-500 animate-spin" />
                <p className="text-sm font-bold text-stone-700 dark:text-stone-200">
                  {lang === 'ar' ? 'جاري قراءة وتجهيز الصور...' : 'Reading and preparing selected images...'}
                </p>
              </div>
            ) : (
              <>
                <div className="w-16 h-16 rounded-2xl bg-brand-50 dark:bg-stone-800 text-brand-500 flex items-center justify-center shadow-xs">
                  <ScanText className="w-8 h-8" />
                </div>

                <div>
                  <h3 className="text-base sm:text-lg font-bold mb-1">{t.dropzoneTitle}</h3>
                  <p className="text-xs text-stone-400 max-w-md mx-auto">{t.dropzoneSubtitle}</p>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-3 mt-2">
                  <button
                    type="button"
                    onClick={() => setIsCameraModalOpen(true)}
                    className="px-6 py-3 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md transition flex items-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{t.cameraBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-6 py-3 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{t.uploadBtn}</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {errorMsg && (
            <div className="p-4 bg-red-500/10 border border-red-500/30 text-red-500 rounded-xl flex items-start gap-3 text-xs font-semibold">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>
      ) : (
        /* WIZARD FLOW WITH MULTI-PAGE SCANNER */
        <div className="w-full flex flex-col gap-6">
          
          {/* Top Multi-Page Thumbnail Strip & Navigation */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-3 sm:p-4 shadow-xs flex flex-col gap-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-brand-500" />
                <span className="text-xs font-bold">
                  {t.page} {activePageIndex + 1} {t.of} {pages.length}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsCameraModalOpen(true)}
                  className="px-3 py-1.5 bg-brand-500/10 hover:bg-brand-500/20 text-brand-600 dark:text-brand-400 border border-brand-500/30 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.addPage} ({t.cameraBtn})</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t.uploadBtn}</span>
                </button>

                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onClick={(e) => e.stopPropagation()}
                  onChange={handleFileUpload} 
                  accept={IMAGE_INPUT_ACCEPT} 
                  multiple
                  className="hidden" 
                />
              </div>
            </div>

            {/* Thumbnail Carousel */}
            <div className="flex items-center gap-3 overflow-x-auto pb-2 pt-1 scrollbar-none">
              {pages.map((p, idx) => {
                const isActive = idx === activePageIndex;
                return (
                  <div 
                    key={p.id}
                    onClick={() => setActivePageIndex(idx)}
                    className={`relative group shrink-0 rounded-xl overflow-hidden border-2 cursor-pointer transition-all ${
                      isActive 
                        ? 'border-brand-500 shadow-md ring-2 ring-brand-500/20 scale-105' 
                        : 'border-stone-200 dark:border-stone-800 opacity-70 hover:opacity-100'
                    }`}
                    style={{ width: '76px', height: '100px' }}
                  >
                    <img 
                      src={p.flattenedImageBlobUrl || p.originalImageBlobUrl} 
                      alt={`Page ${idx + 1}`} 
                      className="w-full h-full object-cover bg-stone-950"
                      style={{ transform: `rotate(${p.rotationDegrees}deg)` }}
                    />
                    <div className="absolute top-1 left-1 bg-black/70 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                      {idx + 1}
                    </div>

                    {/* Page Actions on hover */}
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1 p-1">
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            movePage(idx, idx - 1);
                          }}
                          className="p-1 bg-white/20 hover:bg-white/40 text-white rounded cursor-pointer"
                          title={t.movePrev}
                        >
                          <ChevronLeft className="w-3 h-3" />
                        </button>
                      )}
                      
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deletePage(idx);
                        }}
                        className="p-1 bg-red-500/80 hover:bg-red-500 text-white rounded cursor-pointer"
                        title={t.deletePage}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>

                      {idx < pages.length - 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            movePage(idx, idx + 1);
                          }}
                          className="p-1 bg-white/20 hover:bg-white/40 text-white rounded cursor-pointer"
                          title={t.moveNext}
                        >
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Responsive Step Bar */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs font-semibold scrollbar-none">
            {[
              { id: 'capture_crop', label: t.step1, icon: ScanText },
              { id: 'separation_ocr', label: t.step2, icon: FileText },
              { id: 'layer_toggles', label: t.step3, icon: Layers },
              { id: 'page_sizing', label: t.step4, icon: Layout }
            ].map(s => {
              const Icon = s.icon;
              const isActive = currentStep === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => extractedLayers.text.rawText && setCurrentStep(s.id as WizardStep)}
                  disabled={!extractedLayers.text.rawText && s.id !== 'capture_crop'}
                  className={`py-2 px-3.5 rounded-xl transition flex items-center gap-2 whitespace-nowrap cursor-pointer shrink-0 border ${
                    isActive 
                      ? 'bg-brand-500 text-white border-brand-500 shadow-xs' 
                      : extractedLayers.text.rawText 
                        ? 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:border-brand-300'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-950 text-stone-400 opacity-60 cursor-not-allowed'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>

          {/* ========================================================================= */}
          {/* STEP 1: PAGE BOUNDS ADJUSTMENT & IMAGE CONTRAST ENHANCEMENT               */}
          {/* ========================================================================= */}
          {currentStep === 'capture_crop' && activePage && (
            <div className="flex flex-col gap-5 animate-fade-in" id="step-1-crop">
              
              {/* Toolbar Controls */}
              <div className="flex items-center justify-between flex-wrap gap-2 bg-stone-50 dark:bg-stone-900/60 p-3 rounded-2xl border border-stone-200 dark:border-stone-800">
                <span className="text-xs font-bold text-stone-500">{t.dragHandlesHint}</span>
                
                <div className="flex items-center flex-wrap gap-2">
                  <button
                    onClick={autoDetectPaperBounds}
                    className="px-3 py-1.5 rounded-lg border border-brand-500/30 text-brand-600 dark:text-brand-400 bg-brand-500/10 hover:bg-brand-500/20 text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t.autoDetect}</span>
                  </button>

                  <button
                    onClick={resetToFullFrame}
                    className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-bold transition cursor-pointer hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    {t.resetBounds}
                  </button>

                  <button
                    onClick={rotatePage90}
                    className="p-2 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-bold transition cursor-pointer hover:bg-stone-100 dark:hover:bg-stone-800"
                    title={t.rotate90}
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => setLivePreviewProcessed(!livePreviewProcessed)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                      livePreviewProcessed
                        ? 'border-emerald-500 bg-emerald-500 text-white'
                        : 'border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{livePreviewProcessed ? t.showOriginal : t.previewProcessed}</span>
                  </button>

                  <button
                    onClick={() => deletePage(activePageIndex)}
                    className="p-2 rounded-lg border border-red-300 dark:border-red-900/50 text-red-500 text-xs font-bold transition cursor-pointer hover:bg-red-50 dark:hover:bg-red-950/30"
                    title={t.deletePage}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Interactive Bounding Box Canvas Stage */}
              <div 
                ref={imageContainerRef}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                className="relative rounded-2xl overflow-hidden bg-stone-950 border border-stone-800 flex items-center justify-center p-4 select-none touch-none"
                style={{ minHeight: '420px' }}
              >
                <img 
                  src={livePreviewProcessed && processedPreviewUrl ? processedPreviewUrl : activePage.originalImageBlobUrl} 
                  alt="Active Scanned Page" 
                  className="max-h-[480px] w-auto object-contain pointer-events-none rounded-lg shadow-md"
                  style={{ transform: `rotate(${activePage.rotationDegrees}deg)` }}
                />

                {/* SVG Perspective Bounds Overlay (only in crop mode) */}
                {!livePreviewProcessed && activePage.originalWidth > 0 && (
                  <svg 
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    viewBox={`0 0 ${activePage.originalWidth} ${activePage.originalHeight}`}
                    preserveAspectRatio="none"
                  >
                    <polygon
                      points={`${activePage.corners.topLeft.x},${activePage.corners.topLeft.y} ${activePage.corners.topRight.x},${activePage.corners.topRight.y} ${activePage.corners.bottomRight.x},${activePage.corners.bottomRight.y} ${activePage.corners.bottomLeft.x},${activePage.corners.bottomLeft.y}`}
                      fill="rgba(85, 107, 47, 0.22)"
                      stroke="#556B2F"
                      strokeWidth={activePage.originalWidth * 0.005}
                      strokeDasharray="6 4"
                    />
                    <line x1={activePage.corners.topLeft.x} y1={activePage.corners.topLeft.y} x2={activePage.corners.topRight.x} y2={activePage.corners.topRight.y} stroke="#556B2F" strokeWidth="2.5" />
                    <line x1={activePage.corners.topRight.x} y1={activePage.corners.topRight.y} x2={activePage.corners.bottomRight.x} y2={activePage.corners.bottomRight.y} stroke="#556B2F" strokeWidth="2.5" />
                    <line x1={activePage.corners.bottomRight.x} y1={activePage.corners.bottomRight.y} x2={activePage.corners.bottomLeft.x} y2={activePage.corners.bottomLeft.y} stroke="#556B2F" strokeWidth="2.5" />
                    <line x1={activePage.corners.bottomLeft.x} y1={activePage.corners.bottomLeft.y} x2={activePage.corners.topLeft.x} y2={activePage.corners.topLeft.y} stroke="#556B2F" strokeWidth="2.5" />
                  </svg>
                )}

                {/* Corner Handles */}
                {!livePreviewProcessed && imageContainerRef.current && (
                  <>
                    {(['topLeft', 'topRight', 'bottomRight', 'bottomLeft'] as Array<keyof QuadCorners>).map((cornerKey) => {
                      const pos = activePage.corners[cornerKey];
                      const leftPct = (pos.x / activePage.originalWidth) * 100;
                      const topPct = (pos.y / activePage.originalHeight) * 100;
                      const isSelected = activeCornerSelected === cornerKey;

                      return (
                        <div
                          key={cornerKey}
                          onPointerDown={(e) => handlePointerDownCorner(cornerKey, e)}
                          className={`absolute w-8 h-8 -ml-4 -mt-4 rounded-full shadow-xl flex items-center justify-center cursor-grab active:cursor-grabbing transform hover:scale-125 transition-transform z-30 touch-none ${
                            isSelected 
                              ? 'bg-amber-500 border-2 border-white ring-4 ring-amber-500/40' 
                              : 'bg-brand-500 border-2 border-white'
                          }`}
                          style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                        >
                          <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                        </div>
                      );
                    })}
                  </>
                )}
              </div>

              {/* Nudge fine-tuning controls if a corner is selected */}
              {activeCornerSelected && !livePreviewProcessed && (
                <div className="flex items-center justify-between flex-wrap gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
                  <div className="flex items-center gap-2 font-bold text-amber-700 dark:text-amber-300">
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>{t.nudgeTitle} ({activeCornerSelected})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => nudgeSelectedCorner(0, -5)}
                      className="px-2.5 py-1 bg-white dark:bg-stone-800 border rounded-lg font-bold hover:bg-stone-100 cursor-pointer"
                    >
                      ▲
                    </button>
                    <button
                      onClick={() => nudgeSelectedCorner(0, 5)}
                      className="px-2.5 py-1 bg-white dark:bg-stone-800 border rounded-lg font-bold hover:bg-stone-100 cursor-pointer"
                    >
                      ▼
                    </button>
                    <button
                      onClick={() => nudgeSelectedCorner(-5, 0)}
                      className="px-2.5 py-1 bg-white dark:bg-stone-800 border rounded-lg font-bold hover:bg-stone-100 cursor-pointer"
                    >
                      ◀
                    </button>
                    <button
                      onClick={() => nudgeSelectedCorner(5, 0)}
                      className="px-2.5 py-1 bg-white dark:bg-stone-800 border rounded-lg font-bold hover:bg-stone-100 cursor-pointer"
                    >
                      ▶
                    </button>
                  </div>
                </div>
              )}

              {/* Filter & Contrast Enhancement Controls */}
              <div className="flex flex-col gap-4 bg-stone-50 dark:bg-stone-900 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-800">
                
                {/* 6 Paper Filters */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-stone-500">{t.filters}</label>
                    <button
                      type="button"
                      onClick={handleApplyToAllPages}
                      className="text-[11px] font-bold text-brand-600 dark:text-brand-400 hover:underline cursor-pointer flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{t.applyAllPages}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                    {[
                      { id: 'clean_white', label: t.filterCleanWhite },
                      { id: 'magic_color', label: t.filterMagicColor },
                      { id: 'enhanced', label: t.filterEnhanced },
                      { id: 'grayscale', label: t.filterGrayscale },
                      { id: 'high_contrast', label: t.filterHighContrast },
                      { id: 'original', label: t.filterOriginal },
                    ].map(f => (
                      <button
                        key={f.id}
                        onClick={() => updateActivePage(p => ({ ...p, filterMode: f.id as PaperFilterMode }))}
                        className={`py-2 px-2 rounded-xl text-xs font-bold transition border cursor-pointer truncate ${
                          activePage.filterMode === f.id
                            ? 'border-brand-500 bg-brand-500 text-white shadow-xs'
                            : 'border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:border-brand-300'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Contrast & Brightness Precision Sliders */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-stone-200 dark:border-stone-800 pt-3">
                  
                  {/* Contrast Slider */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-stone-500 flex items-center gap-1.5">
                        <SlidersHorizontal className="w-3.5 h-3.5 text-brand-500" />
                        {t.contrastLabel}
                      </span>
                      <span className="font-mono text-brand-600 dark:text-brand-400 font-bold">
                        {activePage.contrastValue > 0 ? `+${activePage.contrastValue}` : activePage.contrastValue}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="-50"
                      max="50"
                      step="2"
                      value={activePage.contrastValue}
                      onChange={(e) => updateActivePage(p => ({ ...p, contrastValue: Number(e.target.value) }))}
                      className="w-full accent-brand-500 cursor-pointer"
                    />
                  </div>

                  {/* Brightness Slider */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-stone-500 flex items-center gap-1.5">
                        <Sun className="w-3.5 h-3.5 text-amber-500" />
                        {t.brightnessLabel}
                      </span>
                      <span className="font-mono text-amber-600 dark:text-amber-400 font-bold">
                        {activePage.brightnessValue > 0 ? `+${activePage.brightnessValue}` : activePage.brightnessValue}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="-50"
                      max="50"
                      step="2"
                      value={activePage.brightnessValue}
                      onChange={(e) => updateActivePage(p => ({ ...p, brightnessValue: Number(e.target.value) }))}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>

                </div>

              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-2">
                <button
                  type="button"
                  onClick={handleQuickBuildPdf}
                  disabled={isProcessing}
                  className="w-full sm:w-auto px-6 py-3.5 border border-brand-500 text-brand-600 dark:text-brand-400 bg-brand-500/10 hover:bg-brand-500/20 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{t.buildDirectPdf} ({pages.length} {lang === 'ar' ? 'صفحات' : 'pages'})</span>
                </button>

                <button
                  type="button"
                  onClick={processAndSeparateLayers}
                  disabled={isProcessing}
                  className="w-full sm:w-auto px-8 py-3.5 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-sm font-bold shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{t.processAndExtract}</span>
                  <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
                </button>
              </div>

            </div>
          )}

          {/* ========================================================================= */}
          {/* STEP 2: OCR TEXT LAYER & FIGURE INSPECTION                                */}
          {/* ========================================================================= */}
          {currentStep === 'separation_ocr' && (
            <div className="flex flex-col gap-6 animate-fade-in" id="step-2-ocr">
              
              {isProcessing ? (
                <div className="py-16 flex flex-col items-center justify-center text-center gap-4">
                  <div className="w-14 h-14 rounded-full border-4 border-brand-500 border-t-transparent animate-spin flex items-center justify-center text-brand-500">
                    <RefreshCw className="w-6 h-6 animate-spin" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold mb-1">{ocrStatusText}</h3>
                    <div className="w-60 h-2 rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden mt-2 mx-auto">
                      <div 
                        className="h-full bg-brand-500 transition-all duration-300"
                        style={{ width: `${ocrProgress}%` }}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  
                  {/* Rich Text Editor */}
                  <div className="lg:col-span-2 flex flex-col gap-3 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 sm:p-5 shadow-xs">
                    <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-3">
                      <div className="flex items-center gap-2">
                        <FileText className="w-5 h-5 text-brand-500" />
                        <div>
                          <h3 className="text-sm font-bold">{t.textLayerTitle}</h3>
                          <span className="text-[11px] text-stone-400">{t.textLayerDesc}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          OCR: {extractedLayers.text.confidence}%
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyExtractedText}
                          className="p-1.5 text-stone-500 hover:text-brand-500 transition cursor-pointer"
                          title={t.copyText}
                        >
                          {copySuccess ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Font & Format Controls */}
                    <div className="flex flex-wrap items-center gap-2 bg-stone-50 dark:bg-stone-950 p-2 rounded-xl border border-stone-200 dark:border-stone-800 text-xs">
                      <select
                        value={extractedLayers.text.fontFamily}
                        onChange={(e) => setExtractedLayers(prev => ({
                          ...prev,
                          text: { ...prev.text, fontFamily: e.target.value }
                        }))}
                        className="px-2 py-1 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-lg text-xs font-semibold"
                      >
                        {FONT_ECOSYSTEM.map(f => (
                          <option key={f.id} value={f.nameEn}>{f.nameAr} ({f.nameEn})</option>
                        ))}
                      </select>

                      <select
                        value={extractedLayers.text.fontSizePt}
                        onChange={(e) => setExtractedLayers(prev => ({
                          ...prev,
                          text: { ...prev.text, fontSizePt: Number(e.target.value) }
                        }))}
                        className="px-2 py-1 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-lg text-xs font-semibold"
                      >
                        {[10, 11, 12, 14, 16, 18, 20, 24].map(s => (
                          <option key={s} value={s}>{s} pt</option>
                        ))}
                      </select>

                      <button
                        onClick={() => setExtractedLayers(prev => ({
                          ...prev,
                          text: { ...prev.text, isBold: !prev.text.isBold }
                        }))}
                        className={`p-1.5 rounded-lg transition ${extractedLayers.text.isBold ? 'bg-brand-500 text-white' : 'hover:bg-stone-200 dark:hover:bg-stone-800'}`}
                      >
                        <Bold className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => setExtractedLayers(prev => ({
                          ...prev,
                          text: { ...prev.text, isItalic: !prev.text.isItalic }
                        }))}
                        className={`p-1.5 rounded-lg transition ${extractedLayers.text.isItalic ? 'bg-brand-500 text-white' : 'hover:bg-stone-200 dark:hover:bg-stone-800'}`}
                      >
                        <Italic className="w-3.5 h-3.5" />
                      </button>

                      <div className="h-4 w-px bg-stone-300 dark:bg-stone-700 mx-1" />

                      <button
                        onClick={() => setExtractedLayers(prev => ({
                          ...prev,
                          text: { ...prev.text, rtl: !prev.text.rtl, textAlign: !prev.text.rtl ? 'right' : 'left' }
                        }))}
                        className={`px-2 py-1 rounded-lg text-xs font-bold transition ${extractedLayers.text.rtl ? 'bg-brand-500/20 text-brand-600' : 'bg-stone-200 dark:bg-stone-800'}`}
                      >
                        {extractedLayers.text.rtl ? 'RTL (عربي)' : 'LTR (English)'}
                      </button>
                    </div>

                    <textarea
                      value={extractedLayers.text.rawText}
                      onChange={(e) => setExtractedLayers(prev => ({
                        ...prev,
                        text: { ...prev.text, rawText: e.target.value }
                      }))}
                      dir={extractedLayers.text.rtl ? 'rtl' : 'ltr'}
                      className="w-full min-h-[280px] p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950 font-normal text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-brand-500"
                      placeholder={lang === 'ar' ? 'النص المستخرج...' : 'Extracted text content...'}
                    />
                  </div>

                  {/* Isolated Components Side Panel */}
                  <div className="flex flex-col gap-4">
                    
                    {/* Images Layer Box */}
                    <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs flex flex-col gap-3">
                      <div className="flex items-center gap-2 border-b border-stone-200 dark:border-stone-800 pb-2">
                        <ImageIcon className="w-4 h-4 text-brand-500" />
                        <h4 className="text-xs font-bold">{t.imageLayerTitle}</h4>
                      </div>
                      
                      {extractedLayers.images.length === 0 ? (
                        <p className="text-xs text-stone-400 italic py-3 text-center">{lang === 'ar' ? 'لم يتم العثور على أشكال مستقلة.' : 'No isolated figures found.'}</p>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {extractedLayers.images.map((img, idx) => (
                            <div key={img.id} className="border border-stone-200 dark:border-stone-800 rounded-xl p-2 flex items-center gap-3">
                              <img src={img.dataUrl} alt="Figure" className="w-14 h-14 object-contain rounded-lg bg-stone-100 dark:bg-stone-950 border" />
                              <div className="flex-1">
                                <span className="text-xs font-bold block">{img.title || `Graphic ${idx + 1}`}</span>
                                <span className="text-[10px] text-stone-400">{img.width}% × {img.height}%</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Frames Layer Box */}
                    <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs flex flex-col gap-3">
                      <div className="flex items-center gap-2 border-b border-stone-200 dark:border-stone-800 pb-2">
                        <Frame className="w-4 h-4 text-brand-500" />
                        <h4 className="text-xs font-bold">{t.framesLayerTitle}</h4>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <label className="text-[11px] font-bold text-stone-400 block mb-1">نوع الإطار:</label>
                          <select
                            value={extractedLayers.frames.borderStyle}
                            onChange={(e) => setExtractedLayers(prev => ({
                              ...prev,
                              frames: { ...prev.frames, borderStyle: e.target.value as any }
                            }))}
                            className="w-full px-2 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-xs font-semibold"
                          >
                            <option value="solid">مصمت (Solid)</option>
                            <option value="double">مزدوج (Double)</option>
                            <option value="dashed">متقطع (Dashed)</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-stone-400 block mb-1">سُمك الخط:</label>
                          <select
                            value={extractedLayers.frames.borderWidthPt}
                            onChange={(e) => setExtractedLayers(prev => ({
                              ...prev,
                              frames: { ...prev.frames, borderWidthPt: Number(e.target.value) }
                            }))}
                            className="w-full px-2 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-xs font-semibold"
                          >
                            <option value={0.5}>0.5 pt</option>
                            <option value={0.8}>0.8 pt</option>
                            <option value={1.5}>1.5 pt</option>
                            <option value={2.5}>2.5 pt</option>
                          </select>
                        </div>
                      </div>
                    </div>

                  </div>

                </div>
              )}

              {/* Navigation */}
              <div className="flex items-center justify-between mt-2">
                <button
                  type="button"
                  onClick={() => setCurrentStep('capture_crop')}
                  className="px-5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-bold hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
                >
                  {t.back}
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentStep('layer_toggles')}
                  className="px-6 py-3 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md transition flex items-center gap-2 cursor-pointer"
                >
                  <span>{t.next}</span>
                  <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
                </button>
              </div>

            </div>
          )}

          {/* ========================================================================= */}
          {/* STEP 3: LAYER SELECTION (3 TOGGLES WITH ENFORCED RULE)                   */}
          {/* ========================================================================= */}
          {currentStep === 'layer_toggles' && (
            <div className="flex flex-col gap-6 animate-fade-in" id="step-3-layers">
              
              {layerValidationNotice && (
                <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{layerValidationNotice}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* Text Layer Toggle */}
                <div 
                  onClick={() => handleToggleLayer('textLayer')}
                  className={`p-5 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between ${
                    layerToggles.textLayer
                      ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-950/20 shadow-xs'
                      : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="w-10 h-10 rounded-xl bg-brand-500/10 text-brand-500 flex items-center justify-center">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                      layerToggles.textLayer ? 'bg-brand-500 border-brand-500 text-white' : 'border-stone-400'
                    }`}>
                      {layerToggles.textLayer && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                  <div className="mt-4">
                    <h3 className="text-sm font-bold">{t.textLayerTitle}</h3>
                    <p className="text-xs text-stone-400 mt-1">{t.textLayerDesc}</p>
                  </div>
                </div>

                {/* Image Layer Toggle */}
                <div 
                  onClick={() => handleToggleLayer('imageLayer')}
                  className={`p-5 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between ${
                    layerToggles.imageLayer
                      ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-950/20 shadow-xs'
                      : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="w-10 h-10 rounded-xl bg-brand-500/10 text-brand-500 flex items-center justify-center">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                      layerToggles.imageLayer ? 'bg-brand-500 border-brand-500 text-white' : 'border-stone-400'
                    }`}>
                      {layerToggles.imageLayer && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                  <div className="mt-4">
                    <h3 className="text-sm font-bold">{t.imageLayerTitle}</h3>
                    <p className="text-xs text-stone-400 mt-1">{t.imageLayerDesc}</p>
                  </div>
                </div>

                {/* Frame Layer Toggle */}
                <div 
                  onClick={() => handleToggleLayer('framesLayer')}
                  className={`p-5 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between ${
                    layerToggles.framesLayer
                      ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-950/20 shadow-xs'
                      : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="w-10 h-10 rounded-xl bg-brand-500/10 text-brand-500 flex items-center justify-center">
                      <Frame className="w-5 h-5" />
                    </div>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                      layerToggles.framesLayer ? 'bg-brand-500 border-brand-500 text-white' : 'border-stone-400'
                    }`}>
                      {layerToggles.framesLayer && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                  <div className="mt-4">
                    <h3 className="text-sm font-bold">{t.framesLayerTitle}</h3>
                    <p className="text-xs text-stone-400 mt-1">{t.framesLayerDesc}</p>
                  </div>
                </div>

              </div>

              {/* Navigation */}
              <div className="flex items-center justify-between mt-2">
                <button
                  type="button"
                  onClick={() => setCurrentStep('separation_ocr')}
                  className="px-5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-bold hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
                >
                  {t.back}
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentStep('page_sizing')}
                  className="px-6 py-3 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md transition flex items-center gap-2 cursor-pointer"
                >
                  <span>{t.next}</span>
                  <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
                </button>
              </div>

            </div>
          )}

          {/* ========================================================================= */}
          {/* STEP 4: PAGE SIZING & GENERATE PDF                                       */}
          {/* ========================================================================= */}
          {currentStep === 'page_sizing' && (
            <div className="flex flex-col gap-6 animate-fade-in" id="step-4-sizing">
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Sizing Controls */}
                <div className="md:col-span-2 flex flex-col gap-4 bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs">
                  <h3 className="text-sm font-bold">{t.pageSizePreset}</h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                    {PAGE_SIZES.slice(0, 16).map(preset => (
                      <button
                        key={preset.id}
                        onClick={() => handlePagePresetChange(preset.id)}
                        className={`p-3 rounded-xl border text-right rtl:text-right ltr:text-left transition cursor-pointer flex flex-col gap-1 ${
                          selectedPresetId === preset.id
                            ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-950/20 text-brand-600 dark:text-brand-400 font-bold'
                            : 'border-stone-200 dark:border-stone-800 hover:border-brand-300'
                        }`}
                      >
                        <span className="text-xs">{lang === 'ar' ? preset.nameAr : preset.nameEn}</span>
                        <span className="text-[10px] text-stone-400 font-mono">{preset.widthMm} × {preset.heightMm} mm</span>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-4 border-t border-stone-200 dark:border-stone-800 pt-4 mt-2">
                    <div>
                      <label className="text-xs font-bold text-stone-500 block mb-2">{t.orientation}</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => setPageDimensions(prev => ({ ...prev, orientation: 'portrait' }))}
                          className={`py-2 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                            pageDimensions.orientation === 'portrait'
                              ? 'border-brand-500 bg-brand-500 text-white'
                              : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800'
                          }`}
                        >
                          {t.portrait}
                        </button>
                        <button
                          onClick={() => setPageDimensions(prev => ({ ...prev, orientation: 'landscape' }))}
                          className={`py-2 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                            pageDimensions.orientation === 'landscape'
                              ? 'border-brand-500 bg-brand-500 text-white'
                              : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800'
                          }`}
                        >
                          {t.landscape}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-stone-500 block mb-2">{t.bgColor}</label>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { id: '#ffffff', label: t.whiteBg },
                          { id: '#faf7f2', label: t.parchmentBg },
                          { id: 'transparent', label: t.transparentBg },
                        ].map(bg => (
                          <button
                            key={bg.id}
                            onClick={() => setPageDimensions(prev => ({ ...prev, backgroundColor: bg.id }))}
                            className={`py-2 px-2 rounded-xl border text-[10px] font-bold transition cursor-pointer truncate ${
                              pageDimensions.backgroundColor === bg.id
                                ? 'border-brand-500 ring-2 ring-brand-500/20'
                                : 'border-stone-200 dark:border-stone-800'
                            }`}
                          >
                            {bg.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                </div>

                {/* Summary & Render Button */}
                <div className="flex flex-col gap-4 bg-stone-50 dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800">
                  <h3 className="text-xs font-bold text-stone-400 uppercase tracking-wider">
                    {lang === 'ar' ? 'ملخص المستند الرقمي' : 'Document Summary'}
                  </h3>
                  
                  <div className="flex flex-col gap-2 text-xs">
                    <div className="flex justify-between py-1 border-b border-stone-200 dark:border-stone-800">
                      <span className="text-stone-400">{lang === 'ar' ? 'عدد الصفحات:' : 'Page Count:'}</span>
                      <span className="font-bold">{pages.length}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-stone-200 dark:border-stone-800">
                      <span className="text-stone-400">{lang === 'ar' ? 'المقاس:' : 'Page Size:'}</span>
                      <span className="font-bold">{pageDimensions.widthMm} × {pageDimensions.heightMm} mm</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-stone-200 dark:border-stone-800">
                      <span className="text-stone-400">{lang === 'ar' ? 'الطبقات المضمنة:' : 'Active Layers:'}</span>
                      <span className="font-bold text-brand-500">
                        {[
                          layerToggles.textLayer ? (lang === 'ar' ? 'نصوص' : 'Text') : null,
                          layerToggles.imageLayer ? (lang === 'ar' ? 'صور' : 'Images') : null,
                          layerToggles.framesLayer ? (lang === 'ar' ? 'إطار' : 'Frame') : null
                        ].filter(Boolean).join(' + ')}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-stone-200 dark:border-stone-800">
                      <span className="text-stone-400">{lang === 'ar' ? 'حالة الشوائب:' : 'Purity Status:'}</span>
                      <span className="font-bold text-emerald-500">{lang === 'ar' ? 'تمت التنقية 100%' : '100% Digital Clean'}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleGeneratePdf}
                    disabled={isProcessing}
                    className="mt-auto w-full py-3.5 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-sm font-bold shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>{t.generatePdf}</span>
                  </button>
                </div>

              </div>

              {/* Navigation */}
              <div className="flex items-center justify-start mt-2">
                <button
                  type="button"
                  onClick={() => setCurrentStep('layer_toggles')}
                  className="px-5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-bold hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
                >
                  {t.back}
                </button>
              </div>

            </div>
          )}

        </div>
      )}

      {/* Live Document Camera Scanner Modal (Supports Burst / Batch Scanning) */}
      <DocumentCameraModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onCapture={(dataUrl) => loadBatchImages([dataUrl], pages.length > 0)}
        onCaptureBatch={(dataUrls) => loadBatchImages(dataUrls, pages.length > 0)}
        onFallbackToFileInput={() => cameraInputRef.current?.click()}
        lang={lang}
      />

    </div>
  );
};

export default PaperToPdfPanel;
