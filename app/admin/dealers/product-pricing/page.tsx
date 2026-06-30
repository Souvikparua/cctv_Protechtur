"use client";

import { useState, useEffect, useRef } from "react";
import {
  Upload,
  Download,
  Package,
  TrendingUp,
  Edit,
  Trash2,
  Plus,
  FileSpreadsheet,
  Search,
  ChevronDown,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface DealerProduct {
  id: number;
  product_code?: string;
  company: string;
  segment: string;
  model_number: string;
  product_type: string;
  description: string;
  specifications: string;
  base_price: number;
  purchase_percentage: number;
  sale_percentage: number;
  dealer_purchase_price: number;
  dealer_sale_price: number;
  hsn_code?: string | null;
  sale_to_dealer_ex_gst?: number | null;
  sale_to_dealer_with_gst?: number | null;
  pur_from_dealer_ex_gst?: number | null;
  pur_from_dealer_with_gst?: number | null;
  stock_quantity: number;
  in_stock: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

function formatRs(value: unknown): string {
  const n = typeof value === 'number' ? value : parseFloat(String(value));
  return Number.isFinite(n) ? `RS ${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '—';
}

interface DealerOption {
  dealer_id: number;
  business_name?: string;
  full_name?: string;
  unique_dealer_id?: string;
  status?: string;
}

const DEFAULT_PRODUCT_TYPES = ['Single Product', 'Combo Product'];

export default function DealerProductPricingPage() {
  const [products, setProducts] = useState<DealerProduct[]>([]);
  const [dealers, setDealers] = useState<DealerOption[]>([]);
  const [selectedDealerId, setSelectedDealerId] = useState<string>('global');
  const [dealerDropdownOpen, setDealerDropdownOpen] = useState(false);
  const [dealerSearch, setDealerSearch] = useState('');
  const [filters, setFilters] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // New PIC-based dealer import: summary modal + raw dataset viewer
  const [importSummary, setImportSummary] = useState<any | null>(null);
  const [showImportSummary, setShowImportSummary] = useState(false);

  // Percentage adjustment states
  const [adjustmentFilter, setAdjustmentFilter] = useState("all");
  const [adjustmentValue, setAdjustmentValue] = useState("");
  const [percentage, setPercentage] = useState("");
  const [priceType, setPriceType] = useState("both");
  const [adjusting, setAdjusting] = useState(false);

  // Add/Edit Product Dialog states
  const [showProductDialog, setShowProductDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<DealerProduct | null>(null);
  const [saving, setSaving] = useState(false);
  const [productForm, setProductForm] = useState({
    product_code: '',
    model_number: '',
    hsn_code: '',
    description: '',
    sale_to_dealer_ex_gst: '',
    sale_to_dealer_with_gst: '',
    pur_from_dealer_ex_gst: '',
    pur_from_dealer_with_gst: '',
    stock_quantity: '',
    is_active: true,
  });

  // Bulk selection for delete
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  useEffect(() => {
    fetchDealers();
    fetchProducts();
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [selectedDealerId]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      fetchDealers();
    }, 30000);

    const handleWindowFocus = () => {
      fetchDealers();
    };

    window.addEventListener('focus', handleWindowFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, []);

  const fetchDealers = async () => {
    try {
      const response = await fetch('/api/dealers');
      const data = await response.json();
      if (data.success) {
        setDealers((data.dealers || []).filter((d: DealerOption) => d.status !== 'Rejected'));
      }
    } catch (error) {
      console.error('Failed to fetch dealers:', error);
    }
  };

  const fetchProducts = async () => {
    try {
      const dealerQuery = selectedDealerId !== 'global' ? `?dealerId=${selectedDealerId}` : '';
      const response = await fetch(`/api/dealer-products${dealerQuery}`);
      const data = await response.json();
      
      if (data.success) {
        setProducts(data.products);
        setFilters(data.filters);
      }
    } catch (error) {
      console.error('Failed to fetch products:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setUploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setUploadFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!uploadFile) {
      alert('Please select a file first');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('file', uploadFile);
    formData.append('uploadedBy', localStorage.getItem('userName') || 'admin');
    if (selectedDealerId !== 'global') {
      formData.append('dealerId', selectedDealerId);
    }

    try {
      const response = await fetch('/api/dealer-products/upload', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (data.success) {
        const uploadedName = uploadFile.name;
        setUploadFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        fetchProducts();

        if (data.summary) {
          // New PIC-based format → rich summary modal
          setImportSummary({ ...data.summary, file_name: uploadedName });
          setShowImportSummary(true);
        } else {
          // Legacy percentage-based format
          const sampleErrors = (data.stats?.errors || []).slice(0, 3);
          const errorBlock = sampleErrors.length > 0
            ? `\n\nSample Errors:\n- ${sampleErrors.join('\n- ')}`
            : '';
          alert(`Upload successful!\nTotal: ${data.stats.total}\nSuccessful: ${data.stats.successful}\nFailed: ${data.stats.failed}${errorBlock}`);
        }
      } else {
        alert(`Upload failed: ${data.error}`);
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('Failed to upload file');
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadTemplate = () => {
    // Download the master pricing-sheet sample (28-column format)
    window.open('/api/dealer-products/upload', '_blank');
  };

  const handlePriceAdjustment = async () => {
    const pct = parseFloat(percentage);
    
    if (isNaN(pct) || pct === 0) {
      alert('Please enter a valid percentage');
      return;
    }

    if (adjustmentFilter !== 'all' && !adjustmentValue) {
      alert('Please select a value for the filter');
      return;
    }

    const confirmMsg = `Are you sure you want to ${pct > 0 ? 'increase' : 'decrease'} ${
      priceType === 'both' ? 'purchase and sale prices' : priceType === 'purchase' ? 'purchase prices' : 'sale prices'
    } by ${Math.abs(pct)}% for ${adjustmentFilter === 'all' ? 'ALL products' : `${adjustmentFilter}: ${adjustmentValue}`}?`;

    if (!confirm(confirmMsg)) return;

    setAdjusting(true);

    try {
      const response = await fetch('/api/dealer-products', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filterType: adjustmentFilter,
          filterValue: adjustmentValue,
          percentage: pct,
          priceType,
          dealerId: selectedDealerId !== 'global' ? Number(selectedDealerId) : null
        })
      });

      const data = await response.json();

      if (data.success) {
        alert('Prices updated successfully!');
        setPercentage('');
        setAdjustmentValue('');
        fetchProducts();
      } else {
        alert(`Failed to update prices: ${data.error}`);
      }
    } catch (error) {
      console.error('Price adjustment error:', error);
      alert('Failed to adjust prices');
    } finally {
      setAdjusting(false);
    }
  };

  const handleDeleteProduct = async (id: number) => {
    const isDealerSpecific = selectedDealerId !== 'global';
    const confirmMessage = isDealerSpecific
      ? 'Are you sure you want to remove this selected dealer pricing for this product?'
      : 'Are you sure you want to delete this product?';

    if (!confirm(confirmMessage)) return;

    try {
      // Dealer-specific = remove the dealer's pricing override (existing endpoint).
      if (isDealerSpecific) {
        const response = await fetch(`/api/dealer-products?id=${id}&dealerId=${selectedDealerId}`, { method: 'DELETE' });
        const data = await response.json();
        if (data.success) {
          alert('Dealer-specific pricing removed');
          fetchProducts();
        } else {
          alert(`Failed to delete: ${data.error}`);
        }
        return;
      }

      // Global delete via the FK-safe endpoint (deactivates if used in proformas/transactions).
      const response = await fetch('/api/dealer-products/manage', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [id] }),
      });
      const data = await response.json();
      if (data.success) {
        alert(
          data.deactivated > 0
            ? 'This product is used in proformas/transactions, so it was deactivated (hidden from listings) instead of deleted.'
            : 'Product deleted successfully'
        );
        setSelectedIds((prev) => prev.filter((x) => x !== id));
        fetchProducts();
      } else {
        alert(`Failed to delete product: ${data.error}`);
      }
    } catch (error) {
      console.error('Delete error:', error);
      alert('Failed to delete product');
    }
  };

  const handleAddProduct = () => {
    setEditingProduct(null);
    setProductForm({
      product_code: '',
      model_number: '',
      hsn_code: '',
      description: '',
      sale_to_dealer_ex_gst: '',
      sale_to_dealer_with_gst: '',
      pur_from_dealer_ex_gst: '',
      pur_from_dealer_with_gst: '',
      stock_quantity: '0',
      is_active: true,
    });
    setShowProductDialog(true);
  };

  const handleEditProduct = (product: DealerProduct) => {
    setEditingProduct(product);
    const num = (v: unknown) => (v === null || v === undefined ? '' : String(v));
    setProductForm({
      product_code: product.product_code || '',
      model_number: product.model_number,
      hsn_code: product.hsn_code || '',
      description: product.description || '',
      sale_to_dealer_ex_gst: num(product.sale_to_dealer_ex_gst ?? product.dealer_purchase_price),
      sale_to_dealer_with_gst: num(product.sale_to_dealer_with_gst),
      pur_from_dealer_ex_gst: num(product.pur_from_dealer_ex_gst ?? product.dealer_sale_price),
      pur_from_dealer_with_gst: num(product.pur_from_dealer_with_gst),
      stock_quantity: num(product.stock_quantity),
      is_active: product.is_active,
    });
    setShowProductDialog(true);
  };

  const handleSaveProduct = async () => {
    if (!productForm.model_number.trim()) {
      alert('Please enter a Model');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        product_code: productForm.product_code,
        model_number: productForm.model_number,
        hsn_code: productForm.hsn_code,
        description: productForm.description,
        sale_to_dealer_ex_gst: productForm.sale_to_dealer_ex_gst,
        sale_to_dealer_with_gst: productForm.sale_to_dealer_with_gst,
        pur_from_dealer_ex_gst: productForm.pur_from_dealer_ex_gst,
        pur_from_dealer_with_gst: productForm.pur_from_dealer_with_gst,
        stock_quantity: productForm.stock_quantity,
        is_active: productForm.is_active,
      };

      const url = editingProduct
        ? `/api/dealer-products/manage?id=${editingProduct.id}`
        : '/api/dealer-products/manage';

      const response = await fetch(url, {
        method: editingProduct ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (data.success) {
        alert(editingProduct ? 'Product updated successfully!' : 'Product added successfully!');
        setShowProductDialog(false);
        fetchProducts();
      } else {
        alert(`Failed to save product: ${data.error}`);
      }
    } catch (error) {
      console.error('Save error:', error);
      alert('Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  // ── Bulk selection / delete ──────────────────────────────────────────────
  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = (ids: number[]) => {
    const allSelected = ids.length > 0 && ids.every((id) => selectedIds.includes(id));
    setSelectedIds(allSelected ? [] : ids);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!confirm(`Delete ${selectedIds.length} selected product(s)? This cannot be undone.`)) return;
    try {
      const response = await fetch('/api/dealer-products/manage', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedIds }),
      });
      const data = await response.json();
      if (data.success) {
        const parts = [`Deleted ${data.deleted ?? 0} product(s).`];
        if (data.deactivated > 0) {
          parts.push(`${data.deactivated} product(s) are used in proformas/transactions and were deactivated (hidden from listings) instead of deleted.`);
        }
        alert(parts.join('\n'));
        setSelectedIds([]);
        fetchProducts();
      } else {
        alert(`Failed to delete: ${data.error}`);
      }
    } catch (error) {
      console.error('Bulk delete error:', error);
      alert('Failed to delete products');
    }
  };

  const filteredProducts = products.filter((product) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return [
      product.product_code || '',
      product.company,
      product.segment,
      product.model_number,
      product.product_type,
      product.description || '',
    ].some((value) => value.toLowerCase().includes(q));
  });

  const selectedDealerLabel = selectedDealerId === 'global'
    ? 'Global Default (All Dealers)'
    : (() => {
        const d = dealers.find((dealer) => String(dealer.dealer_id) === selectedDealerId);
        if (!d) return 'Select Dealer';
        return `${d.business_name || d.full_name || `Dealer ${d.dealer_id}`}${d.unique_dealer_id ? ` (${d.unique_dealer_id})` : ''}`;
      })();

  const visibleDealers = dealers.filter((dealer) => {
    const q = dealerSearch.trim().toLowerCase();
    if (!q) return true;
    return [
      dealer.business_name || '',
      dealer.full_name || '',
      dealer.unique_dealer_id || '',
      String(dealer.dealer_id),
    ].some((value) => value.toLowerCase().includes(q));
  });

  const productTypeOptions = Array.from(
    new Set([...(filters.productTypes || []), ...DEFAULT_PRODUCT_TYPES])
  ).sort((a, b) => a.localeCompare(b));

  if (loading) {
    return <div className="p-8 dark:text-slate-400">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100">Dealer Product Pricing</h1>
        <p className="text-slate-600 dark:text-slate-400 mt-1">
          Manage dealer products and pricing through Excel upload or manual adjustments
        </p>
      </div>

      {/* Excel Upload Section */}
      <Card className="border-2 border-blue-200 dark:border-blue-800 bg-linear-to-r from-blue-50 dark:from-blue-950 to-indigo-50 dark:to-indigo-950">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-blue-900 dark:text-blue-100">
            <FileSpreadsheet className="w-5 h-5" />
            Upload Pricing Excel File
          </CardTitle>
          <CardDescription className="text-blue-700 dark:text-blue-300">
            Upload your product pricing Excel file to update dealer prices in bulk.
            New format auto-detected when columns include <strong>PIC (PRODUCT INVENTORY CODE)</strong> plus
            <strong> SALE to dealer ex/with GST</strong> and <strong>Pur from dealer ex/with GST</strong> —
            rows are upserted by PIC and the full dataset is stored below. The legacy percentage format still works.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Download Template Button */}
          <div className="flex justify-end">
            <Button
              onClick={handleDownloadTemplate}
              variant="outline"
              className="gap-2 border-green-600 text-green-700 hover:bg-green-50"
            >
              <Download className="w-4 h-4" />
              Download Sample Template
            </Button>
          </div>

          {/* Drag & Drop Area */}
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              dragActive
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-950'
                : uploadFile
                ? 'border-green-500 bg-green-50 dark:bg-green-950'
                : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
              className="hidden"
            />
            <Upload className={`w-12 h-12 mx-auto mb-4 ${uploadFile ? 'text-green-600 dark:text-green-400' : 'text-slate-400 dark:text-slate-500'}`} />
            {uploadFile ? (
              <div>
                <p className="text-green-700 dark:text-green-300 font-semibold mb-2">File selected:</p>
                <p className="text-sm text-slate-600 dark:text-slate-400">{uploadFile.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  ({(uploadFile.size / 1024).toFixed(2)} KB)
                </p>
              </div>
            ) : (
              <div>
                <p className="text-slate-600 dark:text-slate-400 font-semibold mb-2">
                  Drag & drop your Excel file here, or click to browse
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Supports .xlsx and .xls files</p>
              </div>
            )}
          </div>

          {/* Upload Button */}
          {uploadFile && (
            <div className="flex gap-3 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setUploadFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
              >
                Clear
              </Button>
              <Button
                onClick={handleUpload}
                disabled={uploading}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {uploading ? 'Uploading...' : 'Upload & Update Prices'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Price Adjustment Section */}
      <Card className="border-2 border-purple-200 dark:border-purple-800 bg-linear-to-r from-purple-50 dark:from-purple-950 to-pink-50 dark:to-pink-950">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-purple-900 dark:text-purple-100">
            <TrendingUp className="w-5 h-5" />
            Bulk Price Adjustment
          </CardTitle>
          <CardDescription className="text-purple-700 dark:text-purple-300">
            Adjust prices by percentage based on segment, company, product type, or all products
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 lg:grid-cols-6 gap-4">
            <div className="space-y-2 lg:col-span-2 relative">
              <Label className="font-bold">Dealer</Label>
              <button
                type="button"
                className="w-full h-10 border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-900 px-3 text-left text-sm flex items-center justify-between"
                onClick={() => setDealerDropdownOpen((v) => !v)}
              >
                <span className="truncate">{selectedDealerLabel}</span>
                <ChevronDown className="w-4 h-4 opacity-70" />
              </button>
              {dealerDropdownOpen && (
                <div className="absolute z-20 mt-1 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-2 space-y-2">
                  <Input
                    value={dealerSearch}
                    onChange={(e) => setDealerSearch(e.target.value)}
                    placeholder="Search dealer by name or unique ID"
                    className="h-8"
                  />
                  <div className="max-h-52 overflow-y-auto space-y-1">
                    <button
                      type="button"
                      className="w-full text-left px-2 py-1.5 rounded text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                      onClick={() => {
                        setSelectedDealerId('global');
                        setDealerDropdownOpen(false);
                        setDealerSearch('');
                      }}
                    >
                      Global Default (All Dealers)
                    </button>
                    {visibleDealers.map((dealer) => (
                      <button
                        key={dealer.dealer_id}
                        type="button"
                        className="w-full text-left px-2 py-1.5 rounded text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                        onClick={() => {
                          setSelectedDealerId(String(dealer.dealer_id));
                          setDealerDropdownOpen(false);
                          setDealerSearch('');
                        }}
                      >
                        {(dealer.business_name || dealer.full_name || `Dealer ${dealer.dealer_id}`)
                          + (dealer.unique_dealer_id ? ` (${dealer.unique_dealer_id})` : '')}
                      </button>
                    ))}
                    {visibleDealers.length === 0 && (
                      <p className="text-xs text-slate-500 px-2 py-1">No dealers found</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="adjustmentFilter" className="font-bold">Filter By</Label>
              <Select value={adjustmentFilter} onValueChange={setAdjustmentFilter}>
                <SelectTrigger id="adjustmentFilter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Products</SelectItem>
                  <SelectItem value="segment">Segment</SelectItem>
                  <SelectItem value="company">Company</SelectItem>
                  <SelectItem value="product_type">Product Type</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {adjustmentFilter !== 'all' && (
              <div className="space-y-2">
                <Label htmlFor="adjustmentValue" className="font-bold">Select {adjustmentFilter}</Label>
                <Select value={adjustmentValue} onValueChange={setAdjustmentValue}>
                  <SelectTrigger id="adjustmentValue">
                    <SelectValue placeholder={`Choose ${adjustmentFilter}`} />
                  </SelectTrigger>
                  <SelectContent>
                    {adjustmentFilter === 'segment' && filters.segments?.map((seg: string) => (
                      <SelectItem key={seg} value={seg}>{seg}</SelectItem>
                    ))}
                    {adjustmentFilter === 'company' && filters.companies?.map((comp: string) => (
                      <SelectItem key={comp} value={comp}>{comp}</SelectItem>
                    ))}
                    {adjustmentFilter === 'product_type' && productTypeOptions.map((type: string) => (
                      <SelectItem key={type} value={type}>{type}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="priceType" className="font-bold">Price Type</Label>
              <Select value={priceType} onValueChange={setPriceType}>
                <SelectTrigger id="priceType">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="both">Both Prices</SelectItem>
                  <SelectItem value="purchase">Purchase Price</SelectItem>
                  <SelectItem value="sale">Sale Price</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="percentage" className="font-bold">Set New Percentage</Label>
              <Input
                id="percentage"
                type="number"
                step="0.01"
                placeholder="e.g., -10 for 10% discount, +15 for 15% markup"
                value={percentage}
                onChange={(e) => setPercentage(e.target.value)}
              />
            </div>

            <div className="space-y-2 flex items-end">
              <Button
                onClick={handlePriceAdjustment}
                disabled={adjusting || !percentage}
                className="w-full bg-purple-600 hover:bg-purple-700"
              >
                {adjusting ? 'Applying...' : 'Set Percentage'}
              </Button>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">
            Sets new percentage (replaces old value). Purchase from Base: -10 = 10% discount. Sale from Purchase: +15 = 15% markup. Example: -10% on RS 3500 base = RS 3150 purchase.
          </p>
        </CardContent>
      </Card>

      {/* Products Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-slate-600 dark:text-slate-400">Total Products</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-slate-900 dark:text-slate-100">{products.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-slate-600 dark:text-slate-400">Companies</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-blue-600">{filters.companies?.length || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-slate-600 dark:text-slate-400">Segments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-purple-600">{filters.segments?.length || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-slate-600 dark:text-slate-400">Active Products</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-green-600">
              {products.filter(p => p.is_active).length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Products Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
              <Package className="w-5 h-5" />
              All Dealer Products
            </CardTitle>
            <div className="flex items-center gap-2">
              {selectedIds.length > 0 && (
                <Button onClick={handleBulkDelete} className="bg-red-600 hover:bg-red-700">
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Selected ({selectedIds.length})
                </Button>
              )}
              <Button
                onClick={handleAddProduct}
                className="bg-green-600 hover:bg-green-700"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add New Product
              </Button>
            </div>
          </div>
          <div className="mt-3 max-w-xs">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Product ID, model, company"
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-100 dark:bg-slate-800 border-b-2 dark:border-slate-700">
                <tr>
                  <th className="px-4 py-3 text-center">
                    <input
                      type="checkbox"
                      aria-label="Select all products"
                      className="h-4 w-4 cursor-pointer"
                      checked={filteredProducts.length > 0 && filteredProducts.every((p) => selectedIds.includes(p.id))}
                      onChange={() => toggleSelectAll(filteredProducts.map((p) => p.id))}
                    />
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase dark:text-slate-300">Product ID</th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase dark:text-slate-300">Model</th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase dark:text-slate-300">HSN Code</th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase dark:text-slate-300">Description</th>
                  <th className="px-4 py-3 text-right text-xs font-bold uppercase dark:text-slate-300">SALE to dealer ex GST</th>
                  <th className="px-4 py-3 text-right text-xs font-bold uppercase dark:text-slate-300">SALE to dealer with GST</th>
                  <th className="px-4 py-3 text-right text-xs font-bold uppercase dark:text-slate-300">Pur from dealer ex GST</th>
                  <th className="px-4 py-3 text-right text-xs font-bold uppercase dark:text-slate-300">Pur from dealer with GST</th>
                  <th className="px-4 py-3 text-center text-xs font-bold uppercase dark:text-slate-300">Available Stock</th>
                  <th className="px-4 py-3 text-center text-xs font-bold uppercase dark:text-slate-300">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y dark:divide-slate-700">
                {filteredProducts.map((product) => {
                  // Prefer the explicit Excel GST values; fall back to the ex-GST
                  // dealer prices (× 1.18) for legacy rows that predate the import.
                  const saleEx = product.sale_to_dealer_ex_gst ?? product.dealer_purchase_price;
                  const saleWith = product.sale_to_dealer_with_gst ?? (Number(product.dealer_purchase_price) * 1.18);
                  const purEx = product.pur_from_dealer_ex_gst ?? product.dealer_sale_price;
                  const purWith = product.pur_from_dealer_with_gst ?? (Number(product.dealer_sale_price) * 1.18);
                  return (
                  <tr key={product.id} className={`hover:bg-slate-50 dark:hover:bg-slate-800 ${!product.is_active ? 'opacity-50' : ''} ${selectedIds.includes(product.id) ? 'bg-blue-50 dark:bg-blue-950/30' : ''}`}>
                    <td className="px-4 py-3 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Select ${product.model_number}`}
                        className="h-4 w-4 cursor-pointer"
                        checked={selectedIds.includes(product.id)}
                        onChange={() => toggleSelect(product.id)}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {product.product_code || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-700 dark:text-slate-300">
                      {product.model_number}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300">{product.hsn_code || '—'}</td>
                    <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300 max-w-xs">
                      <span className="line-clamp-2">{product.description || '—'}</span>
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-slate-700 dark:text-slate-300">{formatRs(saleEx)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 dark:text-slate-100">{formatRs(saleWith)}</td>
                    <td className="px-4 py-3 text-right text-sm text-slate-700 dark:text-slate-300">{formatRs(purEx)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 dark:text-slate-100">{formatRs(purWith)}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-1 rounded text-xs font-bold ${
                        product.in_stock
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                          : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                      }`}>
                        {product.stock_quantity}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex gap-2 justify-center">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleEditProduct(product)}
                          title="Edit Product"
                        >
                          <Edit className="w-4 h-4 text-blue-600" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteProduct(product.id)}
                          title="Delete Product"
                        >
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan={11} className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                      No products match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Import Summary Modal (new PIC-based dealer import) */}
      <Dialog open={showImportSummary} onOpenChange={setShowImportSummary}>
        <DialogContent className="max-w-lg bg-white dark:bg-slate-900">
          <DialogHeader>
            <DialogTitle className="text-2xl text-slate-900 dark:text-slate-100">Import Completed</DialogTitle>
            <DialogDescription className="text-slate-600 dark:text-slate-400">
              {importSummary?.file_name ? `File: ${importSummary.file_name}` : 'Dealer pricing import summary'}
            </DialogDescription>
          </DialogHeader>
          {importSummary && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-blue-50 dark:bg-blue-950 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">{importSummary.total}</p>
                  <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">Total Rows Processed</p>
                </div>
                <div className="bg-green-50 dark:bg-green-950 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-green-700 dark:text-green-300">{importSummary.created}</p>
                  <p className="text-xs text-green-600 dark:text-green-400 mt-1">New Products Added</p>
                </div>
                <div className="bg-yellow-50 dark:bg-yellow-950 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-yellow-700 dark:text-yellow-300">{importSummary.duplicates_found}</p>
                  <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-1">Duplicate PIC Found</p>
                </div>
                <div className="bg-purple-50 dark:bg-purple-950 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-purple-700 dark:text-purple-300">{importSummary.updated}</p>
                  <p className="text-xs text-purple-600 dark:text-purple-400 mt-1">Products Updated</p>
                </div>
                <div className={`rounded-lg p-3 text-center ${importSummary.errors > 0 ? 'bg-red-50 dark:bg-red-950' : 'bg-slate-50 dark:bg-slate-800'}`}>
                  <p className={`text-2xl font-bold ${importSummary.errors > 0 ? 'text-red-700 dark:text-red-300' : 'text-slate-700 dark:text-slate-300'}`}>{importSummary.errors}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Failed Rows</p>
                </div>
                <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold text-slate-700 dark:text-slate-300">{importSummary.skipped}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Skipped Rows</p>
                </div>
              </div>
              {importSummary.imported_at && (
                <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
                  Import Date &amp; Time: {new Date(importSummary.imported_at).toLocaleString()}
                </p>
              )}
              {Array.isArray(importSummary.error_details) && importSummary.error_details.length > 0 && (
                <div className="bg-red-50 dark:bg-red-950 rounded-lg p-3 max-h-36 overflow-y-auto">
                  <p className="text-xs font-semibold text-red-700 dark:text-red-300 mb-2">Error Details:</p>
                  {importSummary.error_details.map((err: string, i: number) => (
                    <p key={i} className="text-xs text-red-600 dark:text-red-400 mb-1">{err}</p>
                  ))}
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setShowImportSummary(false)} className="bg-blue-600 hover:bg-blue-700">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add/Edit Product Dialog */}
      <Dialog open={showProductDialog} onOpenChange={setShowProductDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900">
          <DialogHeader>
            <DialogTitle className="text-2xl text-slate-900 dark:text-slate-100">
              {editingProduct ? 'Edit Product' : 'Add New Product'}
            </DialogTitle>
            <DialogDescription className="text-slate-600 dark:text-slate-400">
              {editingProduct ? 'Update product details below' : 'Fill in the details to add a new dealer product'}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Row 1: PIC + Model */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="product_code" className="font-bold">Product ID (PIC)</Label>
                <Input id="product_code" value={productForm.product_code} onChange={(e) => setProductForm({ ...productForm, product_code: e.target.value })} placeholder="e.g., PIC001" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="model_number" className="font-bold">Model *</Label>
                <Input id="model_number" value={productForm.model_number} onChange={(e) => setProductForm({ ...productForm, model_number: e.target.value })} placeholder="e.g., DS-2CE5AD0T-ITP" />
              </div>
            </div>

            {/* Row 2: HSN + Description */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="hsn_code" className="font-bold">HSN Code</Label>
                <Input id="hsn_code" value={productForm.hsn_code} onChange={(e) => setProductForm({ ...productForm, hsn_code: e.target.value })} placeholder="e.g., 85258" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description" className="font-bold">Description</Label>
                <Input id="description" value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} placeholder="Product description" />
              </div>
            </div>

            {/* Row 3: SALE to dealer */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="sale_to_dealer_ex_gst" className="font-bold">SALE to dealer ex GST</Label>
                <Input id="sale_to_dealer_ex_gst" type="number" step="0.01" value={productForm.sale_to_dealer_ex_gst} onChange={(e) => setProductForm({ ...productForm, sale_to_dealer_ex_gst: e.target.value })} placeholder="0" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sale_to_dealer_with_gst" className="font-bold">SALE to dealer with GST</Label>
                <Input id="sale_to_dealer_with_gst" type="number" step="0.01" value={productForm.sale_to_dealer_with_gst} onChange={(e) => setProductForm({ ...productForm, sale_to_dealer_with_gst: e.target.value })} placeholder="0" />
              </div>
            </div>

            {/* Row 4: Pur from dealer */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="pur_from_dealer_ex_gst" className="font-bold">Pur from dealer ex GST</Label>
                <Input id="pur_from_dealer_ex_gst" type="number" step="0.01" value={productForm.pur_from_dealer_ex_gst} onChange={(e) => setProductForm({ ...productForm, pur_from_dealer_ex_gst: e.target.value })} placeholder="0" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pur_from_dealer_with_gst" className="font-bold">Pur from dealer with GST</Label>
                <Input id="pur_from_dealer_with_gst" type="number" step="0.01" value={productForm.pur_from_dealer_with_gst} onChange={(e) => setProductForm({ ...productForm, pur_from_dealer_with_gst: e.target.value })} placeholder="0" />
              </div>
            </div>

            {/* Row 5: Available Stock + Active */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="stock_quantity" className="font-bold">Available Stock</Label>
                <Input id="stock_quantity" type="number" value={productForm.stock_quantity} onChange={(e) => setProductForm({ ...productForm, stock_quantity: e.target.value })} placeholder="0" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="is_active" className="font-bold">Active</Label>
                <Select value={productForm.is_active.toString()} onValueChange={(v: string) => setProductForm({ ...productForm, is_active: v === 'true' })}>
                  <SelectTrigger id="is_active">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">Yes</SelectItem>
                    <SelectItem value="false">No</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowProductDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveProduct} disabled={saving} className="bg-blue-600 hover:bg-blue-700">
              {saving ? 'Saving...' : editingProduct ? 'Update Product' : 'Add Product'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
