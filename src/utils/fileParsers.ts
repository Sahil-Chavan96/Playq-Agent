import * as XLSX from "xlsx";
import mammoth from "mammoth";
import JSZip from "jszip";

/**
 * Parses any supported file type and extracts its text contents.
 */
export async function parseFileToText(file: File): Promise<string> {
  const extension = file.name.split(".").pop()?.toLowerCase();

  switch (extension) {
    case "txt":
    case "csv":
      return await parseTextFile(file);
    case "xlsx":
    case "xls":
      return await parseExcelFile(file);
    case "docx":
      return await parseDocxFile(file);
    case "pptx":
      return await parsePptxFile(file);
    default:
      throw new Error(`Unsupported file format: .${extension}. Please upload TXT, CSV, DOCX, XLSX, or PPTX.`);
  }
}

/**
 * Standard text / CSV parser
 */
function parseTextFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(reader.result as string);
    };
    reader.onerror = () => reject(new Error("Failed to read text file."));
    reader.readAsText(file);
  });
}

/**
 * Excel sheet parser converting sheets into legible structured text
 */
function parseExcelFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        let fullText = "";

        workbook.SheetNames.forEach((sheetName) => {
          fullText += `--- Sheet: ${sheetName} ---\n`;
          const worksheet = workbook.Sheets[sheetName];
          // Get CSV formatted rows from sheet
          const csv = XLSX.utils.sheet_to_csv(worksheet);
          if (csv && csv.trim()) {
            fullText += csv + "\n\n";
          } else {
            fullText += "(Empty sheet)\n\n";
          }
        });

        resolve(fullText.trim());
      } catch (err) {
        reject(new Error("Failed to parse Excel workbook. Ensure the file is not corrupted."));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read Excel file."));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Word DOCX parser using Mammoth
 */
async function parseDocxFile(file: File): Promise<string> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: arrayBuffer });
    return result.value || "";
  } catch (err: any) {
    throw new Error(`Failed to extract text from DOCX: ${err.message || err}`);
  }
}

/**
 * PowerPoint PPTX custom XML parser using JSZip
 */
async function parsePptxFile(file: File): Promise<string> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuffer);
    
    // Slide text files are located inside ppt/slides/slide[X].xml
    const slideFiles = Object.keys(zip.files).filter((fileName) =>
      fileName.startsWith("ppt/slides/slide") && fileName.endsWith(".xml")
    );

    // Sort slides numerically to keep text in order
    slideFiles.sort((a, b) => {
      const numA = parseInt(a.replace(/[^0-9]/g, "")) || 0;
      const numB = parseInt(b.replace(/[^0-9]/g, "")) || 0;
      return numA - numB;
    });

    let pptxText = "";

    for (const slideFile of slideFiles) {
      const slideNum = slideFile.replace(/[^0-9]/g, "");
      pptxText += `--- Slide ${slideNum} ---\n`;
      const xmlText = await zip.files[slideFile].async("text");

      // Extract text content inside <a:t>...</a:t> tags
      const textMatches = xmlText.match(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g);
      if (textMatches) {
        const slideStrings = textMatches.map((tag) => {
          // Remove XML tags to keep raw content
          return tag.replace(/<[^>]+>/g, "").trim();
        });
        pptxText += slideStrings.filter(Boolean).join("\n") + "\n\n";
      } else {
        pptxText += "(No text detected on slide)\n\n";
      }
    }

    return pptxText.trim() || "PowerPoint parsed, but no text content was found.";
  } catch (err: any) {
    throw new Error(`Failed to extract text from PPTX: ${err.message || err}`);
  }
}
