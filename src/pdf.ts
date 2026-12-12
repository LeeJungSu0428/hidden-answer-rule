import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export type PdfDoc = pdfjs.PDFDocumentProxy;

const vendor = `${import.meta.env.BASE_URL}vendor/pdfjs/`;

/** PDF 바이트를 연다. pdf.js가 버퍼를 넘겨받아 비울 수 있으므로 복사본을 넘긴다. */
export async function openPdf(bytes: Uint8Array): Promise<PdfDoc> {
  return pdfjs.getDocument({
    data: bytes.slice(),
    cMapUrl: `${vendor}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${vendor}standard_fonts/`,
    wasmUrl: `${vendor}wasm/`,
    iccUrl: `${vendor}iccs/`,
  }).promise;
}

/** 각 페이지의 크기(PDF 포인트, 1/72인치). */
export async function pageSizes(doc: PdfDoc): Promise<{ w: number; h: number }[]> {
  const out: { w: number; h: number }[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const vp = (await doc.getPage(i)).getViewport({ scale: 1 });
    out.push({ w: vp.width, h: vp.height });
  }
  return out;
}

/** 페이지를 주어진 배율(PDF 포인트 → 픽셀)로 흰 바탕 캔버스에 렌더링한다. 문서 내용은 바꾸지 않는다. */
export async function renderPage(doc: PdfDoc, pageNo: number, scale: number): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNo);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  return canvas;
}
