'use client';

import { useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

/** Renders a PDF receipt's pages. Calls onFail if the file can't be read here. */
export default function PdfReceipt({ url, width, onFail }: { url: string; width: number; onFail: () => void }) {
  const [pages, setPages] = useState(0);
  return (
    <Document file={url} onLoadSuccess={({ numPages }) => setPages(numPages)} onLoadError={onFail} loading={null}>
      {Array.from({ length: pages }, (_, i) => (
        <Page key={i} pageNumber={i + 1} width={width} renderAnnotationLayer={false} renderTextLayer={false} className="mb-2 overflow-hidden rounded-md" />
      ))}
    </Document>
  );
}
