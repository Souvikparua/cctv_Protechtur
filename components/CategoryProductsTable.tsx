'use client';

import Image from 'next/image';
import { Edit2, Trash2 } from 'lucide-react';

// Shared admin products table for every category page. Shows only the fields the
// master Excel import populates / the customer sees:
//   Image, Model, Description, HSN Code, Sale to Cust ex GST, Sale to Cust with GST
// (plus Status + Edit/Delete actions for management).
export function CategoryProductsTable({
  products,
  onEdit,
  onDelete,
}: {
  products: any[];
  onEdit: (product: any) => void;
  onDelete: (id: number) => void;
}) {
  const money = (v: unknown) => {
    const n = typeof v === 'number' ? v : parseFloat(String(v));
    return Number.isFinite(n) ? `RS ${n.toLocaleString('en-IN')}` : '—';
  };

  const th = 'px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase';
  const td = 'px-6 py-4 text-sm text-gray-900 dark:text-gray-100';

  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg shadow overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200 dark:divide-slate-700">
        <thead className="bg-gray-50 dark:bg-slate-800">
          <tr>
            <th className={th}>Image</th>
            <th className={th}>Model</th>
            <th className={th}>Description</th>
            <th className={th}>HSN Code</th>
            <th className={th}>Sale to Cust ex GST</th>
            <th className={th}>Sale to Cust with GST</th>
            <th className={th}>Status</th>
            <th className={th}>Actions</th>
          </tr>
        </thead>
        <tbody className="bg-white dark:bg-slate-900 divide-y divide-gray-200 dark:divide-slate-700">
          {products.length === 0 ? (
            <tr>
              <td colSpan={8} className="px-6 py-10 text-center text-sm text-gray-500 dark:text-gray-400">
                No products yet. Upload an Excel file to add products.
              </td>
            </tr>
          ) : (
            products.map((product) => {
              const exGst = product.saleExGst ?? product.sale_price_ex_gst;
              const hsn = product.hsnCode ?? product.hsn_code ?? '';
              return (
                <tr key={product.id}>
                  <td className="px-6 py-4">
                    <div className="h-16 w-16 relative bg-gray-100 dark:bg-slate-800 rounded flex items-center justify-center">
                      {product.image ? (
                        <Image src={product.image} alt={product.name} fill className="object-cover rounded" />
                      ) : (
                        <span className="text-gray-400 dark:text-gray-500 text-xs">No Image</span>
                      )}
                    </div>
                  </td>
                  <td className={`${td} font-medium`}>{product.name || '—'}</td>
                  <td className={`${td} max-w-md`}>
                    <span className="line-clamp-2">{product.description || '—'}</span>
                  </td>
                  <td className={td}>{hsn || '—'}</td>
                  <td className={td}>{exGst != null && exGst !== '' ? money(exGst) : '—'}</td>
                  <td className={`${td} font-semibold`}>{money(product.price)}</td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-2 py-1 text-xs rounded-full ${
                        product.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {product.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm">
                    <div className="flex gap-2">
                      <button onClick={() => onEdit(product)} className="text-blue-600 hover:text-blue-800" title="Edit">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => onDelete(product.id)} className="text-red-600 hover:text-red-800" title="Delete">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
