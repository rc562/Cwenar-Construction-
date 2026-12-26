import mammoth from "mammoth";
import { extractText } from "unpdf";
import * as XLSX from "xlsx";
import type { FileCategory, SpreadsheetPreview } from "./types";

const MAX_EXTRACTED_CHARS = 120_000;

export interface ExtractionResult {
  extractedText: string;
  extractionStatus: "indexed" | "partial" | "manual_only" | "none";
  previewJson: string;
}

export function getExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  if (idx < 0 || idx === filename.length - 1) return "";
  return filename.slice(idx + 1).toLowerCase().slice(0, 20);
}

export function guessCategory(filename: string, mimeType: string): FileCategory {
  const lower = filename.toLowerCase();
  const ext = getExtension(filename);

  if (["jpg", "jpeg", "png", "webp", "heic", "heif", "gif", "bmp", "tif", "tiff"].includes(ext) || mimeType.startsWith("image/")) {
    if (lower.includes("plan") || lower.includes("blueprint") || lower.includes("drawing") || lower.includes("elev")) {
      return "plans";
    }
    return "photos";
  }
  if (["dwg", "dxf", "rvt", "skp", "pln", "cad"].includes(ext)) {
    return "plans";
  }
  if (["xlsx", "xls", "xlsm", "csv", "ods", "numbers"].includes(ext)) {
    return "estimates";
  }
  if (lower.includes("permit") || lower.includes("inspect") || lower.includes("zoning")) {
    return "permits";
  }
  if (lower.includes("proposal") || lower.includes("contract") || lower.includes("invoice") || lower.includes("bid") || lower.includes("change")) {
    return "proposals";
  }
  if (lower.includes("spec") || lower.includes("schedule") || lower.includes("cut") || lower.includes("submittal")) {
    return "specs";
  }
  if (lower.includes("estimate") || lower.includes("takeoff") || lower.includes("budget") || lower.includes("quote")) {
    return "estimates";
  }
  if (lower.includes("plan") || lower.includes("blueprint") || lower.includes("drawing") || lower.includes("framing") || lower.includes("floor")) {
    return "plans";
  }
  if (["txt", "md", "rtf"].includes(ext)) {
    return "notes";
  }
  return "other";
}

function clampText(text: string): string {
  const normalized = text.replace(/\0/g, "").replace(/\r\n/g, "\n").trim();
  if (normalized.length <= MAX_EXTRACTED_CHARS) return normalized;
  return normalized.slice(0, MAX_EXTRACTED_CHARS) + "\n…[truncated]";
}

function stripRtf(rtf: string): string {
  return rtf
    .replace(/\\par[d]?/g, "\n")
    .replace(/\\tab/g, "\t")
    .replace(/\\'[0-9a-fA-F]{2}/g, " ")
    .replace(/\\[a-z]+-?\d* ?/g, "")
    .replace(/[{}]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractDxfAnnotations(raw: string): string {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const layers = new Set<string>();
  const texts: string[] = [];

  for (let i = 0; i < lines.length - 1; i++) {
    const code = lines[i].trim();
    const val = lines[i + 1].trim();
    if (code === "8" && val && val.length < 80) {
      layers.add(val);
    }
    if ((code === "1" || code === "3") && val && val.length > 1 && val.length < 300) {
      const clean = val.replace(/\\P/g, " ").replace(/\{[^}]*;|\}/g, "").trim();
      if (clean && /[a-zA-Z0-9]/.test(clean)) {
        texts.push(clean);
      }
    }
  }

  const parts: string[] = [];
  if (layers.size > 0) {
    parts.push(`CAD Layers: ${Array.from(layers).slice(0, 60).join(", ")}`);
  }
  if (texts.length > 0) {
    const unique = Array.from(new Set(texts)).slice(0, 400);
    parts.push(`Drawing Annotations & Dimensions:\n${unique.join("\n")}`);
  }
  return parts.join("\n\n");
}

export async function extractNativeFileContent(
  buffer: Buffer,
  filename: string,
  mimeType: string,
): Promise<ExtractionResult> {
  const ext = getExtension(filename);

  try {
    // 1. Plain text / Markdown / JSON / XML / HTML-as-text
    if (
      ["txt", "md", "markdown", "json", "log", "yaml", "yml", "xml"].includes(ext) ||
      mimeType === "text/plain" ||
      mimeType === "text/markdown"
    ) {
      const text = clampText(buffer.toString("utf8"));
      return {
        extractedText: text,
        extractionStatus: text.length > 0 ? "indexed" : "none",
        previewJson: "",
      };
    }

    // 2. RTF
    if (ext === "rtf") {
      const text = clampText(stripRtf(buffer.toString("utf8")));
      return {
        extractedText: text,
        extractionStatus: text.length > 0 ? "indexed" : "none",
        previewJson: "",
      };
    }

    // 3. AutoCAD DXF (ASCII CAD drawings)
    if (ext === "dxf") {
      const text = clampText(extractDxfAnnotations(buffer.toString("utf8")));
      return {
        extractedText: text,
        extractionStatus: text.length > 0 ? "indexed" : "manual_only",
        previewJson: "",
      };
    }

    // 4. Spreadsheets: XLSX, XLS, XLSM, CSV, ODS
    if (["xlsx", "xls", "xlsm", "csv", "ods"].includes(ext) || mimeType === "text/csv") {
      const workbook = XLSX.read(buffer, { type: "buffer" });
      const textSections: string[] = [];
      const preview: SpreadsheetPreview = { sheets: [] };

      for (const sheetName of workbook.SheetNames.slice(0, 12)) {
        const sheet = workbook.Sheets[sheetName];
        if (!sheet) continue;
        const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
          header: 1,
          defval: "",
          blankrows: false,
        });
        const stringRows = rows
          .slice(0, 200)
          .map((row) =>
            (Array.isArray(row) ? row : [row])
              .slice(0, 30)
              .map((cell) => String(cell ?? "").trim()),
          )
          .filter((row) => row.some((c) => c !== ""));

        if (stringRows.length > 0) {
          preview.sheets.push({
            name: sheetName,
            rows: stringRows.slice(0, 100),
          });
          const formatted = stringRows
            .map((r) => r.join(" | "))
            .join("\n");
          textSections.push(`[Sheet: ${sheetName}]\n${formatted}`);
        }
      }

      const text = clampText(textSections.join("\n\n"));
      const previewJson =
        preview.sheets.length > 0 ? JSON.stringify(preview).slice(0, 200_000) : "";

      return {
        extractedText: text,
        extractionStatus: text.length > 0 ? "indexed" : "none",
        previewJson,
      };
    }

    // 5. Word DOCX
    if (
      ext === "docx" ||
      mimeType ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      const res = await mammoth.extractRawText({ buffer });
      const text = clampText(res.value || "");
      return {
        extractedText: text,
        extractionStatus: text.length > 0 ? "indexed" : "manual_only",
        previewJson: "",
      };
    }

    // 6. PDF (blueprints, proposals, spec sheets, invoices)
    if (ext === "pdf" || mimeType === "application/pdf") {
      const uint8 = new Uint8Array(buffer);
      const { text } = await extractText(uint8, { mergePages: true });
      const cleaned = clampText(Array.isArray(text) ? text.join("\n\n") : String(text || ""));
      return {
        extractedText: cleaned,
        extractionStatus: cleaned.length > 20 ? "indexed" : "manual_only",
        previewJson: "",
      };
    }

    // 7. Images & Binary CAD (DWG, RVT, SKP, HEIC, JPG, PNG, etc.)
    // File is stored faithfully in full native binary; users can add notes/measurements for bot search
    return {
      extractedText: "",
      extractionStatus: "manual_only",
      previewJson: "",
    };
  } catch {
    return {
      extractedText: "",
      extractionStatus: "partial",
      previewJson: "",
    };
  }
}
