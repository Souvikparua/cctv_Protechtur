'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, SlidersHorizontal, X, ChevronDown } from 'lucide-react';
import { Navbar } from '@/components/navbar';
import { Footer } from '@/components/footer';
import { SearchResultCard, type SearchProduct } from '@/components/search/SearchResultCard';

type SortKey = 'popularity' | 'price-asc' | 'price-desc' | 'discount';

const PRICE_BUCKETS = [
  { label: 'Under ₹1,000', min: 0, max: 1000 },
  { label: '₹1,000 – ₹3,000', min: 1000, max: 3000 },
  { label: '₹3,000 – ₹5,000', min: 3000, max: 5000 },
  { label: 'Over ₹5,000', min: 5000, max: Infinity },
];

const DISCOUNT_THRESHOLDS = [50, 40, 30, 20, 10];

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'popularity', label: 'Popularity' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'discount', label: 'Discount' },
];

const priceOf = (p: SearchProduct) => Number(p.retail_price || 0);
const discountOf = (p: SearchProduct) => {
  const price = priceOf(p);
  const original = p.original_price != null ? Number(p.original_price) : null;
  if (original != null && original > price && price > 0) {
    return Math.round(((original - price) / original) * 100);
  }
  return 0;
};

/** Pick the nicest-cased label among grouped segment variants (e.g. "DVR" over "dvr"). */
const pickLabel = (values: string[]) => {
  const upper = (s: string) => (s.match(/[A-Z]/g) || []).length;
  return [...values].sort((a, b) => upper(b) - upper(a))[0];
};

function SearchContent() {
  const searchParams = useSearchParams();
  const q = (searchParams?.get('q') || '').trim();

  const [products, setProducts] = useState<SearchProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedCats, setSelectedCats] = useState<Set<string>>(new Set());
  const [selectedPrice, setSelectedPrice] = useState<Set<number>>(new Set());
  const [selectedDiscount, setSelectedDiscount] = useState<Set<number>>(new Set());
  const [sort, setSort] = useState<SortKey>('popularity');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    if (!q || q.length < 2) {
      setProducts([]);
      setTotal(0);
      setLoading(false);
      return;
    }
    let cancelled = false;
    const run = async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}&pageSize=48`, { cache: 'no-store' });
        const data = await res.json();
        if (!cancelled) {
          setProducts(Array.isArray(data?.products) ? data.products : []);
          setTotal(Number(data?.total) || 0);
        }
      } catch (error) {
        console.error('Search failed:', error);
        if (!cancelled) {
          setProducts([]);
          setTotal(0);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [q]);

  // Reset filters whenever the query changes.
  useEffect(() => {
    setSelectedCats(new Set());
    setSelectedPrice(new Set());
    setSelectedDiscount(new Set());
    setSort('popularity');
  }, [q]);

  // Category facets (grouped case-insensitively).
  const categoryFacets = useMemo(() => {
    const groups = new Map<string, { variants: string[]; count: number }>();
    for (const p of products) {
      const seg = (p.segment || '').trim();
      if (!seg) continue;
      const key = seg.toLowerCase();
      const g = groups.get(key) || { variants: [], count: 0 };
      g.variants.push(seg);
      g.count += 1;
      groups.set(key, g);
    }
    return [...groups.entries()]
      .map(([key, g]) => ({ key, label: pickLabel(g.variants), count: g.count }))
      .sort((a, b) => b.count - a.count);
  }, [products]);

  const priceFacets = useMemo(
    () =>
      PRICE_BUCKETS.map((b, i) => ({
        ...b,
        index: i,
        count: products.filter((p) => priceOf(p) >= b.min && priceOf(p) < b.max).length,
      })).filter((b) => b.count > 0),
    [products]
  );

  const discountFacets = useMemo(
    () =>
      DISCOUNT_THRESHOLDS.map((t) => ({
        threshold: t,
        count: products.filter((p) => discountOf(p) >= t).length,
      })).filter((d) => d.count > 0),
    [products]
  );

  const filtered = useMemo(() => {
    const minDiscount = selectedDiscount.size ? Math.min(...selectedDiscount) : 0;
    let list = products.filter((p) => {
      if (selectedCats.size && !selectedCats.has((p.segment || '').trim().toLowerCase())) return false;
      if (selectedPrice.size) {
        const price = priceOf(p);
        const inAny = [...selectedPrice].some((i) => price >= PRICE_BUCKETS[i].min && price < PRICE_BUCKETS[i].max);
        if (!inAny) return false;
      }
      if (selectedDiscount.size && discountOf(p) < minDiscount) return false;
      return true;
    });

    list = [...list];
    if (sort === 'price-asc') list.sort((a, b) => priceOf(a) - priceOf(b));
    else if (sort === 'price-desc') list.sort((a, b) => priceOf(b) - priceOf(a));
    else if (sort === 'discount') list.sort((a, b) => discountOf(b) - discountOf(a));
    return list;
  }, [products, selectedCats, selectedPrice, selectedDiscount, sort]);

  const toggle = <T,>(set: Set<T>, val: T, setter: (s: Set<T>) => void) => {
    const next = new Set(set);
    next.has(val) ? next.delete(val) : next.add(val);
    setter(next);
  };

  const activeFilterCount = selectedCats.size + selectedPrice.size + selectedDiscount.size;
  const clearAll = () => {
    setSelectedCats(new Set());
    setSelectedPrice(new Set());
    setSelectedDiscount(new Set());
  };

  const FilterSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="border-b border-slate-100 py-4 first:pt-0">
      <h3 className="text-sm font-bold text-slate-900 mb-3">{title}</h3>
      {children}
    </div>
  );

  const Checkbox = ({
    checked,
    onChange,
    label,
    count,
  }: {
    checked: boolean;
    onChange: () => void;
    label: string;
    count: number;
  }) => (
    <label className="flex items-center gap-2.5 py-1 cursor-pointer group">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="w-4 h-4 rounded border-slate-300 text-[#e63946] focus:ring-[#e63946] accent-[#e63946]"
      />
      <span className="text-sm text-slate-700 group-hover:text-slate-900 flex-1">{label}</span>
      <span className="text-xs text-slate-400">({count})</span>
    </label>
  );

  const Sidebar = (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-base font-black text-slate-900">Filters</h2>
        {activeFilterCount > 0 && (
          <button type="button" onClick={clearAll} className="text-xs font-semibold text-[#e63946] hover:underline">
            Clear all
          </button>
        )}
      </div>

      {categoryFacets.length > 0 && (
        <FilterSection title="Category">
          {categoryFacets.map((c) => (
            <Checkbox
              key={c.key}
              checked={selectedCats.has(c.key)}
              onChange={() => toggle(selectedCats, c.key, setSelectedCats)}
              label={c.label}
              count={c.count}
            />
          ))}
        </FilterSection>
      )}

      {priceFacets.length > 0 && (
        <FilterSection title="Price">
          {priceFacets.map((b) => (
            <Checkbox
              key={b.index}
              checked={selectedPrice.has(b.index)}
              onChange={() => toggle(selectedPrice, b.index, setSelectedPrice)}
              label={b.label}
              count={b.count}
            />
          ))}
        </FilterSection>
      )}

      {discountFacets.length > 0 && (
        <FilterSection title="Discount">
          {discountFacets.map((d) => (
            <Checkbox
              key={d.threshold}
              checked={selectedDiscount.has(d.threshold)}
              onChange={() => toggle(selectedDiscount, d.threshold, setSelectedDiscount)}
              label={`${d.threshold}% or more`}
              count={d.count}
            />
          ))}
        </FilterSection>
      )}

      {categoryFacets.length === 0 && priceFacets.length === 0 && discountFacets.length === 0 && (
        <p className="text-sm text-slate-400 py-2">No filters available.</p>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="container mx-auto px-3 sm:px-4 pt-24 sm:pt-28 pb-12">
        {/* Header */}
        <div className="mb-4">
          <p className="text-xs uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5" /> Search results
          </p>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 leading-tight">
            Results for {q ? `"${q}"` : 'all products'}
          </h1>
        </div>

        {!q || q.length < 2 ? (
          <div className="text-center py-16 border border-dashed border-slate-300 rounded-xl bg-white">
            <p className="text-slate-500">Type at least 2 characters to search for products.</p>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row gap-5">
            {/* Sidebar (desktop) */}
            <aside className="hidden lg:block w-64 shrink-0">
              <div className="sticky top-24">{Sidebar}</div>
            </aside>

            {/* Main column */}
            <section className="flex-1 min-w-0">
              {/* Toolbar */}
              <div className="flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3 mb-4">
                <p className="text-sm text-slate-600">
                  {loading ? 'Searching…' : (
                    <>
                      Showing <span className="font-bold text-slate-900">{filtered.length}</span>
                      {total > products.length ? ` of ${total}` : ''} products
                    </>
                  )}
                </p>
                <div className="flex items-center gap-2">
                  {/* Mobile filter button */}
                  <button
                    type="button"
                    onClick={() => setShowFilters(true)}
                    className="lg:hidden inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 border border-slate-200 rounded-lg px-3 py-1.5"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    Filters
                    {activeFilterCount > 0 && (
                      <span className="bg-[#e63946] text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center">
                        {activeFilterCount}
                      </span>
                    )}
                  </button>
                  <div className="relative">
                    <label className="sr-only" htmlFor="sort">Sort by</label>
                    <select
                      id="sort"
                      value={sort}
                      onChange={(e) => setSort(e.target.value as SortKey)}
                      className="appearance-none text-sm font-medium text-slate-700 border border-slate-200 rounded-lg pl-3 pr-8 py-1.5 outline-none focus:border-[#e63946] cursor-pointer"
                    >
                      {SORT_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          Sort: {o.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Results */}
              {loading ? (
                <div className="flex items-center justify-center py-20">
                  <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#e63946]" />
                </div>
              ) : products.length === 0 ? (
                <div className="text-center py-16 border border-dashed border-slate-300 rounded-xl bg-white">
                  <p className="text-slate-500">No products found for &ldquo;{q}&rdquo;.</p>
                </div>
              ) : filtered.length === 0 ? (
                <div className="text-center py-16 border border-dashed border-slate-300 rounded-xl bg-white">
                  <p className="text-slate-500 mb-3">No products match the selected filters.</p>
                  <button type="button" onClick={clearAll} className="text-sm font-semibold text-[#e63946] hover:underline">
                    Clear all filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                  {filtered.map((product) => (
                    <SearchResultCard key={`${product.category ?? 'p'}-${product.id}`} product={product} />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Mobile filter drawer */}
      {showFilters && (
        <div className="fixed inset-0 z-[10000] lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowFilters(false)} />
          <div className="absolute right-0 top-0 h-full w-80 max-w-[85vw] bg-slate-50 overflow-y-auto p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-black text-slate-900">Filters</h2>
              <button type="button" aria-label="Close filters" onClick={() => setShowFilters(false)} className="p-2 rounded-full hover:bg-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            {Sidebar}
            <button
              type="button"
              onClick={() => setShowFilters(false)}
              className="mt-4 w-full h-11 rounded-lg bg-[#e63946] text-white font-bold"
            >
              Show {filtered.length} results
            </button>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#e63946]" />
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
