'use client';

import { useState } from 'react';
import Image from 'next/image';
import { X, Upload } from 'lucide-react';

// Simplified add/edit modal for category products. Shows only the customer-facing
// fields and posts to the unified /api/category-products endpoint.
export function CategoryProductForm({
  category,
  product,
  onClose,
  onSaved,
}: {
  category: string;
  product: any | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const editing = Boolean(product);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: product?.name ?? '',
    description: product?.description ?? '',
    hsnCode: product?.hsnCode ?? product?.hsn_code ?? '',
    originalPrice: product?.originalPrice != null ? String(product.originalPrice) : '',
    saleExGst:
      (product?.saleExGst ?? product?.sale_price_ex_gst) != null
        ? String(product?.saleExGst ?? product?.sale_price_ex_gst)
        : '',
    price: product?.price != null ? String(product.price) : '',
    image: product?.image ?? '',
    isActive: product?.isActive ?? product?.is_active ?? true,
  });

  const set = (key: string, value: unknown) => setForm((f) => ({ ...f, [key]: value }));

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => set('image', String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      alert('Model is required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        category,
        name: form.name,
        description: form.description,
        hsn_code: form.hsnCode,
        original_price: form.originalPrice,
        sale_price_ex_gst: form.saleExGst,
        price: form.price,
        image: form.image,
        is_active: form.isActive,
      };
      const url = editing ? `/api/category-products?id=${product.id}` : '/api/category-products';
      const res = await fetch(url, {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        onSaved();
      } else {
        alert(`Failed to save: ${data.error}`);
      }
    } catch (err) {
      console.error('Error saving product:', err);
      alert('Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const label = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2';
  const input =
    'w-full px-3 py-2 border border-gray-300 dark:border-slate-700 dark:bg-slate-800 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent';

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative flex items-center justify-center h-full p-4">
        <div className="bg-white dark:bg-slate-900 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto pointer-events-auto">
          <div className="sticky top-0 bg-white dark:bg-slate-900 border-b dark:border-slate-700 px-6 py-4 flex justify-between items-center">
            <h2 className="text-xl font-bold dark:text-gray-100">{editing ? 'Edit Product' : 'Add New Product'}</h2>
            <button onClick={onClose} className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">
              <X className="w-6 h-6" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* Model */}
            <div>
              <label className={label}>Model *</label>
              <input type="text" value={form.name} onChange={(e) => set('name', e.target.value)} className={input} required />
            </div>

            {/* Description */}
            <div>
              <label className={label}>Description</label>
              <textarea
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
                rows={3}
                className={input}
              />
            </div>

            {/* HSN */}
            <div>
              <label className={label}>HSN Code</label>
              <input type="text" value={form.hsnCode} onChange={(e) => set('hsnCode', e.target.value)} className={input} />
            </div>

            {/* Prices */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={label}>MRP</label>
                <input type="number" step="0.01" value={form.originalPrice} onChange={(e) => set('originalPrice', e.target.value)} className={input} />
              </div>
              <div>
                <label className={label}>Sale to Cust ex GST</label>
                <input type="number" step="0.01" value={form.saleExGst} onChange={(e) => set('saleExGst', e.target.value)} className={input} />
              </div>
              <div>
                <label className={label}>Sale to Cust with GST</label>
                <input type="number" step="0.01" value={form.price} onChange={(e) => set('price', e.target.value)} className={input} />
              </div>
            </div>

            {/* Image */}
            <div>
              <label className={label}>Image (Google Drive URL or upload)</label>
              <input
                type="text"
                value={typeof form.image === 'string' && form.image.startsWith('data:') ? '' : form.image}
                onChange={(e) => set('image', e.target.value)}
                placeholder="https://drive.google.com/file/d/.../view"
                className={input}
              />
              <div className="mt-2 flex items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3 py-2 bg-gray-100 dark:bg-slate-800 rounded-lg cursor-pointer hover:bg-gray-200 dark:hover:bg-slate-700 text-sm">
                  <Upload className="w-4 h-4" />
                  Upload
                  <input type="file" accept="image/*" onChange={handleImageFile} className="hidden" />
                </label>
                {form.image ? (
                  <div className="h-14 w-14 relative bg-gray-100 dark:bg-slate-800 rounded">
                    <Image src={form.image} alt="preview" fill className="object-cover rounded" />
                  </div>
                ) : (
                  <span className="text-xs text-gray-400">No image</span>
                )}
              </div>
            </div>

            {/* Active */}
            <div className="flex items-center gap-2">
              <input
                id="cpf-active"
                type="checkbox"
                checked={Boolean(form.isActive)}
                onChange={(e) => set('isActive', e.target.checked)}
                className="h-4 w-4"
              />
              <label htmlFor="cpf-active" className="text-sm text-gray-700 dark:text-gray-300">
                Active (visible to customers)
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={onClose} className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 dark:text-gray-200">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400">
                {saving ? 'Saving…' : editing ? 'Update Product' : 'Add Product'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
