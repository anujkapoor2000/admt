const TEXT_EXTENSIONS = [".md", ".txt", ".csv", ".json", ".yml", ".yaml"];

export function extOf(name) {
  const i = name.lastIndexOf(".");
  return i === -1 ? "" : name.slice(i).toLowerCase();
}

// Shared by the SharePoint loader and the file-upload endpoint. Returns null for
// unsupported formats (e.g. .pptx, .xlsx) rather than throwing — callers skip those.
export async function extractTextFromBuffer(filename, buffer) {
  const ext = extOf(filename);

  if (TEXT_EXTENSIONS.includes(ext)) {
    return buffer.toString("utf-8");
  }

  if (ext === ".docx") {
    const mammoth = (await import("mammoth")).default;
    const { value } = await mammoth.extractRawText({ buffer });
    return value;
  }

  if (ext === ".pdf") {
    const pdfParse = (await import("pdf-parse")).default;
    const { text } = await pdfParse(buffer);
    return text;
  }

  return null;
}
