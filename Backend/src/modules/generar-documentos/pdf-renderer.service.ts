import fs from 'fs';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import puppeteer, { Browser } from 'puppeteer-core';

/**
 * Reemplaza el pipeline DOCX (docxtemplater/PizZip) + LibreOffice headless por
 * HTML/CSS + Chromium headless (vía Puppeteer). Usa `puppeteer-core` (sin Chromium
 * empaquetado) apuntando al Chrome/Edge ya instalado en el sistema — evita depender de
 * un binario instalado aparte (LibreOffice) y evita la descarga de ~300MB de Chromium
 * que requeriría `puppeteer` completo.
 *
 * El navegador se lanza una sola vez (OnModuleInit) y se reutiliza entre requests —
 * lanzar el navegador por cada PDF tomaría ~1-2s extra por petición.
 */

const CANDIDATOS_WINDOWS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];

function resolverExecutablePath(): string {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) return process.env.PUPPETEER_EXECUTABLE_PATH;
  if (process.platform === 'win32') {
    const encontrado = CANDIDATOS_WINDOWS.find((p) => fs.existsSync(p));
    if (encontrado) return encontrado;
  }
  if (process.platform === 'linux') {
    const candidatosLinux = ['/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium'];
    const encontrado = candidatosLinux.find((p) => fs.existsSync(p));
    if (encontrado) return encontrado;
  }
  throw new Error(
    'No se encontró Chrome/Edge instalado. Define PUPPETEER_EXECUTABLE_PATH con la ruta del navegador, ' +
      'o instala Google Chrome / Microsoft Edge en el servidor.',
  );
}

@Injectable()
export class PdfRendererService implements OnModuleInit, OnModuleDestroy {
  private browser: Browser | null = null;

  async onModuleInit() {
    this.browser = await puppeteer.launch({
      headless: true,
      executablePath: resolverExecutablePath(),
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
  }

  async onModuleDestroy() {
    await this.browser?.close();
  }

  async renderHtmlToPdf(html: string): Promise<Buffer> {
    if (!this.browser) throw new Error('PdfRendererService: el navegador no se ha inicializado');
    const page = await this.browser.newPage();
    try {
      // Sin waitUntil: 'networkidle0' — el HTML no hace requests externos (el logo va
      // embebido como base64), 'load' es suficiente y es el único valor válido aquí.
      await page.setContent(html, { waitUntil: 'load' });
      const pdf = await page.pdf({
        format: 'letter',
        printBackground: true,
        margin: { top: '15mm', bottom: '15mm', left: '15mm', right: '15mm' },
      });
      return Buffer.from(pdf);
    } finally {
      await page.close();
    }
  }
}
