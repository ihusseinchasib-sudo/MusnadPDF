import React from 'react';
import { AppTranslationStrings } from '../utils/appTranslations';

export type ToolId = 
  | 'none'
  | 'favorites_page'
  | 'create_pdf'
  | 'merge' 
  | 'split' 
  | 'compress' 
  | 'decompress' 
  | 'numbering' 
  | 'remove_numbering' 
  | 'convert_to_pdf' 
  | 'convert_from_pdf' 
  | 'reorder' 
  | 'remove_pages' 
  | 'signature' 
  | 'watermark' 
  | 'image_to_pdf' 
  | 'pdf_to_image' 
  | 'protect' 
  | 'unlock' 
  | 'repair' 
  | 'destruct' 
  | 'edit_pdf' 
  | 'detect_modification' 
  | 'resize_pdf' 
  | 'rotate_pdf' 
  | 'compare_pdf'
  | 'paper_to_pdf'
  | 'protect_content'
  | 'translate_pdf';

export type ToolCategoryId = 
  | 'all' 
  | 'favorites'
  | 'create_edit' 
  | 'organize' 
  | 'convert' 
  | 'security' 
  | 'utilities';

export interface ToolCategoryInfo {
  id: ToolCategoryId;
  titleAr: string;
  titleEn: string;
  iconName: string;
  toolIds: ToolId[];
}

export interface ToolDefinition {
  id: ToolId;
  titleKey: keyof AppTranslationStrings;
  descKey: keyof AppTranslationStrings;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
  hoverClass: string;
  cardId: string;
  category: ToolCategoryId;
  accentColor?: string;
  isBeta?: boolean;
  shortcut?: string;
}

export const TOOL_CATEGORIES: ToolCategoryInfo[] = [
  {
    id: 'all',
    titleAr: 'جميع الأدوات',
    titleEn: 'All Tools',
    iconName: 'LayoutGrid',
    toolIds: []
  },
  {
    id: 'favorites',
    titleAr: 'المفضلة',
    titleEn: 'Favorites',
    iconName: 'Heart',
    toolIds: []
  },
  {
    id: 'create_edit',
    titleAr: 'إنشاء وتعديل',
    titleEn: 'Create & Edit',
    iconName: 'FileEdit',
    toolIds: ['create_pdf', 'edit_pdf', 'paper_to_pdf']
  },
  {
    id: 'organize',
    titleAr: 'تنظيم ودمج',
    titleEn: 'Organize & Merge',
    iconName: 'Layers',
    toolIds: ['merge', 'split', 'reorder', 'remove_pages', 'rotate_pdf', 'resize_pdf']
  },
  {
    id: 'convert',
    titleAr: 'التحويل والتصدير',
    titleEn: 'Convert & Export',
    iconName: 'ArrowLeftRight',
    toolIds: ['convert_to_pdf', 'convert_from_pdf', 'image_to_pdf', 'pdf_to_image', 'translate_pdf']
  },
  {
    id: 'security',
    titleAr: 'الأمان والخصوصية',
    titleEn: 'Security & Privacy',
    iconName: 'ShieldCheck',
    toolIds: ['protect', 'unlock', 'protect_content', 'repair', 'destruct', 'detect_modification']
  },
  {
    id: 'utilities',
    titleAr: 'التنسيق والترقيم',
    titleEn: 'Formatting & Tools',
    iconName: 'Sliders',
    toolIds: ['compress', 'decompress', 'numbering', 'remove_numbering', 'watermark', 'signature', 'compare_pdf']
  }
];
