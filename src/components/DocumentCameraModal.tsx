import React, { useEffect, useRef, useState, useCallback } from 'react';
import { 
  X, 
  Camera, 
  SwitchCamera, 
  Flashlight, 
  FlashlightOff, 
  AlertCircle, 
  Upload, 
  RefreshCw,
  Layers,
  Check,
  Smartphone,
  Info
} from 'lucide-react';
import { isRTL } from '../utils/appTranslations';
import { extractFilesFromChangeEvent, IMAGE_INPUT_ACCEPT } from '../utils/fileUploadHelper';

interface DocumentCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (imageDataUrl: string) => void;
  onCaptureBatch?: (imageDataUrls: string[]) => void;
  onFallbackToFileInput: () => void;
  lang?: string;
  initialBatchMode?: boolean;
}

export const DocumentCameraModal: React.FC<DocumentCameraModalProps> = ({
  isOpen,
  onClose,
  onCapture,
  onCaptureBatch,
  onFallbackToFileInput,
  lang = 'ar',
  initialBatchMode = true
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [activeStream, setActiveStream] = useState<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [isTorchOn, setIsTorchOn] = useState<boolean>(false);
  const [hasTorch, setHasTorch] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isLoadingCamera, setIsLoadingCamera] = useState<boolean>(true);
  const [flashAnimation, setFlashAnimation] = useState<boolean>(false);

  // Multi-page Burst/Batch Capture State
  const [isMultiPageMode, setIsMultiPageMode] = useState<boolean>(initialBatchMode);
  const [capturedShots, setCapturedShots] = useState<string[]>([]);

  const isRtl = isRTL(lang);

  const getTranslation = () => {
    switch (lang) {
      case 'tk_arab':
        return {
          modalTitle: 'حُجت اسکن ائدیجی (دوربی/کامرا)',
          subTitle: 'حُجتی چارچووانگ ایچینده دوزلینگ و ارتیرمه صحیپالاری اسکن ائتمک اوچین دوشورمه دوگمه‌سینه باسینگ',
          singleMode: 'یالنگیز بیر صحیپه',
          multiMode: 'بیرنأچه صحیپه اسکن ائتمک',
          captureBtn: 'صحیپانی دوشور',
          switchCam: 'کامیرانی اؤویر',
          torchOn: 'یاغتیلیغی آچ (فلاش)',
          torchOff: 'یاغتیلیغی یاپ',
          errorTitle: 'گؤنی کامیرایا بیریکدیریپ بولمادی',
          errorDesc: 'براوزردان کامیرایا روقصت بئریلمه‌سینی قورایین، یادا تلفونینگیزینگ اصلی کامیراسینی قوللانین.',
          useSystemCam: 'سیستم کامیرانی / گالرییانی آچ',
          retry: 'قایتادان سینانش',
          loading: 'کامیرا ایشله‌دیلیأر...',
          finishBatch: 'تاماملا و مسند PDF دؤرت',
          pageLabel: 'صحیپه',
          clearAll: 'بارلیغینی آییر',
          noShotsYet: 'حأضیره چنلی هیچ بیر صحیپه دوشورولمه‌دی'
        };
      case 'ms_jawi':
        return {
          modalTitle: 'ڤڠيمبس دوکومن (ماسح ضوئي)',
          subTitle: 'لتقکن کيافي درالم بيڠکاي دان تکن بوتڠ تڠکڤن اونتوق مڠمبيل ݢمبر باريسن موک سورت',
          singleMode: 'ساتو موک سورت',
          multiMode: 'ايمبسن باڽق موک سورت',
          captureBtn: 'تڠکڤ موک سورت',
          switchCam: 'توکر کيميرا',
          torchOn: 'هيدوڤکن ڤليش',
          torchOff: 'توتوڤ ڤليش',
          errorTitle: 'تيدق داڤت ممبوک کيميرا لڠسوڠ',
          errorDesc: 'سيلا ڤستيکن کبنرن کيميرا دبريکن دڤلاير، اتاو ݢوناکن کيميرا اصل تيليفون.',
          useSystemCam: 'بوک کيميرا تيليفون / ݢالري',
          retry: 'چوبا لاݢي',
          loading: 'سدڠ مڠهيدوڤکن کيميرا...',
          finishBatch: 'سلساي دان چيڤتا مستند PDF',
          pageLabel: 'موک سورت',
          clearAll: 'ڤادم سموا',
          noShotsYet: 'بلوم اد موک سورت دتڠکڤ'
        };
      case 'id':
        return {
          modalTitle: 'Pemindai Dokumen Kamera',
          subTitle: 'Sejajarkan dokumen di dalam bingkai lalu tekan tombol ambil untuk memindai berurutan',
          singleMode: 'Satu Halaman',
          multiMode: 'Pindai Banyak Halaman',
          captureBtn: 'Ambil Halaman',
          switchCam: 'Ganti Kamera',
          torchOn: 'Nyalakan Flash',
          torchOff: 'Matikan Flash',
          errorTitle: 'Tidak dapat mengakses kamera langsung',
          errorDesc: 'Pastikan izin kamera diberikan di peramban, atau gunakan kamera bawaan ponsel Anda.',
          useSystemCam: 'Buka Kamera Sistem / Galeri',
          retry: 'Coba Lagi',
          loading: 'Memulai kamera...',
          finishBatch: 'Selesai & Buat PDF',
          pageLabel: 'Halaman',
          clearAll: 'Hapus Semua',
          noShotsYet: 'Belum ada halaman yang diambil'
        };
      case 'el':
        return {
          modalTitle: 'Σαρωτής Εγγράφων Κάμερας',
          subTitle: 'Ευθυγραμμίστε το έγγραφο μέσα στο πλαίσιο και πατήστε το κουμπί λήψης',
          singleMode: 'Μονή Σελίδα',
          multiMode: 'Σάρωση Πολλαπλών Σελίδων',
          captureBtn: 'Λήψη Σελίδας',
          switchCam: 'Αλλαγή Κάμερας',
          torchOn: 'Άναμμα Φλας',
          torchOff: 'Σβήσιμο Φλας',
          errorTitle: 'Δεν είναι δυνατή η πρόσβαση στην κάμερα',
          errorDesc: 'Βεβαιωθείτε ότι έχουν εκχωρηθεί δικαιώματα κάμερας ή χρησιμοποιήστε την ενσωματωμένη κάμερα.',
          useSystemCam: 'Άνοιγμα Κάμερας Συστήματος / Συλλογής',
          retry: 'Δοκιμάστε Ξανά',
          loading: 'Εκκίνηση κάμερας...',
          finishBatch: 'Ολοκλήρωση & Δημιουργία PDF',
          pageLabel: 'Σελίδα',
          clearAll: 'Εκκαθάριση Όλων',
          noShotsYet: 'Δεν έχουν ληφθεί ακόμα σελίδες'
        };
      case 'tr':
        return {
          modalTitle: 'Belge Kamera Tarayıcısı',
          subTitle: 'Kağıdı çerçevenin içine yerleştirin ve ardışık sayfaları taramak için çekim düğmesine basın',
          singleMode: 'Tek Sayfa',
          multiMode: 'Çoklu Sayfa Taraması',
          captureBtn: 'Sayfayı Çek',
          switchCam: 'Kamerayı Değiştir',
          torchOn: 'Flaşı Aç',
          torchOff: 'Flaşı Kapat',
          errorTitle: 'Canlı tarayıcı kamerasına erişilemiyor',
          errorDesc: 'Lütfen kamera izninin verildiğinden emin olun veya telefonun yerel kamerasını kullanın.',
          useSystemCam: 'Sistem Kamerasını / Galeriyi Aç',
          retry: 'Kamera Erişimini Yeniden Dene',
          loading: 'Kamera başlatılıyor...',
          finishBatch: 'Tamamla & PDF Oluştur',
          pageLabel: 'Sayfa',
          clearAll: 'Tümünü Temizle',
          noShotsYet: 'Henüz çekilen sayfa yok'
        };
      case 'bn':
        return {
          modalTitle: 'ডকুমেন্ট ক্যামেরা স্ক্যানার',
          subTitle: 'কাগজটি ফ্রেমের ভেতরে রাখুন এবং ক্রমান্বয়ে পৃষ্ঠা স্ক্যান করতে ক্যাপচার বোতাম চাপুন',
          singleMode: 'একক পৃষ্ঠা',
          multiMode: 'মাল্টি-পেজ ব্যাচ স্ক্যান',
          captureBtn: 'পৃষ্ঠা ক্যাপচার করুন',
          switchCam: 'ক্যামেরা পরিবর্তন করুন',
          torchOn: 'ফ্ল্যাশলাইট চালু করুন',
          torchOff: 'ফ্ল্যাশলাইট বন্ধ করুন',
          errorTitle: 'ব্রাউজার ক্যামেরা অ্যাক্সেস করা সম্ভব হচ্ছে না',
          errorDesc: 'অনুগ্রহ করে ক্যামেরা অনুমতি নিশ্চিত করুন অথবা ফোনের সরাসরি ক্যামেরা ব্যবহার করুন।',
          useSystemCam: 'ফোন ক্যামেরা / গ্যালারি খুলুন',
          retry: 'পুনরায় চেষ্টা করুন',
          loading: 'ক্যামেরা চালু হচ্ছে...',
          finishBatch: 'সম্পন্ন করুন এবং পিডিএফ তৈরি করুন',
          pageLabel: 'পৃষ্ঠা',
          clearAll: 'সব মুছে ফেলুন',
          noShotsYet: 'এখনও কোনো পৃষ্ঠা ক্যাপচার করা হয়নি'
        };
      case 'ur':
        return {
          modalTitle: 'دستاویز کیمرہ اسکینر',
          subTitle: 'کاغذ کو فریم کے اندر رکھیں اور صفحات اسکین کرنے کے لیے کیپچر کا بٹن دبائیں',
          singleMode: 'ایک صفحہ',
          multiMode: 'ملٹی پیج بیچ اسکین',
          captureBtn: 'صفحہ کیپچر کریں',
          switchCam: 'کیمرہ تبدیل کریں',
          torchOn: 'فلیش لائٹ آن کریں',
          torchOff: 'فلیش لائٹ بند کریں',
          errorTitle: 'براؤزر کیمرے تک رسائی ممکن نہیں',
          errorDesc: 'براہ کرم کیمرے کی اجازت کو یقینی بنائیں یا فون کا براہ راست کیمرہ استعمال کریں۔',
          useSystemCam: 'فون کیمرہ / گیلری کھولیں',
          retry: 'دوبارہ کوشش کریں',
          loading: 'کیمرہ شروع ہو رہا ہے...',
          finishBatch: 'مکمل کریں اور پی ڈی ایف بنائیں',
          pageLabel: 'صفحہ',
          clearAll: 'سب مٹائیں',
          noShotsYet: 'ابھی تک کوئی صفحہ کیپچر نہیں کیا گیا'
        };
      case 'pcm':
        return {
          modalTitle: 'Document Camera Scanner',
          subTitle: 'Put di paper well inside frame and press capture button make you scan pages',
          singleMode: 'Single Page',
          multiMode: 'Plenty Pages (Batch)',
          captureBtn: 'Snap Page',
          switchCam: 'Change Camera',
          torchOn: 'Turn Torch On',
          torchOff: 'Turn Torch Off',
          errorTitle: 'Browser camera no fit open',
          errorDesc: 'Abeg allow camera permission or use your phone camera directly.',
          useSystemCam: 'Open Phone Camera / Gallery',
          retry: 'Try Camera Again',
          loading: 'Camera dey start...',
          finishBatch: 'Finish and Build PDF',
          pageLabel: 'Page',
          clearAll: 'Clear All',
          noShotsYet: 'You never snap any page yet'
        };
      case 'mr':
        return {
          modalTitle: 'दस्तऐवज कॅमेरा स्कॅनर',
          subTitle: 'कागद चौकटीत व्यवस्थित ठेवा आणि पृष्ठे स्कॅन करण्यासाठी कॅप्चर बटण टॅप करा',
          singleMode: 'एकच पृष्ठ',
          multiMode: 'अनेक पृष्ठे (बॅच)',
          captureBtn: 'पृष्ठ कॅप्चर करा',
          switchCam: 'कॅमेरा बदला',
          torchOn: 'फ्लॅशलाइट सुरू करा',
          torchOff: 'फ्लॅशलाइट बंद करा',
          errorTitle: 'थेट ब्राउझर कॅमेऱ्यात प्रवेश करणे अशक्य',
          errorDesc: 'कृपया कॅमेरा परवानगी दिली असल्याची खात्री करा किंवा फोनचा मूळ कॅमेरा वापरा.',
          useSystemCam: 'फोन कॅमेरा / गॅलरी उघडा',
          retry: 'कॅमेरा पुन्हा सुरू करा',
          loading: 'कॅमेरा सुरू होत आहे...',
          finishBatch: 'पूर्ण करा आणि PDF बनवा',
          pageLabel: 'पृष्ठ',
          clearAll: 'सर्व साफ करा',
          noShotsYet: 'अद्याप कोणतेही पृष्ठ कॅप्चर केलेले नाही'
        };
      case 'te':
        return {
          modalTitle: 'డాక్యుమెంట్ కెమెరా స్కానర్',
          subTitle: 'కాగితాన్ని ఫ్రేమ్‌లో సమలేఖనం చేసి, పేజీలను స్కాన్ చేయడానికి క్యాప్చర్ బటన్‌ను నొక్కండి',
          singleMode: 'సింగిల్ పేజీ',
          multiMode: 'బహుళ పేజీలు (బ్యాచ్)',
          captureBtn: 'పేజీని క్యాప్చర్ చేయండి',
          switchCam: 'కెమెరా మార్చండి',
          torchOn: 'ఫ్లాష్‌లైట్ ఆన్ చేయండి',
          torchOff: 'ఫ్లాష్‌లైట్ ఆఫ్ చేయండి',
          errorTitle: 'బ్రౌజర్ కెమెరాను నేరుగా యాక్సెస్ చేయడం సాధ్యపడలేదు',
          errorDesc: 'దయచేసి కెమెరా అనుమతిని తనిఖీ చేయండి లేదా పరికరం యొక్క సిస్టమ్ కెమెరాను ఉపయోగించండి.',
          useSystemCam: 'సిస్టమ్ కెమెరా / గ్యాలరీ తెరవండి',
          retry: 'కెమెరాను మళ్లీ ప్రారంభించండి',
          loading: 'కెమెరా ప్రారంభమవుతోంది...',
          finishBatch: 'పూర్తి చేసి PDF రూపొందించండి',
          pageLabel: 'పేజీ',
          clearAll: 'అన్నీ తొలగించండి',
          noShotsYet: 'ఇంకా ఏ పేజీ క్యాప్చర్ చేయబడలేదు'
        };
      case 'ta':
        return {
          modalTitle: 'ஆவணக் கேமரா ஸ்கேனர்',
          subTitle: 'காகிதத்தை சட்டத்திற்குள் வைத்து தொடர்ச்சியான பக்கங்களை ஸ்கேன் செய்ய படம் எடுக்கும் பொத்தானை அழுத்தவும்',
          singleMode: 'ஒற்றைப் பக்கம்',
          multiMode: 'பல பக்கங்கள் (தொகுதி)',
          captureBtn: 'பக்கத்தைப் படம் எடு',
          switchCam: 'கேமராவை மாற்று',
          torchOn: 'ஒளிரூட்டியை (Flash) இயக்கு',
          torchOff: 'ஒளிரூட்டியை அணைக்கவும்',
          errorTitle: 'உலாவியால் கேமராவை நேரடியாக அணுக முடியவில்லை',
          errorDesc: 'கேமரா அனுமதியைச் சரிபார்க்கவும் அல்லது சாதனத்தின் கணினி கேமராவைப் பயன்படுத்தவும்.',
          useSystemCam: 'கணினி கேமரா / கேலரியைத் திறக்கவும்',
          retry: 'கேமராவை மீண்டும் தொடங்கு',
          loading: 'கேமரா தொடங்குகிறது...',
          finishBatch: 'முடித்து PDF-ஐ உருவாக்கு',
          pageLabel: 'பக்கம்',
          clearAll: 'அனைத்தையும் நீக்கு',
          noShotsYet: 'இதுவரை பக்கங்கள் எதுவும் எடுக்கப்படவில்லை'
        };
      case 'en':
        return {
          modalTitle: 'Document Camera Scanner',
          subTitle: 'Align the paper inside the frame and tap the capture button to scan consecutive pages',
          singleMode: 'Single Page',
          multiMode: 'Multi-Page Batch',
          captureBtn: 'Capture Page',
          switchCam: 'Switch Camera',
          torchOn: 'Turn Flashlight On',
          torchOff: 'Turn Flashlight Off',
          errorTitle: 'Unable to access live browser camera',
          errorDesc: 'Please make sure camera permission is granted or use your phone native camera.',
          useSystemCam: 'Open Phone Camera / Gallery',
          retry: 'Retry Camera Access',
          loading: 'Starting live camera...',
          finishBatch: 'Finish & Generate PDF',
          pageLabel: 'Page',
          clearAll: 'Clear All',
          noShotsYet: 'No pages captured yet'
        };
      case 'ar':
      default:
        return {
          modalTitle: 'الماسح الضوئي للمستندات (Document Scanner)',
          subTitle: 'ضع الورقة داخل الإطار واضغط زر الالتقاط لتصوير الصفحات متتالية',
          singleMode: 'صفحة واحدة',
          multiMode: 'مسح متعدد الصفحات',
          captureBtn: 'التقاط الصفحة',
          switchCam: 'تبديل الكاميرا',
          torchOn: 'تشغيل الفلاش',
          torchOff: 'إيقاف الفلاش',
          errorTitle: 'تعذر فتح الكاميرا المباشرة في المتصفح',
          errorDesc: 'يرجى التأكد من منح الإذن لاستخدام الكاميرا، أو اضغط أدناه لفتح كاميرا الهاتف مباشرة.',
          useSystemCam: 'فتح كاميرا الهاتف المباشرة / المعرض',
          retry: 'إعادة محاولة الاتصال بالكاميرا',
          loading: 'جاري تشغيل الكاميرا المباشرة...',
          finishBatch: 'إتمام المسح وتوليد مستند PDF',
          pageLabel: 'صفحة',
          clearAll: 'مسح الكل',
          noShotsYet: 'لم يتم التقاط أي صفحة بعد'
        };
    }
  };

  const t = getTranslation();

  // Stop camera tracks
  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        try {
          track.stop();
        } catch {}
      });
      streamRef.current = null;
    }
    setActiveStream(null);
  }, []);

  // Start camera stream
  const startCamera = useCallback(async (mode: 'environment' | 'user') => {
    setIsLoadingCamera(true);
    setCameraError(null);
    stopCameraStream();

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('getUserMedia is not supported on this browser');
      }

      let stream: MediaStream | null = null;

      // Try environment / user facing camera with preferred resolution
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1920, max: 3840 },
            height: { ideal: 1080, max: 2160 }
          }
        });
      } catch (err) {
        // Fallback with generic video constraints
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: true
        });
      }

      if (!stream) {
        throw new Error('No video stream received');
      }

      streamRef.current = stream;
      setActiveStream(stream);

      // Check for torch capability
      const track = stream.getVideoTracks()[0];
      if (track) {
        const capabilities: any = (track as any).getCapabilities ? (track as any).getCapabilities() : {};
        setHasTorch(Boolean(capabilities.torch));
      }

      setIsLoadingCamera(false);
    } catch (err: any) {
      console.warn('Camera stream error:', err);
      setIsLoadingCamera(false);
      setCameraError(err.message || 'Camera permission denied or unavailable');
    }
  }, [stopCameraStream]);

  // Video element callback ref
  const setVideoNode = useCallback((node: HTMLVideoElement | null) => {
    videoRef.current = node;
    if (node && activeStream) {
      node.srcObject = activeStream;
      node.play().catch(() => {});
    }
  }, [activeStream]);

  // Attach stream to video whenever activeStream changes
  useEffect(() => {
    if (videoRef.current && activeStream) {
      videoRef.current.srcObject = activeStream;
      videoRef.current.play().catch(() => {});
    }
  }, [activeStream]);

  useEffect(() => {
    if (isOpen) {
      startCamera(facingMode);
      setCapturedShots([]);
    } else {
      stopCameraStream();
    }

    return () => {
      stopCameraStream();
    };
  }, [isOpen, facingMode, startCamera, stopCameraStream]);

  const toggleCameraFacing = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    startCamera(nextMode);
  };

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;

    try {
      const nextTorch = !isTorchOn;
      await (track as any).applyConstraints({
        advanced: [{ torch: nextTorch }]
      });
      setIsTorchOn(nextTorch);
    } catch (err) {
      console.warn('Torch toggle failed:', err);
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;

    const video = videoRef.current;
    const videoW = video.videoWidth || 1280;
    const videoH = video.videoHeight || 720;

    const canvas = document.createElement('canvas');
    canvas.width = videoW;
    canvas.height = videoH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Trigger visual shutter flash
    setFlashAnimation(true);
    setTimeout(() => setFlashAnimation(false), 200);

    ctx.drawImage(video, 0, 0, videoW, videoH);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.95);

    if (isMultiPageMode) {
      setCapturedShots(prev => [...prev, dataUrl]);
    } else {
      setTimeout(() => {
        stopCameraStream();
        onCapture(dataUrl);
        onClose();
      }, 150);
    }
  };

  const handleFinishBatch = () => {
    if (capturedShots.length === 0) return;
    stopCameraStream();
    if (onCaptureBatch) {
      onCaptureBatch(capturedShots);
    } else if (capturedShots.length > 0) {
      onCapture(capturedShots[0]);
    }
    onClose();
  };

  const removeShot = (index: number) => {
    setCapturedShots(prev => prev.filter((_, i) => i !== index));
  };

  // Native phone camera file input handler
  const handleNativeCameraInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = extractFilesFromChangeEvent(e);
    if (selectedFiles.length === 0) return;

    const readers = selectedFiles.map((file) => {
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

    Promise.all(readers).then((results) => {
      const dataUrls = results.filter((u): u is string => Boolean(u));
      if (dataUrls.length > 0) {
        if (isMultiPageMode) {
          setCapturedShots(prev => [...prev, ...dataUrls]);
        } else {
          stopCameraStream();
          onCapture(dataUrls[0]);
          onClose();
        }
      }
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-fade-in" id="document-camera-modal" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Hidden Native Camera Input */}
      <input 
        type="file" 
        ref={nativeCameraInputRef}
        accept={IMAGE_INPUT_ACCEPT}
        capture="environment"
        multiple
        onClick={(e) => e.stopPropagation()}
        onChange={handleNativeCameraInput}
        className="hidden"
      />

      <div className="relative w-full max-w-2xl bg-stone-900 border border-stone-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col h-[92vh] max-h-[820px]">
        
        {/* Modal Header */}
        <div className="p-3 sm:p-4 border-b border-stone-800 flex items-center justify-between z-10 bg-stone-900/90 backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-brand-500/20 text-brand-400 flex items-center justify-center border border-brand-500/30">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-stone-100">{t.modalTitle}</h3>
                {capturedShots.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-brand-500 text-white text-[11px] font-bold">
                    {capturedShots.length} {t.pageLabel}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-stone-400 hidden sm:block">{t.subTitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Mode Switcher Toggle */}
            <div className="flex items-center bg-stone-800 rounded-xl p-1 border border-stone-700 text-xs">
              <button
                type="button"
                onClick={() => setIsMultiPageMode(false)}
                className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                  !isMultiPageMode ? 'bg-brand-500 text-white shadow-xs' : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                {t.singleMode}
              </button>
              <button
                type="button"
                onClick={() => setIsMultiPageMode(true)}
                className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  isMultiPageMode ? 'bg-brand-500 text-white shadow-xs' : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{t.multiMode}</span>
              </button>
            </div>

            <button
              onClick={() => {
                stopCameraStream();
                onClose();
              }}
              className="p-2 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Camera Viewfinder Body */}
        <div className="relative flex-1 bg-black flex items-center justify-center overflow-hidden">
          
          {/* Shutter Flash Animation */}
          {flashAnimation && (
            <div className="absolute inset-0 bg-white z-40 animate-out fade-out duration-200 pointer-events-none" />
          )}

          {isLoadingCamera && !cameraError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 z-20 bg-stone-950/80 text-stone-300">
              <RefreshCw className="w-8 h-8 text-brand-500 animate-spin" />
              <span className="text-xs font-semibold">{t.loading}</span>
            </div>
          )}

          {cameraError ? (
            <div className="p-6 text-center flex flex-col items-center justify-center gap-4 max-w-md mx-auto z-20">
              <div className="w-14 h-14 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
                <AlertCircle className="w-7 h-7" />
              </div>
              <div>
                <h4 className="text-base font-bold text-stone-100 mb-1">{t.errorTitle}</h4>
                <p className="text-xs text-stone-400 leading-relaxed">{t.errorDesc}</p>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-2.5 w-full mt-2">
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="flex-1 py-3 px-4 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>{t.useSystemCam}</span>
                </button>

                <button
                  type="button"
                  onClick={() => startCamera(facingMode)}
                  className="py-3 px-4 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer border border-stone-700"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{t.retry}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <video
                ref={setVideoNode}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={() => setIsLoadingCamera(false)}
                className="w-full h-full object-cover select-none"
              />

              {/* Document Framing Guidelines & Corners Overlay */}
              <div className="absolute inset-5 sm:inset-8 border-2 border-dashed border-brand-400/80 rounded-2xl pointer-events-none z-10 flex flex-col justify-between p-3">
                {/* 4 Corner Accents */}
                <div className="flex justify-between items-start">
                  <div className="w-6 h-6 border-t-4 border-l-4 border-brand-400 -mt-1 -ml-1 rounded-tl-md" />
                  <div className="w-6 h-6 border-t-4 border-r-4 border-brand-400 -mt-1 -mr-1 rounded-tr-md" />
                </div>
                
                <div className="text-center">
                  <span className="px-3 py-1 bg-black/60 backdrop-blur-md rounded-full text-[11px] font-bold text-white border border-white/20">
                    {isMultiPageMode 
                      ? `${t.multiMode} • ${capturedShots.length} ${t.pageLabel}`
                      : t.singleMode}
                  </span>
                </div>

                <div className="flex justify-between items-end">
                  <div className="w-6 h-6 border-b-4 border-l-4 border-brand-400 -mb-1 -ml-1 rounded-bl-md" />
                  <div className="w-6 h-6 border-b-4 border-r-4 border-brand-400 -mb-1 -mr-1 rounded-br-md" />
                </div>
              </div>
            </>
          )}

        </div>

        {/* Captured Pages Strip (For Multi-Page Mode) */}
        {isMultiPageMode && capturedShots.length > 0 && (
          <div className="px-4 py-2.5 bg-stone-950 border-t border-stone-800 flex items-center justify-between gap-3 overflow-x-auto">
            <div className="flex items-center gap-2 overflow-x-auto py-1 scrollbar-none">
              {capturedShots.map((shot, idx) => (
                <div key={idx} className="relative group shrink-0 w-12 h-16 rounded-lg overflow-hidden border-2 border-brand-500 shadow-md">
                  <img src={shot} alt={`Page ${idx + 1}`} className="w-full h-full object-cover" />
                  <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] text-white text-center font-bold py-0.5">
                    {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeShot(idx)}
                    className="absolute top-0.5 right-0.5 w-4 h-4 bg-red-600 text-white rounded-full flex items-center justify-center opacity-80 hover:opacity-100 transition"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleFinishBatch}
              className="px-4 py-2 bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold rounded-xl shadow-md transition flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{t.finishBatch} ({capturedShots.length})</span>
            </button>
          </div>
        )}

        {/* Viewfinder Controls Footer */}
        <div className="p-4 bg-stone-900 border-t border-stone-800 flex items-center justify-around z-20">
          
          {/* Native mobile camera or Flashlight toggle */}
          {hasTorch && !cameraError ? (
            <button
              type="button"
              onClick={toggleTorch}
              className={`p-3 rounded-2xl transition cursor-pointer border ${
                isTorchOn 
                  ? 'bg-amber-500 text-stone-950 border-amber-400 shadow-md' 
                  : 'bg-stone-800 text-stone-300 border-stone-700 hover:bg-stone-700'
              }`}
              title={isTorchOn ? t.torchOff : t.torchOn}
            >
              {isTorchOn ? <Flashlight className="w-5 h-5" /> : <FlashlightOff className="w-5 h-5" />}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => nativeCameraInputRef.current?.click()}
              className="p-3 rounded-2xl bg-stone-800 text-stone-300 border border-stone-700 hover:bg-stone-700 transition cursor-pointer"
              title={t.useSystemCam}
            >
              <Smartphone className="w-5 h-5" />
            </button>
          )}

          {/* Shutter Button */}
          <button
            type="button"
            onClick={cameraError ? () => nativeCameraInputRef.current?.click() : capturePhoto}
            disabled={isLoadingCamera && !cameraError}
            className="w-18 h-18 rounded-full bg-brand-500 hover:bg-brand-600 text-white p-1.5 shadow-xl transition-transform hover:scale-105 active:scale-95 flex items-center justify-center border-4 border-stone-900 ring-4 ring-brand-500/50 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title={t.captureBtn}
          >
            <div className="w-full h-full rounded-full bg-white flex items-center justify-center shadow-inner">
              <Camera className="w-7 h-7 text-brand-600" />
            </div>
          </button>

          {/* Switch Camera Button (Rear / Front) */}
          <button
            type="button"
            onClick={toggleCameraFacing}
            disabled={isLoadingCamera || Boolean(cameraError)}
            className="p-3 rounded-2xl bg-stone-800 text-stone-300 border border-stone-700 hover:bg-stone-700 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={t.switchCam}
          >
            <SwitchCamera className="w-5 h-5" />
          </button>

        </div>

      </div>
    </div>
  );
};
