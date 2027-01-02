import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ExtractedPdfText {
  pageCount: number;
  pagesWithText: number;
  text: string;
  hasText: boolean;
}

interface PositionedTextItem {
  str: string;
  transform: number[];
  width: number;
}

function isPositionedTextItem(value: unknown): value is PositionedTextItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.str === "string" && Array.isArray(item.transform) && typeof item.width === "number";
}

function arrangePageText(items: unknown[]): string {
  const positioned = items.filter(isPositionedTextItem);
  const lines: Array<{ y: number; items: PositionedTextItem[] }> = [];
  for (const item of positioned) {
    const y = item.transform[5] ?? 0;
    let line = lines.find((candidate) => Math.abs(candidate.y - y) <= 2.5);
    if (!line) {
      line = { y, items: [] };
      lines.push(line);
    }
    line.items.push(item);
  }

  return lines
    .sort((a, b) => b.y - a.y)
    .map((line) => line.items
      .sort((a, b) => (a.transform[4] ?? 0) - (b.transform[4] ?? 0))
      .map((item) => item.str.trim())
      .filter(Boolean)
      .join("\t"),
    )
    .filter(Boolean)
    .join("\n");
}

export async function extractPdfText(
  file: File,
  onProgress?: (progress: number, pageNumber: number, totalPages: number) => void,
): Promise<ExtractedPdfText> {
  if (file.size === 0) throw new Error("The selected PDF is empty.");
  if (file.size > 5 * 1024 * 1024) throw new Error("PDF files must be 5 MB or smaller.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") {
    throw new Error("This file does not look like a valid PDF.");
  }

  const loadingTask = pdfjsLib.getDocument({
    data: bytes,
    useSystemFonts: true,
    stopAtErrors: true,
  });

  try {
    const document = await loadingTask.promise;
    if (document.numPages > 100) throw new Error("This PDF has more than 100 pages. Split it into smaller files and try again.");

    const pages: string[] = [];
    let pagesWithText = 0;
    onProgress?.(0, 0, document.numPages);
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageText = arrangePageText(content.items);
      pages.push(pageText);
      if (pageText.trim()) pagesWithText += 1;
      page.cleanup();
      onProgress?.(Math.round((pageNumber / document.numPages) * 100), pageNumber, document.numPages);
    }

    const text = pages
      .map((pageText, index) => pageText ? "--- Page " + (index + 1) + " ---\n" + pageText : "")
      .filter(Boolean)
      .join("\n\n")
      .slice(0, 500_000);

    return { pageCount: document.numPages, pagesWithText, text, hasText: text.trim().length > 0 };
  } finally {
    await loadingTask.destroy();
  }
}
