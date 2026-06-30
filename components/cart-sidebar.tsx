'use client';

import { useState, useEffect } from 'react';
import { X, ShoppingBag, Trash2, Minus, Plus, Camera, Lock, MapPin, Wrench, MessageSquare, Monitor } from 'lucide-react';
import { useCart } from './cart-context';
import { Button } from './ui/button';
import Image from 'next/image';
import { useRouter } from 'next/navigation';

export function CartSidebar() {
  const { cart, removeFromCart, updateCartQuantity, clearCart, cartTotal, isCartOpen, setIsCartOpen } = useCart();
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    setIsLoggedIn(!!localStorage.getItem('customerToken') || !!localStorage.getItem('customerName'));
  }, [isCartOpen]);

  const handleLoginNow = () => {
    setIsCartOpen(false);
    router.push('/?login=true');
  };

  const handleContinueShopping = () => {
    setIsCartOpen(false);
    router.push('/categories');
  };

  const handleBuyNow = () => {
    if (cart.length === 0) return;
    
    // Store cart items for checkout
    localStorage.setItem('cartCheckout', JSON.stringify(cart));
    setIsCartOpen(false);
    router.push('/cart-checkout');
  };

  if (!isCartOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div 
        className="fixed inset-0 bg-black/50 z-40"
        onClick={() => setIsCartOpen(false)}
      />
      
      {/* Sidebar */}
      <div className="fixed right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl z-50 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-[#e63946]" />
            <h2 className="text-xl font-bold text-slate-900">Shopping Cart</h2>
            <span className="bg-[#e63946] text-white text-xs px-2 py-1 rounded-full">
              {cart.length}
            </span>
          </div>
          <button 
            onClick={() => setIsCartOpen(false)}
            className="p-2 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-4">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-4">
              {/* Illustration */}
              <div className="relative w-56 h-44 mb-2">
                <span className="absolute top-1 left-10 w-9 h-9 rounded-full bg-violet-100 flex items-center justify-center shadow-sm"><Camera className="w-4 h-4 text-violet-500" /></span>
                <span className="absolute top-0 right-12 w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center shadow-sm"><Lock className="w-4 h-4 text-amber-500" /></span>
                <span className="absolute top-10 left-2 w-8 h-8 rounded-full bg-sky-100 flex items-center justify-center shadow-sm"><MapPin className="w-4 h-4 text-sky-500" /></span>
                <span className="absolute top-8 right-2 w-9 h-9 rounded-full bg-emerald-100 flex items-center justify-center shadow-sm"><Wrench className="w-4 h-4 text-emerald-500" /></span>
                <span className="absolute top-20 left-6 w-7 h-7 rounded-full bg-rose-100 flex items-center justify-center shadow-sm"><MessageSquare className="w-3.5 h-3.5 text-rose-500" /></span>
                <span className="absolute top-[4.5rem] right-7 w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center shadow-sm"><Monitor className="w-3.5 h-3.5 text-indigo-500" /></span>
                {/* Shopping bag */}
                <svg viewBox="0 0 120 120" className="absolute bottom-3 left-1/2 -translate-x-1/2 w-24 h-24">
                  <path d="M42 50 V40 a18 18 0 0 1 36 0 V50" fill="none" stroke="#e63946" strokeWidth="6" strokeLinecap="round" />
                  <path d="M30 48 H90 L84 104 a6 6 0 0 1 -6 5 H36 a6 6 0 0 1 -6 -5 Z" fill="#e63946" />
                  <path d="M46 64 q14 12 28 0" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
                </svg>
                {/* Shadow */}
                <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-28 h-3 rounded-full bg-slate-200/70 blur-[2px]" />
              </div>

              <h3 className="text-xl font-black text-slate-900">Your cart is currently empty!</h3>
              <p className="mt-2 text-sm text-slate-400">Add your favourite product to proceed</p>

              <div className="mt-7 w-full space-y-3">
                {!isLoggedIn && (
                  <Button onClick={handleLoginNow} className="w-full h-12 rounded-lg bg-[#e63946] hover:bg-[#d62839] text-white font-bold uppercase tracking-wide">
                    Login Now
                  </Button>
                )}
                <Button onClick={handleContinueShopping} className="w-full h-12 rounded-lg bg-red-50 hover:bg-red-100 text-[#e63946] font-bold uppercase tracking-wide">
                  Continue Shopping
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {cart.map((item) => (
                <div key={`${item.id}-${item.category}`} className="flex gap-3 p-3 border rounded-lg hover:border-[#e63946] transition-colors">
                  {item.image && (
                    <div className="relative w-16 h-16 shrink-0 bg-slate-100 rounded">
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        className="object-cover rounded"
                      />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-slate-900 truncate">{item.name}</h3>
                    {item.category && (
                      <p className="text-xs text-slate-500 mt-1">{item.category}</p>
                    )}
                    <div className="flex items-center gap-2 mt-1">
                      <p className="text-[#e63946] font-bold">RS {item.price.toLocaleString()}</p>
                      <span className="text-xs bg-slate-100 px-2 py-0.5 rounded">x{item.quantity || 1}</span>
                    </div>
                    <div className="mt-2 inline-flex items-center rounded-lg border border-slate-200">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.id, item.category, (item.quantity || 1) - 1)}
                        className="p-1.5 hover:bg-slate-100"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="min-w-8 text-center text-sm font-semibold text-slate-900">{item.quantity || 1}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.id, item.category, (item.quantity || 1) + 1)}
                        className="p-1.5 hover:bg-slate-100"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={() => removeFromCart(item.id, item.category)}
                    className="p-2 hover:bg-red-50 rounded-lg text-red-600 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className="border-t p-4 space-y-3">
            <div className="flex justify-between items-center text-lg font-bold">
              <span className="text-slate-900">Total:</span>
              <span className="text-[#e63946]">RS {cartTotal.toLocaleString()}</span>
            </div>
            
            <Button
              onClick={handleBuyNow}
              className="w-full bg-[#e63946] hover:bg-[#d62839] text-white"
            >
              Buy Now
            </Button>
            
            <button
              onClick={clearCart}
              className="w-full text-sm text-slate-600 hover:text-slate-900"
            >
              Clear Cart
            </button>
          </div>
        )}
      </div>
    </>
  );
}
