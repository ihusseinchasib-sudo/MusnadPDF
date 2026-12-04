import React, { useState, useRef, useEffect } from 'react';
import { Upload, FileText, AlertCircle, RefreshCw, ArrowRight, Download, Check, Grid, Image as ImageIcon, CheckSquare } from 'lucide-react';
import { formatBytes, processAndValidatePDF, renderAllPDFPages, loadPdfWithFallback } from '../utils/pdfProcessor';
import { saveSessionState, getSessionState, clearSessionState, SessionState } from '../utils/fileStorage';
import { useApp } from '../context/AppContext';
import { ToolGuideButton } from './HowToGuideModal';
import { ShareIconButton } from './ShareModal';
import * as pdfjsLib from 'pdfjs-dist';
import { initPdfWorker } from '../utils/pdfWorkerSetup';
import JSZip from 'jszip';
import { saveToVault } from '../utils/savedFilesVault';
import {
  extractSingleFileFromChangeEvent,
  extractFilesFromDropEvent,
  isPdfFile,
  readArrayBufferSafely,
  PDF_INPUT_ACCEPT
} from '../utils/fileUploadHelper';

initPdfWorker();

interface PdfToImagePanelProps {
  onBack?: (hasWork?: boolean) => void;
}

type ImageFormat = 'JPEG' | 'PNG';

export default function PdfToImagePanel({ onBack }: PdfToImagePanelProps) {
  const { lang, theme, isRtl } = useApp();

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [pdfVersion, setPdfVersion] = useState<string | null>(null);
  const [pagesThumbnails, setPagesThumbnails] = useState<string[]>([]);
  const [selectedPages, setSelectedPages] = useState<number[]>([]); // 1-based index
  const [imageFormat, setImageFormat] = useState<ImageFormat>('JPEG');

  const [isRenderingPdf, setIsRenderingPdf] = useState(false);
  const [loadingCurrent, setLoadingCurrent] = useState(0);
  const [loadingProgress, setLoadingProgress] = useState(0);

  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successResult, setSuccessResult] = useState<{
    name: string;
    blobUrl: string;
    isZip: boolean;
    size: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Translations
  const translationsMap = {
    ar: {
      title: 'تحويل ملف PDF إلى صور',
      desc: 'استخرج صفحات ملف الـ PDF كصور مستقلة بجودة عالية مع اختيار الصفحات المطلوبة وصيغة المخرجات.',
      dropLabel: 'اختر ملف الـ PDF لاستخراج الصور منه',
      dropSub: 'اسحب ملفك هنا أو اضغط لتصفحه من جهازك.',
      formatLabel: 'صيغة الصور المستهدفة:',
      selectAll: 'تحديد جميع الصفحات',
      deselectAll: 'إلغاء تحديد الكل',
      convertBtn: 'تحويل الصفحات المحددة وحفظها',
      successTitle: 'تم تحويل الصفحات بنجاح',
      successDesc: 'تم استخراج وتحويل الصفحات المحددة إلى صور بنجاح محلياً بالكامل.',
      downloadZip: 'تحميل ملف الصور (ZIP)',
      downloadImg: 'تحميل الصورة',
      convertAnother: 'تحويل ملف آخر',
      selectionHint: 'اختر الصفحات التي تريد تحويلها بالضغط على المربع بجانب كل صفحة.',
      renderingPdf: 'جاري جلب ومعالجة صفحات ملف الـ PDF...',
      renderingProgress: 'جاري معالجة صفحة {current} من {total}... ({percent}%)',
      converting: 'جاري استخراج وتحويل الصفحات المحددة...',
      errorNoPages: 'الرجاء تحديد صفحة واحدة على الأقل لتحويلها.',
      back: 'رجوع'
    },
    en: {
      title: 'Convert PDF to Images',
      desc: 'Extract pages from your PDF file as separate high-quality images with page selection and format options.',
      dropLabel: 'Choose PDF file to extract images from',
      dropSub: 'Drag and drop your PDF here or click to browse.',
      formatLabel: 'Target Image Format:',
      selectAll: 'Select All Pages',
      deselectAll: 'Deselect All',
      convertBtn: 'Convert Selected Pages & Save',
      successTitle: 'Images Extracted Successfully',
      successDesc: 'Selected pages have been converted to high-quality images locally.',
      downloadZip: 'Download Images (ZIP)',
      downloadImg: 'Download Image',
      convertAnother: 'Convert Another PDF',
      selectionHint: 'Select the pages you want to convert by checking the box next to each page.',
      renderingPdf: 'Fetching and preparing PDF document pages...',
      renderingProgress: 'Processing page {current} of {total}... ({percent}%)',
      converting: 'Extracting and converting selected pages with high-fidelity...',
      errorNoPages: 'Please select at least one page to convert.',
      back: 'Back'
    },
    fa: {
      title: 'تبدیل PDF به تصاویر',
      desc: 'صفحات فایل PDF خود را به عنوان تصاویر مجزا با کیفیت بالا با گزینه‌های انتخاب صفحه و قالب استخراج کنید.',
      dropLabel: 'فایل PDF را برای استخراج تصاویر انتخاب کنید',
      dropSub: 'فایل PDF خود را به اینجا بکشید و رها کنید یا برای جستجو کلیک کنید.',
      formatLabel: 'قالب تصویر هدف:',
      selectAll: 'انتخاب همه صفحات',
      deselectAll: 'لغو انتخاب همه',
      convertBtn: 'تبدیل صفحات انتخاب شده و ذخیره',
      successTitle: 'استخراج تصاویر با موفقیت انجام شد',
      successDesc: 'صفحات انتخاب شده با موفقیت به تصاویر با کیفیت بالا به صورت محلی تبدیل شدند.',
      downloadZip: 'دانلود تصاویر (ZIP)',
      downloadImg: 'دانلود تصویر',
      convertAnother: 'تبدیل یک PDF دیگر',
      selectionHint: 'صفحات مورد نظر خود را برای تبدیل با علامت زدن کادر کنار هر صفحه انتخاب کنید.',
      renderingPdf: 'در حال خواندن و آماده‌سازی صفحات سند PDF...',
      renderingProgress: 'در حال پردازش صفحه {current} از {total}... ({percent}%)',
      converting: 'در حال استخراج و تبدیل صفحات با بالاترین وضوح...',
      errorNoPages: 'لطفاً حداقل یک صفحه را برای تبدیل انتخاب کنید.',
      back: 'بازگشت'
    },
    el: {
      title: 'Μετατροπή PDF σε Εικόνες',
      desc: 'Εξαγάγετε σελίδες από το αρχείο PDF ως ξεχωριστές εικόνες υψηλής ποιότητας με επιλογή σελίδων και μορφών.',
      dropLabel: 'Επιλέξτε αρχείο PDF για εξαγωγή εικόνων',
      dropSub: 'Σύρετε και αποθέστε το PDF σας εδώ ή κάντε κλικ για περιήγηση.',
      formatLabel: 'Μορφή εικόνας προορισμού:',
      selectAll: 'Επιλογή όλων των σελίδων',
      deselectAll: 'Αποεπιλογή όλων',
      convertBtn: 'Μετατροπή επιλεγμένων σελίδων & Αποθήκευση',
      successTitle: 'Επιτυχής εξαγωγή εικόνων',
      successDesc: 'Οι επιλεγμένες σελίδες μετατράπηκαν σε εικόνες υψηλής ποιότητας τοπικά.',
      downloadZip: 'Λήψη εικόνων (ZIP)',
      downloadImg: 'Λήψη εικόνας',
      convertAnother: 'Μετατροπή άλλου PDF',
      selectionHint: 'Επιλέξτε τις σελίδες που θέλετε να μετατρέψετε επιλέγοντας το πλαίσιο δίπλα σε κάθε σελίδα.',
      renderingPdf: 'Ανάκτηση και προετοιμασία σελίδων εγγράφου PDF...',
      renderingProgress: 'Επεξεργασία σελίδας {current} από {total}... ({percent}%)',
      converting: 'Εξαγωγή και μετατροπή επιλεγμένων σελίδων σε υψηλή πιστότητα...',
      errorNoPages: 'Επιλέξτε τουλάχιστον μία σελίδα για μετατροπή.',
      back: 'Επιστροφή'
    },
    tr: {
      title: 'PDF\'i Görsellere Dönüştür',
      desc: 'PDF dosyanızdaki sayfaları yüksek kaliteli bağımsız görseller olarak sayfa ve format seçimiyle dışa aktarın.',
      dropLabel: 'Görselleri ayıklamak için bir PDF dosyası seçin',
      dropSub: 'PDF dosyanızı buraya sürükleyip bırakın veya gözatmak için tıklayın.',
      formatLabel: 'Hedef Görsel Formatı:',
      selectAll: 'Tüm Sayfaları Seç',
      deselectAll: 'Seçimleri Kaldır',
      convertBtn: 'Seçili Sayfaları Dönüştür & Kaydet',
      successTitle: 'Görseller Başarıyla Dışa Aktarıldı',
      successDesc: 'Seçilen sayfalar yerel olarak yüksek kaliteli görsellere dönüştürüldü.',
      downloadZip: 'Görselleri İndir (ZIP)',
      downloadImg: 'Görseli İndir',
      convertAnother: 'Başka Bir PDF Dönüştür',
      selectionHint: 'Dönüştürmek istediğiniz sayfaların yanındaki kutucuğu işaretleyin.',
      renderingPdf: 'PDF belge sayfaları okunuyor ve hazırlanıyor...',
      renderingProgress: 'Sayfa işleniyor: {current} / {total}... (%{percent})',
      converting: 'Seçili sayfalar yüksek çözünürlükle ayıklanıyor ve dönüştürülüyor...',
      errorNoPages: 'Lütfen dönüştürmek için en az bir sayfa seçin.',
      back: 'Geri Dön'
    },
    bn: {
      title: 'পিডিএফ থেকে ছবিতে রূপান্তর',
      desc: 'আপনার পিডিএফ ফাইলের পৃষ্ঠাগুলিকে উচ্চ-মানের স্বতন্ত্র ছবি হিসেবে এক্সপোর্ট করুন।',
      dropLabel: 'ছবি নিষ্কাশনের জন্য পিডিএফ ফাইল নির্বাচন করুন',
      dropSub: 'এখানে আপনার পিডিএফ টেনে এনে রাখুন অথবা ব্রাউজ করতে ক্লিক করুন।',
      formatLabel: 'টার্গেট ইমেজ ফরম্যাট:',
      selectAll: 'সব পৃষ্ঠা নির্বাচন করুন',
      deselectAll: 'সব নির্বাচন বাতিল করুন',
      convertBtn: 'নির্বাচিত পৃষ্ঠা রূপান্তর ও সংরক্ষণ করুন',
      successTitle: 'ছবি সফলভাবে নিষ্কাশন করা হয়েছে',
      successDesc: 'নির্বাচিত পৃষ্ঠাগুলি সফলভাবে উচ্চ-মানের ছবিতে রূপান্তর করা হয়েছে।',
      downloadZip: 'ছবিগুলি ডাউনলোড করুন (ZIP)',
      downloadImg: 'ছবি ডাউনলোড করুন',
      convertAnother: 'অন্য একটি পিডিএফ রূপান্তর করুন',
      selectionHint: 'প্রতিটি পৃষ্ঠার পাশের বক্সে টিক দিয়ে রূপান্তরের জন্য পৃষ্ঠা বেছে নিন।',
      renderingPdf: 'পিডিএফ ডকুমেন্টের পৃষ্ঠাগুলি প্রস্তুত করা হচ্ছে...',
      renderingProgress: 'পৃষ্ঠা প্রক্রিয়াকরণ হচ্ছে: {current} / {total}... ({percent}%)',
      converting: 'নির্বাচিত পৃষ্ঠাগুলি উচ্চ রেজোলিউশনে রূপান্তর করা হচ্ছে...',
      errorNoPages: 'অনুগ্রহ করে রূপান্তরের জন্য কমপক্ষে একটি পৃষ্ঠা নির্বাচন করুন।',
      back: 'পেছনে'
    },
    ur: {
      title: 'پی ڈی ایف سے تصاویر میں تبدیلی',
      desc: 'اپنی پی ڈی ایف فائل کے صفحات کو اعلیٰ معیار کی الگ تصاویر کے طور پر ایکسپورٹ کریں۔',
      dropLabel: 'تصاویر نکالنے کے لیے پی ڈی ایف فائل منتخب کریں',
      dropSub: 'اپنی پی ڈی ایف فائل یہاں ڈریگ کریں یا براؤز کرنے کے لیے کلک کریں۔',
      formatLabel: 'ہدف تصویری فارمیٹ:',
      selectAll: 'تمام صفحات منتخب کریں',
      deselectAll: 'انتخاب ختم کریں',
      convertBtn: 'منتخب صفحات کو تبدیل اور محفوظ کریں',
      successTitle: 'تصاویر کامیابی سے نکالی گئیں',
      successDesc: 'منتخب کردہ صفحات کو کامیابی کے ساتھ اعلیٰ معیار کی تصاویر میں تبدیل کر دیا گیا ہے۔',
      downloadZip: 'تصاویر ڈاؤن لوڈ کریں (ZIP)',
      downloadImg: 'تصویر ڈاؤن لوڈ کریں',
      convertAnother: 'ایک اور پی ڈی ایف تبدیل کریں',
      selectionHint: 'تبدیل کرنے کے لیے ہر صفحے کے ساتھ والے باکس کو نشان زد کریں۔',
      renderingPdf: 'پی ڈی ایف کے صفحات کا مطالعہ اور تیاری جاری ہے...',
      renderingProgress: 'صفحہ پروسیس ہو رہا ہے: {current} / {total}... ({percent}%)',
      converting: 'منتخب صفحات اعلیٰ ریزولوشن کے ساتھ تبدیل ہو رہے ہیں...',
      errorNoPages: 'براہ کرم تبدیل کرنے کے لیے کم از کم ایک صفحہ منتخب کریں۔',
      back: 'واپس'
    },
    pcm: {
      title: 'Convert PDF to Pictures',
      desc: 'Bring out every page for your PDF as sharp, high quality pictures with full format choice.',
      dropLabel: 'Select PDF file make we bring out pictures',
      dropSub: 'Drag and drop your PDF here or click to browse files.',
      formatLabel: 'Target picture format:',
      selectAll: 'Select all pages',
      deselectAll: 'Clear selection',
      convertBtn: 'Convert and Save Selected Pages',
      successTitle: 'Pictures Don Extract Well',
      successDesc: 'All di pages wey you pick don successfully convert to high-resolution pictures.',
      downloadZip: 'Download Pictures (ZIP)',
      downloadImg: 'Download Picture',
      convertAnother: 'Convert Another PDF',
      selectionHint: 'Tick di box beside each page make you pick di ones to convert.',
      renderingPdf: 'PDF pages dey prepare and load now...',
      renderingProgress: 'Processing page: {current} / {total}... ({percent}%)',
      converting: 'Converting selected pages to sharp pictures...',
      errorNoPages: 'Abeg choose at least one page to convert.',
      back: 'Back'
    },
    mr: {
      title: 'PDF चे चित्रांमध्ये रूपांतर करा',
      desc: 'प्रत्येक PDF पृष्ठ उच्च दर्जाची स्वतंत्र प्रतिमा म्हणून जतन करा, संपूर्ण स्वरूप आणि पृष्ठ निवडीसह.',
      dropLabel: 'चित्रे काढण्यासाठी PDF फाइल निवडा',
      dropSub: 'तुमची PDF येथे ड्रॅग आणि ड्रॉप करा किंवा फाइल्स ब्राउझ करण्यासाठी क्लिक करा.',
      formatLabel: 'लक्ष्य चित्र स्वरूप:',
      selectAll: 'सर्व पृष्ठे निवडा',
      deselectAll: 'निवड रद्द करा',
      convertBtn: 'निवडलेली पृष्ठे रूपांतरित करा आणि जतन करा',
      successTitle: 'चित्रे यशस्वीरित्या काढली गेली',
      successDesc: 'तुम्ही निवडलेली सर्व पृष्ठे उच्च रिझोल्यूशन प्रतिमांमध्ये रूपांतरित झाली आहेत.',
      downloadZip: 'चित्रे डाउनलोड करा (ZIP)',
      downloadImg: 'चित्र डाउनलोड करा',
      convertAnother: 'दुसरी PDF रूपांतरित करा',
      selectionHint: 'रूपांतरित करण्यासाठी प्रत्येक पृष्ठासमोरील चौकटीवर खूण करा.',
      renderingPdf: 'PDF पृष्ठे तयार केली जात आहेत...',
      renderingProgress: 'पृष्ठावर प्रक्रिया सुरू आहे: {current} / {total}... ({percent}%)',
      converting: 'निवडलेली पृष्ठे उच्च रिझोल्यूशनमध्ये रूपांतरित होत आहेत...',
      errorNoPages: 'कृपया रूपांतरित करण्यासाठी किमान एक पृष्ठ निवडा.',
      back: 'मागे जा'
    },
    te: {
      title: 'PDFని చిత్రాలుగా మార్చండి',
      desc: 'పూర్తి ఫార్మాట్ మరియు పేజీ ఎంపికలతో ప్రతి PDF పేజీని అధిక నాణ్యత గల ప్రత్యేక ఇమేజ్‌గా సేవ్ చేయండి.',
      dropLabel: 'చిత్రాలను సంగ్రహించడానికి PDF ఫైల్‌ను ఎంచుకోండి',
      dropSub: 'మీ PDFని ఇక్కడ డ్రాగ్ అండ్ డ్రాప్ చేయండి లేదా ఫైళ్లను బ్రౌజ్ చేయడానికి క్లిక్ చేయండి.',
      formatLabel: 'లక్ష్య చిత్ర ఫార్మాట్:',
      selectAll: 'అన్ని పేజీలను ఎంచుకోండి',
      deselectAll: 'ఎంపికను రద్దు చేయండి',
      convertBtn: 'ఎంచుకున్న పేజీలను మార్చి సేవ్ చేయండి',
      successTitle: 'చిత్రాలు విజయవంతంగా సంగ్రహించబడ్డాయి',
      successDesc: 'మీరు ఎంచుకున్న అన్ని పేజీలు అధిక రిజల్యూషన్ చిత్రాలుగా మార్చబడ్డాయి.',
      downloadZip: 'చిత్రాలను డౌన్‌లోడ్ చేయండి (ZIP)',
      downloadImg: 'చిత్రాన్ని డౌన్‌లోడ్ చేయండి',
      convertAnother: 'మరొక PDFని మార్చండి',
      selectionHint: 'మార్చడానికి ప్రతి పేజీ పక్కన ఉన్న చెక్‌బాక్స్‌ను టిక్ చేయండి.',
      renderingPdf: 'PDF పేజీలు రెండర్ చేయబడుతున్నాయి...',
      renderingProgress: 'పేజీ ప్రాసెస్ అవుతోంది: {current} / {total}... ({percent}%)',
      converting: 'ఎంచుకున్న పేజీలు అధిక రిజల్యూషన్‌లో మార్చబడుతున్నాయి...',
      errorNoPages: 'దయచేసి మార్చడానికి కనీసం ఒక పేజీని ఎంచుకోండి.',
      back: 'వెనక్కి వెళ్ళు'
    },
    ta: {
      title: 'PDF-ஐ படங்களாக மாற்றவும்',
      desc: 'முழு வடிவமைப்பு மற்றும் பக்கத் தேர்வுகளுடன் ஒவ்வொரு PDF பக்கத்தையும் உயர்தர தனித்தனி படமாகச் சேமிக்கவும்.',
      dropLabel: 'படங்களைப் பிரித்தெடுக்க PDF கோப்பைத் தேர்ந்தெடுக்கவும்',
      dropSub: 'உங்கள் PDF-ஐ இங்கே இழுத்துப் போடவும் அல்லது உலாவ கிளிக் செய்யவும்.',
      formatLabel: 'இலக்கு பட வடிவம்:',
      selectAll: 'அனைத்து பக்கங்களையும் தேர்ந்தெடு',
      deselectAll: 'தேர்வை ரத்துசெய்',
      convertBtn: 'தேர்ந்தெடுக்கப்பட்ட பக்கங்களை மாற்றிச் சேமிக்கவும்',
      successTitle: 'படங்கள் வெற்றிகரமாகப் பிரித்தெடுக்கப்பட்டன',
      successDesc: 'நீங்கள் தேர்ந்தெடுத்த அனைத்து பக்கங்களும் உயர்தர படங்களாக மாற்றப்பட்டுள்ளன.',
      downloadZip: 'படங்களைப் பதிவிறக்கவும் (ZIP)',
      downloadImg: 'படத்தைப் பதிவிறக்கவும்',
      convertAnother: 'மற்றொரு PDF-ஐ மாற்றவும்',
      selectionHint: 'மாற்ற விரும்பும் பக்கங்களின் அருகிலுள்ள பெட்டியில் குறிக்கவும்.',
      renderingPdf: 'PDF பக்கங்கள் தயார் செய்யப்படுகின்றன...',
      renderingProgress: 'பக்கம் செயலாக்கப்படுகிறது: {current} / {total}... ({percent}%)',
      converting: 'தேர்ந்தெடுக்கப்பட்ட பக்கங்கள் உயர்தரத்தில் மாற்றப்படுகின்றன...',
      errorNoPages: 'மாற்றுவதற்கு குறைந்தபட்சம் ஒரு பக்கத்தையாவது தேர்ந்தெடுக்கவும்.',
      back: 'திரும்பிச் செல்'
    },
    ms_jawi: {
      title: 'توکر PDF ک ݢمبر',
      desc: 'کلوارکن لامن درڤد فاءيل PDF سباݢاي ݢمبر براسيڠن برکواليتي تيڠݢي دڠن ڤيليهن لامن دان فورمت.',
      dropLabel: 'ڤيليه فاءيل PDF اونتوق مڠلوارکن ݢمبر',
      dropSub: 'سريت دان لتقکن PDF اندا دسين ي اتاو کليک اونتوق مڽلوسوري.',
      formatLabel: 'فورمت ݢمبر ساسرن:',
      selectAll: 'ڤيليه سموا لامن',
      deselectAll: 'بطلکن سموا ڤيليهن',
      convertBtn: 'توکر لامن دڤيليه دان سيمڤن',
      successTitle: 'ݢمبر برجاي دکلوارکن',
      successDesc: 'لامن يڠ دڤيليه تله دتوکر ک ݢمبر برکواليتي تيڠݢي سچارا لوکل.',
      downloadZip: 'موات تورون ݢمبر (ZIP)',
      downloadImg: 'موات تورون ݢمبر',
      convertAnother: 'توکر PDF لاءين',
      selectionHint: 'ڤيليه لامن يڠ اندا ايڠين توکر دڠن منندا کوتاق دسبله ستياڤ لامن.',
      renderingPdf: 'مڠمبيل دان مڽدياکن لامن دوکومن PDF...',
      renderingProgress: 'ممڤروسيس لامن {current} درڤد {total}... ({percent}%)',
      converting: 'مڠلوارکن دان منوکر لامن دڤيليه دڠن کواليتي تيڠݢي...',
      errorNoPages: 'سيلا ڤيليه سكورڠ-كورڠڽ ساتو لامن اونتوق دتوکر.',
      back: 'کيمبالي'
    }
  };
  const t = translationsMap[lang as keyof typeof translationsMap] || translationsMap.en;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    await processFile(selected);
  };

  useEffect(() => {
    if (!file) {
      getSessionState().then((session) => {
        if (session && session.fileData && session.fileData.byteLength > 0 && session.toolId === 'pdf_to_image') {
          const restoredFile = new File([session.fileData], session.fileName, {
            type: session.fileType || 'application/pdf',
            lastModified: session.fileLastModified || Date.now()
          });
          processFile(restoredFile, session, false);
        }
      }).catch(() => {});
    }
  }, []);

  const processFile = async (selected: File, restoredSession?: SessionState | null, isUserAction = true) => {
    setIsRenderingPdf(true);
    setErrorMsg(null);
    setSuccessResult(null);
    setPagesThumbnails([]);
    setSelectedPages([]);

    const existingPages = restoredSession?.renderedPages || [];
    const validCount = existingPages.filter(Boolean).length;

    if (validCount > 0 && restoredSession?.pageCount) {
      const initialPct = Math.round((validCount / restoredSession.pageCount) * 100);
      setLoadingProgress(initialPct);
      setLoadingCurrent(validCount);
      setPageCount(restoredSession.pageCount);
    } else {
      setLoadingProgress(0);
      setLoadingCurrent(0);
    }

    try {
      if (isUserAction) {
        const validPdf = await isPdfFile(selected);
        if (!validPdf) {
          setErrorMsg(lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' : lang === 'fa' ? 'لطفاً فقط یک فایل معتبر PDF انتخاب کنید.' : 'Please choose a valid PDF file only.');
          setIsRenderingPdf(false);
          return;
        }
      }

      const arrayBuffer = await readArrayBufferSafely(selected);
      if (isUserAction) {
        saveSessionState({
          toolId: 'pdf_to_image',
          fileName: selected.name,
          fileType: selected.type,
          fileLastModified: selected.lastModified,
          fileData: arrayBuffer
        }).catch(() => {});
      }

      const result = await processAndValidatePDF(selected);
      if (!result.valid) {
        if (isUserAction) {
          setErrorMsg(result.error || (lang === 'ar' ? 'عذراً، هذا الملف محمي أو تالف.' : lang === 'fa' ? 'متأسفانه این فایل محافظت‌شده یا خراب است.' : 'Sorry, this file is protected or corrupted.'));
        } else {
          clearSessionState().catch(() => {});
          setFile(null);
        }
        setIsRenderingPdf(false);
        return;
      }

      setFile(selected);
      setPageCount(result.pageCount);
      setPdfVersion(result.version);

      let maxProgress = 0;
      let progressLocked = false;
      const renderedPages = await renderAllPDFPages(
        selected,
        (current, total, pct) => {
          if (progressLocked) return;
          setLoadingCurrent(current);
          const calculatedPct = pct ?? Math.round((current / total) * 100);
          if (calculatedPct >= maxProgress) {
            maxProgress = calculatedPct;
            setLoadingProgress(maxProgress);
          }
          if (maxProgress >= 100) {
            progressLocked = true;
          }
        },
        existingPages,
        'pdf_to_image'
      );

      setPagesThumbnails(renderedPages);
      // Auto select all pages by default or restore saved selection
      const savedSelected = restoredSession?.pendingData?.selectedPages;
      if (Array.isArray(savedSelected) && savedSelected.length > 0) {
        setSelectedPages(savedSelected);
      } else {
        const allPages = Array.from({ length: result.pageCount }, (_, i) => i + 1);
        setSelectedPages(allPages);
      }
    } catch (err) {
      console.error('Error loading PDF in convert-to-images:', err);
      setErrorMsg(lang === 'ar' ? 'فشل قراءة ملف الـ PDF. الرجاء التأكد من سلامة الملف.' : lang === 'fa' ? 'خواندن فایل PDF ناموفق بود. از خراب بودن فایل مطمئن شوید.' : 'Failed to read PDF. Ensure the file is not corrupted.');
    } finally {
      setIsRenderingPdf(false);
    }
  };

  const saveTimerRef = useRef<any>(null);
  useEffect(() => {
    if (file && selectedPages.length > 0) {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        saveSessionState({
          toolId: 'pdf_to_image',
          fileName: file.name,
          pendingData: { selectedPages }
        }).catch(() => {});
      }, 500);
    }
  }, [selectedPages, file]);

  const togglePageSelection = (pageNum: number) => {
    setSelectedPages(prev => 
      prev.includes(pageNum) 
        ? prev.filter(p => p !== pageNum) 
        : [...prev, pageNum].sort((a, b) => a - b)
    );
  };

  const handleSelectAll = () => {
    const allPages = Array.from({ length: pageCount }, (_, i) => i + 1);
    setSelectedPages(allPages);
  };

  const handleDeselectAll = () => {
    setSelectedPages([]);
  };

  const handleConvert = async () => {
    if (!file || selectedPages.length === 0) {
      setErrorMsg(t.errorNoPages);
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);

    let blobUrl = '';
    try {
      blobUrl = URL.createObjectURL(file);
      const pdf = await loadPdfWithFallback({ 
        url: blobUrl,
        cMapUrl: '/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: '/standard_fonts/'
      });

      const format = imageFormat; // JPEG or PNG
      const isZip = selectedPages.length > 1;
      const baseName = file.name.substring(0, file.name.lastIndexOf('.'));

      if (isZip) {
        const zip = new JSZip();

        for (let i = 0; i < selectedPages.length; i++) {
          const pageNum = selectedPages[i];
          const page = await pdf.getPage(pageNum);
          
          // High definition rendering scale
          const scale = 1.8;
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const context = canvas.getContext('2d');
          if (context) {
            await page.render({
              canvasContext: context,
              viewport: viewport,
              canvas: canvas
            }).promise;

            const mime = format === 'PNG' ? 'image/png' : 'image/jpeg';
            const dataUrl = canvas.toDataURL(mime, 0.92);
            const base64Data = dataUrl.split(',')[1];
            const ext = format.toLowerCase();
            zip.file(`${baseName}_page_${pageNum}.${ext}`, base64Data, { base64: true });
          }
        }

        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const zipBlobUrl = URL.createObjectURL(zipBlob);
        const zipName = `${baseName}_images.zip`;

        setSuccessResult({
          name: zipName,
          blobUrl: zipBlobUrl,
          isZip: true,
          size: formatBytes(zipBlob.size)
        });

        // Save permanently to local vault
        saveToVault(zipBlob, zipName, 'pdf_to_image', 'استخراج الصور من PDF', 'PDF to Image', 'application/zip');
      } else {
        // Single page export
        const pageNum = selectedPages[0];
        const page = await pdf.getPage(pageNum);
        const scale = 1.8;
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const context = canvas.getContext('2d');
        if (context) {
          await page.render({
            canvasContext: context,
            viewport: viewport,
            canvas: canvas
          }).promise;

          const mime = format === 'PNG' ? 'image/png' : 'image/jpeg';
          const ext = format.toLowerCase();
          const imgBlob = await new Promise<Blob | null>((resolve) => {
            canvas.toBlob((b) => resolve(b), mime, 0.95);
          });

          if (imgBlob) {
            const singleBlobUrl = URL.createObjectURL(imgBlob);
            const singleImgName = `${baseName}_page_${pageNum}.${ext}`;
            setSuccessResult({
              name: singleImgName,
              blobUrl: singleBlobUrl,
              isZip: false,
              size: formatBytes(imgBlob.size)
            });

            // Save permanently to local vault
            saveToVault(imgBlob, singleImgName, 'pdf_to_image', 'استخراج الصور من PDF', 'PDF to Image', mime);
          } else {
            throw new Error('Image extraction failed.');
          }
        }
      }
    } catch (err) {
      console.error('Error extracting images from PDF:', err);
      setErrorMsg(lang === 'ar' ? 'فشل استخراج الصور من الملف.' : 'Failed to extract images from PDF.');
    } finally {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      setIsProcessing(false);
    }
  };

  const resetPanel = () => {
    setFile(null);
    setPageCount(0);
    setPdfVersion(null);
    setPagesThumbnails([]);
    setSelectedPages([]);
    setSuccessResult(null);
    setErrorMsg(null);
  };

  return (
    <div 
      className={`flex flex-col rounded-2xl border transition-colors duration-200 ${
        theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
      }`} 
      id="pdf-to-image-panel"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Header */}
      <div 
        className="h-16 flex items-center justify-between px-6 border-b shrink-0 border-inherit"
        id="pdf-to-image-header"
      >
        <div className="flex items-center gap-3">
          {onBack && (
            <button 
              onClick={() => onBack(Boolean(file || isRenderingPdf || isProcessing || successResult))}
              className={`p-1.5 rounded-lg transition cursor-pointer flex items-center justify-center ${
                theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
              }`}
              title={t.back}
            >
              <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
            </button>
          )}
          <h2 className="text-xl font-semibold text-brand-500" id="pdf-to-image-title">
            {t.title}
          </h2>
          <ToolGuideButton toolId="pdf_to_image" />
        </div>
        <Grid className="w-5 h-5 text-brand-500" />
      </div>

      <div className="flex-1 p-6 flex flex-col overflow-y-auto" id="pdf-to-image-body">
        {isRenderingPdf ? (
          <div className="flex flex-col items-center justify-center py-20 max-w-md mx-auto w-full text-center">
            <RefreshCw className="w-12 h-12 text-brand-500 animate-spin mb-4" />
            <p className="text-sm font-bold mb-2">{t.renderingPdf}</p>
            <p className="text-xs text-stone-400 font-mono">
              {t.renderingProgress
                .replace('{current}', String(loadingCurrent))
                .replace('{total}', String(pageCount))
                .replace('{percent}', String(loadingProgress))}
            </p>
            <div className="w-full bg-stone-200 dark:bg-stone-800 h-1.5 rounded-full mt-4 overflow-hidden">
              <div className="bg-[#556B2F] h-full transition-all duration-300" style={{ width: `${loadingProgress}%` }} />
            </div>
          </div>
        ) : !file ? (
          <div className="flex flex-col gap-4 max-w-xl mx-auto w-full my-8">
            <p className={`text-xs text-center font-semibold mb-2 ${theme === 'dark' ? 'text-stone-400' : 'text-stone-500'}`}>
              {t.desc}
            </p>
            
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = extractFilesFromDropEvent(e);
                if (dropped.length > 0) {
                  processFile(dropped[0]);
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-10 flex flex-col items-center justify-center text-center cursor-pointer transition duration-200 ${
                theme === 'dark' 
                  ? 'border-stone-700 bg-stone-950/40 hover:border-brand-500 hover:bg-stone-950/60' 
                  : 'border-brand-200 bg-brand-50/20 hover:border-brand-500 hover:bg-brand-50/50'
              }`}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                onClick={(e) => e.stopPropagation()}
                accept={PDF_INPUT_ACCEPT} 
                className="hidden" 
              />
              <div className="w-16 h-16 rounded-2xl bg-brand-50 dark:bg-stone-800 flex items-center justify-center mb-4 text-brand-500">
                <Upload className="w-8 h-8" />
              </div>
              <h3 className="text-base font-bold mb-1">{t.dropLabel}</h3>
              <p className="text-xs text-stone-400 max-w-xs leading-relaxed">{t.dropSub}</p>
            </div>

            {errorMsg && (
              <div className="p-4 bg-red-500/10 border border-red-500/30 text-red-500 rounded-xl flex items-start gap-3 mt-4 text-xs font-semibold leading-relaxed">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        ) : !successResult ? (
          <div className="flex flex-col gap-6 w-full max-w-5xl mx-auto">
            {/* Top Toolbar controls */}
            <div className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center md:justify-between gap-4 ${
              theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-brand-50/20 border-brand-200'
            }`}>
              <div className="flex items-center gap-4 flex-wrap text-xs">
                {/* Format selection */}
                <div className="flex items-center gap-2">
                  <span className="font-bold text-stone-400">{t.formatLabel}</span>
                  <div className="flex rounded-lg border border-brand-300 dark:border-stone-700 p-0.5">
                    <button
                      type="button"
                      onClick={() => setImageFormat('JPEG')}
                      className={`px-3 py-1 rounded-md font-bold transition cursor-pointer ${
                        imageFormat === 'JPEG'
                          ? 'bg-[#556B2F] text-white'
                          : theme === 'dark' ? 'text-stone-300 hover:bg-stone-900' : 'text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      JPEG
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageFormat('PNG')}
                      className={`px-3 py-1 rounded-md font-bold transition cursor-pointer ${
                        imageFormat === 'PNG'
                          ? 'bg-[#556B2F] text-white'
                          : theme === 'dark' ? 'text-stone-300 hover:bg-stone-900' : 'text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      PNG
                    </button>
                  </div>
                </div>

                <div className="h-5 w-[1px] bg-stone-300 dark:bg-stone-700 hidden md:block" />

                {/* Select All / Deselect All */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSelectAll}
                    className="text-[#556B2F] hover:underline font-bold"
                  >
                    {t.selectAll}
                  </button>
                  <span className="text-stone-300">|</span>
                  <button
                    onClick={handleDeselectAll}
                    className="text-stone-500 hover:underline font-semibold"
                  >
                    {t.deselectAll}
                  </button>
                </div>
              </div>

              {/* Status information */}
              <div className="text-xs font-semibold text-stone-400">
                <span>{file.name}</span>
                <span className="mx-2">•</span>
                <span className="font-mono text-brand-500">{selectedPages.length} / {pageCount} {lang === 'ar' ? 'صفحة محددة' : lang === 'fa' ? 'صفحه انتخاب شده' : 'selected pages'}</span>
              </div>
            </div>

            <p className="text-[11px] text-[#556B2F] font-bold mt-1 text-center bg-[#556B2F]/5 py-2 px-4 rounded-lg">
              {t.selectionHint}
            </p>

            {/* Grid of PDF Pages with Olive-green checks */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 mt-2">
              {pagesThumbnails.map((thumbnail, index) => {
                const pageNum = index + 1;
                const isSelected = selectedPages.includes(pageNum);

                return (
                  <div
                    key={index}
                    onClick={() => togglePageSelection(pageNum)}
                    className={`border rounded-xl p-3 flex flex-col gap-2 relative transition cursor-pointer select-none ${
                      isSelected
                        ? theme === 'dark' ? 'border-[#556B2F] bg-[#556B2F]/10' : 'border-[#556B2F] bg-[#556B2F]/5'
                        : theme === 'dark' ? 'border-stone-800 bg-stone-950/40 hover:border-stone-700' : 'border-brand-200 bg-stone-50 hover:border-brand-300'
                    }`}
                  >
                    {/* Olive green checkbox/checkmark container */}
                    <div className="absolute top-4 right-4 z-10">
                      <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                        isSelected
                          ? 'border-[#556B2F] bg-[#556B2F] text-white shadow-xs'
                          : theme === 'dark' ? 'border-stone-700 bg-stone-900' : 'border-brand-300 bg-white'
                      }`}>
                        {isSelected && <Check className="w-4 h-4 stroke-[3]" />}
                      </div>
                    </div>

                    {/* Page Thumbnail */}
                    <div className="aspect-[3/4] rounded-lg overflow-hidden relative flex items-center justify-center border border-inherit">
                      <img
                        src={thumbnail}
                        alt={`Page ${pageNum}`}
                        className="w-full h-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    {/* Page Indicator */}
                    <div className="text-center font-bold text-xs mt-1">
                      {lang === 'ar' ? `صفحة ${pageNum}` : lang === 'fa' ? `صفحه ${pageNum}` : `Page ${pageNum}`}
                    </div>
                  </div>
                );
              })}
            </div>

            {errorMsg && (
              <div className="p-4 bg-red-500/10 border border-red-500/30 text-red-500 rounded-xl flex items-start gap-3 mt-4 text-xs font-semibold leading-relaxed">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-4 max-w-md mx-auto w-full mt-6">
              <button
                onClick={handleConvert}
                disabled={isProcessing || selectedPages.length === 0}
                className="flex-1 py-3.5 bg-[#556B2F] hover:bg-[#485b28] disabled:bg-stone-300 disabled:dark:bg-stone-800 disabled:text-stone-400 text-white font-bold rounded-xl transition duration-200 shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span className="text-xs">{t.converting}</span>
                  </>
                ) : (
                  <span>{t.convertBtn}</span>
                )}
              </button>

              <button
                onClick={resetPanel}
                disabled={isProcessing}
                className={`py-3.5 px-6 border rounded-xl font-semibold transition ${
                  theme === 'dark' 
                    ? 'border-stone-700 hover:bg-stone-800 text-stone-300' 
                    : 'border-brand-200 hover:bg-brand-50/50 text-brand-600'
                } cursor-pointer`}
              >
                {lang === 'ar' ? 'إلغاء' : lang === 'fa' ? 'انصراف' : 'Cancel'}
              </button>
            </div>
          </div>
        ) : (
          /* Success Screen */
          <div className="flex flex-col items-center justify-center text-center py-10 max-w-lg mx-auto w-full">
            <div className="w-16 h-16 bg-[#556B2F] text-white rounded-2xl flex items-center justify-center mb-6 shadow-md animate-scale-up">
              <ImageIcon className="w-8 h-8" />
            </div>

            <h3 className="text-xl font-bold mb-2">{t.successTitle}</h3>
            <p className={`text-xs leading-relaxed max-w-sm mb-6 ${theme === 'dark' ? 'text-stone-400' : 'text-stone-500'}`}>
              {t.successDesc}
            </p>

            <div className={`w-full p-4 rounded-xl border mb-6 text-xs text-left ${
              theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-brand-50/20 border-brand-200'
            }`}>
              <div className="flex justify-between items-center gap-4">
                <span className="font-bold text-stone-400 truncate max-w-[250px]">{successResult.name}</span>
                <span className="font-mono font-bold text-[#556B2F]">{successResult.size}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full items-center">
              <a
                href={successResult.blobUrl}
                download={successResult.name}
                className="flex-1 py-3 bg-[#556B2F] hover:bg-[#485b28] text-white font-bold rounded-xl transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-5 h-5" />
                <span>{successResult.isZip ? t.downloadZip : t.downloadImg}</span>
              </a>
              <ShareIconButton blobUrl={successResult.blobUrl} fileName={successResult.name} customTitle={successResult.name} className="!py-3 !px-4" />
              <button
                onClick={resetPanel}
                className={`flex-1 py-3 border rounded-xl font-bold transition ${
                  theme === 'dark' 
                    ? 'border-stone-700 hover:bg-stone-800 text-stone-300' 
                    : 'border-brand-200 hover:bg-brand-50/50 text-brand-600'
                } cursor-pointer`}
              >
                {t.convertAnother}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
