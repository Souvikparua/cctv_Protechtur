'use client';

import { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Upload, X } from 'lucide-react';
import Image from 'next/image';
import { useGlobalQuotationData } from '@/lib/useGlobalQuotationData';
import CategoryExcelUpload from '@/components/CategoryExcelUpload';
import { CategoryProductsTable } from '@/components/CategoryProductsTable';
import { CategoryProductForm } from '@/components/CategoryProductForm';

interface HDComboProduct {
  id: number;
  name: string;
  brand: string;
  channels: number;
  cameraType: string;
  resolution: string;
  hdd: string;
  cable: string;
  dvr: boolean;
  nvr: boolean;
  hsnCode: string;
  price: number;
  originalPrice: number;
  priceNote?: string | null;
  priceIncludingGst: number | null;
  image: string;
  specs: string[];
  rating: number;
  reviews: number;
  isActive: boolean;
}

export default function HDComboAdmin() {
  // Get global data from admin quotation management
  const { data: globalData, loading: loadingGlobal } = useGlobalQuotationData();
  
  const [products, setProducts] = useState<HDComboProduct[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<HDComboProduct | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    brand: '',
    channels: '4',
    cameraType: 'Bullet',
    resolution: '2MP',
    hdd: '1TB',
    cable: '90 Meter',
    dvr: false,
    nvr: false,
    hsnCode: '',
    price: '',
    originalPrice: '',
    priceNote: '',
    priceIncludingGst: '',
    image: '',
    specs: [''],
    rating: '4.5',
    reviews: '0',
    isActive: true
  });

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      // Add timestamp to prevent caching
      const timestamp = new Date().getTime();
      const res = await fetch(`/api/hd-combo-products?admin=true&t=${timestamp}`, {
        cache: 'no-store'
      });
      const data = await res.json();
      
      console.log('👨‍💻 Admin: Fetched', data.products?.length || 0, 'products');
      
      if (data.success) {
        // Map database fields to frontend format
        const mappedProducts = data.products.map((p: any) => ({
        id: p.id,
        description: p.description || '',
        saleExGst: p.sale_price_ex_gst != null && p.sale_price_ex_gst !== '' ? parseFloat(p.sale_price_ex_gst) : null,
        name: p.name,
        brand: p.brand,
        channels: p.channels,
        cameraType: p.camera_type,
        resolution: p.resolution,
        hdd: p.hdd,
        cable: p.cable,
        dvr: Boolean(p.dvr),
        nvr: Boolean(p.nvr),
        hsnCode: p.hsn_code || '',
        price: parseFloat(p.price),
        originalPrice: parseFloat(p.original_price),
        priceNote: p.price_note || '',
        priceIncludingGst: p.price_including_gst !== null ? parseFloat(p.price_including_gst) : null,
        image: p.image || '',
        specs: Array.isArray(p.specs) ? p.specs : [],
        rating: parseFloat(p.rating) || 4.5,
        reviews: p.reviews || 0,
        isActive: p.is_active
      }));
      setProducts(mappedProducts);
      console.log('✅ Active products:', mappedProducts.filter((p: HDComboProduct) => p.isActive).length);
      console.log('❌ Inactive products:', mappedProducts.filter((p: HDComboProduct) => !p.isActive).length);
      }
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setImagePreview(base64String);
        setFormData({ ...formData, image: base64String });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddSpec = () => {
    setFormData({ ...formData, specs: [...formData.specs, ''] });
  };

  const handleRemoveSpec = (index: number) => {
    const newSpecs = formData.specs.filter((_, i) => i !== index);
    setFormData({ ...formData, specs: newSpecs });
  };

  const handleSpecChange = (index: number, value: string) => {
    const newSpecs = [...formData.specs];
    newSpecs[index] = value;
    setFormData({ ...formData, specs: newSpecs });
  };

  const parsePriceInput = (value: string) => {
    const normalized = value.replace(/,/g, '').trim();
    const match = normalized.match(/([0-9]+(?:\.[0-9]+)?)/);
    if (!match) {
      return { amount: '', note: '' };
    }
    const amount = match[1];
    const note = normalized.slice(normalized.indexOf(amount) + amount.length).trim();
    return { amount, note };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = parsePriceInput(formData.price);
    const parsedOriginal = parsePriceInput(formData.originalPrice);
    const resolvedOriginal = parsedOriginal.amount ? parsedOriginal : { amount: parsedPrice.amount, note: '' };

    if (!formData.name || !formData.brand || !parsedPrice.amount) {
      alert('Please fill in all required fields with a valid price');
      return;
    }

    setLoading(true);

    try {
      const url = editingProduct
        ? `/api/hd-combo-products?id=${editingProduct.id}`
        : '/api/hd-combo-products';

      const method = editingProduct ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          brand: formData.brand,
          channels: parseInt(formData.channels),
          camera_type: formData.cameraType,
          resolution: formData.resolution,
          hdd: formData.hdd,
          cable: formData.cable,
          dvr: formData.dvr,
          nvr: formData.nvr,
          hsn_code: formData.hsnCode || null,
          price: parseFloat(parsedPrice.amount),
          original_price: parseFloat(resolvedOriginal.amount),
          price_note: parsedPrice.note || null,
          price_including_gst: formData.priceIncludingGst === '' ? null : parseFloat(formData.priceIncludingGst),
          image: formData.image,
          specs: formData.specs.filter(spec => spec.trim() !== ''),
          rating: parseFloat(formData.rating),
          reviews: parseInt(formData.reviews),
          is_active: formData.isActive
        })
      });

      const data = await res.json();

      if (res.ok) {
        fetchProducts();
        handleCloseModal();
        alert(editingProduct ? 'Product updated successfully!' : 'Product added successfully!');
      } else {
        alert('Error: ' + (data.error || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error saving product:', error);
      alert('Error saving product');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (product: HDComboProduct) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      brand: product.brand,
      channels: product.channels.toString(),
      cameraType: product.cameraType,
      resolution: product.resolution,
      hdd: product.hdd,
      cable: product.cable,
      dvr: product.dvr,
      nvr: product.nvr,
      hsnCode: product.hsnCode || '',
      price: `${product.price}${product.priceNote ? ` ${product.priceNote}` : ''}`,
      originalPrice: product.originalPrice.toString(),
      priceNote: product.priceNote || '',
      priceIncludingGst: product.priceIncludingGst !== null ? product.priceIncludingGst.toString() : '',
      image: product.image,
      specs: product.specs && product.specs.length > 0 ? product.specs : [''],
      rating: product.rating.toString(),
      reviews: product.reviews.toString(),
      isActive: product.isActive
    });
    setImagePreview(product.image);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this product?')) return;

    try {
      const res = await fetch(`/api/hd-combo-products?id=${id}`, {
        method: 'DELETE'
      });

      if (res.ok) {
        fetchProducts();
        alert('Product deleted successfully!');
      } else {
        alert('Error deleting product');
      }
    } catch (error) {
      console.error('Error deleting product:', error);
      alert('Error deleting product');
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingProduct(null);
    setImagePreview('');
    setFormData({
      name: '',
      brand: '',
      channels: '4',
      cameraType: 'Bullet',
      resolution: '2MP',
      hdd: '1TB',
      cable: '90 Meter',
      dvr: false,
      nvr: false,
      hsnCode: '',
      price: '',
      originalPrice: '',
      priceNote: '',
      priceIncludingGst: '',
      image: '',
      specs: [''],
      rating: '4.5',
      reviews: '0',
      isActive: true
    });
  };

  return (
    <div className="p-6">
      <div className="flex flex-col gap-4 mb-6 sm:flex-row sm:justify-between sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">HD Combo Products</h1>
          <p className="text-gray-600 dark:text-gray-300 mt-1">Manage your HD Combo products</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <CategoryExcelUpload category="hd-combo" onUploaded={fetchProducts} />
          <button
            onClick={() => { setEditingProduct(null); setIsModalOpen(true); }}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-700"
          >
            <Plus className="w-5 h-5" />
            Add Product
          </button>
        </div>
      </div>

      {/* Products Table */}
      <CategoryProductsTable products={products} onEdit={handleEdit} onDelete={handleDelete} />

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <CategoryProductForm
          category="hd-combo"
          product={editingProduct}
          onClose={handleCloseModal}
          onSaved={() => { handleCloseModal(); fetchProducts(); }}
        />
      )}
    </div>
  );
}
