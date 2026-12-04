const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

// Brand colors
const BRAND_OLIVE = [85, 107, 47];       // #556B2F
const BRAND_OLIVE_DARK = [65, 84, 34];  // #415422
const WHITE = [255, 255, 255];
const WARM_CREAM = [248, 247, 244];
const FOLD_SHADE = [218, 222, 210];
const BADGE_RED = [225, 29, 72];        // Vibrant crimson / ruby PDF badge (#E11D48)
const TEXT_LINE_COLOR = [135, 150, 115];

function renderIcon({ size, isMaskable = false, isApple = false }) {
  const png = new PNG({ width: size, height: size });
  const center = size / 2;
  const cornerRadius = size * 0.22;

  // Scale: maskable needs a safe zone padding (~62% scale), any/apple can use ~76%
  const scale = isMaskable ? 0.60 : 0.74;

  const docW = size * 0.44 * scale;
  const docH = size * 0.60 * scale;
  const docLeft = center - docW / 2;
  const docTop = center - docH / 2;
  const docRight = docLeft + docW;
  const docBottom = docTop + docH;
  const foldSize = docW * 0.30;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (size * y + x) << 2;

      let inBg = true;
      let alpha = 255;

      // Maskable & Apple touch icon have FULL solid background edge-to-edge
      if (!isMaskable && !isApple) {
        // Smooth squircle for desktop / ambient icons
        const margin = size * 0.03;
        const rectL = margin, rectR = size - margin;
        const rectT = margin, rectB = size - margin;

        let dx = 0, dy = 0;
        if (x < rectL + cornerRadius) dx = rectL + cornerRadius - x;
        else if (x > rectR - cornerRadius) dx = x - (rectR - cornerRadius);

        if (y < rectT + cornerRadius) dy = rectT + cornerRadius - y;
        else if (y > rectB - cornerRadius) dy = y - (rectB - cornerRadius);

        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > cornerRadius) {
          if (dist < cornerRadius + 1.2) {
            alpha = Math.max(0, Math.min(255, Math.round(255 * (cornerRadius + 1.2 - dist))));
          } else {
            inBg = false;
            alpha = 0;
          }
        }
      }

      if (!inBg || alpha === 0) {
        png.data[idx] = 0;
        png.data[idx + 1] = 0;
        png.data[idx + 2] = 0;
        png.data[idx + 3] = 0;
        continue;
      }

      // Elegant vertical gradient on olive background
      const grad = y / size;
      let r = Math.round(BRAND_OLIVE[0] * (1 - grad * 0.25) + BRAND_OLIVE_DARK[0] * (grad * 0.25));
      let g = Math.round(BRAND_OLIVE[1] * (1 - grad * 0.25) + BRAND_OLIVE_DARK[1] * (grad * 0.25));
      let b = Math.round(BRAND_OLIVE[2] * (1 - grad * 0.25) + BRAND_OLIVE_DARK[2] * (grad * 0.25));

      // Check document body bounds
      const inDocX = x >= docLeft && x <= docRight;
      const inDocY = y >= docTop && y <= docBottom;

      // Drop shadow around document
      if (!inDocX || !inDocY) {
        const shadowDistX = x - (docLeft - 2);
        const shadowDistY = y - (docTop - 2);
        if (x >= docLeft - size * 0.03 && x <= docRight + size * 0.03 &&
            y >= docTop - size * 0.02 && y <= docBottom + size * 0.04) {
          // slight shadow darkening
          r = Math.max(0, Math.round(r * 0.88));
          g = Math.max(0, Math.round(g * 0.88));
          b = Math.max(0, Math.round(b * 0.88));
        }
      }

      if (inDocX && inDocY) {
        // Folded top-right corner logic
        const inFoldCorner = (x >= docRight - foldSize) && (y <= docTop + foldSize);
        // Diagonal boundary: x - (docRight - foldSize) + y - docTop > foldSize
        const diagonalOffset = (x - (docRight - foldSize)) + (docTop + foldSize - y);
        const isFoldFlap = inFoldCorner && (diagonalOffset <= foldSize);
        const isCutout = inFoldCorner && (diagonalOffset > foldSize);

        if (isFoldFlap) {
          // Fold flap is shaded
          r = FOLD_SHADE[0];
          g = FOLD_SHADE[1];
          b = FOLD_SHADE[2];
        } else if (!isCutout) {
          // Main paper sheet
          r = WARM_CREAM[0];
          g = WARM_CREAM[1];
          b = WARM_CREAM[2];

          // Prominent PDF Badge in center-lower half
          const badgeTop = docTop + docH * 0.44;
          const badgeBottom = badgeTop + docH * 0.26;
          const badgeLeft = docLeft + docW * 0.12;
          const badgeRight = docRight - docW * 0.12;

          if (y >= badgeTop && y <= badgeBottom && x >= badgeLeft && x <= badgeRight) {
            r = BADGE_RED[0];
            g = BADGE_RED[1];
            b = BADGE_RED[2];

            // Render bold "P D F" letters pattern inside badge
            // Letter vertical range: badgeTop + 15% to badgeBottom - 15%
            const lTop = badgeTop + (badgeBottom - badgeTop) * 0.22;
            const lBot = badgeBottom - (badgeBottom - badgeTop) * 0.22;
            const bWidth = badgeRight - badgeLeft;

            // 'P' region: 18% to 38%
            const pL = badgeLeft + bWidth * 0.16;
            const pR = badgeLeft + bWidth * 0.38;
            const pMid = lTop + (lBot - lTop) * 0.52;

            const isP = (x >= pL && x <= pL + bWidth * 0.05 && y >= lTop && y <= lBot) ||
                        (y >= lTop && y <= lTop + (lBot - lTop) * 0.14 && x >= pL && x <= pR) ||
                        (y >= pMid - (lBot - lTop) * 0.08 && y <= pMid + (lBot - lTop) * 0.06 && x >= pL && x <= pR) ||
                        (x >= pR - bWidth * 0.05 && x <= pR && y >= lTop && y <= pMid);

            // 'D' region: 42% to 62%
            const dL = badgeLeft + bWidth * 0.42;
            const dR = badgeLeft + bWidth * 0.62;
            const isD = (x >= dL && x <= dL + bWidth * 0.05 && y >= lTop && y <= lBot) ||
                        (y >= lTop && y <= lTop + (lBot - lTop) * 0.14 && x >= dL && x <= dR - bWidth * 0.04) ||
                        (y >= lBot - (lBot - lTop) * 0.14 && y <= lBot && x >= dL && x <= dR - bWidth * 0.04) ||
                        (x >= dR - bWidth * 0.05 && x <= dR && y >= lTop + (lBot - lTop) * 0.12 && y <= lBot - (lBot - lTop) * 0.12);

            // 'F' region: 66% to 84%
            const fL = badgeLeft + bWidth * 0.66;
            const fR = badgeLeft + bWidth * 0.84;
            const fMid = lTop + (lBot - lTop) * 0.48;
            const isF = (x >= fL && x <= fL + bWidth * 0.05 && y >= lTop && y <= lBot) ||
                        (y >= lTop && y <= lTop + (lBot - lTop) * 0.14 && x >= fL && x <= fR) ||
                        (y >= fMid - (lBot - lTop) * 0.06 && y <= fMid + (lBot - lTop) * 0.06 && x >= fL && x <= fL + bWidth * 0.13);

            if (isP || isD || isF) {
              r = 255;
              g = 255;
              b = 255;
            }
          }

          // Document decorative content lines (above badge)
          const lineThickness = Math.max(1.5, size * 0.012);
          const line1Y = docTop + docH * 0.18;
          const line2Y = docTop + docH * 0.28;
          const lineL = docLeft + docW * 0.16;
          const line1R = docRight - foldSize - docW * 0.08;
          const line2R = docRight - docW * 0.16;

          if (Math.abs(y - line1Y) <= lineThickness && x >= lineL && x <= line1R) {
            r = TEXT_LINE_COLOR[0]; g = TEXT_LINE_COLOR[1]; b = TEXT_LINE_COLOR[2];
          }
          if (Math.abs(y - line2Y) <= lineThickness && x >= lineL && x <= line2R) {
            r = TEXT_LINE_COLOR[0]; g = TEXT_LINE_COLOR[1]; b = TEXT_LINE_COLOR[2];
          }

          // Bottom subtle line below badge
          const line3Y = docBottom - docH * 0.14;
          if (Math.abs(y - line3Y) <= lineThickness && x >= lineL && x <= line2R) {
            r = TEXT_LINE_COLOR[0]; g = TEXT_LINE_COLOR[1]; b = TEXT_LINE_COLOR[2];
          }
        }
      }

      png.data[idx] = r;
      png.data[idx + 1] = g;
      png.data[idx + 2] = b;
      png.data[idx + 3] = alpha;
    }
  }

  return PNG.sync.write(png);
}

const publicDir = path.join(__dirname, '..', 'public');

console.log('Generating PWA icons in:', publicDir);

// 1. icon-192.png (purpose: "any")
const icon192 = renderIcon({ size: 192, isMaskable: false });
fs.writeFileSync(path.join(publicDir, 'icon-192.png'), icon192);

// 2. icon-512.png (purpose: "any")
const icon512 = renderIcon({ size: 512, isMaskable: false });
fs.writeFileSync(path.join(publicDir, 'icon-512.png'), icon512);

// 3. icon-maskable-192.png (purpose: "maskable")
const iconMaskable192 = renderIcon({ size: 192, isMaskable: true });
fs.writeFileSync(path.join(publicDir, 'icon-maskable-192.png'), iconMaskable192);

// 4. icon-maskable-512.png (purpose: "maskable")
const iconMaskable512 = renderIcon({ size: 512, isMaskable: true });
fs.writeFileSync(path.join(publicDir, 'icon-maskable-512.png'), iconMaskable512);

// 5. apple-touch-icon.png (180x180, iOS Safari requirement)
const appleIcon = renderIcon({ size: 180, isMaskable: false, isApple: true });
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), appleIcon);

// 6. logo.png (512x512)
fs.writeFileSync(path.join(publicDir, 'logo.png'), icon512);

// 7. favicon.ico / favicon (64x64 PNG format)
const favIcon = renderIcon({ size: 64, isMaskable: false });
fs.writeFileSync(path.join(publicDir, 'favicon.ico'), favIcon);

// Clean up any test file
try { fs.unlinkSync(path.join(publicDir, 'test-192.png')); } catch (e) {}

console.log('Successfully generated all PWA icons!');
