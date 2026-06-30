'use client';

import { motion } from 'framer-motion';
import Image from 'next/image';
import { Button } from '@/components/ui/button';

// Shared customer-facing product card used by every category listing page.
// Per spec, the customer sees ONLY (in this order):
//   1. Product image
//   2. Description (bold)
//   3. Model
//   4. MRP (strikethrough)
//   5. Sale to Cust ex GST
//   6. Sale to Cust with GST
export interface CustomerProductCardData {
  id: number;
  name: string;            // Model
  image: string;
  description?: string | null;
  originalPrice?: number | null;  // MRP
  saleExGst?: number | null;      // Sale to Cust ex GST
  price: number;                  // Sale to Cust with GST
  priceNote?: string | null;
}

export function CustomerProductCard({
  product,
  index = 0,
  onAddToCart,
  onBuyNow,
}: {
  product: CustomerProductCardData;
  index?: number;
  onAddToCart: () => void;
  onBuyNow: () => void;
}) {
  const mrp = product.originalPrice != null ? Number(product.originalPrice) : null;
  const saleExGst = product.saleExGst != null ? Number(product.saleExGst) : null;
  const withGst = Number(product.price);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className="bg-white rounded-lg shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden group flex flex-col h-full"
    >
      {/* 1. Product Image */}
      <div className="relative h-56 bg-slate-100">
        <Image
          src={product.image || '/prod1.jpg'}
          alt={product.name}
          fill
          className="object-cover group-hover:scale-105 transition-transform duration-500"
        />
      </div>

      {/* Product Info */}
      <div className="p-5 flex-1 flex flex-col">
        {/* 2. Description (bold) */}
        {product.description && (
          <p className="font-bold text-slate-900 mb-2 line-clamp-3">{product.description}</p>
        )}

        {/* 3. Model */}
        <p className="text-sm text-slate-600 mb-4">{product.name}</p>

        {/* push price block to the bottom for a consistent grid */}
        <div className="flex-1" />

        {/* 4-6. Price block */}
        <div className="mb-4 space-y-1">
          {/* 4. MRP (strikethrough) */}
          {mrp != null && mrp > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">MRP:</span>
              <span className="text-sm text-slate-400 line-through">RS {mrp.toLocaleString()}</span>
            </div>
          )}
          {/* 5. Sale to Cust ex GST */}
          {saleExGst != null && saleExGst > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Sale to Cust ex GST:</span>
              <span className="text-sm font-medium text-slate-700">RS {saleExGst.toLocaleString()}</span>
            </div>
          )}
          {/* 6. Sale to Cust with GST */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Sale to Cust with GST:</span>
            <span className="text-xl font-bold text-slate-900">RS {withGst.toLocaleString()}</span>
            {product.priceNote && <span className="text-[10px] text-slate-500">{product.priceNote}</span>}
          </div>
        </div>

        {/* Buttons */}
        <div className="flex gap-2">
          <Button onClick={onAddToCart} className="flex-1 bg-slate-700 hover:bg-slate-800 text-white">
            Add to Cart
          </Button>
          <Button onClick={onBuyNow} className="flex-1 bg-[#e63946] hover:bg-[#d62839] text-white">
            Buy Now
          </Button>
        </div>
      </div>
    </motion.div>
  );
}
