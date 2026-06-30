'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ShoppingCart, Package, Minus, Plus, Check, Star } from 'lucide-react'
import { useCart } from '@/components/cart-context'

export type SearchProduct = {
  id: number | string
  category?: string | null
  name: string
  image_url?: string | null
  retail_price?: number | null
  original_price?: number | null
  company?: string | null
  segment?: string | null
  rating?: number | null
  reviews?: number | null
  in_stock?: boolean | null
}

export function SearchResultCard({ product }: { product: SearchProduct }) {
  const { addToCart, updateCartQuantity, setIsCartOpen } = useCart()
  const router = useRouter()
  const [qty, setQty] = useState(1)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    setIsLoggedIn(!!localStorage.getItem('customerToken'))
  }, [])

  const price = Number(product.retail_price || 0)
  const original = product.original_price != null ? Number(product.original_price) : null
  const discountPct =
    original != null && original > price && price > 0
      ? Math.round(((original - price) / original) * 100)
      : 0
  const hasDiscount = discountPct >= 1
  const category = product.segment || ''

  const buildItem = () => ({
    id: String(product.id),
    name: product.name,
    price,
    image: product.image_url || '/pdt.png',
    category,
    quantity: qty,
  })

  const handleAddToCart = () => {
    if (!isLoggedIn) {
      alert('Please login or register to add items to cart')
      sessionStorage.setItem('redirectAfterLogin', window.location.pathname)
      router.push('/?login=true')
      return
    }
    addToCart(buildItem())
    // Force the exact chosen quantity even if the item was already in the cart.
    updateCartQuantity(String(product.id), category, qty)
    setAdded(true)
    setIsCartOpen(true)
    setTimeout(() => setAdded(false), 1200)
  }

  const handleBuyNow = () => {
    localStorage.setItem('buyNowCart', JSON.stringify([buildItem()]))
    router.push('/buy-now')
  }

  const rating = product.rating != null ? Number(product.rating) : null
  const reviews = product.reviews != null ? Number(product.reviews) : 0

  return (
    <div className="group relative flex flex-col border border-slate-200 rounded-xl bg-white overflow-hidden hover:shadow-lg transition-shadow">
      {hasDiscount && (
        <span className="absolute top-2 left-2 z-10 bg-[#e63946] text-white text-[11px] font-bold px-2 py-0.5 rounded">
          {discountPct}% OFF
        </span>
      )}

      {/* Image */}
      <div className="block h-44 bg-slate-50 p-3">
        <img
          src={product.image_url || '/pdt.png'}
          alt={product.name}
          className="h-full w-full object-contain group-hover:scale-105 transition-transform"
          onError={(e) => {
            ;(e.currentTarget as HTMLImageElement).src = '/pdt.png'
          }}
        />
      </div>

      <div className="flex flex-col flex-1 p-3">
        {product.company && (
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 truncate">
            {product.company}
          </p>
        )}
        <p className="text-sm font-medium text-slate-900 leading-snug line-clamp-2 min-h-10">
          {product.name}
        </p>

        {rating != null && reviews > 0 && (
          <span className="mt-1 inline-flex items-center gap-1 self-start bg-green-600 text-white text-[11px] font-bold px-1.5 py-0.5 rounded">
            {rating.toFixed(1)} <Star className="w-3 h-3 fill-white" />
            <span className="font-medium text-green-50">({reviews})</span>
          </span>
        )}

        {/* Price */}
        <div className="mt-2 flex items-baseline gap-2 flex-wrap">
          <span className="text-xl font-black text-slate-900">
            {price > 0 ? `₹${price.toLocaleString('en-IN')}` : 'Price on request'}
          </span>
          {hasDiscount && (
            <>
              <span className="text-sm text-slate-400 line-through">
                ₹{original!.toLocaleString('en-IN')}
              </span>
              <span className="text-xs font-bold text-green-600">{discountPct}% OFF</span>
            </>
          )}
        </div>

        {/* Quantity stepper */}
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Qty</span>
          <div className="inline-flex items-center rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="p-1.5 hover:bg-slate-100 rounded-l-lg disabled:opacity-40"
              disabled={qty <= 1}
              aria-label="Decrease quantity"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="min-w-8 text-center text-sm font-semibold text-slate-900">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(99, q + 1))}
              className="p-1.5 hover:bg-slate-100 rounded-r-lg"
              aria-label="Increase quantity"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={handleAddToCart}
            className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
          >
            {added ? <Check className="w-4 h-4" /> : <ShoppingCart className="w-4 h-4" />}
            {added ? 'Added' : 'Add to Cart'}
          </button>
          <button
            type="button"
            onClick={handleBuyNow}
            className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-lg bg-[#e63946] hover:bg-[#d62839] text-white text-xs font-bold transition-colors"
          >
            <Package className="w-4 h-4" />
            Buy Now
          </button>
        </div>
      </div>
    </div>
  )
}

export default SearchResultCard
