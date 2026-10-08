import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { Parcel } from '@/types';

export const EXPORT_LIMITS = {
  maxSheets: 20,
  maxRowsPerSheet: 10_000,
  maxPdfSections: 60,
  maxPdfRowsPerSection: 500,
  maxChartPoints: 60,
  workerTimeoutMs: 30_000,
} as const;

const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MIME_PDF = 'application/pdf';

function escapeCSV(v: unknown): string {
  const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function rowsToCSV(rows: Record<string, unknown>[], columns?: string[]): string {
  if (!rows.length) return '';
  const cols = columns ?? Object.keys(rows[0]);
  const head = cols.map(escapeCSV).join(',');
  const body = rows.map((r) => cols.map((c) => escapeCSV(r[c])).join(',')).join('\n');
  return `${head}\n${body}`;
}

export function downloadBlob(content: BlobPart, filename: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadCSV(rows: Record<string, unknown>[], filename: string) {
  const name = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  downloadBlob(`﻿${rowsToCSV(rows)}`, name, 'text/csv;charset=utf-8');
}

export function parcelsToGeoJSON(parcels: Parcel[]) {
  return {
    type: 'FeatureCollection',
    features: parcels
      .filter((p) => p.geometry)
      .map((p) => ({
        type: 'Feature',
        properties: {
          id: p.id,
          name: p.name,
          crop_id: p.crop_id,
          area_ha: p.area_ha,
          soil_type: p.soil_type,
          irrigation_method: p.irrigation_method,
          planting_date: p.planting_date || '',
        },
        geometry: p.geometry,
      })),
  };
}

export function downloadGeoJSON(parcels: Parcel[], filename: string) {
  const name = filename.endsWith('.geojson') ? filename : `${filename}.geojson`;
  downloadBlob(JSON.stringify(parcelsToGeoJSON(parcels), null, 2), name, 'application/geo+json');
}

export type ReportWorkerRequest =
  | { kind: 'pdf'; title: string; subtitle: string; sections: PDFSection[] }
  | { kind: 'xlsx'; sheets: SheetDef[] };

export type ReportWorkerResponse = { ok: true; blob: Blob } | { ok: false; error: string };

function reportInWorker(req: ReportWorkerRequest): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (typeof Worker === 'undefined') {
      reject(new Error('Web Worker no soportado'));
      return;
    }
    let worker: Worker;
    try {
      worker = new Worker(new URL('./report.worker.ts', import.meta.url), { type: 'module' });
    } catch (e) {
      reject(e instanceof Error ? e : new Error(String(e)));
      return;
    }
    const fail = (err: Error) => {
      clearTimeout(timer);
      worker.terminate();
      reject(err);
    };
    const timer = setTimeout(
      () => fail(new Error(`worker timeout (${EXPORT_LIMITS.workerTimeoutMs} ms)`)),
      EXPORT_LIMITS.workerTimeoutMs
    );
    worker.onmessage = (ev: MessageEvent<ReportWorkerResponse>) => {
      clearTimeout(timer);
      worker.terminate();
      const data = ev.data;
      if (data && data.ok) resolve(data.blob);
      else reject(new Error(data && !data.ok ? data.error : 'respuesta inválida del worker'));
    };
    worker.onerror = (ev) => fail(new Error(ev.message || 'error en el worker de reportes'));
    try {
      worker.postMessage(req);
    } catch (e) {
      fail(new Error(e instanceof Error ? e.message : 'payload no clonable'));
    }
  });
}

async function generateBlob(
  req: ReportWorkerRequest,
  fallback: () => Blob | null
): Promise<Blob | null> {
  try {
    return await reportInWorker(req);
  } catch {
    return fallback();
  }
}

// ---------------------------------------------------------------------------
// Excel (.xlsx) — una hoja por sección, con anchos de columna ajustados
// ---------------------------------------------------------------------------

export interface SheetDef {
  name: string;
  rows: Record<string, unknown>[];
}

export function buildXLSXBlob(sheets: SheetDef[]): Blob | null {
  const wb = XLSX.utils.book_new();
  for (const s of sheets.slice(0, EXPORT_LIMITS.maxSheets)) {
    const raw = s.rows;
    if (!raw.length) continue;
    const truncated = raw.length > EXPORT_LIMITS.maxRowsPerSheet;
    const cols = Object.keys(raw[0]);
    const rows = truncated
      ? [
          ...raw.slice(0, EXPORT_LIMITS.maxRowsPerSheet),
          {
            [cols[0]]: `…${raw.length - EXPORT_LIMITS.maxRowsPerSheet} filas omitidas (límite ${EXPORT_LIMITS.maxRowsPerSheet})`,
          } as Record<string, unknown>,
        ]
      : raw;
    const ws = XLSX.utils.json_to_sheet(rows, { header: cols });
    ws['!cols'] = cols.map((c) => ({
      wch: Math.min(
        48,
        Math.max(
          c.length + 3,
          11,
          ...raw.slice(0, EXPORT_LIMITS.maxRowsPerSheet).map((r) => String(r[c] ?? '').length + 2)
        )
      ),
    }));
    const safeName =
      s.name.replace(/[\\/?*[\]]/g, '').slice(0, 31) || `Hoja${wb.SheetNames.length + 1}`;
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  }
  if (sheets.length > EXPORT_LIMITS.maxSheets) {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ['Nota', `${sheets.length - EXPORT_LIMITS.maxSheets} hojas omitidas (límite ${EXPORT_LIMITS.maxSheets})`],
      ]),
      'Nota'
    );
  }
  if (!wb.SheetNames.length) return null;
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], { type: MIME_XLSX });
}

export async function downloadXLSX(sheets: SheetDef[], filename: string): Promise<void> {
  const blob = await generateBlob({ kind: 'xlsx', sheets }, () => buildXLSXBlob(sheets));
  if (!blob) return;
  downloadBlob(
    blob,
    filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`,
    MIME_XLSX
  );
}

// ---------------------------------------------------------------------------
// PDF visual — encabezado de marca, secciones con tabla rayada y gráficas de
// barras (con soporte de valores negativos p. ej. SPI), pie con paginación.
// ---------------------------------------------------------------------------

export interface PDFChart {
  title: string;
  labels: string[];
  values: number[];
  unit?: string;
  color?: [number, number, number];
  kind?: 'bar' | 'line';
}

export interface PDFSection {
  heading: string;
  rows?: [string, string][];
  chart?: PDFChart;
  /** Explicación en lenguaje sencillo (caja "Qué significa esto"). */
  plain?: string;
}

const GREEN: [number, number, number] = [16, 185, 129];
const DARK_GREEN: [number, number, number] = [4, 88, 66];
const RED: [number, number, number] = [239, 68, 68];
const BRAND = 'AgriPlatform';

function niceCeil(v: number): number {
  if (!isFinite(v) || v <= 0) return 1;
  const exp = Math.floor(Math.log10(v));
  const base = Math.pow(10, exp);
  const m = v / base;
  const nice = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10;
  return nice * base;
}

function fmtNum(v: number): string {
  if (Math.abs(v) >= 1000) return String(Math.round(v));
  if (Math.abs(v) >= 100) return String(Math.round(v * 10) / 10);
  return String(Number(v.toFixed(2)));
}

function drawBarChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  chart: PDFChart
) {
  const { labels, values } = chart;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...DARK_GREEN);
  doc.text(chart.title, x, y);
  if (chart.unit) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(130, 140, 135);
    doc.text(chart.unit, x + w, y, { align: 'right' });
  }

  const valZone = 5;
  const labelZone = 6;
  const plotTop = y + 4 + valZone;
  const plotH = h - 4 - valZone - labelZone;
  const axisX = x + 21;
  const plotW = w - 21;

  const rawMax = Math.max(0, ...values);
  const rawMin = Math.min(0, ...values);
  const vmax = rawMax > 0 ? niceCeil(rawMax) : 1;
  const vmin = rawMin < 0 ? -niceCeil(-rawMin) : 0;
  const range = vmax - vmin || 1;
  const yOf = (v: number) => plotTop + ((vmax - v) / range) * plotH;
  const zeroY = yOf(0);

  // rejilla + escala
  doc.setDrawColor(229, 234, 232);
  doc.setLineWidth(0.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.3);
  for (let i = 0; i <= 4; i++) {
    const v = vmin + (range * i) / 4;
    const yy = yOf(v);
    doc.line(axisX, yy, axisX + plotW, yy);
    doc.setTextColor(145, 155, 150);
    doc.text(fmtNum(v), axisX - 2, yy + 1.5, { align: 'right' });
  }

  // eje base (cero)
  doc.setDrawColor(150, 160, 155);
  doc.setLineWidth(0.4);
  doc.line(axisX, zeroY, axisX + plotW, zeroY);

  // barras o línea
  const n = values.length;
  const slot = plotW / Math.max(n, 1);
  const bw = Math.min(slot * 0.6, 16);
  if (chart.kind === 'line') {
    const pts = values.map(
      (v, i): [number, number] => [axisX + slot * i + slot / 2, yOf(v)]
    );
    const c = chart.color ?? GREEN;
    doc.setDrawColor(c[0], c[1], c[2]);
    doc.setLineWidth(0.7);
    for (let i = 1; i < pts.length; i++) {
      doc.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
    }
    doc.setFillColor(c[0], c[1], c[2]);
    for (const [px, py] of pts) {
      doc.circle(px, py, 1.2, 'F');
    }
    if (values.length <= 14) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.3);
      doc.setTextColor(75, 85, 80);
      values.forEach((v, i) => doc.text(fmtNum(v), pts[i][0], pts[i][1] - 3, { align: 'center' }));
    }
  } else {
    values.forEach((v, i) => {
      const cx = axisX + slot * i + slot / 2;
      const yv = yOf(v);
      const barTop = Math.min(yv, zeroY);
      const barH = Math.abs(zeroY - yv);
      const c = v < 0 ? RED : chart.color ?? GREEN;
      doc.setFillColor(c[0], c[1], c[2]);
      doc.rect(cx - bw / 2, barTop, bw, Math.max(barH, 0.5), 'F');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.3);
      doc.setTextColor(75, 85, 80);
      const vy = v >= 0 ? barTop - 1.3 : barTop + barH + 3.4;
      doc.text(fmtNum(v), cx, vy, { align: 'center' });
    });
  }

  // etiquetas eje x (omitimos alterno si no caben)
  const maxLabels = Math.max(3, Math.floor(plotW / 7.5));
  const skip = n > maxLabels ? Math.ceil(n / maxLabels) : 1;
  labels.forEach((lb, i) => {
    if (i % skip !== 0) return;
    const cx = axisX + slot * i + slot / 2;
    doc.setFontSize(6);
    doc.setTextColor(95, 105, 100);
    doc.text(String(lb).slice(0, 12), cx, plotTop + plotH + 4.2, { align: 'center' });
  });

  doc.setTextColor(0, 0, 0);
}

function limitPdfSections(sections: PDFSection[]): PDFSection[] {
  const max = EXPORT_LIMITS.maxPdfSections;
  const out = sections.slice(0, max).map((s) => {
    let sec = s;
    if (s.rows && s.rows.length > EXPORT_LIMITS.maxPdfRowsPerSection) {
      sec = { ...sec, rows: s.rows.slice(0, EXPORT_LIMITS.maxPdfRowsPerSection) };
    }
    if (s.chart && s.chart.values.length > EXPORT_LIMITS.maxChartPoints) {
      sec = {
        ...sec,
        chart: {
          ...s.chart,
          labels: s.chart.labels.slice(0, EXPORT_LIMITS.maxChartPoints),
          values: s.chart.values.slice(0, EXPORT_LIMITS.maxChartPoints),
        },
      };
    }
    return sec;
  });
  if (sections.length > max) {
    out.push({
      heading: `${max + 1}. Secciones omitidas`,
      rows: [
        ['Nota', `${sections.length - max} secciones omitidas (límite ${max})`],
      ],
    });
  }
  return out;
}

export function buildPDFBlob(
  title: string,
  subtitle: string,
  sections: PDFSection[]
): Blob {
  const limited = limitPdfSections(sections);
  const doc = new jsPDF();
  let y = 0;

  const chrome = () => {
    doc.setFillColor(...GREEN);
    doc.rect(0, 0, 210, 15, 'F');
    doc.setFillColor(...DARK_GREEN);
    doc.rect(0, 15, 210, 1.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(255, 255, 255);
    doc.text(BRAND, 14, 10.2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('servicios agrícolas inteligentes', 34, 10.2);
    doc.text(subtitle, 196, 10.2, { align: 'right' });
    doc.setTextColor(0, 0, 0);
  };

  const ensure = (need: number) => {
    if (y + need > 284) {
      doc.addPage();
      chrome();
      y = 24;
    }
  };

  chrome();

  // portada: título grande
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...DARK_GREEN);
  const titleLines = doc.splitTextToSize(title, 182) as string[];
  doc.text(titleLines, 14, 28);
  y = 28 + titleLines.length * 7 + 2;
  doc.setDrawColor(...GREEN);
  doc.setLineWidth(0.8);
  doc.line(14, y, 70, y);
  y += 8;
  doc.setTextColor(60, 70, 65);

  for (const s of limited) {
    // encabezado de sección con marcador de color
    ensure(16);
    doc.setFillColor(...GREEN);
    doc.rect(14, y - 4, 3.4, 5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...DARK_GREEN);
    doc.text(s.heading, 20.5, y);
    y += 6;

    if (s.chart) {
      const chartH = 50;
      ensure(chartH + 8);
      drawBarChart(doc, 16, y + 2, 178, chartH, s.chart);
      y += chartH + 8;
    }

    if (s.rows?.length) {
      let i = 0;
      for (const [k, v] of s.rows) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        const valLines = doc.splitTextToSize(String(v), 112) as string[];
        const keyLines = doc.splitTextToSize(String(k), 54) as string[];
        const rowH = Math.max(valLines.length, keyLines.length) * 4.6 + 3.4;
        ensure(rowH);
        if (i % 2 === 1) {
          doc.setFillColor(240, 245, 243);
          doc.rect(14, y - 3.4, 182, rowH, 'F');
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.6);
        doc.setTextColor(80, 95, 88);
        doc.text(keyLines, 17, y);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(30, 40, 35);
        doc.text(valLines, 74, y);
        y += rowH;
        i += 1;
      }
    }
    if (s.plain) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.6);
      const plainLines = doc.splitTextToSize(s.plain, 170) as string[];
      const boxH = plainLines.length * 4.4 + 13;
      ensure(boxH + 2);
      doc.setFillColor(236, 253, 245);
      doc.setDrawColor(16, 185, 129);
      doc.setLineWidth(0.4);
      doc.roundedRect(14, y, 182, boxH, 3, 3, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(4, 88, 66);
      doc.text('QUE SIGNIFICA ESTO', 18, y + 6.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.6);
      doc.setTextColor(35, 60, 50);
      doc.text(plainLines, 18, y + 12);
      doc.setTextColor(0, 0, 0);
      y += boxH + 4;
    } else {
      y += 5;
    }
  }

  // pie de página con paginación
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(150, 158, 153);
    doc.text(`${BRAND} · informe generado el ${new Date().toLocaleDateString('es')}`, 14, 292);
    doc.text(`${p} / ${pages}`, 196, 292, { align: 'right' });
  }

  return doc.output('blob');
}

export async function downloadPDFReport(
  title: string,
  subtitle: string,
  sections: PDFSection[],
  filename: string
): Promise<void> {
  const blob = await generateBlob(
    { kind: 'pdf', title, subtitle, sections },
    () => buildPDFBlob(title, subtitle, sections)
  );
  if (!blob) return;
  downloadBlob(blob, filename.endsWith('.pdf') ? filename : `${filename}.pdf`, MIME_PDF);
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}
