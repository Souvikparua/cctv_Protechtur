"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { ChevronRight, ChevronDown, ChevronUp, Minus } from "lucide-react";
import { useCart } from "@/components/cart-context";
import { useGlobalQuotationData } from "@/lib/useGlobalQuotationData";

// Product interface
import { CustomerProductCard } from "@/components/CustomerProductCard";

interface Product {
  id: number;
  name: string;
  brand: string;
  hsnCode?: string;
  resolution: string;
  connectivity: string;
  powerSupply: string;
  nightVision: string;
  price: number;
  originalPrice: number;
  priceNote?: string | null;
  saleExGst?: number | null;
  description?: string | null;
  image: string;
  specs: string[];
  rating: number;
  reviews: number;
}

// Filter options - Static
const connectivityOptions = ["WiFi", "Dual Antenna"];
const powerSupplyOptions = ["DC Adapter", "PoE"];
const nightVisionOptions = ["10M", "20M", "30M", "40M"];

function WifiCameraContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedBrand = searchParams?.get('brand') || '';
  const { addToCart, setIsCartOpen } = useCart();
  
  // Get global quotation data (including pixels from admin panel)
  const { data: quotationSettings, loading: loadingSettings } = useGlobalQuotationData();
  
  // Dynamic resolutions/pixels from database
  const resolutions = useMemo(() => {
    return quotationSettings?.pixels?.map((p: any) => p.name) || ["3MP", "4MP", "5MP", "8MP"];
  }, [quotationSettings]);
  
  // Products from database
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Expanded state for each product card
  const [expandedCards, setExpandedCards] = useState<Record<number, boolean>>({});
  
  // Filter states
  const [selectedResolutions, setSelectedResolutions] = useState<string[]>([]);
  const [selectedConnectivity, setSelectedConnectivity] = useState<string[]>([]);
  const [selectedPowerSupply, setSelectedPowerSupply] = useState<string[]>([]);
  const [selectedNightVision, setSelectedNightVision] = useState<string[]>([]);
  const [priceRange, setPriceRange] = useState<number[]>([0, 100000]);
  
  // Filter section collapse states
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    resolution: true,
    connectivity: false,
    powerSupply: false,
    nightVision: false
  });

  // Fetch products from database
  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const timestamp = new Date().getTime();
      const res = await fetch(`/api/wifi-camera-products?t=${timestamp}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      const data = await res.json();
      console.log('📦 WiFi Camera API Response:', data);
      if (data.success) {
        // Map database fields to frontend format
        const mappedProducts = data.products.map((p: any) => ({
          id: p.id,
          name: p.name,
          brand: p.brand,
          hsnCode: p.hsn_code || '',
          resolution: p.resolution,
          connectivity: p.connectivity,
          powerSupply: p.power_supply,
          nightVision: p.night_vision,
          price: parseFloat(p.price),
          originalPrice: parseFloat(p.original_price),
          priceNote: p.price_note || '',
          saleExGst: p.sale_price_ex_gst ? parseFloat(p.sale_price_ex_gst) : null,
          description: p.description || null,
          image: p.image || '/prod1.jpg',
          specs: Array.isArray(p.specs) ? p.specs : [],
          rating: parseFloat(p.rating) || 4.5,
          reviews: p.reviews || 0
        }));
        console.log('Mapped Products:', mappedProducts);
        setProducts(mappedProducts);
      }
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  // Toggle card expansion
  const toggleCardExpansion = (productId: number) => {
    setExpandedCards(prev => ({ ...prev, [productId]: !prev[productId] }));
  };

  // Toggle filter selection
  const toggleFilter = (value: any, selected: any[], setSelected: Function) => {
    if (selected.includes(value)) {
      setSelected(selected.filter(item => item !== value));
    } else {
      setSelected([...selected, value]);
    }
  };

  // Filtered products
  const filteredProducts = useMemo(() => {
    const filtered = products.filter(product => {
      // Filter by brand from URL parameter (case-insensitive and space-insensitive)
      if (selectedBrand) {
        const normalizedProductBrand = product.brand.toLowerCase().replace(/\s+/g, '');
        const normalizedSelectedBrand = selectedBrand.toLowerCase().replace(/\s+/g, '');
        if (normalizedProductBrand !== normalizedSelectedBrand) return false;
      }
      if (selectedResolutions.length > 0 && !selectedResolutions.includes(product.resolution)) return false;
      if (selectedConnectivity.length > 0 && !selectedConnectivity.includes(product.connectivity)) return false;
      if (selectedPowerSupply.length > 0 && !selectedPowerSupply.includes(product.powerSupply)) return false;
      if (selectedNightVision.length > 0 && !selectedNightVision.includes(product.nightVision)) return false;
      if (product.price < priceRange[0] || product.price > priceRange[1]) return false;
      return true;
    });
    console.log('Filtered Products:', filtered);
    console.log('Total Products:', products.length);
    console.log('Filters Active:', { selectedBrand, selectedResolutions, selectedConnectivity, selectedPowerSupply, selectedNightVision, priceRange });
    return filtered;
  }, [selectedBrand, selectedResolutions, selectedConnectivity, selectedPowerSupply, selectedNightVision, priceRange, products]);

  const FilterSection = ({ 
    title, 
    sectionKey, 
    children 
  }: { 
    title: string; 
    sectionKey: string; 
    children: React.ReactNode;
  }) => (
    <div className="border-slate-200 pb-4 mb-4 lg:border-b min-w-[200px] lg:min-w-0">
      <button
        onClick={() => toggleSection(sectionKey)}
        className="flex items-center justify-between w-full text-left mb-3"
      >
        <h3 className="font-bold text-slate-900 text-xs lg:text-sm uppercase whitespace-nowrap">{title}</h3>
        {expandedSections[sectionKey] ? (
          <ChevronUp className="w-4 h-4 text-slate-600" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-600" />
        )}
      </button>
      {expandedSections[sectionKey] && <div className="space-y-2">{children}</div>}
    </div>
  );

  const handleAddToCart = (product: Product) => {
    addToCart({
      id: product.id.toString(),
      name: product.name,
      price: product.price,
      image: product.image,
      category: 'WiFi Camera'
    });
    setIsCartOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      
      <main className="flex-1 pt-24 pb-16">
        <div className="container mx-auto px-4">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-sm text-slate-600 mb-6">
            <button onClick={() => router.push('/')} className="hover:text-[#e63946]">Home</button>
            <ChevronRight className="w-4 h-4" />
            <button onClick={() => router.push('/categories')} className="hover:text-[#e63946]">Categories</button>
            <ChevronRight className="w-4 h-4" />
            <span className="text-slate-900 font-medium">WiFi Camera</span>
          </div>

          {/* Page Header */}
          <div className="mb-8">
            <h1 className="text-3xl md:text-4xl font-bold text-slate-900 mb-2">
              WiFi Cameras
            </h1>
            <p className="text-slate-600">
              Showing {filteredProducts.length} out of {products.length} Products
            </p>
          </div>

          <div className="flex flex-col lg:flex-row gap-8">
            {/* Left Sidebar - Filters */}
            <aside className="lg:w-64 flex-shrink-0">
              <div className="bg-white rounded-lg shadow-sm p-4 lg:p-6 lg:sticky lg:top-24">
                {/* Mobile: Horizontal scroll for filters */}
                <div className="lg:block">
                  <div className="flex items-center justify-between mb-4 lg:mb-6">
                    <h2 className="font-bold text-base lg:text-lg text-slate-900">Filters</h2>
                    <button 
                      onClick={() => {
                        setSelectedResolutions([]);
                        setSelectedConnectivity([]);
                        setSelectedPowerSupply([]);
                        setSelectedNightVision([]);
                        setPriceRange([0, 100000]);
                      }}
                      className="text-sm text-[#e63946] hover:underline"
                    >
                      Clear All
                    </button>
                  </div>
                  
                  {/* Mobile: Horizontal Filter Container */}
                  <div className="flex gap-4 overflow-x-auto pb-4 lg:block lg:overflow-visible lg:pb-0 scrollbar-hide">
                    {/* Resolution Filter */}
                    <FilterSection title="Resolution" sectionKey="resolution">
                  {resolutions.map(res => (
                    <label key={res} className="flex items-center gap-2 cursor-pointer group">
                      <Checkbox
                        checked={selectedResolutions.includes(res)}
                        onCheckedChange={() => toggleFilter(res, selectedResolutions, setSelectedResolutions)}
                      />
                      <span className="text-sm text-slate-700 group-hover:text-slate-900">
                        {res}
                      </span>
                    </label>
                  ))}
                </FilterSection>

                {/* Connectivity Filter */}
                <FilterSection title="Connectivity" sectionKey="connectivity">
                  {connectivityOptions.map(conn => (
                    <label key={conn} className="flex items-center gap-2 cursor-pointer group">
                      <Checkbox
                        checked={selectedConnectivity.includes(conn)}
                        onCheckedChange={() => toggleFilter(conn, selectedConnectivity, setSelectedConnectivity)}
                      />
                      <span className="text-sm text-slate-700 group-hover:text-slate-900">
                        {conn}
                      </span>
                    </label>
                  ))}
                </FilterSection>

                {/* Power Supply Filter */}
                <FilterSection title="Power Supply" sectionKey="powerSupply">
                  {powerSupplyOptions.map(power => (
                    <label key={power} className="flex items-center gap-2 cursor-pointer group">
                      <Checkbox
                        checked={selectedPowerSupply.includes(power)}
                        onCheckedChange={() => toggleFilter(power, selectedPowerSupply, setSelectedPowerSupply)}
                      />
                      <span className="text-sm text-slate-700 group-hover:text-slate-900">
                        {power}
                      </span>
                    </label>
                  ))}
                </FilterSection>

                {/* Night Vision Filter */}
                <FilterSection title="Night Vision" sectionKey="nightVision">
                  {nightVisionOptions.map(nv => (
                    <label key={nv} className="flex items-center gap-2 cursor-pointer group">
                      <Checkbox
                        checked={selectedNightVision.includes(nv)}
                        onCheckedChange={() => toggleFilter(nv, selectedNightVision, setSelectedNightVision)}
                      />
                      <span className="text-sm text-slate-700 group-hover:text-slate-900">
                        {nv}
                      </span>
                    </label>
                  ))}
                </FilterSection>

                {/* Price Filter */}
                <FilterSection title="Price Range" sectionKey="price">
                  <div className="space-y-4">
                    <Slider
                      min={0}
                      max={100000}
                      step={1000}
                      value={priceRange}
                      onValueChange={setPriceRange}
                      className="w-full"
                    />
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-700">RS {(priceRange[0] || 0).toLocaleString()}</span>
                      <Minus className="w-4 h-4 text-slate-400" />
                      <span className="text-slate-700">RS {(priceRange[1] || 100000).toLocaleString()}</span>
                    </div>
                  </div>
                </FilterSection>
                  </div>
                </div>
              </div>
            </aside>

            {/* Right Side - Product Grid */}
            <div className="flex-1">
              {loading ? (
                <div className="flex items-center justify-center h-64">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#e63946] mx-auto mb-4"></div>
                    <p className="text-slate-600">Loading products...</p>
                  </div>
                </div>
              ) : filteredProducts.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {filteredProducts.map((product, index) => (
                    <CustomerProductCard
                      key={product.id}
                      product={product}
                      index={index}
                      onAddToCart={() => handleAddToCart(product)}
                      onBuyNow={() => router.push(`/buy-now?productId=${product.id}&productName=${encodeURIComponent(product.name)}&price=${product.price}`)}
                    />
                  ))}
                </div>
              ) : (
                <div className="bg-white rounded-lg shadow-sm p-12 text-center">
                  <p className="text-slate-600 text-lg mb-4">No products found matching your filters</p>
                  <Button
                    onClick={() => {
                      setSelectedResolutions([]);
                      setSelectedConnectivity([]);
                      setSelectedPowerSupply([]);
                      setSelectedNightVision([]);
                      setPriceRange([0, 100000]);
                    }}
                    className="bg-[#e63946] hover:bg-[#d62839] text-white"
                  >
                    Clear All Filters
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function WifiCameraPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen">Loading...</div>}>
      <WifiCameraContent />
    </Suspense>
  );
}
