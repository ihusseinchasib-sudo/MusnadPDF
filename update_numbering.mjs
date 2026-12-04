import fs from 'fs';

const storageFile = 'src/utils/pdfCreatorStorage.ts';
let storageCode = fs.readFileSync(storageFile, 'utf8');
if (!storageCode.includes('showPageNumbers?: boolean;')) {
  storageCode = storageCode.replace(
    '  author?: string;\n}',
    '  author?: string;\n  showPageNumbers?: boolean;\n}'
  );
  fs.writeFileSync(storageFile, storageCode);
}
