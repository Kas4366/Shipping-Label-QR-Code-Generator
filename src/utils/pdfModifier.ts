import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ProcessedOrder } from '../types';
import { generateQRCode, formatDateTime } from './qrCodeGenerator';
import { findQRPlacement } from './qrDetector';

const QR_SIZE = 30;
const MARGIN = 30;
const CM = 28.35;
const FONT_SIZE = 7;

export const addQRCodeToLabel = async (
  pdfDoc: PDFDocument,
  pageIndex: number,
  orderNumber: string,
  totalPages: number,
  pos?: { x: number; y: number }
): Promise<void> => {
  const page = pdfDoc.getPage(pageIndex);
  const { width, height } = page.getSize();
  const rotation = page.getRotation().angle;

  const qrCodeDataURL = await generateQRCode(orderNumber);
  const qrCodeImageBytes = await fetch(qrCodeDataURL).then((r) => r.arrayBuffer());
  const qrCodeImage = await pdfDoc.embedPng(qrCodeImageBytes);

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const textColor = rgb(0, 0, 0);

  const orderText = `Order: ${orderNumber}`;
  const dateText = formatDateTime();
  const pageText = `${pageIndex + 1}/${totalPages}`;

  const orderTextW = font.widthOfTextAtSize(orderText, FONT_SIZE);
  const dateTextW = font.widthOfTextAtSize(dateText, FONT_SIZE);

  let qrX: number;
  let qrY: number;

  if (pos) {
    // Use the canvas-detected empty region
    qrX = pos.x;
    qrY = pos.y;
  } else {
    // Fallback: corner placement based on page orientation
    const isRotated = rotation === 90 || rotation === 270;
    const isLandscape = width > height;

    if (!isRotated && !isLandscape) {
      // Portrait (Large Letter): bottom-right
      qrX = width - QR_SIZE - MARGIN - CM;
      qrY = MARGIN + CM;
    } else if (isRotated) {
      // Rotated (Letter): top-left of native page space = visual bottom-left
      qrX = MARGIN;
      qrY = height - MARGIN - QR_SIZE;
    } else {
      // Landscape no rotation: bottom-left
      qrX = MARGIN;
      qrY = MARGIN + CM;
    }
  }

  page.drawImage(qrCodeImage, { x: qrX, y: qrY, width: QR_SIZE, height: QR_SIZE });

  page.drawText(orderText, {
    x: qrX + (QR_SIZE - orderTextW) / 2,
    y: qrY - 10,
    size: FONT_SIZE,
    font,
    color: textColor,
  });

  page.drawText(dateText, {
    x: qrX + (QR_SIZE - dateTextW) / 2,
    y: qrY - 20,
    size: FONT_SIZE,
    font,
    color: textColor,
  });

  page.drawText(pageText, {
    x: qrX + QR_SIZE + 6,
    y: qrY,
    size: FONT_SIZE,
    font,
    color: textColor,
  });
};

export const createEnhancedPDF = async (
  originalPdfFile: File,
  orders: ProcessedOrder[]
): Promise<Uint8Array> => {
  const arrayBuffer = await originalPdfFile.arrayBuffer();

  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
  const [originalPdf, pdfJsDoc] = await Promise.all([
    PDFDocument.load(arrayBuffer),
    pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise,
  ]);

  const newPdf = await PDFDocument.create();

  const labelPageNumbers = orders.map((order) => order.shippingLabel.pageNumber - 1);

  for (const pageIndex of labelPageNumbers) {
    const [copiedPage] = await newPdf.copyPages(originalPdf, [pageIndex]);
    newPdf.addPage(copiedPage);
  }

  for (let i = 0; i < orders.length; i++) {
    const originalPageIndex = labelPageNumbers[i];
    // pdfjs uses 1-based page numbers
    const pdfJsPage = await pdfJsDoc.getPage(originalPageIndex + 1);
    const emptyPos = await findQRPlacement(pdfJsPage);

    if (emptyPos) {
      console.log(`Order ${orders[i].orderNumber}: placing QR at detected empty region (${emptyPos.x.toFixed(1)}, ${emptyPos.y.toFixed(1)})`);
    } else {
      console.log(`Order ${orders[i].orderNumber}: no empty region found, using fallback corner placement`);
    }

    await addQRCodeToLabel(newPdf, i, orders[i].orderNumber, orders.length, emptyPos ?? undefined);
  }

  return await newPdf.save();
};
