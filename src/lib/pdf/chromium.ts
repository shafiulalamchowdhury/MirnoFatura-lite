import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

function detectSystemChromiumPath(): string | null {
  const envPath = process.env.INVOICING_CHROMIUM_PATH;
  if (envPath && fs.existsSync(/*turbopackIgnore: true*/ envPath)) {
    return envPath;
  }

  const candidates: string[] = [];

  if (process.platform === "darwin") {
    candidates.push(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
      "/Applications/Chromium.app/Contents/MacOS/Chromium"
    );
  } else if (process.platform === "win32") {
    const programFiles = process.env.PROGRAMFILES ?? "C:\\Program Files";
    const programFilesX86 =
      process.env["PROGRAMFILES(X86)"] ?? "C:\\Program Files (x86)";
    const localAppData = process.env.LOCALAPPDATA ?? "";

    candidates.push(
      path.join(programFiles, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(
        programFilesX86,
        "Google",
        "Chrome",
        "Application",
        "chrome.exe"
      ),
      path.join(localAppData, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(
        programFiles,
        "Microsoft",
        "Edge",
        "Application",
        "msedge.exe"
      ),
      path.join(
        programFilesX86,
        "Microsoft",
        "Edge",
        "Application",
        "msedge.exe"
      ),
      path.join(
        programFiles,
        "BraveSoftware",
        "Brave-Browser",
        "Application",
        "brave.exe"
      )
    );
  } else {
    candidates.push(
      "/usr/bin/google-chrome",
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser",
      "/usr/bin/microsoft-edge"
    );
  }

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(/*turbopackIgnore: true*/ candidate)) {
      return candidate;
    }
  }

  return null;
}

export async function htmlToPdfBuffer(html: string): Promise<Buffer> {
  const executablePath = detectSystemChromiumPath();

  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      ...(executablePath ? { executablePath } : {}),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not launch Chromium for PDF export. Install Google Chrome / Microsoft Edge, set INVOICING_CHROMIUM_PATH, or run "npx playwright-core install chromium". (${detail})`
    );
  }

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    const pdfUint8 = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
    });
    return Buffer.from(pdfUint8);
  } finally {
    await browser.close();
  }
}
