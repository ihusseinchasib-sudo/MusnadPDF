import React, { useState, useRef, useEffect } from 'react';
import { 
  Upload, 
  FileText, 
  CheckCircle2, 
  Sliders, 
  Check, 
  RefreshCw, 
  Download, 
  Maximize2, 
  ArrowRight,
  Sparkles,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Info
} from 'lucide-react';
import { formatBytes, processAndValidatePDF, renderAllPDFPages } from '../utils/pdfProcessor';
import { PDF_INPUT_ACCEPT, extractSingleFileFromChangeEvent, extractFilesFromDropEvent, isPdfFile, readArrayBufferSafely } from '../utils/fileUploadHelper';
import { saveSessionState, getSessionState, clearSessionState, SessionState } from '../utils/fileStorage';
import { PDFDocument } from 'pdf-lib';
import { useApp } from '../context/AppContext';
import { ResultPreviewModal } from './ResultPreviewModal';
import { ToolGuideButton } from './HowToGuideModal';
import { ShareIconButton } from './ShareModal';

import { saveToVault } from '../utils/savedFilesVault';

interface ResizePdfPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

interface PaperSize {
  id: string;
  nameAr: string;
  nameEn: string;
  widthPt: number;
  heightPt: number;
  categoryAr: string;
  categoryEn: string;
  detailsAr?: string;
  detailsEn?: string;
}

const PAPER_SIZES: PaperSize[] = [
  // Islamic & Arab Traditional
  { id: 'nasfi', nameAr: 'قطع النصفي', nameEn: 'Qat\' Al-Nasfi', widthPt: 1417, heightPt: 1984, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '50 × 70 سم', detailsEn: '50 x 70 cm' },
  { id: 'rouai', nameAr: 'قطع الروعي', nameEn: 'Qat\' Al-Rouai', widthPt: 992, heightPt: 1417, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '35 × 50 سم', detailsEn: '35 x 50 cm' },
  { id: 'thuluth', nameAr: 'قطع الثلث', nameEn: 'Qat\' Al-Thuluth', widthPt: 935, heightPt: 1417, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '33 × 50 سم', detailsEn: '33 x 50 cm' },
  { id: 'rub', nameAr: 'قطع الربع', nameEn: 'Qat\' Al-Rub\'', widthPt: 709, heightPt: 992, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '25 × 35 سم', detailsEn: '25 x 35 cm' },
  { id: 'sudus', nameAr: 'قطع السدس', nameEn: 'Qat\' Al-Sudus', widthPt: 624, heightPt: 935, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '22 × 33 سم', detailsEn: '22 x 33 cm' },
  { id: 'thumn', nameAr: 'قطع الثمن', nameEn: 'Qat\' Al-Thumn', widthPt: 482, heightPt: 709, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '17 × 25 سم', detailsEn: '17 x 25 cm' },
  { id: 'nisf_thumn', nameAr: 'قطع نصف الثمن', nameEn: 'Qat\' Nisf Al-Thumn', widthPt: 354, heightPt: 496, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '12.5 × 17.5 سم', detailsEn: '12.5 x 17.5 cm' },
  { id: 'murabba', nameAr: 'القطع المربّع', nameEn: 'Qat\' Al-Murabba\'', widthPt: 567, heightPt: 567, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '20 × 20 سم', detailsEn: '20 x 20 cm' },
  { id: 'baghdadi', nameAr: 'قطع البغدادي', nameEn: 'Qat\' Al-Baghdadi', widthPt: 680, heightPt: 964, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '24 × 34 سم', detailsEn: '24 x 34 cm' },
  { id: 'shami', nameAr: 'قطع الشامي', nameEn: 'Qat\' Al-Shami', widthPt: 624, heightPt: 850, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '22 × 30 سم', detailsEn: '22 x 30 cm' },
  { id: 'misri', nameAr: 'قطع المصري', nameEn: 'Qat\' Al-Misri', widthPt: 567, heightPt: 794, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '20 × 28 سم', detailsEn: '20 x 28 cm' },
  { id: 'majari', nameAr: 'قطع المجري', nameEn: 'Qat\' Al-Majari', widthPt: 510, heightPt: 737, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '18 × 26 سم', detailsEn: '18 x 26 cm' },
  { id: 'dasht', nameAr: 'قطع الدشت', nameEn: 'Qat\' Al-Dasht', widthPt: 425, heightPt: 624, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '15 × 22 سم', detailsEn: '15 x 22 cm' },
  { id: 'waziri', nameAr: 'قطع الوزيري', nameEn: 'Qat\' Al-Waziri', widthPt: 482, heightPt: 680, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '17 × 24 سم', detailsEn: '17 x 24 cm' },
  { id: 'jeeb', nameAr: 'قطع الجيب', nameEn: 'Qat\' Al-Jeeb', widthPt: 283, heightPt: 425, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '10 × 15 سم', detailsEn: '10 x 15 cm' },
  { id: 'makhtout', nameAr: 'قطع المخطوط المعتاد', nameEn: 'Qat\' Al-Makhtout', widthPt: 454, heightPt: 680, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '16 × 24 سم', detailsEn: '16 x 24 cm' },
  { id: 'sijill', nameAr: 'قطع السجل', nameEn: 'Qat\' Al-Sijill', widthPt: 425, heightPt: 1134, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '15 × 40 سم', detailsEn: '15 x 40 cm' },
  { id: 'riqa', nameAr: 'قطع الرقاع', nameEn: 'Qat\' Al-Riqa\'', widthPt: 283, heightPt: 567, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '10 × 20 سم', detailsEn: '10 x 20 cm' },
  { id: 'mushaf_kabir', nameAr: 'قطع المصحف الشريفي الكبير', nameEn: 'Qat\' Al-Mushaf Al-Kabir', widthPt: 992, heightPt: 1417, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '35 × 50 سم', detailsEn: '35 x 50 cm' },
  { id: 'hawashi', nameAr: 'قطع الحواشي والتعليقات', nameEn: 'Qat\' Al-Hawashi', widthPt: 340, heightPt: 680, categoryAr: 'القطع التقليدي والإسلامي', categoryEn: 'Traditional & Islamic Cuts', detailsAr: '12 × 24 سم', detailsEn: '12 x 24 cm' },

  // ISO A
  { id: 'a0', nameAr: 'ISO A0', nameEn: 'ISO A0', widthPt: 2384, heightPt: 3370, categoryAr: 'قياسات ISO A العالمية', categoryEn: 'ISO A Standard Sizes' },
  { id: 'a1', nameAr: 'ISO A1', nameEn: 'ISO A1', widthPt: 1684, heightPt: 2384, categoryAr: 'قياسات ISO A العالمية', categoryEn: 'ISO A Standard Sizes' },
  { id: 'a2', nameAr: 'ISO A2', nameEn: 'ISO A2', widthPt: 1191, heightPt: 1684, categoryAr: 'قياسات ISO A العالمية', categoryEn: 'ISO A Standard Sizes' },
  { id: 'a3', nameAr: 'ISO A3', nameEn: 'ISO A3', widthPt: 842, heightPt: 1191, categoryAr: 'قياسات ISO A العالمية', categoryEn: 'ISO A Standard Sizes' },
  { id: 'a4', nameAr: 'ISO A4', nameEn: 'ISO A4', widthPt: 595, heightPt: 842, categoryAr: 'قياسات ISO A العالمية', categoryEn: 'ISO A Standard Sizes' },
  { id: 'a5', nameAr: 'ISO A5', nameEn: 'ISO A5', widthPt: 420, heightPt: 595, categoryAr: 'قياسات ISO A العالمية', categoryEn: 'ISO A Standard Sizes' },
  { id: 'a6', nameAr: 'ISO A6', nameEn: 'ISO A6', widthPt: 298, heightPt: 420, categoryAr: 'قياسات ISO A العالمية', categoryEn: 'ISO A Standard Sizes' },
  { id: 'a7', nameAr: 'ISO A7', nameEn: 'ISO A7', widthPt: 210, heightPt: 298, categoryAr: 'قياسات ISO A العالمية', categoryEn: 'ISO A Standard Sizes' },
  { id: 'a8', nameAr: 'ISO A8', nameEn: 'ISO A8', widthPt: 147, heightPt: 210, categoryAr: 'قياسات ISO A العالمية', categoryEn: 'ISO A Standard Sizes' },
  { id: 'a9', nameAr: 'ISO A9', nameEn: 'ISO A9', widthPt: 105, heightPt: 147, categoryAr: 'قياسات ISO A العالمية', categoryEn: 'ISO A Standard Sizes' },
  { id: 'a10', nameAr: 'ISO A10', nameEn: 'ISO A10', widthPt: 74, heightPt: 105, categoryAr: 'قياسات ISO A العالمية', categoryEn: 'ISO A Standard Sizes' },

  // ISO B
  { id: 'b0', nameAr: 'ISO B0', nameEn: 'ISO B0', widthPt: 2835, heightPt: 4008, categoryAr: 'قياسات ISO B العالمية', categoryEn: 'ISO B Standard Sizes' },
  { id: 'b1', nameAr: 'ISO B1', nameEn: 'ISO B1', widthPt: 2004, heightPt: 2835, categoryAr: 'قياسات ISO B العالمية', categoryEn: 'ISO B Standard Sizes' },
  { id: 'b2', nameAr: 'ISO B2', nameEn: 'ISO B2', widthPt: 1417, heightPt: 2004, categoryAr: 'قياسات ISO B العالمية', categoryEn: 'ISO B Standard Sizes' },
  { id: 'b3', nameAr: 'ISO B3', nameEn: 'ISO B3', widthPt: 1001, heightPt: 1417, categoryAr: 'قياسات ISO B العالمية', categoryEn: 'ISO B Standard Sizes' },
  { id: 'b4', nameAr: 'ISO B4', nameEn: 'ISO B4', widthPt: 709, heightPt: 1001, categoryAr: 'قياسات ISO B العالمية', categoryEn: 'ISO B Standard Sizes' },
  { id: 'b5', nameAr: 'ISO B5', nameEn: 'ISO B5', widthPt: 499, heightPt: 709, categoryAr: 'قياسات ISO B العالمية', categoryEn: 'ISO B Standard Sizes' },
  { id: 'b6', nameAr: 'ISO B6', nameEn: 'ISO B6', widthPt: 354, heightPt: 499, categoryAr: 'قياسات ISO B العالمية', categoryEn: 'ISO B Standard Sizes' },
  { id: 'b7', nameAr: 'ISO B7', nameEn: 'ISO B7', widthPt: 249, heightPt: 354, categoryAr: 'قياسات ISO B العالمية', categoryEn: 'ISO B Standard Sizes' },
  { id: 'b8', nameAr: 'ISO B8', nameEn: 'ISO B8', widthPt: 176, heightPt: 249, categoryAr: 'قياسات ISO B العالمية', categoryEn: 'ISO B Standard Sizes' },
  { id: 'b9', nameAr: 'ISO B9', nameEn: 'ISO B9', widthPt: 125, heightPt: 176, categoryAr: 'قياسات ISO B العالمية', categoryEn: 'ISO B Standard Sizes' },
  { id: 'b10', nameAr: 'ISO B10', nameEn: 'ISO B10', widthPt: 88, heightPt: 125, categoryAr: 'قياسات ISO B العالمية', categoryEn: 'ISO B Standard Sizes' },

  // ISO C
  { id: 'c0', nameAr: 'ISO C0', nameEn: 'ISO C0', widthPt: 2599, heightPt: 3677, categoryAr: 'قياسات ISO C العالمية', categoryEn: 'ISO C Standard Sizes' },
  { id: 'c1', nameAr: 'ISO C1', nameEn: 'ISO C1', widthPt: 1837, heightPt: 2599, categoryAr: 'قياسات ISO C العالمية', categoryEn: 'ISO C Standard Sizes' },
  { id: 'c2', nameAr: 'ISO C2', nameEn: 'ISO C2', widthPt: 1298, heightPt: 1837, categoryAr: 'قياسات ISO C العالمية', categoryEn: 'ISO C Standard Sizes' },
  { id: 'c3', nameAr: 'ISO C3', nameEn: 'ISO C3', widthPt: 918, heightPt: 1298, categoryAr: 'قياسات ISO C العالمية', categoryEn: 'ISO C Standard Sizes' },
  { id: 'c4', nameAr: 'ISO C4', nameEn: 'ISO C4', widthPt: 649, heightPt: 918, categoryAr: 'قياسات ISO C العالمية', categoryEn: 'ISO C Standard Sizes' },
  { id: 'c5', nameAr: 'ISO C5', nameEn: 'ISO C5', widthPt: 459, heightPt: 649, categoryAr: 'قياسات ISO C العالمية', categoryEn: 'ISO C Standard Sizes' },
  { id: 'c6', nameAr: 'ISO C6', nameEn: 'ISO C6', widthPt: 323, heightPt: 459, categoryAr: 'قياسات ISO C العالمية', categoryEn: 'ISO C Standard Sizes' },
  { id: 'c7', nameAr: 'ISO C7', nameEn: 'ISO C7', widthPt: 230, heightPt: 323, categoryAr: 'قياسات ISO C العالمية', categoryEn: 'ISO C Standard Sizes' },
  { id: 'c8', nameAr: 'ISO C8', nameEn: 'ISO C8', widthPt: 162, heightPt: 230, categoryAr: 'قياسات ISO C العالمية', categoryEn: 'ISO C Standard Sizes' },
  { id: 'c9', nameAr: 'ISO C9', nameEn: 'ISO C9', widthPt: 113, heightPt: 162, categoryAr: 'قياسات ISO C العالمية', categoryEn: 'ISO C Standard Sizes' },
  { id: 'c10', nameAr: 'ISO C10', nameEn: 'ISO C10', widthPt: 79, heightPt: 113, categoryAr: 'قياسات ISO C العالمية', categoryEn: 'ISO C Standard Sizes' },

  // ANSI & Arch
  { id: 'ansi_c', nameAr: 'ANSI C', nameEn: 'ANSI C', widthPt: 1224, heightPt: 1584, categoryAr: 'قياسات ANSI و Arch الهندسية', categoryEn: 'ANSI & Arch Engineering Sizes' },
  { id: 'ansi_d', nameAr: 'ANSI D', nameEn: 'ANSI D', widthPt: 1584, heightPt: 2448, categoryAr: 'قياسات ANSI و Arch الهندسية', categoryEn: 'ANSI & Arch Engineering Sizes' },
  { id: 'ansi_e', nameAr: 'ANSI E', nameEn: 'ANSI E', widthPt: 2448, heightPt: 3168, categoryAr: 'قياسات ANSI و Arch الهندسية', categoryEn: 'ANSI & Arch Engineering Sizes' },
  { id: 'ansi_f', nameAr: 'ANSI F', nameEn: 'ANSI F', widthPt: 2016, heightPt: 2880, categoryAr: 'قياسات ANSI و Arch الهندسية', categoryEn: 'ANSI & Arch Engineering Sizes' },
  { id: 'arch_a', nameAr: 'Arch A', nameEn: 'Arch A', widthPt: 648, heightPt: 864, categoryAr: 'قياسات ANSI و Arch الهندسية', categoryEn: 'ANSI & Arch Engineering Sizes' },
  { id: 'arch_b', nameAr: 'Arch B', nameEn: 'Arch B', widthPt: 864, heightPt: 1296, categoryAr: 'قياسات ANSI و Arch الهندسية', categoryEn: 'ANSI & Arch Engineering Sizes' },
  { id: 'arch_c', nameAr: 'Arch C', nameEn: 'Arch C', widthPt: 1296, heightPt: 1728, categoryAr: 'قياسات ANSI و Arch الهندسية', categoryEn: 'ANSI & Arch Engineering Sizes' },
  { id: 'arch_d', nameAr: 'Arch D', nameEn: 'Arch D', widthPt: 1728, heightPt: 2592, categoryAr: 'قياسات ANSI و Arch الهندسية', categoryEn: 'ANSI & Arch Engineering Sizes' },
  { id: 'arch_e', nameAr: 'Arch E', nameEn: 'Arch E', widthPt: 2592, heightPt: 3456, categoryAr: 'قياسات ANSI و Arch الهندسية', categoryEn: 'ANSI & Arch Engineering Sizes' },
  { id: 'arch_e1', nameAr: 'Arch E1', nameEn: 'Arch E1', widthPt: 2160, heightPt: 3024, categoryAr: 'قياسات ANSI و Arch الهندسية', categoryEn: 'ANSI & Arch Engineering Sizes' },

  // JIS Japanese Standard
  { id: 'jis_b0', nameAr: 'JIS B0', nameEn: 'JIS B0', widthPt: 2920, heightPt: 4127, categoryAr: 'قياسات JIS اليابانية الرسمية', categoryEn: 'JIS Japanese Standard Sizes' },
  { id: 'jis_b1', nameAr: 'JIS B1', nameEn: 'JIS B1', widthPt: 2064, heightPt: 2920, categoryAr: 'قياسات JIS اليابانية الرسمية', categoryEn: 'JIS Japanese Standard Sizes' },
  { id: 'jis_b2', nameAr: 'JIS B2', nameEn: 'JIS B2', widthPt: 1460, heightPt: 2064, categoryAr: 'قياسات JIS اليابانية الرسمية', categoryEn: 'JIS Japanese Standard Sizes' },
  { id: 'jis_b3', nameAr: 'JIS B3', nameEn: 'JIS B3', widthPt: 1032, heightPt: 1460, categoryAr: 'قياسات JIS اليابانية الرسمية', categoryEn: 'JIS Japanese Standard Sizes' },
  { id: 'jis_b4', nameAr: 'JIS B4', nameEn: 'JIS B4', widthPt: 729, heightPt: 1032, categoryAr: 'قياسات JIS اليابانية الرسمية', categoryEn: 'JIS Japanese Standard Sizes' },
  { id: 'jis_b5', nameAr: 'JIS B5', nameEn: 'JIS B5', widthPt: 516, heightPt: 729, categoryAr: 'قياسات JIS اليابانية الرسمية', categoryEn: 'JIS Japanese Standard Sizes' },
  { id: 'jis_b6', nameAr: 'JIS B6', nameEn: 'JIS B6', widthPt: 363, heightPt: 516, categoryAr: 'قياسات JIS اليابانية الرسمية', categoryEn: 'JIS Japanese Standard Sizes' },
  { id: 'jis_b7', nameAr: 'JIS B7', nameEn: 'JIS B7', widthPt: 258, heightPt: 363, categoryAr: 'قياسات JIS اليابانية الرسمية', categoryEn: 'JIS Japanese Standard Sizes' },
  { id: 'jis_b8', nameAr: 'JIS B8', nameEn: 'JIS B8', widthPt: 181, heightPt: 258, categoryAr: 'قياسات JIS اليابانية الرسمية', categoryEn: 'JIS Japanese Standard Sizes' },
  { id: 'jis_b9', nameAr: 'JIS B9', nameEn: 'JIS B9', widthPt: 128, heightPt: 181, categoryAr: 'قياسات JIS اليابانية الرسمية', categoryEn: 'JIS Japanese Standard Sizes' },
  { id: 'jis_b10', nameAr: 'JIS B10', nameEn: 'JIS B10', widthPt: 91, heightPt: 128, categoryAr: 'قياسات JIS اليابانية الرسمية', categoryEn: 'JIS Japanese Standard Sizes' },
  { id: 'jis_exec', nameAr: 'JIS Exec', nameEn: 'JIS Exec', widthPt: 522, heightPt: 756, categoryAr: 'قياسات JIS اليابانية الرسمية', categoryEn: 'JIS Japanese Standard Sizes' },

  // East Asian traditional envelopes / papers
  { id: 'chou2', nameAr: 'Chou2', nameEn: 'Chou2', widthPt: 315, heightPt: 414, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'chou3', nameAr: 'Chou3', nameEn: 'Chou3', widthPt: 340, heightPt: 666, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'chou4', nameAr: 'Chou4', nameEn: 'Chou4', widthPt: 255, heightPt: 581, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'hagaki', nameAr: 'Hagaki', nameEn: 'Hagaki', widthPt: 283, heightPt: 419, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'kahu', nameAr: 'Kahu', nameEn: 'Kahu', widthPt: 609, heightPt: 893, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'kaku2', nameAr: 'Kaku2', nameEn: 'Kaku2', widthPt: 680, heightPt: 941, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'oufuku', nameAr: 'Oufuku', nameEn: 'Oufuku', widthPt: 419, heightPt: 567, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'you4', nameAr: 'You4', nameEn: 'You4', widthPt: 298, heightPt: 666, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'dai_pa_kai', nameAr: 'Dai Pa Kai', nameEn: 'Dai Pa Kai', widthPt: 779, heightPt: 1119, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'jurro_ku_kai', nameAr: 'Jurro Ku Kai', nameEn: 'Jurro Ku Kai', widthPt: 552, heightPt: 765, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'pa_kai', nameAr: 'Pa Kai', nameEn: 'Pa Kai', widthPt: 751, heightPt: 1083, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'prc1', nameAr: 'PRC 1', nameEn: 'PRC 1', widthPt: 289, heightPt: 467, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'prc2', nameAr: 'PRC 2', nameEn: 'PRC 2', widthPt: 289, heightPt: 499, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'prc3', nameAr: 'PRC 3', nameEn: 'PRC 3', widthPt: 354, heightPt: 499, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'prc4', nameAr: 'PRC 4', nameEn: 'PRC 4', widthPt: 312, heightPt: 589, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'prc5', nameAr: 'PRC 5', nameEn: 'PRC 5', widthPt: 312, heightPt: 623, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'prc6', nameAr: 'PRC 6', nameEn: 'PRC 6', widthPt: 340, heightPt: 652, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'prc7', nameAr: 'PRC 7', nameEn: 'PRC 7', widthPt: 453, heightPt: 652, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'prc8', nameAr: 'PRC 8', nameEn: 'PRC 8', widthPt: 340, heightPt: 876, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'prc9', nameAr: 'PRC 9', nameEn: 'PRC 9', widthPt: 649, heightPt: 918, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'prc10', nameAr: 'PRC 10', nameEn: 'PRC 10', widthPt: 918, heightPt: 1298, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'prc_16k', nameAr: 'PRC 16K', nameEn: 'PRC 16K', widthPt: 414, heightPt: 609, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'roc_16k', nameAr: 'ROC 16K', nameEn: 'ROC 16K', widthPt: 414, heightPt: 609, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },
  { id: 'roc_8k', nameAr: 'ROC 8K', nameEn: 'ROC 8K', widthPt: 609, heightPt: 827, categoryAr: 'مغلفات ووثائق شرق آسيوية', categoryEn: 'East Asian Envelopes & Documents' },

  // Publishing & Traditional English sizes
  { id: 'letter', nameAr: 'Letter', nameEn: 'Letter', widthPt: 612, heightPt: 792, categoryAr: 'الورق المكتبي والنشر التقليدي', categoryEn: 'Office & Publishing Papers' },
  { id: 'legal', nameAr: 'Legal', nameEn: 'Legal', widthPt: 612, heightPt: 1008, categoryAr: 'الورق المكتبي والنشر التقليدي', categoryEn: 'Office & Publishing Papers' },
  { id: 'ledger', nameAr: 'Ledger', nameEn: 'Ledger', widthPt: 1224, heightPt: 792, categoryAr: 'الورق المكتبي والنشر التقليدي', categoryEn: 'Office & Publishing Papers' },
  { id: 'tabloid', nameAr: 'Tabloid', nameEn: 'Tabloid', widthPt: 792, heightPt: 1224, categoryAr: 'الورق المكتبي والنشر التقليدي', categoryEn: 'Office & Publishing Papers' },
  { id: 'l_size', nameAr: 'L', nameEn: 'L Size', widthPt: 792, heightPt: 792, categoryAr: 'الورق المكتبي والنشر التقليدي', categoryEn: 'Office & Publishing Papers' },
  { id: 'super_b', nameAr: 'Super B', nameEn: 'Super B', widthPt: 936, heightPt: 1368, categoryAr: 'الورق المكتبي والنشر التقليدي', categoryEn: 'Office & Publishing Papers' },
  { id: 'government', nameAr: 'Government..', nameEn: 'Government Letter', widthPt: 576, heightPt: 756, categoryAr: 'الورق المكتبي والنشر التقليدي', categoryEn: 'Office & Publishing Papers' },
  { id: 'junior_legal', nameAr: 'Junior Legal', nameEn: 'Junior Legal', widthPt: 360, heightPt: 576, categoryAr: 'الورق المكتبي والنشر التقليدي', categoryEn: 'Office & Publishing Papers' },
  { id: 'monarch', nameAr: 'Monarch', nameEn: 'Monarch', widthPt: 279, heightPt: 540, categoryAr: 'الورق المكتبي والنشر التقليدي', categoryEn: 'Office & Publishing Papers' },
  { id: 'quarto', nameAr: 'Quarto', nameEn: 'Quarto', widthPt: 648, heightPt: 792, categoryAr: 'الورق المكتبي والنشر التقليدي', categoryEn: 'Office & Publishing Papers' },
  { id: 'index_3_5', nameAr: 'بطاقة فهرسة 3..', nameEn: 'Index Card 3x5', widthPt: 216, heightPt: 360, categoryAr: 'الورق المكتبي والنشر التقليدي', categoryEn: 'Office & Publishing Papers' },
  { id: 'index_4_6', nameAr: 'بطاقة فهرسة 4..', nameEn: 'Index Card 4x6', widthPt: 288, heightPt: 432, categoryAr: 'الورق المكتبي والنشر التقليدي', categoryEn: 'Office & Publishing Papers' },
  { id: 'index_5_8', nameAr: 'بطاقة فهرسة 5..', nameEn: 'Index Card 5x8', widthPt: 360, heightPt: 576, categoryAr: 'الورق المكتبي والنشر التقليدي', categoryEn: 'Office & Publishing Papers' },
  { id: 'foolscap', nameAr: 'فولسكاب', nameEn: 'Foolscap', widthPt: 612, heightPt: 936, categoryAr: 'الورق المكتبي والنشر التقليدي', categoryEn: 'Office & Publishing Papers' },
  { id: 'royal', nameAr: 'Royal', nameEn: 'Royal Book Size', widthPt: 441, heightPt: 666, categoryAr: 'أحجام الكتب والنشر البريطاني', categoryEn: 'British Book & Publishing Sizes' },
  { id: 'crown', nameAr: 'Crown', nameEn: 'Crown Book Size', widthPt: 369, heightPt: 540, categoryAr: 'أحجام الكتب والنشر البريطاني', categoryEn: 'British Book & Publishing Sizes' },
  { id: 'demy', nameAr: 'Demy', nameEn: 'Demy Book Size', widthPt: 387, heightPt: 612, categoryAr: 'أحجام الكتب والنشر البريطاني', categoryEn: 'British Book & Publishing Sizes' },
  { id: 'imperial', nameAr: 'Imperial', nameEn: 'Imperial Book Size', widthPt: 540, heightPt: 792, categoryAr: 'أحجام الكتب والنشر البريطاني', categoryEn: 'British Book & Publishing Sizes' },
  { id: 'scots', nameAr: 'Scots', nameEn: 'Scots Book Size', widthPt: 396, heightPt: 594, categoryAr: 'أحجام الكتب والنشر البريطاني', categoryEn: 'British Book & Publishing Sizes' },
  { id: 'pocket_size', nameAr: 'Pocket Size', nameEn: 'Pocket Size Book', widthPt: 306, heightPt: 495, categoryAr: 'أحجام الكتب والنشر البريطاني', categoryEn: 'British Book & Publishing Sizes' },
  { id: 'mini_size', nameAr: 'Mini', nameEn: 'Mini Book Size', widthPt: 216, heightPt: 324, categoryAr: 'أحجام الكتب والنشر البريطاني', categoryEn: 'British Book & Publishing Sizes' },
  { id: 'octavo', nameAr: 'Octavo', nameEn: 'Octavo Book Size', widthPt: 432, heightPt: 648, categoryAr: 'أحجام الكتب والنشر البريطاني', categoryEn: 'British Book & Publishing Sizes' },
];

export default function ResizePdfPanel({ onBack }: ResizePdfPanelProps) {
  const { lang, theme } = useApp();
  
  // Basic states
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [pdfVersion, setPdfVersion] = useState<string | null>(null);
  const [pagesDataUrls, setPagesDataUrls] = useState<string[]>([]);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [loadingProgress, setLoadingProgress] = useState<number>(0);
  const [loadingCurrent, setLoadingCurrent] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // Custom Resize Configurations
  const [selectedSizeId, setSelectedSizeId] = useState<string>('a4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [scaleMode, setScaleMode] = useState<'stretch' | 'proportional'>('proportional');
  
  // Success state
  const [successResult, setSuccessResult] = useState<{
    name: string;
    blobUrl: string;
    size: string;
  } | null>(null);

  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (!file) {
      getSessionState().then((session) => {
        if (session && session.fileData && session.fileData.byteLength > 0 && session.toolId === 'resize_pdf') {
          const restoredFile = new File([session.fileData], session.fileName, {
            type: session.fileType || 'application/pdf',
            lastModified: session.fileLastModified || Date.now()
          });
          processFile(restoredFile, session, false);
        }
      }).catch(() => {});
    }
  }, []);

  // Handle Drag & Drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const selected = extractFilesFromDropEvent(e)[0];
    if (selected) {
      await processFile(selected, null, true);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    await processFile(selected, null, true);
  };

  const processFile = async (selected: File, restoredSession?: SessionState | null, isUserAction = true) => {
    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessResult(null);
    setPagesDataUrls([]);
    setActivePageIndex(0);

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
        const valid = await isPdfFile(selected);
        if (!valid) {
          setErrorMsg(lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' : 'Please choose a valid PDF file only.');
          setIsProcessing(false);
          return;
        }
      }
      const arrayBuffer = await readArrayBufferSafely(selected);
      if (isUserAction) {
        saveSessionState({
          toolId: 'resize_pdf',
          fileName: selected.name,
          fileType: selected.type,
          fileLastModified: selected.lastModified,
          fileData: arrayBuffer
        }).catch(() => {});
      }

      const result = await processAndValidatePDF(selected);
      if (!result.valid) {
        if (isUserAction) {
          setErrorMsg(result.error || (lang === 'ar' ? 'عذراً، هذا الملف محمي أو تالف.' : 'Sorry, this file is protected or corrupted.'));
        } else {
          // If auto-restored session file is invalid, quietly clear session state without scaring user
          clearSessionState().catch(() => {});
          setFile(null);
        }
        setIsProcessing(false);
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
        'resize_pdf'
      );
      
      setPagesDataUrls(renderedPages);
    } catch (err) {
      console.error('Error loading PDF:', err);
      if (isUserAction) {
        setErrorMsg(lang === 'ar' ? 'فشل قراءة ملف الـ PDF. الرجاء التأكد من سلامة الملف.' : 'Failed to read PDF. Ensure the file is not corrupted.');
      } else {
        clearSessionState().catch(() => {});
        setFile(null);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  // Action: Apply Resizing using pdf-lib
  const handleApplyResize = async () => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessResult(null);

    try {
      const selectedSize = PAPER_SIZES.find(size => size.id === selectedSizeId) || PAPER_SIZES[4]; // Default to A4
      
      let targetW = selectedSize.widthPt;
      let targetH = selectedSize.heightPt;
      
      // Handle orientation
      if (orientation === 'landscape') {
        targetW = Math.max(selectedSize.widthPt, selectedSize.heightPt);
        targetH = Math.min(selectedSize.widthPt, selectedSize.heightPt);
      } else {
        targetW = Math.min(selectedSize.widthPt, selectedSize.heightPt);
        targetH = Math.max(selectedSize.widthPt, selectedSize.heightPt);
      }

      const fileBuffer = await file.arrayBuffer();
      const srcDoc = await PDFDocument.load(fileBuffer);
      const destDoc = await PDFDocument.create();

      const srcPages = srcDoc.getPages();
      
      // Process each page: Embed, Scale, Draw with async chunk yielding to keep UI smooth and prevent crashes
      for (let i = 0; i < srcPages.length; i++) {
        if (i > 0 && i % 3 === 0) {
          await new Promise(r => setTimeout(r, 10));
        }

        const srcPage = srcPages[i];
        const { width: originalW, height: originalH } = srcPage.getSize();
        
        const [embeddedPage] = await destDoc.embedPages([srcPage]);
        const newPage = destDoc.addPage([targetW, targetH]);

        if (scaleMode === 'proportional') {
          const scaleX = targetW / originalW;
          const scaleY = targetH / originalH;
          const scale = Math.min(scaleX, scaleY);
          
          const drawW = originalW * scale;
          const drawH = originalH * scale;
          const x = (targetW - drawW) / 2;
          const y = (targetH - drawH) / 2;

          newPage.drawPage(embeddedPage, {
            x,
            y,
            width: drawW,
            height: drawH,
          });
        } else {
          // Stretch to fill completely
          newPage.drawPage(embeddedPage, {
            x: 0,
            y: 0,
            width: targetW,
            height: targetH,
          });
        }
      }

      const destBytes = await destDoc.save();
      const blob = new Blob([destBytes], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      const newFileName = `${file.name.replace(/\.[^/.]+$/, '')}_resized_${selectedSize.nameEn.replace(/\s+/g, '_')}.pdf`;

      setSuccessResult({
        name: newFileName,
        blobUrl,
        size: formatBytes(blob.size),
      });

      // Save output file to persistent vault
      saveToVault(blob, newFileName, 'resize_pdf', 'تحجيم PDF', 'Resize PDF');

    } catch (err) {
      console.error('Resize processing error:', err);
      setErrorMsg(lang === 'ar' ? 'حدث خطأ أثناء إعادة تحجيم صفحات الملف.' : 'An error occurred while resizing the PDF pages.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Categorize Paper Sizes
  const categorizedSizes: { [key: string]: PaperSize[] } = {};
  PAPER_SIZES.forEach(size => {
    const cat = lang === 'ar' ? size.categoryAr : size.categoryEn;
    if (!categorizedSizes[cat]) {
      categorizedSizes[cat] = [];
    }
    categorizedSizes[cat].push(size);
  });

  const activeSize = PAPER_SIZES.find(size => size.id === selectedSizeId) || PAPER_SIZES[4];

  // Helper to format sizes in CM
  const getPageDimensionsInCm = (size: PaperSize, isLandscape: boolean) => {
    let wCm = (Math.min(size.widthPt, size.heightPt) / 28.346).toFixed(1);
    let hCm = (Math.max(size.widthPt, size.heightPt) / 28.346).toFixed(1);
    if (isLandscape) {
      return `${hCm} × ${wCm} سم`;
    }
    return `${wCm} × ${hCm} سم`;
  };

  return (
    <div className="w-full flex flex-col gap-6" id="resize-pdf-panel">
      {/* Header back button */}
      <div className="flex items-center justify-between border-b pb-4 mb-2" id="resize-panel-header">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => onBack ? onBack(Boolean(file || isProcessing || successResult)) : undefined}
            className={`p-2 rounded-lg transition cursor-pointer flex items-center justify-center ${
              theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
            }`}
            title={lang === 'ar' ? 'رجوع للرئيسية' : 'Return to Home'}
          >
            <ArrowRight className={`w-5 h-5 ${lang === 'ar' ? '' : 'rotate-180'}`} />
          </button>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
              <Maximize2 className="w-5 h-5 text-brand-500" />
              <span>{lang === 'ar' ? 'تعديل قياس صفحات PDF' : 'Resize PDF Pages'}</span>
              <ToolGuideButton toolId="resize_pdf" />
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              {lang === 'ar' 
                ? 'تغيير حجم الصفحات وتنسيق النصوص والصور لتناسب القياس المحدد.' 
                : 'Change the dimensions of PDF pages and scale text and images to fit.'}
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl flex items-start gap-3" id="error-banner">
          <Info className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <div className="text-sm text-red-600 dark:text-red-400 font-semibold">{errorMsg}</div>
        </div>
      )}

      {/* Success View */}
      {successResult ? (
        <div className="border rounded-2xl p-6 md:p-8 flex flex-col items-center text-center shadow-lg animate-fade-in max-w-2xl mx-auto w-full bg-white dark:bg-stone-900 border-brand-300 dark:border-stone-800" id="success-view">
          <div className="w-16 h-16 bg-green-50 dark:bg-green-950/50 text-green-500 rounded-full flex items-center justify-center mb-5 border border-green-200 dark:border-green-800 shadow-xs">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h3 className="text-lg md:text-xl font-bold mb-2">
            {lang === 'ar' ? 'تمت إعادة تحجيم صفحات الملف بنجاح!' : 'Pages resized successfully!'}
          </h3>
          <p className="text-xs text-stone-400 max-w-md leading-relaxed mb-6">
            {lang === 'ar' 
              ? 'تم ضبط كافة كتل النصوص، الخطوط، الصور، ومخططات الرسم الأصلية آلياً لتتطابق تماماً مع القياس الجديد المختار.' 
              : 'All text blocks, fonts, images, and original vector paths have been adjusted to match the new paper size.'}
          </p>

          <div className="w-full border rounded-xl p-4 mb-6 text-right flex items-center justify-between bg-stone-50 dark:bg-stone-950 border-stone-200 dark:border-stone-800">
            <div className="flex items-center gap-3">
              <FileText className="w-9 h-9 text-brand-500" />
              <div className="text-right">
                <div className="text-sm font-bold truncate max-w-xs">{successResult.name}</div>
                <div className="text-[10px] text-stone-400 flex items-center gap-2 mt-0.5">
                  <span>{successResult.size}</span>
                  <span>•</span>
                  <span>{lang === 'ar' ? `القياس الجديد: ${activeSize.nameAr}` : `New Size: ${activeSize.nameEn}`}</span>
                </div>
              </div>
            </div>
            <div className="text-xs bg-[#556B2F] text-white px-2.5 py-1 rounded-md font-mono font-bold">PDF</div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full items-center">
            <a 
              href={successResult.blobUrl}
              download={successResult.name}
              className="flex-1 py-3 px-5 bg-brand-500 hover:bg-brand-600 text-white text-sm font-bold rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تحميل الملف المعدّل' : 'Download Resized PDF'}</span>
            </a>
            <ShareIconButton blobUrl={successResult.blobUrl} fileName={successResult.name} customTitle={successResult.name} className="!py-3 !px-4" />
            <button 
              type="button"
              onClick={() => setIsPreviewOpen(true)}
              className="py-3 px-5 border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-sm font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{lang === 'ar' ? 'فتح ورؤية النتيجة' : 'Open & View Result'}</span>
            </button>
          </div>

          <ResultPreviewModal
            isOpen={isPreviewOpen}
            onClose={() => setIsPreviewOpen(false)}
            fileUrl={successResult.blobUrl}
            fileName={successResult.name}
            lang={lang === 'ku' ? 'ar' : lang}
          />

          <button 
            onClick={() => {
              setFile(null);
              setPagesDataUrls([]);
              setSuccessResult(null);
            }}
            className="mt-6 text-xs font-bold text-brand-500 hover:underline"
          >
            {lang === 'ar' ? 'تحجيم ملف آخر' : 'Resize another file'}
          </button>
        </div>
      ) : !file && isProcessing ? (
        <div className="border-2 border-dashed border-brand-300 dark:border-stone-800 rounded-3xl p-12 text-center flex flex-col items-center justify-center gap-3">
          <RefreshCw className="w-10 h-10 text-brand-500 animate-spin" />
          <h4 className="text-base font-bold">
            {lang === 'ar' ? 'جاري قراءة وتجهيز ملف الـ PDF...' : 'Loading and preparing PDF file...'}
          </h4>
        </div>
      ) : !file ? (
        // Dropzone Section
        <div 
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-3xl p-12 text-center transition-all duration-300 cursor-pointer flex flex-col items-center justify-center gap-4 ${
            theme === 'dark' 
              ? 'border-stone-800 bg-stone-900/40 hover:bg-stone-900/70 hover:border-brand-500' 
              : 'border-brand-200 bg-brand-50/20 hover:bg-brand-50/50 hover:border-brand-500'
          }`}
          id="dropzone"
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            onClick={(e) => e.stopPropagation()}
            accept={PDF_INPUT_ACCEPT} 
            className="hidden" 
          />
          <div className="w-16 h-16 bg-brand-100 dark:bg-stone-800 rounded-2xl flex items-center justify-center text-brand-500 shadow-sm">
            <Upload className="w-7 h-7" />
          </div>
          <div>
            <h4 className="text-base font-bold mb-1">
              {lang === 'ar' ? 'اسحب ملف الـ PDF هنا أو انقر للاختيار' : 'Drag & Drop PDF here or click to upload'}
            </h4>
            <p className="text-xs text-stone-400">
              {lang === 'ar' ? 'سيتم قراءة صفحات الملف وتحجيم محتواه بالكامل محلياً وبكل خصوصية.' : 'Your file pages will be read and scaled entirely locally with absolute privacy.'}
            </p>
          </div>
        </div>
      ) : (
        // Workspace Grid
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="workspace-grid">
          {/* Controls & Options Form */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className={`border rounded-2xl p-5 shadow-sm ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
            }`}>
              <h3 className="text-sm font-bold flex items-center gap-2 border-b pb-3 mb-4">
                <Sliders className="w-4 h-4 text-brand-500" />
                <span>{lang === 'ar' ? 'خيارات وإعدادات التحجيم' : 'Resize Options & Settings'}</span>
              </h3>

              {/* Uploaded File Info Card */}
              <div className="p-3 bg-stone-50 dark:bg-stone-950 rounded-xl border border-stone-200 dark:border-stone-800 flex items-center justify-between mb-5">
                <div className="flex items-center gap-2.5 truncate">
                  <FileText className="w-7 h-7 text-brand-500 shrink-0" />
                  <div className="truncate text-right">
                    <div className="text-xs font-bold truncate max-w-[150px] sm:max-w-[200px]">{file.name}</div>
                    <div className="text-[9px] text-stone-400 mt-0.5">{formatBytes(file.size)} • {pageCount} {lang === 'ar' ? 'صفحة' : 'pages'}</div>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    setFile(null);
                    setPagesDataUrls([]);
                  }}
                  className="text-[10px] text-red-500 hover:underline font-bold"
                >
                  {lang === 'ar' ? 'تغيير' : 'Change'}
                </button>
              </div>

              {/* Choose Measurement Dropdown */}
              <div className="flex flex-col gap-2 mb-4">
                <label className="text-xs font-bold text-stone-400">
                  {lang === 'ar' ? 'اختر القياس المستهدف الجديد:' : 'Select New Target Paper Size:'}
                </label>
                <select
                  value={selectedSizeId}
                  onChange={(e) => setSelectedSizeId(e.target.value)}
                  className={`w-full py-2.5 px-3 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500 ${
                    theme === 'dark' 
                      ? 'bg-stone-950 border-stone-800 text-stone-200' 
                      : 'bg-white border-stone-300 text-stone-800'
                  }`}
                >
                  {Object.entries(categorizedSizes).map(([catName, sizes]) => (
                    <optgroup key={catName} label={catName}>
                      {sizes.map((size) => (
                        <option key={size.id} value={size.id}>
                          {lang === 'ar' ? size.nameAr : size.nameEn} {size.detailsAr ? `(${size.detailsAr})` : `(${getPageDimensionsInCm(size, orientation === 'landscape')})`}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              {/* Page Orientation */}
              <div className="flex flex-col gap-2 mb-4">
                <label className="text-xs font-bold text-stone-400">
                  {lang === 'ar' ? 'اتجاه الصفحة (Page Orientation):' : 'Page Orientation:'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setOrientation('portrait')}
                    className={`py-2 px-3 border rounded-xl text-xs font-bold transition ${
                      orientation === 'portrait'
                        ? 'border-brand-500 bg-brand-500 text-white shadow-xs'
                        : theme === 'dark'
                          ? 'border-stone-800 bg-stone-950 text-stone-300 hover:bg-stone-800'
                          : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    {lang === 'ar' ? 'طولي (Portrait)' : 'Portrait'}
                  </button>
                  <button
                    onClick={() => setOrientation('landscape')}
                    className={`py-2 px-3 border rounded-xl text-xs font-bold transition ${
                      orientation === 'landscape'
                        ? 'border-brand-500 bg-brand-500 text-white shadow-xs'
                        : theme === 'dark'
                          ? 'border-stone-800 bg-stone-950 text-stone-300 hover:bg-stone-800'
                          : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    {lang === 'ar' ? 'عرضي (Landscape)' : 'Landscape'}
                  </button>
                </div>
              </div>

              {/* Scaling Mode Option */}
              <div className="flex flex-col gap-2 mb-5">
                <label className="text-xs font-bold text-stone-400">
                  {lang === 'ar' ? 'آلية ملاءمة المحتوى (Content Scaling):' : 'Content Fitting Mode:'}
                </label>
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => setScaleMode('proportional')}
                    className={`p-3 border rounded-xl text-right transition flex items-start gap-2.5 cursor-pointer ${
                      scaleMode === 'proportional'
                        ? 'border-brand-500 bg-brand-500/5 dark:bg-brand-500/10'
                        : theme === 'dark'
                          ? 'border-stone-800 bg-stone-950 text-stone-300'
                          : 'border-stone-200 bg-stone-50 text-stone-600'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        scaleMode === 'proportional' ? 'border-brand-500 text-brand-500' : 'border-stone-400'
                      }`}>
                        {scaleMode === 'proportional' && <div className="w-2 h-2 rounded-full bg-brand-500" />}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-bold">{lang === 'ar' ? 'ملائمة متناسبة ذكية (Proportional Fit)' : 'Proportional Smart Fit'}</div>
                      <div className="text-[10px] text-stone-400 mt-0.5 leading-relaxed">
                        {lang === 'ar'
                          ? 'يحافظ على النسبة والأبعاد الأصلية للكلام والصور ويوسطها مع هوامش لمنع التمديد أو التشويه.'
                          : 'Preserves original aspect ratios of text & images, centering content inside the target dimensions.'}
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => setScaleMode('stretch')}
                    className={`p-3 border rounded-xl text-right transition flex items-start gap-2.5 cursor-pointer ${
                      scaleMode === 'stretch'
                        ? 'border-brand-500 bg-brand-500/5 dark:bg-brand-500/10'
                        : theme === 'dark'
                          ? 'border-stone-800 bg-stone-950 text-stone-300'
                          : 'border-stone-200 bg-stone-50 text-stone-600'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        scaleMode === 'stretch' ? 'border-brand-500 text-brand-500' : 'border-stone-400'
                      }`}>
                        {scaleMode === 'stretch' && <div className="w-2 h-2 rounded-full bg-brand-500" />}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-bold">{lang === 'ar' ? 'تمديد كامل لتعبئة الصفحة (Stretch to Fit)' : 'Direct Stretch to Fit'}</div>
                      <div className="text-[10px] text-stone-400 mt-0.5 leading-relaxed">
                        {lang === 'ar'
                          ? 'تمديد وتمدد كامل النصوص والرسوم لتعبئة زوايا وأبعاد الورقة الجديدة بالكامل.'
                          : 'Stretches all content layers fully to align perfectly with the page margins and canvas edges.'}
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Action Button */}
              <button
                onClick={handleApplyResize}
                className="w-full py-3 px-5 bg-[#556B2F] hover:bg-[#485b28] text-white text-sm font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-98"
              >
                <Sparkles className="w-4 h-4" />
                <span>{lang === 'ar' ? 'تطبيق إعادة القياس والحفظ' : 'Apply Resize & Save'}</span>
              </button>
            </div>
          </div>

          {/* Interactive Visual Preview Stage */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className={`border rounded-2xl p-5 shadow-sm flex flex-col flex-1 min-h-[350px] ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
            }`}>
              <h3 className="text-sm font-bold border-b pb-3 mb-4 flex items-center justify-between">
                <span>{lang === 'ar' ? 'معاينة هيكل الورقة الجديد' : 'New Paper Dimensions Preview'}</span>
                <span className="text-[10px] text-[#556B2F] font-mono font-bold bg-[#556B2F]/10 dark:bg-stone-950 border border-[#556B2F]/30 px-2.5 py-1 rounded-md">
                  {activeSize.nameAr} • {getPageDimensionsInCm(activeSize, orientation === 'landscape')}
                </span>
              </h3>

              {/* Preview Container Representation */}
              <div className="flex-1 flex flex-col items-center justify-center p-6 bg-stone-50 dark:bg-stone-950 rounded-2xl border border-stone-200 dark:border-stone-800 relative">
                {/* Visual Paper sheet overlay */}
                <div 
                  className={`border border-brand-400 shadow-lg bg-white dark:bg-stone-900 flex flex-col items-center justify-center p-4 rounded-md transition-all duration-300 relative ${
                    orientation === 'portrait' ? 'aspect-[1/1.41] w-48' : 'aspect-[1.41/1] w-64'
                  }`}
                  style={{
                    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)'
                  }}
                >
                  <div className="absolute inset-2 border border-dashed border-stone-200 dark:border-stone-800 rounded flex flex-col items-center justify-center p-2 text-center">
                    <FileText className="w-8 h-8 text-[#556B2F] mb-2 opacity-80" />
                    <div className="text-[11px] font-bold text-stone-700 dark:text-stone-300">
                      {lang === 'ar' ? activeSize.nameAr : activeSize.nameEn}
                    </div>
                    {activeSize.detailsAr && (
                      <div className="text-[9px] text-[#556B2F] font-bold mt-1">
                        {activeSize.detailsAr}
                      </div>
                    )}
                    <div className="text-[9px] text-stone-400 mt-1 font-mono">
                      {getPageDimensionsInCm(activeSize, orientation === 'landscape')}
                    </div>
                    <div className="text-[8px] text-stone-400 bg-stone-100 dark:bg-stone-800 px-2 py-0.5 rounded-full mt-2 capitalize font-semibold">
                      {orientation === 'portrait' ? (lang === 'ar' ? 'طولي' : 'Portrait') : (lang === 'ar' ? 'عرضي' : 'Landscape')}
                    </div>
                  </div>
                </div>

                <div className="absolute bottom-3 left-3 text-[10px] text-stone-400 flex items-center gap-1.5 font-semibold">
                  <Info className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'ar' 
                      ? 'ملاحظة: هذا تمثيل مرئي لأبعاد وهيكل الورقة المحددة.' 
                      : 'Note: Visual dimension ratio representation.'}
                  </span>
                </div>
              </div>

              {/* Render pages preview navigation if pagesDataUrls exist */}
              {pagesDataUrls.length > 0 && (
                <div className="mt-4 flex flex-col gap-2 border-t pt-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                    <span>{lang === 'ar' ? 'تصفح صفحات الملف الأصلي:' : 'Browse original file pages:'}</span>
                    <span>{activePageIndex + 1} / {pageCount}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 mt-1">
                    <button
                      onClick={() => setActivePageIndex(prev => Math.max(0, prev - 1))}
                      disabled={activePageIndex === 0}
                      className="py-1.5 px-3 rounded-lg border text-xs font-bold transition flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>{lang === 'ar' ? 'الصفحة السابقة' : 'Prev'}</span>
                    </button>
                    
                    {/* Tiny Page Thumbnail */}
                    <div className="w-16 h-20 border border-stone-200 dark:border-stone-800 bg-white rounded overflow-hidden shadow-xs">
                      <img 
                        src={pagesDataUrls[activePageIndex]} 
                        alt="Preview page" 
                        className="w-full h-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    <button
                      onClick={() => setActivePageIndex(prev => Math.min(pageCount - 1, prev + 1))}
                      disabled={activePageIndex === pageCount - 1}
                      className="py-1.5 px-3 rounded-lg border text-xs font-bold transition flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                    >
                      <span>{lang === 'ar' ? 'الصفحة التالية' : 'Next'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {isProcessing && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-stone-950/75 backdrop-blur-xs p-4" id="processing-overlay">
          <div className="bg-white dark:bg-stone-900 rounded-3xl p-8 max-w-sm w-full border border-stone-100 dark:border-stone-800 shadow-2xl flex flex-col items-center text-center">
            <RefreshCw className="w-10 h-10 text-brand-500 animate-spin mb-4" />
            <h4 className="text-base font-bold mb-1">
              {lang === 'ar' ? 'جاري معالجة صفحات المستند...' : 'Processing document pages...'}
            </h4>
            <p className="text-xs text-stone-400 mb-4 leading-relaxed">
              {lang === 'ar' 
                ? 'نقوم بتحجيم وتنسيق كتل النصوص والخطوط والصور لتتطابق مع الحجم الجديد.'
                : 'Resizing and scaling text blocks, images, and paths to match the target paper size.'}
            </p>

            {loadingProgress > 0 && (
              <div className="w-full bg-stone-100 dark:bg-stone-950 rounded-full h-2 mb-2 relative overflow-hidden">
                <div 
                  className="bg-brand-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${loadingProgress}%` }}
                />
              </div>
            )}
            <div className="text-[10px] text-stone-500 font-semibold">
              {loadingProgress > 0 ? `${loadingProgress}%` : (lang === 'ar' ? 'جاري بدء التعديل...' : 'Starting resize...')}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
