import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#111111"/>
  <text x="76" y="112" fill="white" font-family="Apple SD Gothic Neo, Noto Sans CJK KR, sans-serif" font-size="38" font-weight="700">세종로컬창업가협회</text>
  <text x="78" y="164" fill="#b8b8b8" font-family="Arial, sans-serif" font-size="20">SEJONG LOCAL ENTREPRENEUR ASSOCIATION</text>
  <text x="1120" y="493" text-anchor="end" fill="white" font-family="Arial, sans-serif" font-size="226" font-weight="700">SELO</text>
</svg>`;

await sharp(Buffer.from(svg)).png().toFile(fileURLToPath(new URL('../public/images/selo-share-20261213.png', import.meta.url)));
