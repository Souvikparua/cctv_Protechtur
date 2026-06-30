"use client"

import React from "react"
import { Suspense } from "react"
import { useState, useEffect, useRef } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname, useSearchParams, useRouter } from "next/navigation"
import { UserCircle, Menu, X, ShoppingCart, Truck, LogOut, ChevronDown, ChevronRight, Gift, CircleHelp, Edit3, MapPin, Search, MoreVertical, Home, Wrench, FileText, LocateFixed, Loader2, Clock, Camera, Lock, MessageSquare, Network, Monitor, Box, Package } from "lucide-react"
import SearchBar from './search/SearchBar'
import { cn } from "@/lib/utils"
import { useCart } from "./cart-context"
import { CustomerAuthModal } from "./customer-auth-modal"
import { HelpDeskModal } from "./help-desk-modal"

function NavbarComponent() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const router = useRouter()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false)
  const [isHelpDeskOpen, setIsHelpDeskOpen] = useState(false)
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false)
  const [isMoreOpen, setIsMoreOpen] = useState(false)
  const [isLocationOpen, setIsLocationOpen] = useState(false)
  const [isNavbarVisible, setIsNavbarVisible] = useState(true)
  const [customerName, setCustomerName] = useState<string | null>(null)
  const [deliveryLocation, setDeliveryLocation] = useState<string | null>(null)
  const [locationInput, setLocationInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [detectingLocation, setDetectingLocation] = useState(false)
  const [locationError, setLocationError] = useState('')
  const { cartCount, setIsCartOpen } = useCart()
  const dropdownRef = useRef<HTMLDivElement>(null)
  const moreRef = useRef<HTMLDivElement>(null)
  const locationRef = useRef<HTMLDivElement>(null)
  const lastScrollYRef = useRef(0)

  // Check if customer is logged in + load saved delivery location
  useEffect(() => {
    setCustomerName(localStorage.getItem('customerName'))
    setDeliveryLocation(localStorage.getItem('deliveryLocation'))
  }, [])

  useEffect(() => {
    const syncCustomerName = () => {
      setCustomerName(localStorage.getItem('customerName'))
    }

    const handleCustomerProfileUpdate = () => {
      syncCustomerName()
    }

    window.addEventListener('storage', syncCustomerName)
    window.addEventListener('customer-profile-updated', handleCustomerProfileUpdate)

    return () => {
      window.removeEventListener('storage', syncCustomerName)
      window.removeEventListener('customer-profile-updated', handleCustomerProfileUpdate)
    }
  }, [])

  // Auto-open auth modal if login query parameter is present
  useEffect(() => {
    const loginParam = searchParams?.get('login')
    if (loginParam === 'true' && !customerName) {
      setIsAuthModalOpen(true)
    }
  }, [searchParams, customerName])

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setIsUserDropdownOpen(false)
      }
      if (moreRef.current && !moreRef.current.contains(target)) {
        setIsMoreOpen(false)
      }
      if (locationRef.current && !locationRef.current.contains(target)) {
        setIsLocationOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  // Hide navbar on downward scroll only on homepage, show again on upward scroll.
  useEffect(() => {
    if (pathname !== "/") {
      setIsNavbarVisible(true)
      return
    }

    lastScrollYRef.current = window.scrollY

    const handleScroll = () => {
      const currentScrollY = window.scrollY

      if (currentScrollY < 8) {
        setIsNavbarVisible(true)
        lastScrollYRef.current = currentScrollY
        return
      }

      if (currentScrollY > lastScrollYRef.current + 4) {
        setIsNavbarVisible(false)
      } else if (currentScrollY < lastScrollYRef.current - 4) {
        setIsNavbarVisible(true)
      }

      lastScrollYRef.current = currentScrollY
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', handleScroll)
    }
  }, [pathname])

  // Lock background scroll while the mobile drawer is open
  useEffect(() => {
    document.body.style.overflow = isMenuOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [isMenuOpen])

  // Handle logout
  const handleLogout = () => {
    localStorage.removeItem('customerToken')
    localStorage.removeItem('customerName')
    localStorage.removeItem('customerEmail')
    setCustomerName(null)
    setIsUserDropdownOpen(false)
    window.location.reload()
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = searchQuery.trim()
    if (q) {
      router.push(`/search?q=${encodeURIComponent(q)}`)
      setIsMenuOpen(false)
    }
  }

  const handleApplyLocation = (e: React.FormEvent) => {
    e.preventDefault()
    const pin = locationInput.trim()
    if (!/^\d{6}$/.test(pin)) {
      setLocationError('Please enter a valid 6-digit PIN code.')
      return
    }
    localStorage.setItem('deliveryLocation', pin)
    setDeliveryLocation(pin)
    setLocationInput('')
    setLocationError('')
    setIsLocationOpen(false)
  }

  // Detect current location via browser geolocation → reverse-geocode to PIN code
  const handleDetectLocation = () => {
    setLocationError('')
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError('Location is not supported by your browser.')
      return
    }
    setDetectingLocation(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords
          const res = await fetch(`/api/geocode?type=reverse&lat=${latitude}&lon=${longitude}`)
          const json = await res.json()
          const postcode = String(json?.data?.address?.postcode || '').replace(/\s/g, '')
          if (/^\d{6}$/.test(postcode)) {
            localStorage.setItem('deliveryLocation', postcode)
            setDeliveryLocation(postcode)
            setIsLocationOpen(false)
          } else {
            setLocationError('Couldn’t detect a PIN code for your location. Please enter it manually.')
          }
        } catch {
          setLocationError('Failed to detect location. Please try again.')
        } finally {
          setDetectingLocation(false)
        }
      },
      (err) => {
        setDetectingLocation(false)
        setLocationError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied. Please enter your PIN manually.'
            : 'Unable to get your location. Please enter your PIN manually.'
        )
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const trackOrderHref = customerName ? "/track-order" : "/guest-track-order"

  const moreLinks = [
    { href: "/", label: "Home", icon: Home },
    { href: "/services", label: "Services", icon: Wrench },
    { href: "/quotation-management", label: "Create Quotation", icon: FileText, highlighted: true },
    { href: trackOrderHref, label: "Track Order", icon: Truck },
  ]

  return (
    <>
    <nav
      className={cn(
        "fixed top-0 left-0 right-0 z-50 bg-white shadow-md rounded-b-2xl transition-transform duration-300",
        (isNavbarVisible || isMenuOpen) ? "translate-y-0" : "-translate-y-full"
      )}
    >
      {/* Thin brand accent line */}
      <div className="h-[3px] w-full bg-[#e63946]" />

      <div className="max-w-7xl mx-auto px-3 sm:px-4">
        <div className="h-16 flex items-center gap-3 sm:gap-5">
          {/* Logo */}
          <Link href="/" className="flex items-center shrink-0">
            <Image
              src="/logo2.png"
              alt="Protechtur Logo"
              width={150}
              height={50}
              className="h-9 sm:h-11 w-auto object-contain"
              priority
            />
          </Link>

          {/* Location selector — desktop */}
          <div className="relative hidden lg:block shrink-0" ref={locationRef}>
            <button
              type="button"
              onClick={() => setIsLocationOpen((v) => !v)}
              className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <MapPin className="w-5 h-5 text-[#e63946] shrink-0" />
              <span className="text-left leading-tight">
                <span className="block text-[11px] font-medium text-slate-400">
                  {deliveryLocation ? 'Deliver to' : 'Location not set'}
                </span>
                <span className="flex items-center gap-0.5 text-sm font-semibold text-[#e63946]">
                  {deliveryLocation ? `PIN ${deliveryLocation}` : 'Select delivery location'}
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </span>
            </button>

            {isLocationOpen && (
              <div className="absolute left-0 mt-2 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 z-50">
                <p className="text-sm font-bold text-slate-900">Choose your delivery location</p>
                <p className="text-xs text-slate-500 mt-0.5 mb-3">Detect automatically or enter your PIN code.</p>

                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={detectingLocation}
                  className="w-full flex items-center justify-center gap-2 h-10 rounded-lg border border-[#e63946] text-[#e63946] hover:bg-red-50 text-sm font-bold transition-colors disabled:opacity-60"
                >
                  {detectingLocation ? <Loader2 className="w-4 h-4 animate-spin" /> : <LocateFixed className="w-4 h-4" />}
                  {detectingLocation ? 'Detecting…' : 'Detect my location'}
                </button>

                <div className="flex items-center gap-3 my-3">
                  <span className="h-px flex-1 bg-slate-200" />
                  <span className="text-[11px] font-medium text-slate-400">or enter manually</span>
                  <span className="h-px flex-1 bg-slate-200" />
                </div>

                <form onSubmit={handleApplyLocation} className="flex gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={locationInput}
                    onChange={(e) => { setLocationInput(e.target.value.replace(/\D/g, '')); setLocationError('') }}
                    placeholder="6-digit PIN code"
                    className="flex-1 h-10 rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-[#e63946]"
                  />
                  <button type="submit" className="h-10 px-4 rounded-lg bg-[#e63946] hover:bg-[#d62839] text-white text-sm font-bold transition-colors">
                    Apply
                  </button>
                </form>

                {locationError && (
                  <p className="mt-2 text-xs font-medium text-red-600">{locationError}</p>
                )}
              </div>
            )}
          </div>

          {/* Search — desktop (live autocomplete, full width) */}
          <SearchBar
            variant="inline"
            placeholder="Search for cameras, DVRs, brands…"
            className="hidden md:block flex-1 max-w-2xl mx-auto"
          />

          {/* Right actions — desktop */}
          <div className="hidden md:flex items-center gap-1 lg:gap-2 shrink-0 ml-auto">
            {/* Login / account */}
            {customerName ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
                  className="flex items-center gap-1.5 px-2 py-2 rounded-lg hover:bg-slate-50 text-slate-700 hover:text-slate-900 transition-colors"
                >
                  <UserCircle className="w-6 h-6 shrink-0" />
                  <span className="text-sm font-semibold max-w-[7rem] truncate">{customerName}</span>
                  <ChevronDown className={cn("w-4 h-4 transition-transform", isUserDropdownOpen && "rotate-180")} />
                </button>

                {isUserDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden z-50">
                    <button
                      onClick={() => { router.push('/customer/dashboard'); setIsUserDropdownOpen(false) }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-slate-700 hover:bg-slate-50 hover:text-[#e63946] text-sm font-medium transition-colors"
                    >
                      <Gift size={18} />
                      <span>Rewards</span>
                    </button>
                    <button
                      onClick={() => { router.push('/customer/profile'); setIsUserDropdownOpen(false) }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-slate-700 hover:bg-slate-50 hover:text-slate-950 text-sm font-medium transition-colors"
                    >
                      <Edit3 size={18} />
                      <span>Edit Profile</span>
                    </button>
                    <div className="border-t border-slate-200"></div>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-3 px-4 py-3 text-red-600 hover:bg-red-50 text-sm font-medium transition-colors"
                    >
                      <LogOut size={18} />
                      <span>Logout</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="flex items-center gap-1.5 px-2 py-2 rounded-lg hover:bg-slate-50 text-slate-700 hover:text-[#e63946] transition-colors"
              >
                <UserCircle className="w-6 h-6 shrink-0" />
                <span className="text-sm font-semibold">Login Now</span>
              </button>
            )}

            {/* Track Order */}
            <Link
              href={trackOrderHref}
              className="flex items-center gap-1.5 px-2 py-2 rounded-lg hover:bg-slate-50 text-slate-700 hover:text-[#e63946] transition-colors"
            >
              <Truck className="w-6 h-6 shrink-0" />
              <span className="text-sm font-semibold">Track Order</span>
            </Link>

            {/* Cart */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="relative flex items-center gap-1.5 px-2 py-2 rounded-lg hover:bg-slate-50 text-slate-700 hover:text-[#e63946] transition-colors"
              aria-label="Shopping cart"
            >
              <span className="relative">
                <ShoppingCart className="w-6 h-6 shrink-0" />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-[#e63946] text-white text-[10px] min-w-[1.05rem] h-[1.05rem] px-1 flex items-center justify-center rounded-full font-bold shadow">
                    {cartCount}
                  </span>
                )}
              </span>
              <span className="text-sm font-semibold">Cart</span>
            </button>

            {/* More menu (3-dot) */}
            <div className="relative" ref={moreRef}>
              <button
                onClick={() => setIsMoreOpen((v) => !v)}
                className="p-2 rounded-lg hover:bg-slate-50 text-slate-700 transition-colors"
                aria-label="More menu"
              >
                <MoreVertical className="w-6 h-6" />
              </button>

              {isMoreOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden z-50 py-1">
                  {moreLinks.map((link) => (
                    <Link
                      key={link.label}
                      href={link.href}
                      onClick={() => setIsMoreOpen(false)}
                      className={cn(
                        "flex items-center gap-3 px-4 py-2.5 text-sm font-semibold transition-colors",
                        link.highlighted ? "text-[#e63946] hover:bg-red-50" : "text-slate-700 hover:bg-slate-50 hover:text-[#e63946]"
                      )}
                    >
                      <link.icon className="w-4 h-4 shrink-0" />
                      {link.label}
                    </Link>
                  ))}
                  <div className="border-t border-slate-100 my-1" />
                  <button
                    onClick={() => { setIsHelpDeskOpen(true); setIsMoreOpen(false) }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#e63946] transition-colors"
                  >
                    <CircleHelp className="w-4 h-4 shrink-0" />
                    Help Desk
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Mobile actions */}
          <div className="flex md:hidden items-center gap-0.5 ml-auto shrink-0">
            <SearchBar variant="icon" />
            <button
              onClick={() => setIsCartOpen(true)}
              className="relative p-2 rounded-full hover:bg-slate-100 text-slate-700"
              aria-label="Shopping cart"
            >
              <ShoppingCart className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-[#e63946] text-white text-[9px] min-w-[1rem] h-4 px-1 flex items-center justify-center rounded-full font-bold">
                  {cartCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="text-slate-900 p-2 hover:bg-slate-100 rounded-full transition-colors"
              aria-label="Toggle menu"
            >
              {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>
      </div>

      {/* Category bar — homepage only (desktop) */}
      {pathname === '/' && (
        <div className="hidden md:block">
          <div className="max-w-7xl mx-auto px-4">
            <div className="flex items-center justify-start lg:justify-between gap-1 overflow-x-auto scrollbar-hide">
              {[
                { label: "24/7 Support", icon: Clock, badge: true, href: "/services" },
                { label: "CCTV", icon: Camera, img: "/cctv_icon.png", href: "/categories" },
                { label: "Biometric", icon: Lock, img: "/biometric_icon.png", href: "/categories" },
                { label: "GPS Tracking", icon: MapPin, img: "/gps_device.png", href: "/categories" },
                { label: "Fire Alarm", icon: Wrench, img: "/fire_alarm.png", href: "/categories" },
                { label: "Intercom", icon: MessageSquare, img: "/intercom_icon.png", href: "/categories" },
                { label: "Motion", icon: Network, img: "/motion_icon.png", href: "/categories" },
                { label: "PA System", icon: Monitor, img: "/PA_System.png", href: "/categories" },
                { label: "Accessories", icon: Box, href: "/categories" },
                { label: "Bulk Orders", icon: Package, badge: true, href: "/quotation-management" },
              ].map((item, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => router.push(item.href)}
                  className="group relative flex flex-col items-center gap-1 px-2.5 py-2 shrink-0"
                >
                  {item.badge && (
                    <span className="absolute top-0.5 right-0 bg-amber-400 text-[7px] font-black text-slate-900 px-1 rounded-sm leading-[1.5]">NEW</span>
                  )}
                  <span className="h-9 flex items-center justify-center">
                    {item.img ? (
                      <Image src={item.img} alt={item.label} width={35} height={35} className="w-[35px] h-[35px] object-contain" />
                    ) : (
                      <item.icon className="w-5 h-5 text-slate-600 group-hover:text-[#e63946] transition-colors" strokeWidth={1.6} />
                    )}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-700 group-hover:text-[#e63946] whitespace-nowrap transition-colors">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </nav>

    {/* Mobile Side Drawer */}
    <div className={cn(
      "fixed inset-0 z-[9999] md:hidden transition-opacity duration-300",
      isMenuOpen ? "opacity-100" : "opacity-0 pointer-events-none"
    )}>
      <div
        className="absolute inset-0 bg-black/40"
        onClick={() => setIsMenuOpen(false)}
        aria-hidden="true"
      />
      <div className={cn(
        "absolute right-0 top-0 z-[10000] h-full w-80 max-w-[85vw] bg-white shadow-2xl border-l border-slate-200 flex flex-col transition-transform duration-300",
        isMenuOpen ? "translate-x-0" : "translate-x-full"
      )}>
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-slate-100 shrink-0">
          <Image
            src="/logo2.png"
            alt="Protechtur Logo"
            width={120}
            height={40}
            className="h-8 w-auto object-contain"
          />
          <button
            onClick={() => setIsMenuOpen(false)}
            className="p-2 rounded-full hover:bg-slate-100"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-6">
          {/* Mobile search */}
          <form onSubmit={handleSearchSubmit} className="mt-4 flex">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products..."
              className="flex-1 h-11 rounded-l-lg border border-r-0 border-slate-300 px-3 text-sm outline-none focus:border-[#e63946]"
            />
            <button type="submit" className="h-11 w-12 rounded-r-lg bg-[#e63946] flex items-center justify-center" aria-label="Search">
              <Search className="w-5 h-5 text-white" />
            </button>
          </form>

          {/* Mobile location */}
          <button
            type="button"
            onClick={handleDetectLocation}
            disabled={detectingLocation}
            className="mt-3 w-full flex items-center justify-center gap-2 h-11 rounded-xl border border-[#e63946] text-[#e63946] text-sm font-bold disabled:opacity-60"
          >
            {detectingLocation ? <Loader2 className="w-4 h-4 animate-spin" /> : <LocateFixed className="w-4 h-4" />}
            {detectingLocation ? 'Detecting…' : 'Detect my location'}
          </button>
          <form onSubmit={handleApplyLocation} className="mt-2 flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5">
            <MapPin className="w-5 h-5 text-[#e63946] shrink-0" />
            <input
              type="text"
              maxLength={6}
              value={locationInput}
              onChange={(e) => { setLocationInput(e.target.value.replace(/\D/g, '')); setLocationError('') }}
              placeholder={deliveryLocation ? `Deliver to PIN ${deliveryLocation}` : 'Set delivery PIN code'}
              className="flex-1 bg-transparent text-sm outline-none"
            />
            <button type="submit" className="text-xs font-bold text-[#e63946]">Apply</button>
          </form>
          {locationError && (
            <p className="mt-2 text-xs font-medium text-red-600">{locationError}</p>
          )}

          <div className="mt-5 flex flex-col gap-1.5">
            {moreLinks.map((link) => {
              const isActive = pathname === link.href
              const linkStyle = link.highlighted
                ? "!bg-[#e63946] text-white"
                : isActive ? "bg-slate-100 text-[#e63946]" : "text-slate-700 hover:bg-slate-50"
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  onClick={() => setIsMenuOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all duration-200",
                    linkStyle
                  )}
                >
                  <link.icon className="w-4 h-4 shrink-0" />
                  {link.label}
                </Link>
              )
            })}

            <div className="my-1 border-t border-slate-100" />

            <button
              onClick={() => { setIsCartOpen(true); setIsMenuOpen(false) }}
              className="relative flex items-center gap-3 px-4 py-3 bg-slate-100 text-slate-900 hover:bg-slate-200 rounded-2xl text-sm font-semibold transition-colors"
            >
              <ShoppingCart className="w-4 h-4" />
              Cart
              {cartCount > 0 && (
                <span className="ml-auto bg-[#e63946] text-white text-xs w-5 h-5 flex items-center justify-center rounded-full font-bold">
                  {cartCount}
                </span>
              )}
            </button>

            <button
              onClick={() => { setIsHelpDeskOpen(true); setIsMenuOpen(false) }}
              className="flex items-center gap-3 px-4 py-3 bg-slate-100 text-slate-900 hover:bg-slate-200 rounded-2xl text-sm font-semibold transition-colors"
            >
              <CircleHelp className="w-4 h-4" />
              Help Desk
            </button>

            <div className="my-1 border-t border-slate-100" />

            {customerName ? (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-3 px-4 py-3 bg-slate-50 text-slate-900 rounded-2xl text-sm font-bold">
                  <UserCircle size={18} />
                  <span className="truncate">{customerName}</span>
                </div>
                <button
                  onClick={() => { router.push('/customer/profile'); setIsMenuOpen(false) }}
                  className="flex items-center gap-3 px-4 py-3 bg-slate-100 text-slate-900 hover:bg-slate-200 rounded-2xl text-sm font-semibold transition-colors"
                >
                  <Edit3 size={16} />
                  Edit Profile
                </button>
                <button
                  onClick={() => { router.push('/customer/dashboard'); setIsMenuOpen(false) }}
                  className="flex items-center gap-3 px-4 py-3 bg-slate-100 text-slate-900 hover:bg-slate-200 rounded-2xl text-sm font-semibold transition-colors"
                >
                  <Gift size={16} />
                  Rewards
                </button>
                <button
                  onClick={() => { handleLogout(); setIsMenuOpen(false) }}
                  className="flex items-center gap-3 px-4 py-3 bg-red-50 text-red-600 hover:bg-red-100 rounded-2xl text-sm font-semibold transition-colors"
                >
                  <LogOut size={16} />
                  Logout
                </button>
              </div>
            ) : (
              <button
                onClick={() => { setIsAuthModalOpen(true); setIsMenuOpen(false) }}
                className="flex items-center gap-3 px-4 py-3 bg-[#e63946] text-white rounded-2xl text-sm font-bold transition-colors"
              >
                <UserCircle size={16} />
                Login Now / Register
              </button>
            )}
          </div>
        </div>
      </div>
    </div>

    {/* Customer Auth Modal */}
    <CustomerAuthModal
      isOpen={isAuthModalOpen}
      onClose={() => setIsAuthModalOpen(false)}
    />

    <HelpDeskModal
      open={isHelpDeskOpen}
      onOpenChange={setIsHelpDeskOpen}
    />
    </>
  )
}

function NavbarFallback() {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white shadow-md rounded-b-2xl">
      <div className="h-[3px] w-full bg-[#e63946]" />
      <div className="max-w-7xl mx-auto px-4">
        <div className="h-16 flex items-center">
          <Link href="/" className="flex items-center">
            <Image
              src="/logo2.png"
              alt="Protechtur Logo"
              width={150}
              height={50}
              className="h-10 w-auto object-contain"
            />
          </Link>
        </div>
      </div>
    </nav>
  )
}

function NavbarWithSuspense() {
  return (
    <Suspense fallback={<NavbarFallback />}>
      <NavbarComponent />
    </Suspense>
  )
}

// Memoize the Navbar component to prevent unnecessary re-renders
export const Navbar = React.memo(NavbarWithSuspense)
Navbar.displayName = 'Navbar'
