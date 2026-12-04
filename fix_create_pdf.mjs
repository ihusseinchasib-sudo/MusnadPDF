import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

// Update ToolId and ToolItem types
code = code.replace(
  "type ToolId = 'none' | 'merge' | 'split' | 'compress' | 'decompress' | 'numbering' | 'remove_numbering' | 'convert_to_pdf' | 'convert_from_pdf' | 'reorder' | 'remove_pages' | 'signature' | 'watermark' | 'favorites_page' | 'image_to_pdf' | 'pdf_to_image' | 'protect' | 'unlock' | 'repair' | 'destruct' | 'edit_pdf' | 'detect_modification' | 'resize_pdf' | 'rotate_pdf';",
  "type ToolId = 'none' | 'merge' | 'split' | 'compress' | 'decompress' | 'numbering' | 'remove_numbering' | 'convert_to_pdf' | 'convert_from_pdf' | 'reorder' | 'remove_pages' | 'signature' | 'watermark' | 'favorites_page' | 'image_to_pdf' | 'pdf_to_image' | 'protect' | 'unlock' | 'repair' | 'destruct' | 'edit_pdf' | 'detect_modification' | 'resize_pdf' | 'rotate_pdf' | 'create_pdf';"
);

code = code.replace(
  "id: 'none' | 'merge' | 'split' | 'compress' | 'decompress' | 'numbering' | 'remove_numbering' | 'convert_to_pdf' | 'convert_from_pdf' | 'reorder' | 'remove_pages' | 'signature' | 'watermark' | 'favorites_page' | 'image_to_pdf' | 'pdf_to_image' | 'protect' | 'unlock' | 'repair' | 'destruct' | 'edit_pdf' | 'detect_modification' | 'resize_pdf' | 'rotate_pdf';",
  "id: 'none' | 'merge' | 'split' | 'compress' | 'decompress' | 'numbering' | 'remove_numbering' | 'convert_to_pdf' | 'convert_from_pdf' | 'reorder' | 'remove_pages' | 'signature' | 'watermark' | 'favorites_page' | 'image_to_pdf' | 'pdf_to_image' | 'protect' | 'unlock' | 'repair' | 'destruct' | 'edit_pdf' | 'detect_modification' | 'resize_pdf' | 'rotate_pdf' | 'create_pdf';"
);

code = code.replace(
  "const VALID_TOOLS: ToolId[] = ['merge', 'split', 'compress', 'decompress', 'numbering', 'remove_numbering', 'convert_to_pdf', 'convert_from_pdf', 'reorder', 'remove_pages', 'signature', 'watermark', 'favorites_page', 'image_to_pdf', 'pdf_to_image', 'protect', 'unlock', 'repair', 'destruct', 'edit_pdf', 'detect_modification', 'resize_pdf', 'rotate_pdf'];",
  "const VALID_TOOLS: ToolId[] = ['merge', 'split', 'compress', 'decompress', 'numbering', 'remove_numbering', 'convert_to_pdf', 'convert_from_pdf', 'reorder', 'remove_pages', 'signature', 'watermark', 'favorites_page', 'image_to_pdf', 'pdf_to_image', 'protect', 'unlock', 'repair', 'destruct', 'edit_pdf', 'detect_modification', 'resize_pdf', 'rotate_pdf', 'create_pdf'];"
);

// Add create_pdf to TOOLS_LIST
const toolsListStr = "const TOOLS_LIST: ToolItem[] = [";
const createPdfToolStr = `const TOOLS_LIST: ToolItem[] = [
  {
    id: 'create_pdf',
    titleKey: 'createPdfTitle',
    descKey: 'createPdfDesc',
    icon: PlusSquare,
    colorClass: 'text-stone-600 bg-stone-100 dark:bg-stone-800 dark:text-stone-300',
    hoverClass: 'group-hover:bg-stone-200 dark:group-hover:bg-stone-700 group-hover:text-stone-900 dark:group-hover:text-stone-100',
    cardId: 'selector-card-create-pdf'
  },`;

code = code.replace(toolsListStr, createPdfToolStr);

fs.writeFileSync('src/App.tsx', code);
console.log('Added create_pdf to tools');
