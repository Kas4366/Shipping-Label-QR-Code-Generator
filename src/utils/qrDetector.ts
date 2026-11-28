import jsQR from 'jsqr';
import * as pdfjsLib from 'pdfjs-dist';

export const detectQRCode = async (page: pdfjsLib.PDFPageProxy): Promise<boolean> => {
  try {
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    if (!context) {
      console.error('Could not get canvas context');
      return false;
    }

    canvas.width = viewport.width;
    canvas.height = viewport.height;

    await page.render({
      canvasContext: context,
      viewport: viewport,
      canvas: canvas,
    }).promise;

    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'dontInvert',
    });

    if (code) {
      console.log('QR code detected:', code.data);
      return true;
    }

    return false;
  } catch (error) {
    console.error('Error detecting QR code:', error);
    return false;
  }
};

export const detectRoyalMailLogo = (text: string): boolean => {
  const royalMailIndicators = [
    'Royal Mail',
    'ROYAL MAIL',
    'royal mail',
  ];

  return royalMailIndicators.some(indicator =>
    text.includes(indicator)
  );
};

export const detectDeliveredBy = (text: string): boolean => {
  const patterns = [
    /Delivered\s+by/i,
    /Delivered by:/i,
  ];

  return patterns.some(pattern => pattern.test(text));
};

export const detectPostageIndicator = (text: string): boolean => {
  const patterns = [
    /Postage\s+on\s+Account/i,
    /Postage\s+paid\s+GB/i,
    /Postage\s+paid\s+by\s+GB/i,
  ];

  return patterns.some(pattern => pattern.test(text));
};

export const isRoyalMailShippingLabel = (text: string): boolean => {
  const hasDeliveredBy = detectDeliveredBy(text);
  const hasRoyalMail = detectRoyalMailLogo(text);
  const hasPostageIndicator = detectPostageIndicator(text);

  console.log('Label detection criteria:');
  console.log('  - Delivered by:', hasDeliveredBy);
  console.log('  - Royal Mail:', hasRoyalMail);
  console.log('  - Postage indicator:', hasPostageIndicator);

  // All three criteria must be present
  return hasDeliveredBy && hasRoyalMail && hasPostageIndicator;
};

// Renders the page to a canvas and scans a grid of candidate regions to find
// the emptiest area that can fit the QR + text block. Returns the PDF-point
// coordinate for the QR image bottom-left (text lines sit below it).
// Returns null if no sufficiently empty region exists (caller should fall back).
export const findQRPlacement = async (
  page: pdfjsLib.PDFPageProxy
): Promise<{ x: number; y: number } | null> => {
  const scale = 1.5;
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  canvas.width = viewport.width;
  canvas.height = viewport.height;

  await page.render({ canvas, canvasContext: ctx, viewport }).promise;

  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const canvasW = canvas.width;
  const canvasH = canvas.height;
  const pageH = canvasH / scale; // page height in PDF points

  // Block dimensions: QR image (30pt tall) + 2 text lines below (22pt)
  const QR_PTS = 30;
  const TEXT_BELOW_PTS = 22;
  const BLOCK_W_PTS = 48;
  const BLOCK_H_PTS = QR_PTS + TEXT_BELOW_PTS;

  const blockWpx = Math.ceil(BLOCK_W_PTS * scale);
  const blockHpx = Math.ceil(BLOCK_H_PTS * scale);
  const edgeMarginPx = Math.ceil(18 * scale);

  const scoreRegion = (cx: number, cy: number): number => {
    let white = 0;
    let total = 0;
    for (let py = cy; py < cy + blockHpx; py += 3) {
      for (let px = cx; px < cx + blockWpx; px += 3) {
        if (px < canvasW && py < canvasH) {
          const i = (Math.floor(py) * canvasW + Math.floor(px)) * 4;
          if (data[i] > 220 && data[i + 1] > 220 && data[i + 2] > 220) white++;
          total++;
        }
      }
    }
    return total > 0 ? white / total : 0;
  };

  let bestScore = 0;
  let bestCx = -1;
  let bestCy = -1;

  const stepPx = Math.ceil(18 * scale);

  for (let cy = edgeMarginPx; cy + blockHpx <= canvasH - edgeMarginPx; cy += stepPx) {
    for (let cx = edgeMarginPx; cx + blockWpx <= canvasW - edgeMarginPx; cx += stepPx) {
      const score = scoreRegion(cx, cy);
      if (score > bestScore) {
        bestScore = score;
        bestCx = cx;
        bestCy = cy;
      }
    }
  }

  console.log(`findQRPlacement: bestScore=${bestScore.toFixed(3)} at canvas (${bestCx}, ${bestCy})`);

  if (bestScore < 0.90 || bestCx < 0) return null;

  // Convert canvas top-left of the found block back to PDF points.
  // Canvas y=0 is page top; PDF y=0 is page bottom — flip accordingly.
  const pdfBlockBottom = pageH - (bestCy + blockHpx) / scale;
  // qrY is where the QR image bottom sits; text lines occupy the space below.
  const qrY = pdfBlockBottom + TEXT_BELOW_PTS;
  const qrX = bestCx / scale;

  return { x: qrX, y: qrY };
};
