'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ShoppingCart, Package } from 'lucide-react'
import { useCart } from './cart-context'

interface ProductBuyActionsProps {
  id: string | number
  name: string
  price: number
  image?: string | null
  category?: string | null
}

/**
 * Add to Cart / Buy Now buttons for the product detail page.
 * Mirrors the behavior of ProductCard so the search → product → buy flow is
 * consistent with the rest of the storefront.
 */
export function ProductBuyActions({ id, name, price, image, category }: ProductBuyActionsProps) {
  const { addToCart, setIsCartOpen } = useCart()
  const router = useRouter()
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [isAdding, setIsAdding] = useState(false)

  useEffect(() => {
    setIsLoggedIn(!!localStorage.getItem('customerToken'))
  }, [])

  const handleAddToCart = () => {
    if (!isLoggedIn) {
      alert('Please login or register to add items to cart')
      sessionStorage.setItem('redirectAfterLogin', window.location.pathname)
      router.push('/?login=true')
      return
    }

    setIsAdding(true)
    addToCart({
      id: String(id),
      name,
      price,
      image: image || '/pdt.png',
      category: category || '',
    })
    setTimeout(() => {
      setIsAdding(false)
      setIsCartOpen(true)
    }, 300)
  }

  const handleBuyNow = () => {
    const params = new URLSearchParams({
      productId: String(id),
      productName: name,
      price: String(price),
    })
    router.push(`/buy-now?${params.toString()}`)
  }

  return (
    <div className="mt-8 flex flex-col sm:flex-row gap-3">
      <button
        type="button"
        onClick={handleAddToCart}
        disabled={isAdding}
        className="flex-1 flex items-center justify-center gap-2 h-12 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold transition-colors disabled:opacity-70"
      >
        <ShoppingCart className="w-5 h-5" />
        {isAdding ? 'Added!' : 'Add to Cart'}
      </button>
      <button
        type="button"
        onClick={handleBuyNow}
        className="flex-1 flex items-center justify-center gap-2 h-12 rounded-xl bg-[#e63946] hover:bg-[#d62839] text-white font-bold transition-colors"
      >
        <Package className="w-5 h-5" />
        Buy Now
      </button>
    </div>
  )
}

export default ProductBuyActions
