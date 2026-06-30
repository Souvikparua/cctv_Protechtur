'use client';

import { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Table2, X } from 'lucide-react';

type ImportDataset = {
  file_name: string | null;
  uploaded_by: string | null;
  total_rows: number;
  created_at: string | null;
  columns: string[];
  rows: Record<string, unknown>[];
};

type ImportSummary = {
  total: number;
  created: number;
  duplicates_found: number;
  updated: number;
  skipped: number;
  errors: number;
  images_imported?: number;
  imported_at?: string;
  error_details: string[];
};

type CategoryExcelUploadProps = {
  category: string;
  label?: string;
  onUploaded: () => void | Promise<void>;
};

export default function CategoryExcelUpload({ category, label = 'Upload Excel', onUploaded }: CategoryExcelUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading]   = useState(false);
  const [summary, setSummary]       = useState<ImportSummary | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const [dataset, setDataset]       = useState<ImportDataset | null>(null);
  const [showDataset, setShowDataset] = useState(false);
  const [loadingDataset, setLoadingDataset] = useState(false);

  const newSampleUrl = `/api/admin/category-bulk-upload?category=${encodeURIComponent(category)}&format=new`;

  const fetchDataset = async () => {
    setLoadingDataset(true);
    try {
      const res = await fetch(`/api/admin/category-bulk-upload?category=${encodeURIComponent(category)}&dataset=1`, { cache: 'no-store' });
      const data = await res.json();
      if (data.success) setDataset(data.latest);
    } catch (error) {
      console.error('Error loading imported dataset:', error);
    } finally {
      setLoadingDataset(false);
    }
  };

  const openDataset = async () => {
    setShowDataset(true);
    await fetchDataset();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', category);
    formData.append('uploadedBy', (typeof window !== 'undefined' && localStorage.getItem('userName')) || 'admin');

    setUploading(true);
    setSummary(null);
    try {
      const response = await fetch('/api/admin/category-bulk-upload', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        const rowErrors = Array.isArray(data.errors) && data.errors.length > 0
          ? `\n\n${data.errors.slice(0, 10).join('\n')}`
          : '';
        alert(`Excel upload failed: ${data.error || 'Unknown error'}${rowErrors}`);
        return;
      }

      await onUploaded();
      fetchDataset();

      if (data.summary) {
        setSummary(data.summary);
        setShowSummary(true);
      } else {
        // Legacy response without summary object
        alert(`Uploaded ${data.inserted ?? 0} product(s) successfully.`);
      }
    } catch (error) {
      console.error('Error uploading Excel file:', error);
      alert('Excel upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      {/* Sample download */}
      <a
        href={newSampleUrl}
        className="bg-indigo-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-indigo-700 text-sm"
        title="Master pricing sheet: PIC, Model, HSN code, Description, MOP, …, Sale to Cust with GST, MRP, AVAILABLE STOCK, IMAGE"
      >
        <Download className="w-4 h-4" />
        Download Sample
      </a>

      {/* View the entire uploaded Excel */}
      <button
        type="button"
        onClick={openDataset}
        className="bg-slate-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-slate-800 text-sm"
      >
        <Table2 className="w-4 h-4" />
        View Uploaded Excel
      </button>

      {/* Upload button */}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="bg-green-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-green-700 disabled:bg-gray-400 text-sm"
      >
        <FileSpreadsheet className="w-4 h-4" />
        {uploading ? 'Uploading...' : label}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Import Summary Modal */}
      {showSummary && summary && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900">Import Summary</h3>
              <button type="button" aria-label="Close" onClick={() => setShowSummary(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="bg-blue-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-blue-700">{summary.total}</p>
                <p className="text-xs text-blue-600 mt-1">Total Rows</p>
              </div>
              <div className="bg-green-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-green-700">{summary.created}</p>
                <p className="text-xs text-green-600 mt-1">New Created</p>
              </div>
              <div className="bg-yellow-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-yellow-700">{summary.duplicates_found}</p>
                <p className="text-xs text-yellow-600 mt-1">Duplicates Found</p>
              </div>
              <div className="bg-purple-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-purple-700">{summary.updated}</p>
                <p className="text-xs text-purple-600 mt-1">Updated</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-gray-700">{summary.skipped}</p>
                <p className="text-xs text-gray-600 mt-1">Skipped</p>
              </div>
              <div className={`rounded-lg p-3 text-center ${summary.errors > 0 ? 'bg-red-50' : 'bg-gray-50'}`}>
                <p className={`text-2xl font-bold ${summary.errors > 0 ? 'text-red-700' : 'text-gray-700'}`}>{summary.errors}</p>
                <p className={`text-xs mt-1 ${summary.errors > 0 ? 'text-red-600' : 'text-gray-600'}`}>Failed Rows</p>
              </div>
              <div className="bg-indigo-50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-indigo-700">{summary.images_imported ?? 0}</p>
                <p className="text-xs text-indigo-600 mt-1">Images Imported</p>
              </div>
            </div>

            {summary.imported_at && (
              <p className="text-xs text-gray-500 mb-4 text-center">
                Import Date &amp; Time: {new Date(summary.imported_at).toLocaleString()}
              </p>
            )}

            {summary.error_details.length > 0 && (
              <div className="bg-red-50 rounded-lg p-3 mb-4 max-h-36 overflow-y-auto">
                <p className="text-xs font-semibold text-red-700 mb-2">Error Details:</p>
                {summary.error_details.map((err, i) => (
                  <p key={i} className="text-xs text-red-600 mb-1">{err}</p>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowSummary(false)}
              className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 text-sm font-medium"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Uploaded Excel Dataset Modal — all columns with actual data */}
      {showDataset && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between p-4 border-b">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Uploaded Excel Data</h3>
                {dataset && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    {dataset.file_name || 'Latest import'} • {dataset.total_rows} rows • {dataset.columns?.length || 0} columns
                    {dataset.created_at ? ` • ${new Date(dataset.created_at).toLocaleString()}` : ''}
                  </p>
                )}
              </div>
              <button type="button" aria-label="Close" onClick={() => setShowDataset(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-2">
              {loadingDataset ? (
                <p className="text-sm text-gray-500 p-6 text-center">Loading…</p>
              ) : !dataset || !dataset.rows?.length ? (
                <p className="text-sm text-gray-500 p-6 text-center">
                  No imported data yet. Upload an Excel file to view the full dataset here.
                </p>
              ) : (
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-slate-100 sticky top-0">
                    <tr>
                      <th className="px-2 py-2 text-left font-bold uppercase border-b text-slate-600">#</th>
                      {dataset.columns.map((col) => (
                        <th key={col} className="px-2 py-2 text-left font-bold uppercase whitespace-nowrap border-b text-slate-600">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {dataset.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 border-b">
                        <td className="px-2 py-1.5 text-slate-400">{idx + 1}</td>
                        {dataset.columns.map((col) => (
                          <td key={col} className="px-2 py-1.5 whitespace-nowrap text-slate-700">
                            {row[col] === null || row[col] === undefined || row[col] === '' ? '—' : String(row[col])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="p-3 border-t">
              <button
                type="button"
                onClick={() => setShowDataset(false)}
                className="w-full bg-slate-700 text-white py-2 rounded-lg hover:bg-slate-800 text-sm font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
