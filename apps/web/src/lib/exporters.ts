import { jsPDF } from 'jspdf';
import { Parcel } from '@/types';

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
  downloadBlob(`\ufeff${rowsToCSV(rows)}`, name, 'text/csv;charset=utf-8');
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

export interface PDFSection {
  heading: string;
  rows: [string, string][];
}

export function downloadPDFReport(
  title: string,
  subtitle: string,
  sections: PDFSection[],
  filename: string
) {
  const doc = new jsPDF();
  let y = 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(title, 14, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(subtitle, 14, y);
  y += 5;
  doc.setDrawColor(16, 185, 129);
  doc.line(14, y, 196, y);
  y += 8;
  for (const s of sections) {
    if (y > 270) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(s.heading, 14, y);
    y += 7;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    for (const [k, v] of s.rows) {
      if (y > 285) {
        doc.addPage();
        y = 18;
      }
      const wrapped = doc.splitTextToSize(`${k}: ${v}`, 180) as string[];
      for (const w of wrapped) {
        doc.text(w, 14, y);
        y += 5.5;
      }
    }
    y += 4;
  }
  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}
