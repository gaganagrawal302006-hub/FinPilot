export interface ImageOcrProgress {
  status: string;
  progress: number;
}

interface TesseractLoggerMessage {
  status?: string;
  progress?: number;
}

interface TesseractWorker {
  recognize(image: File): Promise<{ data: { text: string; confidence: number } }>;
  terminate(): Promise<void>;
}

interface TesseractModule {
  createWorker(
    languages: string[],
    oem: number,
    options: {
      workerPath: string;
      corePath: string;
      langPath: string;
      cacheMethod: "write";
      logger: (message: TesseractLoggerMessage) => void;
    },
  ): Promise<TesseractWorker>;
}

const TESSERACT_VERSION = "7.0.0";
const TESSERACT_BASE = "https://cdn.jsdelivr.net/npm/tesseract.js@" + TESSERACT_VERSION;
const TESSERACT_CORE = "https://cdn.jsdelivr.net/npm/tesseract.js-core@" + TESSERACT_VERSION;
const TESSERACT_LANG = "https://tessdata.projectnaptha.com/4.0.0";

export async function extractImageText(
  file: File,
  onProgress?: (progress: ImageOcrProgress) => void,
): Promise<{ text: string; confidence: number }> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Choose a PNG, JPG or WEBP image.");
  }
  if (file.size === 0) {
    throw new Error("The selected image is empty.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Images must be 5 MB or smaller.");
  }

  onProgress?.({ status: "Loading the free on-device OCR engine", progress: 0 });

  // Tesseract.js, its WebAssembly core and language data are public open-source
  // assets. The image itself is processed in this browser worker and is not uploaded.
  const moduleUrl = TESSERACT_BASE + "/dist/tesseract.esm.min.js";
  const tesseract = (await import(/* @vite-ignore */ moduleUrl)) as TesseractModule;

  let worker: TesseractWorker | null = null;
  try {
    worker = await tesseract.createWorker(["eng", "hin"], 1, {
      workerPath: TESSERACT_BASE + "/dist/worker.min.js",
      corePath: TESSERACT_CORE + "/",
      langPath: TESSERACT_LANG,
      cacheMethod: "write",
      logger: (message) => {
        const progress = typeof message.progress === "number"
          ? Math.max(0, Math.min(100, Math.round(message.progress * 100)))
          : 0;
        onProgress?.({
          status: message.status === "recognizing text"
            ? "Reading text from your image"
            : message.status || "Preparing on-device OCR",
          progress,
        });
      },
    });

    const result = await worker.recognize(file);
    const text = result.data.text.trim();
    if (!text) {
      throw new Error("No readable text was found. Try a clearer, well-lit image.");
    }
    onProgress?.({ status: "Finished reading the image", progress: 100 });
    return {
      text: text.slice(0, 30_000),
      confidence: Math.max(0, Math.min(100, Math.round(result.data.confidence))),
    };
  } finally {
    if (worker) await worker.terminate();
  }
}
