import * as XLSX from 'xlsx';

// Normalize a header cell for tolerant matching: trim, lowercase, turn _/- into
// spaces, collapse all whitespace (incl. embedded newlines) to single spaces.
export function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[_\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Real-world price sheets often have a title/banner or blank rows above the
// header row, or put the data on a secondary sheet. This scans every sheet's
// first ~25 rows for the row that satisfies `isHeaderRow`, then returns the data
// parsed with THAT row as the header. Returns null if no sheet matches.
export function findRowsByHeader(
  workbook: XLSX.WorkBook,
  isHeaderRow: (normalizedCells: string[]) => boolean,
): Record<string, unknown>[] | null {
  for (const sheetName of workbook.SheetNames) {
    const ws = workbook.Sheets[sheetName];
    if (!ws) continue;
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    const maxScan = Math.min(aoa.length, 25);
    for (let i = 0; i < maxScan; i++) {
      const cells = (aoa[i] || []).map((c) => normalizeHeader(c));
      if (isHeaderRow(cells)) {
        // `range: i` tells xlsx to use row i (0-indexed) as the header row.
        return XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { range: i, defval: '' });
      }
    }
  }
  return null;
}

// Header-row predicates ──────────────────────────────────────────────────────

export function hasPicColumn(cells: string[]): boolean {
  return cells.some(
    (h) => h === 'pic' || h.startsWith('pic ') || h.startsWith('pic(') || h.includes('product inventory code'),
  );
}

export function hasDealerGstColumns(cells: string[]): boolean {
  return cells.some((h) => h.includes('sale to dealer') || h.includes('pur from dealer'));
}

export function hasCustomerGstColumns(cells: string[]): boolean {
  return cells.some((h) => h.includes('sale to cust') || h === 'mrp' || h.includes('sale to customer'));
}

// Convert a public Google-Drive share link into a direct-view URL so <img>/next
// Image can render it. Leaves already-direct or non-Drive URLs untouched.
export function convertGoogleDriveUrl(url: string): string {
  if (!url) return url;
  const trimmed = url.trim();
  if (trimmed.includes('drive.google.com/uc')) return trimmed;
  const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([^/?#&]+)/);
  if (fileMatch) return `https://drive.google.com/uc?export=view&id=${fileMatch[1]}`;
  const idMatch = trimmed.match(/[?&]id=([^&]+)/);
  if (idMatch) return `https://drive.google.com/uc?export=view&id=${idMatch[1]}`;
  return trimmed;
}
