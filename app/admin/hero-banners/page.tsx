'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Edit3, Eye, EyeOff, ExternalLink, ImagePlus, Loader2, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type HeroBanner = {
  id: number;
  title: string;
  image_url: string;
  link_url: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type BannerForm = {
  title: string;
  image_url: string;
  link_url: string;
  display_order: string;
  is_active: boolean;
};

const initialForm: BannerForm = {
  title: '',
  image_url: '',
  link_url: '',
  display_order: '0',
  is_active: true,
};

export default function AdminHeroBannersPage() {
  const [banners, setBanners] = useState<HeroBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<BannerForm>(initialForm);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isEditing = useMemo(() => editingId !== null, [editingId]);

  const fetchBanners = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/admin/hero-banners', { cache: 'no-store' });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data?.error || 'Failed to fetch banners');
      }

      setBanners(Array.isArray(data.banners) ? data.banners : []);
    } catch (error) {
      console.error('Admin hero banners load failed:', error);
      alert('Failed to load banners.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBanners();
  }, []);

  const resetForm = () => {
    setForm(initialForm);
    setEditingId(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please choose an image file.');
      return;
    }

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'banners');

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();

      if (!response.ok || !data.success || !data.url) {
        throw new Error(data?.error || 'Upload failed');
      }

      setForm((prev) => ({ ...prev, image_url: data.url }));
    } catch (error) {
      console.error('Banner image upload failed:', error);
      alert(error instanceof Error ? error.message : 'Failed to upload image.');
    } finally {
      setUploading(false);
    }
  };

  const validateForm = () => {
    if (!form.image_url.trim()) {
      alert('Please upload a banner image first.');
      return false;
    }
    if (!form.link_url.trim()) {
      alert('Please add the link the banner should point to.');
      return false;
    }
    return true;
  };

  const startEditing = (banner: HeroBanner) => {
    setEditingId(banner.id);
    setForm({
      title: banner.title,
      image_url: banner.image_url,
      link_url: banner.link_url,
      display_order: String(banner.display_order ?? 0),
      is_active: banner.is_active,
    });
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    const payload = {
      title: form.title.trim(),
      image_url: form.image_url.trim(),
      link_url: form.link_url.trim(),
      display_order: Number(form.display_order) || 0,
      is_active: form.is_active,
    };

    try {
      setSaving(true);
      const response = await fetch('/api/admin/hero-banners', {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isEditing ? { ...payload, id: editingId } : payload),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data?.error || 'Failed to save banner');
      }

      alert(isEditing ? 'Banner updated successfully.' : 'Banner added successfully.');
      resetForm();
      await fetchBanners();
    } catch (error) {
      console.error('Save banner failed:', error);
      alert(error instanceof Error ? error.message : 'Failed to save banner.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (banner: HeroBanner) => {
    try {
      setTogglingId(banner.id);
      const response = await fetch('/api/admin/hero-banners', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: banner.id, is_active: !banner.is_active }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data?.error || 'Failed to update status');
      }
      await fetchBanners();
    } catch (error) {
      console.error('Toggle banner failed:', error);
      alert(error instanceof Error ? error.message : 'Failed to update status.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (banner: HeroBanner) => {
    if (!confirm('Delete this banner? This cannot be undone.')) return;

    try {
      setDeletingId(banner.id);
      const response = await fetch(`/api/admin/hero-banners?id=${banner.id}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data?.error || 'Failed to delete banner');
      }
      if (editingId === banner.id) resetForm();
      await fetchBanners();
    } catch (error) {
      console.error('Delete banner failed:', error);
      alert(error instanceof Error ? error.message : 'Failed to delete banner.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 dark:text-white">Hero Banners</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Upload promotional banners for the homepage hero carousel. Each banner is fully clickable and
          sends visitors to the link you attach. The carousel is hidden when no active banners exist.
        </p>
      </div>

      {/* Form */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
            {isEditing ? 'Edit Banner' : 'Add New Banner'}
          </h2>
          {isEditing && (
            <button
              onClick={resetForm}
              className="text-sm text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 flex items-center gap-1"
            >
              <X className="w-4 h-4" /> Cancel edit
            </button>
          )}
        </div>

        {/* Image upload */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">
            Banner image <span className="text-red-500">*</span>
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            className="hidden"
          />

          {form.image_url ? (
            <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={form.image_url} alt="Banner preview" className="w-full max-h-72 object-contain" />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="absolute top-2 right-2 bg-white/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 text-xs font-semibold px-3 py-1.5 rounded-lg shadow hover:bg-white dark:hover:bg-slate-800 disabled:opacity-60"
              >
                {uploading ? 'Uploading…' : 'Replace'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="w-full flex flex-col items-center justify-center gap-2 py-10 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 hover:border-purple-400 hover:text-purple-600 transition-colors disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <ImagePlus className="w-6 h-6" />
              )}
              <span className="text-sm font-semibold">
                {uploading ? 'Uploading…' : 'Click to upload a banner image'}
              </span>
              <span className="text-xs">Wide landscape image recommended (e.g. 1600 × 600px)</span>
            </button>
          )}
        </div>

        {/* Link */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">
            Link / product page URL <span className="text-red-500">*</span>
          </label>
          <Input
            value={form.link_url}
            onChange={(e) => setForm((prev) => ({ ...prev, link_url: e.target.value }))}
            placeholder="/products/your-product  or  https://example.com/page"
          />
          <p className="text-xs text-slate-400 mt-1">
            Where the banner sends visitors when clicked. Use an internal path (starts with “/”) or a full URL.
          </p>
        </div>

        {/* Title + order */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">
              Title / alt text
            </label>
            <Input
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Mega Sale banner (internal label)"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">
              Display order
            </label>
            <Input
              type="number"
              min={0}
              value={form.display_order}
              onChange={(e) => setForm((prev) => ({ ...prev, display_order: e.target.value }))}
              placeholder="0"
            />
            <p className="text-xs text-slate-400 mt-1">Lower numbers appear first.</p>
          </div>
        </div>

        {/* Active */}
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(e) => setForm((prev) => ({ ...prev, is_active: e.target.checked }))}
            className="w-4 h-4 accent-purple-600"
          />
          Active (show on homepage)
        </label>

        <div className="flex items-center gap-3 pt-1">
          <Button onClick={handleSubmit} disabled={saving || uploading} className="bg-purple-600 hover:bg-purple-700 text-white">
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Saving…
              </>
            ) : isEditing ? (
              <>
                <Edit3 className="w-4 h-4" /> Update Banner
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" /> Add Banner
              </>
            )}
          </Button>
          {isEditing && (
            <Button variant="outline" onClick={resetForm} disabled={saving}>
              Cancel
            </Button>
          )}
        </div>
      </div>

      {/* List */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
          Existing Banners {banners.length > 0 && <span className="text-slate-400 font-normal">({banners.length})</span>}
        </h2>

        {loading ? (
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 py-8 justify-center">
            <Loader2 className="w-5 h-5 animate-spin" /> Loading banners…
          </div>
        ) : banners.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-slate-500 dark:text-slate-400">
            No banners yet. Upload your first banner above — the homepage carousel stays hidden until you add one.
          </div>
        ) : (
          <div className="space-y-3">
            {banners.map((banner) => (
              <div
                key={banner.id}
                className="flex flex-col sm:flex-row gap-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={banner.image_url}
                  alt={banner.title || 'Banner'}
                  className="w-full sm:w-56 h-28 object-cover rounded-xl border border-slate-100 dark:border-slate-700 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                      {banner.title || 'Untitled banner'}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        banner.is_active
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {banner.is_active ? 'Active' : 'Hidden'}
                    </span>
                    <span className="text-[11px] text-slate-400">Order: {banner.display_order}</span>
                  </div>
                  {banner.link_url ? (
                    <a
                      href={banner.link_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-sm text-blue-600 dark:text-blue-400 hover:underline break-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      {banner.link_url}
                    </a>
                  ) : (
                    <p className="mt-1 text-sm text-amber-600 dark:text-amber-400">No link attached</p>
                  )}

                  <div className="flex items-center gap-2 mt-3 flex-wrap">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => startEditing(banner)}
                      className="h-8"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleActive(banner)}
                      disabled={togglingId === banner.id}
                      className="h-8"
                    >
                      {togglingId === banner.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : banner.is_active ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                      {banner.is_active ? 'Hide' : 'Show'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDelete(banner)}
                      disabled={deletingId === banner.id}
                      className="h-8 text-red-600 hover:text-red-700 border-red-200 hover:border-red-300 dark:border-red-900/40"
                    >
                      {deletingId === banner.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      Delete
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
