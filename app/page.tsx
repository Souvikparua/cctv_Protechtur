"use client";
import { useState, useEffect, useMemo, useRef, Suspense } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { useCart } from "@/components/cart-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import ThumbnailCarousel from "@/components/ui/thumbnail-carousel";
import { SplineSceneBasic } from "@/components/ui/demo";
import Image from "next/image";
import {
  motion,
  type Variants,
} from "framer-motion";

import {
  Shield,
  MapPin,
  Star,
  DollarSign,
  Search,
  Camera,
  Network,
  Settings,
  Monitor,
  HardDrive,
  MessageSquare,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  Plus,
  Minus,
  Box,
  Cable,
  Smartphone,
  User,
  FileText,
  Lock,
  Check,
  Wrench,
  Calendar,
  Zap,
  Truck,
  Headphones,
  ArrowRight,
  Clock,
  Mail,
  BadgeCheck,
  Percent,
  Flame,
  ShoppingCart,
  Heart
} from "lucide-react";

// --- DATA CONSTANTS ---
// Fallback constants in case API fails
const FALLBACK_BRANDS = ["Hikvision", "CP Plus", "Honeywell", "Dahua"];

const CHANNEL_DETAILS: Record<number, string[]> = {
  4: ["Supports up to 4 Cameras", "1080p/5MP Lite Resolution", "1 SATA Port (Up to 6TB)", "H.265+ Compression"],
  8: ["Supports up to 8 Cameras", "5MP Real-time Resolution Support", "1 SATA Port (Up to 10TB)", "Smart Search Features"],
  16: ["Supports up to 16 Cameras", "4K Output / 5MP Multi-channel", "2 SATA Ports (Up to 20TB)", "Advanced Analytics"]
};

const FALLBACK_TECH_TYPE_PRICES: Record<string, number> = {
  "HD Non Audio": 1200,
  "HD Audio": 1500,
  "HD Smart Hybrid": 1800,
  "HD Full Color": 2200,
};

const FALLBACK_STORAGE_OPTIONS = [
  { label: "500GB", price: 2200 },
  { label: "1TB", price: 4100 },
  { label: "2TB", price: 6200 },
  { label: "4TB", price: 9800 },
];

const CABLE_OPTIONS = [
  { label: "None", price: 0 },
  { label: "90 Meters Roll", price: 1800 },
  { label: "180 Meters Roll", price: 3200 },
  { label: "305 Meters Roll", price: 5500 },
];

const ACCESSORY_PRICES: Record<string, number> = {
  "BNC Connectors (Pack)": 450,
  "DC Pins (Pack)": 250,
  "SMPS Power Box": 1200,
};

const fadeInUp: Variants = {
  hidden: { opacity: 0, y: 60 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] },
  },
};

const heroVariants: Variants = {
  hidden: { opacity: 0, scale: 0.95 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: 1, ease: [0.16, 1, 0.3, 1] },
  },
};

const BlinkingDot = () => (
  <span className="inline-flex items-center mr-3">
    <span className="relative flex h-3 w-3">
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#e63946] opacity-75"></span>
      <span className="relative inline-flex rounded-full h-3 w-3 bg-[#e63946]"></span>
    </span>
  </span>
);

// --- LANDING PAGE UI DATA (presentational only) ---
const HERO_FEATURE_CARDS = [
  { title: "Smart & Handy Cameras", icon: Camera, bg: "from-violet-100 via-violet-50 to-white", accent: "text-violet-600", link: "/categories" },
  { title: "Latest Recording Systems", icon: HardDrive, bg: "from-amber-100 via-amber-50 to-white", accent: "text-amber-600", link: "/categories" },
  { title: "Modern & Stylish Domes", icon: Shield, bg: "from-sky-100 via-sky-50 to-white", accent: "text-sky-600", link: "/categories" },
];

const CATEGORY_CARDS = [
  { icon: Camera, label: "CCTV Cameras", count: "120+ products", tint: "bg-red-50", ring: "text-[#e63946]", link: "/categories" },
  { icon: Lock, label: "Biometric Access", count: "45+ products", tint: "bg-blue-50", ring: "text-blue-600", link: "/categories" },
  { icon: MapPin, label: "GPS Systems", count: "30+ products", tint: "bg-emerald-50", ring: "text-emerald-600", link: "/categories" },
  { icon: Wrench, label: "Fire Alarms", count: "25+ products", tint: "bg-orange-50", ring: "text-orange-600", link: "/categories" },
  { icon: MessageSquare, label: "Intercoms", count: "18+ products", tint: "bg-violet-50", ring: "text-violet-600", link: "/categories" },
  { icon: Monitor, label: "PA Systems", count: "22+ products", tint: "bg-cyan-50", ring: "text-cyan-600", link: "/categories" },
];

const KIT_FEATURES = [
  "4K Ultra HD with Color Night Vision",
  "Mobile App Remote Live View",
  "AI Human & Motion Detection",
  "Up to 2TB Storage Included",
  "Weatherproof IP67 Build Quality",
];

const ARTICLES = [
  { title: "How to choose the right CCTV for your home", tag: "Buying Guide", img: "/cc.jpg", link: "/services" },
  { title: "HD vs IP cameras — which is better in 2026?", tag: "Comparison", img: "/ae.png", link: "/services" },
  { title: "5 smart tips to secure your business premises", tag: "Security Tips", img: "/hero1.jpg", link: "/services" },
];

const HERO_PROMO_CARDS = HERO_FEATURE_CARDS;

const TRUST_FEATURES = [
  { icon: Truck, title: "Fast Delivery", desc: "Quick dispatch across India" },
  { icon: BadgeCheck, title: "Genuine Products", desc: "100% authentic & warranted" },
  { icon: Percent, title: "Bulk & Dealer Pricing", desc: "Best rates for businesses" },
  { icon: Headphones, title: "Expert Support", desc: "Help before & after install" },
];

const B2B_FEATURES = [
  { icon: Box, title: "Bulk Orders", desc: "Volume discounts for projects & resellers." },
  { icon: FileText, title: "GST Invoicing", desc: "Proper invoices for full input-tax credit." },
  { icon: Shield, title: "Dealer Program", desc: "Partner with us for wholesale pricing." },
  { icon: Headphones, title: "Dedicated Support", desc: "Priority help for business accounts." },
];

const BRAND_LOGOS = [
  { src: "/brands/hikvision.png", name: "Hikvision" },
  { src: "/brands/cpplus.jpg", name: "CP Plus" },
  { src: "/brands/dahua.jpg", name: "Dahua" },
  { src: "/brands/godrej.png", name: "Godrej" },
  { src: "/brands/prama.jpg", name: "Prama" },
  { src: "/brands/secure.jpg", name: "Secure" },
  { src: "/brands/zebronics.webp", name: "Zebronics" },
  { src: "/brands/daichi.jpg", name: "Daichi" },
];

// Self-contained daily countdown for the "Deals of the Day" banner (UI only)
function CountdownTimer() {
  const [time, setTime] = useState({ hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      const diff = Math.max(0, end.getTime() - now.getTime());
      setTime({
        hours: Math.floor(diff / 3600000),
        minutes: Math.floor((diff % 3600000) / 60000),
        seconds: Math.floor((diff % 60000) / 1000),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const box = (value: number, label: string) => (
    <div className="flex flex-col items-center">
      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white text-[#e63946] flex items-center justify-center text-2xl sm:text-3xl font-black shadow-lg tabular-nums">
        {String(value).padStart(2, "0")}
      </div>
      <span className="mt-1.5 text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-white/80">{label}</span>
    </div>
  );

  return (
    <div className="flex items-center gap-3 sm:gap-4">
      {box(time.hours, "Hours")}
      <span className="text-2xl font-black text-white/70 -mt-4">:</span>
      {box(time.minutes, "Min")}
      <span className="text-2xl font-black text-white/70 -mt-4">:</span>
      {box(time.seconds, "Sec")}
    </div>
  );
}

// Self-contained newsletter signup (UI only — shows confirmation locally)
function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          setSubscribed(true);
          setEmail("");
        }
      }}
      className="w-full max-w-md"
    >
      {subscribed ? (
        <div className="flex items-center gap-3 bg-white/10 border border-white/20 rounded-2xl px-5 py-4 text-white">
          <CheckCircle2 className="w-6 h-6 text-green-400 shrink-0" />
          <span className="text-sm font-semibold">You&apos;re subscribed! Watch your inbox for deals.</span>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              className="w-full h-14 pl-12 pr-4 rounded-full bg-white text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-[#e63946]"
            />
          </div>
          <Button type="submit" className="h-14 px-8 rounded-full bg-[#e63946] hover:bg-[#d62839] text-white font-bold shrink-0">
            Subscribe
          </Button>
        </div>
      )}
    </form>
  );
}

// Scrolling promo marquee (UI only)
function Marquee() {
  const items = [
    "Incredible Deals Await",
    "Unbelievable Discounts",
    "Shop More, Save More",
    "Genuine Products Only",
    "Free Installation Support",
  ];
  const row = (
    <div className="flex items-center gap-10 px-5 shrink-0">
      {items.map((t, i) => (
        <span key={i} className="flex items-center gap-3 text-sm font-bold uppercase tracking-wider">
          <Star className="w-4 h-4 shrink-0" fill="currentColor" /> {t}
        </span>
      ))}
    </div>
  );
  return (
    <div className="bg-[#e63946] text-white py-3 overflow-hidden print:hidden">
      <div className="flex w-max animate-marquee">
        {row}
        {row}
      </div>
    </div>
  );
}

// Deal-of-the-day countdown (days/hours/min/sec) — UI only
function DealCountdown({ endsInDays = 3 }: { endsInDays?: number }) {
  const [t, setT] = useState({ d: 0, h: 0, m: 0, s: 0 });
  useEffect(() => {
    const end = Date.now() + endsInDays * 86400000;
    const tick = () => {
      const diff = Math.max(0, end - Date.now());
      setT({
        d: Math.floor(diff / 86400000),
        h: Math.floor((diff % 86400000) / 3600000),
        m: Math.floor((diff % 3600000) / 60000),
        s: Math.floor((diff % 60000) / 1000),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endsInDays]);
  const cell = (v: number, l: string) => (
    <div className="flex flex-col items-center bg-slate-100 rounded-md px-2 py-1 min-w-[2.6rem]">
      <span className="text-sm font-black text-slate-900 tabular-nums leading-none">{String(v).padStart(2, "0")}</span>
      <span className="text-[9px] uppercase text-slate-400 mt-0.5">{l}</span>
    </div>
  );
  return (
    <div className="flex items-center gap-1.5">
      {cell(t.d, "Days")}
      {cell(t.h, "Hrs")}
      {cell(t.m, "Min")}
      {cell(t.s, "Sec")}
    </div>
  );
}

// Auto-rotating promotional hero carousel — banners managed from the admin panel
type HeroBanner = {
  id: number;
  title: string;
  image_url: string;
  link_url: string;
};

function HeroCarousel() {
  const router = useRouter();
  const [banners, setBanners] = useState<HeroBanner[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = banners.length;

  useEffect(() => {
    let cancelled = false;
    fetch('/api/hero-banners', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.success && Array.isArray(data.banners)) {
          setBanners(data.banners);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep the active index valid if the banner list changes.
  useEffect(() => {
    setActive((a) => (count === 0 ? 0 : a % count));
  }, [count]);

  useEffect(() => {
    if (paused || count <= 1) return;
    const id = setInterval(() => setActive((a) => (a + 1) % count), 5000);
    return () => clearInterval(id);
  }, [paused, count]);

  const go = (i: number) => setActive(((i % count) + count) % count);

  const openLink = (link: string) => {
    const url = (link || "").trim();
    if (!url) return;
    if (/^https?:\/\//i.test(url)) {
      window.open(url, "_blank", "noopener,noreferrer");
    } else {
      router.push(url.startsWith("/") ? url : `/${url}`);
    }
  };

  // Nothing to show until an admin adds at least one active banner.
  if (!loaded || count === 0) return null;

  return (
    <div
      className="relative overflow-hidden rounded-2xl bg-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="flex transition-transform duration-700 ease-out" style={{ transform: `translateX(-${active * 100}%)` }}>
        {banners.map((b) => (
          <button
            type="button"
            key={b.id}
            onClick={() => openLink(b.link_url)}
            aria-label={b.title || "Promotional banner"}
            className={`w-full shrink-0 block focus:outline-none ${b.link_url ? "cursor-pointer" : "cursor-default"}`}
          >
            <img
              src={b.image_url}
              alt={b.title || "Promotional banner"}
              className="w-full h-[200px] sm:h-[300px] md:h-[360px] object-cover"
            />
          </button>
        ))}
      </div>

      {count > 1 && (
        <>
          {/* Arrows */}
          <button type="button" onClick={() => go(active - 1)} aria-label="Previous slide" className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/90 hover:bg-white shadow-md flex items-center justify-center text-slate-700 hover:text-[#e63946] z-10">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button type="button" onClick={() => go(active + 1)} aria-label="Next slide" className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/90 hover:bg-white shadow-md flex items-center justify-center text-slate-700 hover:text-[#e63946] z-10">
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Dots */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 z-10">
            {banners.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Go to slide ${i + 1}`}
                onClick={() => go(i)}
                className={`h-2 rounded-full transition-all ${i === active ? 'w-6 bg-[#e63946]' : 'w-2 bg-slate-400/60 hover:bg-slate-500'}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

type BestsellerProduct = {
  id: number;
  product_name: string;
  brand_name: string;
  base_price: number;
  original_price: number | null;
  price_note: string;
  image: string | null;
  product_description: string;
  product_specifications: string;
  segment: string;
  sold: number;
};

type BusinessBestsellerSection = {
  business_key: string;
  business_name: string;
  products: BestsellerProduct[];
};

const mapBestsellerProduct = (product: any): BestsellerProduct => ({
  id: Number(product.id) || 0,
  product_name: product.product_name || '',
  brand_name: product.brand_name || '',
  base_price: Number(product.base_price) || 0,
  original_price: product.original_price !== null ? Number(product.original_price) || null : null,
  price_note: product.price_note || '',
  image: product.image || '/pdt.png',
  product_description: product.product_description || '',
  product_specifications: product.product_specifications || '',
  segment: product.segment || 'CCTV',
  sold: Number(product.sold) || 0,
});

export default function HomePage() {
  const router = useRouter();
  const { addToCart, setIsCartOpen } = useCart();

  // --- NEW STATE: BOOKING TYPE ---
  const [bookingType, setBookingType] = useState<string | null>(null);

  // --- QUOTATION SETTINGS STATE (from API) ---
  const [quotationSettings, setQuotationSettings] = useState<any>(null);
  const [loadingSettings, setLoadingSettings] = useState(true);

  // Dynamic data from API
  const BRANDS = useMemo(() => {
    return quotationSettings?.brands?.map((b: any) => b.name) || FALLBACK_BRANDS;
  }, [quotationSettings]);

  const STORAGE_OPTIONS = useMemo(() => {
    return quotationSettings?.storage?.map((s: any) => ({ 
      label: s.capacity, 
      price: parseFloat(s.price) || 0,
      hd_price: parseFloat(s.hd_price) || parseFloat(s.price) || 0,
      ip_price: parseFloat(s.ip_price) || parseFloat(s.price) || 0
    })) || FALLBACK_STORAGE_OPTIONS;
  }, [quotationSettings]);

  const CABLE_PRICES = useMemo(() => {
    const prices: Record<string, number> = { "None": 0 };
    if (quotationSettings?.cables) {
      quotationSettings.cables.forEach((c: any) => {
        prices[c.name] = parseFloat(c.price);
      });
    }
    return prices;
  }, [quotationSettings]);

  const ACCESSORY_PRICES_DB = useMemo(() => {
    const prices: Record<string, number> = {};
    if (quotationSettings?.accessories) {
      quotationSettings.accessories.forEach((a: any) => {
        prices[a.name] = parseFloat(a.price);
      });
    }
    return prices;
  }, [quotationSettings]);

  const TECH_TYPE_PRICES = useMemo(() => {
    const prices: Record<string, { hd: number, ip: number }> = {};
    if (quotationSettings?.techTypes) {
      quotationSettings.techTypes.forEach((t: any) => {
        prices[t.name] = {
          hd: parseFloat(t.hd_price) || parseFloat(t.base_price) || 0,
          ip: parseFloat(t.ip_price) || parseFloat(t.base_price) || 0
        };
      });
      console.log('📊 Tech Type Prices Loaded:', prices);
    }
    return prices;
  }, [quotationSettings]);

  const CAMERA_TYPES = useMemo(() => {
    const types = quotationSettings?.cameraTypes?.map((c: any) => c.name.trim()) || ["IP", "HD"];
    console.log('📊 Camera Types Available:', types);
    return types;
  }, [quotationSettings]);

  const CHANNEL_OPTIONS = useMemo(() => {
    return quotationSettings?.channels?.map((ch: any) => ({
      value: ch.channel_count,
      label: `${ch.channel_count} Ch`,
      price: parseFloat(ch.price) || 0,
      features: Array.isArray(ch.features) ? ch.features : JSON.parse(ch.features || '[]')
    })) || [
      { value: 4, label: "4 Ch", price: 0, features: [] },
      { value: 8, label: "8 Ch", price: 0, features: [] },
      { value: 16, label: "16 Ch", price: 0, features: [] }
    ];
  }, [quotationSettings]);

  // Base Component Pricing (Camera Type, Brand, Pixel)
  const CAMERA_TYPE_PRICES = useMemo(() => {
    const prices: Record<string, number> = {};
    if (quotationSettings?.cameraTypes) {
      quotationSettings.cameraTypes.forEach((ct: any) => {
        const name = ct.name.trim(); // Trim to handle "HD " -> "HD"
        prices[name] = parseFloat(ct.price) || 0;
      });
      console.log('📊 Camera Type Prices Loaded:', prices);
    }
    return prices;
  }, [quotationSettings]);

  const BRAND_PRICES = useMemo(() => {
    const prices: Record<string, { hd: number, ip: number }> = {};
    if (quotationSettings?.brands) {
      quotationSettings.brands.forEach((b: any) => {
        prices[b.name] = {
          hd: parseFloat(b.hd_price) || 0,
          ip: parseFloat(b.ip_price) || 0
        };
      });
    }
    return prices;
  }, [quotationSettings]);

  const PIXEL_PRICES = useMemo(() => {
    const prices: Record<string, number> = {};
    if (quotationSettings?.pixels) {
      quotationSettings.pixels.forEach((px: any) => {
        prices[px.name] = parseFloat(px.price) || 0;
      });
      console.log('📊 Pixel Prices Loaded:', prices);
    }
    return prices;
  }, [quotationSettings]);

  const PIXEL_OPTIONS = useMemo(() => {
    return quotationSettings?.pixels?.map((p: any) => p.name) || ["2MP", "5MP"];
  }, [quotationSettings]);

  // --- CORE STATE ---
  const [cameraType, setCameraType] = useState("");
  const [brand, setBrand] = useState("");
  const [channels, setChannels] = useState<number | "">("");
  const [pixelDefault, setPixelDefault] = useState("");
  const [modelNumber, setModelNumber] = useState("");
  const [storage, setStorage] = useState("");
  const [location, setLocation] = useState("");
  const [pincode, setPincode] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [cableOption, setCableOption] = useState("None");
  const [hdCableQty, setHdCableQty] = useState(1);
  const [includeAccessories, setIncludeAccessories] = useState(false);
  const [includeInstallation, setIncludeInstallation] = useState(false);

  // --- NEW STATE: Installation Date & Tools Checkbox ---
  const [installationDate, setInstallationDate] = useState("");
  const [useAutomatedTools, setUseAutomatedTools] = useState(false);

  // Lead Verification States
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [custAddress, setCustAddress] = useState("");
  const [custCity, setCustCity] = useState("");
  const [custState, setCustState] = useState("");
  const [custLandmark, setCustLandmark] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [isVerified, setIsVerified] = useState(false);
  const [currentDate, setCurrentDate] = useState("");

  // Availability State
  const [availabilityMessage, setAvailabilityMessage] = useState("");
  
  // Order Submission States
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [createdOrderNumber, setCreatedOrderNumber] = useState("");

  // Bestseller products state
  const [businessBestsellerSections, setBusinessBestsellerSections] = useState<BusinessBestsellerSection[]>([]);
  const [loadingBestsellers, setLoadingBestsellers] = useState(true);
  const [canScrollCategoryLeft, setCanScrollCategoryLeft] = useState(false);
  const [canScrollCategoryRight, setCanScrollCategoryRight] = useState(false);
  const bestsellerScrollRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [bestsellerArrowState, setBestsellerArrowState] = useState<Record<string, { left: boolean; right: boolean }>>({});
  const [bestsellerSearchTerms, setBestsellerSearchTerms] = useState<Record<string, string>>({});
  const [searchingBestsellerSections, setSearchingBestsellerSections] = useState<Record<string, boolean>>({});

  // Initialize with fallback tech types
  const getInitialTechTypes = () => {
    const types = Object.keys(TECH_TYPE_PRICES);
    const initial: any = {};
    const pixels = PIXEL_OPTIONS.length > 0 ? PIXEL_OPTIONS : ["2MP", "5MP"];
    types.forEach(type => {
      const pixelObj: any = {};
      pixels.forEach((px: string) => {
        pixelObj[px] = 0;
      });
      initial[type] = pixelObj;
    });
    return initial;
  };

  const [indoorSubTypes, setIndoorSubTypes] = useState(() => getInitialTechTypes());
  const [outdoorSubTypes, setOutdoorSubTypes] = useState(() => getInitialTechTypes());

  // Effects
  useEffect(() => {
    // Fetch quotation settings from API
    const fetchSettings = async () => {
      try {
        const response = await fetch('/api/quotation-settings', {
          cache: 'no-store',
        });
        if (response.ok) {
          const data = await response.json();
          setQuotationSettings(data);
          // Set default pixel option
          if (data.pixels && data.pixels.length > 0 && !pixelDefault) {
            setPixelDefault(data.pixels[0].name);
          }
        }
      } catch (error) {
        console.error('Failed to fetch quotation settings:', error);
      } finally {
        setLoadingSettings(false);
      }
    };
    fetchSettings();
  }, []);

  // Reinitialize tech types when quotation settings change
  useEffect(() => {
    if (quotationSettings?.techTypes) {
      const types = quotationSettings.techTypes.map((t: any) => t.name);
      const initial: any = {};
      types.forEach((type: string) => {
        initial[type] = { "2MP": 0, "5MP": 0 };
      });
      if (Object.keys(initial).length > 0) {
        setIndoorSubTypes(initial);
        setOutdoorSubTypes(initial);
      }
    }
  }, [quotationSettings]);

  useEffect(() => {
    if (brand && cameraType && channels) {
      const typeCode = cameraType === 'IP' ? 'NX' : 'DX';
      const brandCode = brand.substring(0, 3).toUpperCase();
      setModelNumber(`${brandCode}-${typeCode}-${channels}-${pixelDefault}`);
    } else {
      setModelNumber("");
    }
  }, [brand, cameraType, channels, pixelDefault]);

  const indoorQty: number = useMemo(() => {
    return Object.values(indoorSubTypes).reduce((acc: number, p: any) => {
      return acc + Object.values(p).reduce((sum: number, val: any) => sum + (Number(val) || 0), 0);
    }, 0);
  }, [indoorSubTypes]);
  
  const outdoorQty: number = useMemo(() => {
    return Object.values(outdoorSubTypes).reduce((acc: number, p: any) => {
      return acc + Object.values(p).reduce((sum: number, val: any) => sum + (Number(val) || 0), 0);
    }, 0);
  }, [outdoorSubTypes]);
  
  const totalCameraCount: number = indoorQty + outdoorQty;

  const has5MPCameras = useMemo(() => {
    const check = (sub: any) => {
      return Object.values(sub).some((p: any) => {
        return Object.entries(p).some(([pixel, count]: [string, any]) => pixel !== "2MP" && count > 0);
      });
    };
    return check(indoorSubTypes) || check(outdoorSubTypes);
  }, [indoorSubTypes, outdoorSubTypes]);

  useEffect(() => {
    if (has5MPCameras && PIXEL_OPTIONS.length > 1) {
      // Set to the second pixel option if available (typically 5MP or higher)
      setPixelDefault(PIXEL_OPTIONS[1]);
    }
  }, [has5MPCameras, PIXEL_OPTIONS]);

  useEffect(() => {
    setCurrentDate(new Date().toLocaleDateString());
  }, []);

  useEffect(() => {
    const fetchBestsellers = async () => {
      try {
        setLoadingBestsellers(true);
        const response = await fetch('/api/bestseller-products?grouped=true&limit=10', {
          cache: 'no-store',
        });

        if (!response.ok) {
          setBusinessBestsellerSections([]);
          return;
        }

        const data = await response.json();
        if (data.success && Array.isArray(data.sections)) {
          const mappedSections: BusinessBestsellerSection[] = data.sections.map((section: any) => ({
            business_key: section.business_key || '',
            business_name: section.business_name || 'Bestseller',
            products: Array.isArray(section.products)
              ? section.products.map(mapBestsellerProduct)
              : [],
          }));

          setBusinessBestsellerSections(mappedSections);
        } else {
          setBusinessBestsellerSections([]);
        }
      } catch (error) {
        console.error('Failed to fetch bestseller products:', error);
        setBusinessBestsellerSections([]);
      } finally {
        setLoadingBestsellers(false);
      }
    };

    fetchBestsellers();
  }, []);

  useEffect(() => {
    const container = document.getElementById('categoryScroll');
    if (!container) {
      setCanScrollCategoryLeft(false);
      setCanScrollCategoryRight(false);
      return;
    }

    const updateArrowState = () => {
      const maxScrollLeft = container.scrollWidth - container.clientWidth;
      setCanScrollCategoryLeft(container.scrollLeft > 2);
      setCanScrollCategoryRight(maxScrollLeft - container.scrollLeft > 2);
    };

    updateArrowState();
    container.addEventListener('scroll', updateArrowState, { passive: true });
    window.addEventListener('resize', updateArrowState);

    return () => {
      container.removeEventListener('scroll', updateArrowState);
      window.removeEventListener('resize', updateArrowState);
    };
  }, []);

  const updateBestsellerArrowState = (rowKey: string) => {
    const container = bestsellerScrollRefs.current[rowKey];
    if (!container) {
      return;
    }

    const maxScrollLeft = container.scrollWidth - container.clientWidth;
    const next = {
      left: container.scrollLeft > 2,
      right: maxScrollLeft - container.scrollLeft > 2,
    };

    setBestsellerArrowState((prev) => {
      const current = prev[rowKey];
      if (current && current.left === next.left && current.right === next.right) {
        return prev;
      }
      return { ...prev, [rowKey]: next };
    });
  };

  const scrollBestsellerRow = (rowKey: string, direction: 'left' | 'right') => {
    const container = bestsellerScrollRefs.current[rowKey];
    if (!container) {
      return;
    }

    container.scrollBy({
      left: direction === 'left' ? -360 : 360,
      behavior: 'smooth',
    });
  };

  const handleAddBestsellerToCart = (product: BestsellerProduct) => {
    addToCart({
      id: String(product.id),
      name: product.product_name,
      price: Number(product.base_price) || 0,
      image: product.image || '/pdt.png',
      category: product.segment || 'CCTV',
    });
    setIsCartOpen(true);
  };

  const handleBestsellerBuyNow = (product: BestsellerProduct) => {
    router.push(
      `/buy-now?productId=${product.id}&productName=${encodeURIComponent(product.product_name)}&price=${Number(product.base_price) || 0}`
    );
  };

  const handleBestsellerSegmentSearch = async (section: BusinessBestsellerSection) => {
    const businessKey = section.business_key || 'best-seller';
    const searchTerm = (bestsellerSearchTerms[businessKey] || '').trim();

    try {
      setSearchingBestsellerSections((prev) => ({ ...prev, [businessKey]: true }));

      const params = new URLSearchParams({
        business: businessKey,
        limit: '10',
      });

      if (searchTerm) {
        params.set('search', searchTerm);
      }

      const response = await fetch(`/api/bestseller-products?${params.toString()}`, {
        cache: 'no-store',
      });
      const data = await response.json();

      if (response.ok && data.success && Array.isArray(data.products)) {
        const mappedProducts = data.products.map(mapBestsellerProduct);
        setBusinessBestsellerSections((prev) =>
          prev.map((item) =>
            item.business_key === businessKey ? { ...item, products: mappedProducts } : item
          )
        );
      }
    } catch (error) {
      console.error('Failed to search bestseller products:', error);
    } finally {
      setSearchingBestsellerSections((prev) => ({ ...prev, [businessKey]: false }));
    }
  };

  useEffect(() => {
    const listeners: Array<{ rowKey: string; handler: () => void }> = [];

    businessBestsellerSections.forEach((section, index) => {
      const rowKey = `${section.business_key || 'best-seller'}-${index}`;
      const container = bestsellerScrollRefs.current[rowKey];
      if (!container || section.products.length === 0) {
        return;
      }

      const handler = () => updateBestsellerArrowState(rowKey);
      handler();
      container.addEventListener('scroll', handler, { passive: true });
      listeners.push({ rowKey, handler });
    });

    const handleResize = () => {
      businessBestsellerSections.forEach((section, index) => {
        const rowKey = `${section.business_key || 'best-seller'}-${index}`;
        updateBestsellerArrowState(rowKey);
      });
    };

    window.addEventListener('resize', handleResize);

    return () => {
      listeners.forEach(({ rowKey, handler }) => {
        const container = bestsellerScrollRefs.current[rowKey];
        if (container) {
          container.removeEventListener('scroll', handler);
        }
      });
      window.removeEventListener('resize', handleResize);
    };
  }, [businessBestsellerSections]);

  // --- PRICING LOGIC - Uses Database Prices from Admin Panel ---
  const totalPrice = useMemo(() => {
    if (!cameraType) return 0;
    
    let total = 0;
    
    // Normalize camera type for comparison (remove "Camera" suffix and trim)
    const normalizedCameraType = cameraType.replace(/Camera/gi, '').trim();
    
    // 1. Add Camera Type base price (IP or HD)
    const cameraTypePrice = CAMERA_TYPE_PRICES[cameraType] || CAMERA_TYPE_PRICES[normalizedCameraType] || 0;
    console.log('🔍 Pricing Debug:', {
      selectedCameraType: cameraType,
      normalizedCameraType,
      availablePrices: CAMERA_TYPE_PRICES,
      cameraTypePrice,
      selectedBrand: brand,
      brandPrices: BRAND_PRICES[brand] || 'No brand selected'
    });
    
    // 2. Add Brand price (specific to camera type) - only if brand is selected
    const brandPrice = brand ? (
      normalizedCameraType.toLowerCase().includes('hd')
        ? (BRAND_PRICES[brand]?.hd || 0) 
        : (BRAND_PRICES[brand]?.ip || 0)
    ) : 0;
    
    // 3. Add DVR/NVR price based on selected channel from database
    let channelPrice = 0;
    if (channels) {
      const channelOption = CHANNEL_OPTIONS.find((ch: any) => ch.value === Number(channels));
      channelPrice = channelOption?.price || 0;
    }
    
    // 4. Calculate camera costs based on tech type and pixel from database
    const calculateCost = (subTypes: any) => {
      let cost = 0;
      Object.entries(subTypes).forEach(([type, pixels]: [string, any]) => {
        // Get base price based on camera type (HD or IP)
        const techPrices = TECH_TYPE_PRICES[type];
        const basePrice = normalizedCameraType.toLowerCase().includes('hd')
          ? (techPrices?.hd || 0)
          : (techPrices?.ip || 0);
        
        const pixel2MPPrice = PIXEL_PRICES["2MP"] || 0;
        const pixel5MPPrice = PIXEL_PRICES["5MP"] || 0;
        
        const qty2MP = pixels["2MP"] || 0;
        const qty5MP = pixels["5MP"] || 0;
        
        if (qty2MP > 0 || qty5MP > 0) {
          console.log(`  ${type} (${normalizedCameraType}): base=${basePrice}, 2MP price=${pixel2MPPrice}, 5MP price=${pixel5MPPrice}`);
          console.log(`    2MP: ${qty2MP} x (${basePrice} + ${pixel2MPPrice}) = ${qty2MP * (basePrice + pixel2MPPrice)}`);
          console.log(`    5MP: ${qty5MP} x (${basePrice} + ${pixel5MPPrice}) = ${qty5MP * (basePrice + pixel5MPPrice)}`);
        }
        
        // Calculate cost: (base tech type price + pixel premium) * quantity
        cost += (qty2MP * (basePrice + pixel2MPPrice)) + (qty5MP * (basePrice + pixel5MPPrice));
      });
      return cost;
    };

    const cameraCost = calculateCost(indoorSubTypes) + calculateCost(outdoorSubTypes);
    console.log('📷 Total Camera Cost:', cameraCost);
    
    // 5. Add storage cost from database (HD or IP specific)
    const storageOption = STORAGE_OPTIONS.find((s: any) => s.label === storage);
    const storageCost = storageOption 
      ? (normalizedCameraType.toLowerCase().includes('hd') 
          ? (storageOption.hd_price || storageOption.price || 0)
          : (storageOption.ip_price || storageOption.price || 0))
      : 0;
    
    // 6. Add cable costs from database
    let cableCost = 0;
    if (cableOption && cableOption !== "None") {
      const cablePrice = CABLE_PRICES[cableOption] || 0;
      if (normalizedCameraType.toLowerCase().includes('hd') && cableOption.includes("Cable")) {
        cableCost = hdCableQty * cablePrice;
      } else {
        cableCost = cablePrice;
      }
    }

    // 7. Add accessories cost from database
    let accessoryCost = 0;
    if (includeAccessories && Object.keys(ACCESSORY_PRICES_DB).length > 0) {
      // Sum all accessory prices from database
      Object.values(ACCESSORY_PRICES_DB).forEach((price: number) => {
        accessoryCost += price;
      });
    }

    // 8. Add installation cost (this can be made dynamic too if needed)
    let installationCost = 0;
    if (includeInstallation) {
      const installationPerCamera = totalCameraCount > 8 ? 350 : 400;
      installationCost = totalCameraCount * installationPerCamera;
    }

    // Total = Camera Type + Brand + Channel + Cameras + Storage + Cable + Accessories + Installation
    total = cameraTypePrice + brandPrice + channelPrice + cameraCost + storageCost + cableCost + accessoryCost + installationCost;

    console.log('💰 PRICE BREAKDOWN:');
    console.log(`  Camera Type (${cameraType}): RS ${cameraTypePrice}`);
    console.log(`  Brand (${brand}): RS ${brandPrice}`);
    console.log(`  Channel (${channels}CH): RS ${channelPrice}`);
    console.log(`  Cameras: RS ${cameraCost}`);
    console.log(`  Storage: RS ${storageCost}`);
    console.log(`  Cable: RS ${cableCost}`);
    console.log(`  Accessories: RS ${accessoryCost}`);
    console.log(`  Installation: RS ${installationCost}`);
    console.log(`  ═══════════════════════════`);
    console.log(`  TOTAL: RS ${Math.round(total)}`);

    return Math.round(total);
  }, [cameraType, brand, channels, indoorSubTypes, outdoorSubTypes, storage, cableOption, hdCableQty, includeAccessories, includeInstallation, totalCameraCount, CAMERA_TYPE_PRICES, BRAND_PRICES, PIXEL_PRICES, TECH_TYPE_PRICES, STORAGE_OPTIONS, CABLE_PRICES, ACCESSORY_PRICES_DB, CHANNEL_OPTIONS]);

  // Handlers
  const handleSendOtp = () => {
    if (custName.length < 3 || custPhone.length < 10) {
      alert("Enter a valid name and phone number.");
      return;
    }
    setOtpSent(true);
    alert("Verification Simulation: Enter 1234 to unlock your quote.");
  };

  const handleVerifyOtp = () => {
    if (otpInput === "1234") setIsVerified(true);
    else alert("Invalid Code. Use 1234.");
  };

  const updateQty = (cat: 'indoor' | 'outdoor', type: string, px: '2MP' | '5MP', delta: number) => {
    if (delta > 0 && channels && totalCameraCount + 1 > Number(channels)) {
      alert(`Capacity Reached: Selected ${channels}-Ch recorder supports max ${channels} cameras.`);
      return;
    }
    const setter = cat === 'indoor' ? setIndoorSubTypes : setOutdoorSubTypes;
    setter((prev: any) => ({ ...prev, [type]: { ...prev[type as keyof typeof indoorSubTypes], [px]: Math.max(0, prev[type as keyof typeof indoorSubTypes][px] + delta) } }));
  };

  const handleManualTotal = (cat: 'indoor' | 'outdoor', total: number) => {
    const other: number = cat === 'indoor' ? outdoorQty : indoorQty;
    if (channels && total + other > Number(channels)) {
      alert(`Limit Exceeded: Total cameras cannot exceed ${channels} channels.`);
      return;
    }
    if (pixelDefault === "5MP") setPixelDefault("2MP");
    
    // Create empty object with all available tech types
    const empty: any = {};
    Object.keys(TECH_TYPE_PRICES).forEach(type => {
      empty[type] = { "2MP": 0, "5MP": 0 };
    });
    
    const setter = cat === 'indoor' ? setIndoorSubTypes : setOutdoorSubTypes;
    const firstType = Object.keys(TECH_TYPE_PRICES)[0] || "HD Non Audio";
    setter({ ...empty, [firstType]: { ...empty[firstType], ["2MP"]: total } });
  };

  const checkAvailability = async () => {
    const normalizedPincode = pincode.trim();

    if (!/^\d{6}$/.test(normalizedPincode)) {
      setAvailabilityMessage("Please enter a valid 6-digit PIN code.");
      return;
    }

    try {
      setAvailabilityMessage("Checking availability...");
      const response = await fetch(`/api/pincode-availability?pincode=${encodeURIComponent(normalizedPincode)}`, {
        cache: 'no-store',
      });
      const data = await response.json();

      if (!response.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to check availability');
      }

      setAvailabilityMessage(data.available ? 'Available' : 'Not Available for this pincode.');
    } catch (error) {
      console.error('Availability check failed:', error);
      setAvailabilityMessage('Unable to check availability right now. Please try again.');
    }
  };

  // Handle Tools Redirect
  const handleToolsRedirect = (checked: boolean) => {
    setUseAutomatedTools(checked);
    if (checked) {
      // Small delay for better UX before redirecting
      setTimeout(() => {
        router.push("/tools");
      }, 500);
    }
  };

  const generateBOM = () => {
    const items: { model: string; qty: number; desc: string }[] = [];
    const bCode = brand.substring(0, 3).toUpperCase();
    items.push({ model: modelNumber, qty: 1, desc: `${channels} Channel ${cameraType === 'IP' ? 'NVR' : 'DVR'}` });
    const addCams = (subs: any, label: string) => {
      Object.entries(subs).forEach(([type, pixels]: [string, any], idx) => {
        if (pixels["2MP"] > 0) items.push({ model: `${bCode}-C${idx + 1}-2MP`, qty: pixels["2MP"], desc: `${label} ${type}` });
        if (pixels["5MP"] > 0) items.push({ model: `${bCode}-C${idx + 1}-5MP`, qty: pixels["5MP"], desc: `${label} ${type} (HD)` });
      });
    };
    addCams(indoorSubTypes, "Indoor");
    addCams(outdoorSubTypes, "Outdoor");
    if (storage) items.push({ model: `SURV-HDD-${storage}`, qty: 1, desc: "Surveillance Storage" });
    if (cableOption !== "None") items.push({ model: cableOption.includes("CAT6") ? "IP-CAT6-LAN" : "HD-COAX-31", qty: cameraType === "HD" ? hdCableQty : 1, desc: cableOption });
    if (includeAccessories) items.push({ model: "TECH-ACC-SET", qty: 1, desc: `${cameraType} Accessory Bundle` });
    if (includeInstallation) items.push({ model: "SVC-INSTALL", qty: totalCameraCount, desc: `Professional Service` });
    return items;
  };
  
  const validateForm = () => {
    if (!custName) {
      alert("Please enter your name");
      return false;
    }
    if (!custEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(custEmail)) {
      alert("Please enter a valid email address");
      return false;
    }
    if (!custPhone || !/^\d{10}$/.test(custPhone)) {
      alert("Please enter a valid 10-digit phone number");
      return false;
    }
    if (!custAddress) {
      alert("Please enter your address");
      return false;
    }
    if (!custCity) {
      alert("Please enter your city");
      return false;
    }
    if (!custState) {
      alert("Please enter your state");
      return false;
    }
    if (!pincode || !/^\d{6}$/.test(pincode)) {
      alert("Please enter a valid 6-digit PIN code");
      return false;
    }
    return true;
  };

  const submitOrder = async (paymentMethod: string) => {
    if (!validateForm()) return;

    setOrderSubmitting(true);

    try {
      const billOfMaterials = generateBOM().map(item => ({
        type: item.desc.includes("DVR") || item.desc.includes("NVR") ? "DVR" : 
              item.desc.includes("Camera") ? "Camera" :
              item.desc.includes("Storage") ? "Storage" :
              item.desc.includes("Cable") ? "Cable" :
              item.desc.includes("Accessory") ? "Accessory" : "Installation",
        name: item.model,
        description: item.desc,
        quantity: item.qty,
        unitPrice: 0, // Can calculate per item if needed
        totalPrice: 0
      }));

      const orderData = {
        // Customer Info
        customerName: custName,
        customerPhone: custPhone,
        customerEmail: custEmail,
        
        // Order Type
        orderType: bookingType || 'hd_combo',
        comboId: null,
        
        // Address
        installationAddress: custAddress,
        pincode: pincode,
        city: custCity,
        state: custState,
        landmark: custLandmark,
        
        // Technical Details
        cameraType,
        brand,
        channels,
        dvrModel: modelNumber,
        indoorCameras: indoorSubTypes,
        outdoorCameras: outdoorSubTypes,
        storageSize: storage,
        cableOption,
        includesAccessories: includeAccessories,
        includesInstallation: includeInstallation,
        
        // Dates
        expectedDeliveryDate: deliveryDate || null,
        expectedInstallationDate: installationDate || null,
        
        // Pricing
        subtotal: totalPrice - 1500,
        installationCharges: includeInstallation ? totalCameraCount * (totalCameraCount > 8 ? 350 : 400) : 0,
        deliveryCharges: 0,
        taxAmount: 0,
        discountAmount: 0,
        totalAmount: totalPrice,
        
        // Payment
        paymentMethod: paymentMethod,
        paymentStatus: 'Pending',
        status: 'Pending',
        
        // Bill of Materials
        billOfMaterials
      };

      const response = await fetch('/api/orders/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData),
      });

      const data = await response.json();

      if (data.success) {
        setCreatedOrderNumber(data.order.orderNumber || data.order.order_number);
        setOrderSuccess(true);
        alert(`Order created successfully! Order Number: ${data.order.orderNumber || data.order.order_number}`);
        // Reset form
        setCustName("");
        setCustPhone("");
        setCustEmail("");
        setCustAddress("");
        setCustCity("");
        setCustState("");
        setPincode("");
        setCustLandmark("");
        setIsVerified(false);
      } else {
        alert(`Order creation failed: ${data.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Order submission error:', error);
      alert('Failed to submit order. Please try again.');
    } finally {
      setOrderSubmitting(false);
    }
  };

  const handleCOD = () => submitOrder('cod');
  const handleRazorpay = () => submitOrder('razorpay');
  const bestSellerSectionForSearch = businessBestsellerSections.find(
    (section) => section.business_key === 'best-seller'
  );

  return (
    <div className="bg-white min-h-screen">
      <Suspense fallback={<div className="h-16" />}>
        <Navbar />
      </Suspense>

      {/* Success Modal */}
      {orderSuccess && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-5 sm:p-8"
          >
            <div className="text-center">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="w-12 h-12 text-green-600" />
              </div>
              <h2 className="text-3xl font-black text-slate-900 mb-2">Order Confirmed!</h2>
              <p className="text-slate-600 mb-6">Your order has been successfully placed</p>
              
              <div className="bg-slate-50 rounded-xl p-6 mb-6">
                <p className="text-xs font-bold uppercase text-slate-500 mb-2">Order Number</p>
                <p className="text-2xl font-black text-[#e63946] font-mono">{createdOrderNumber}</p>
                <p className="text-xs text-slate-500 mt-2">Use this to track your order</p>
              </div>

              <div className="space-y-3">
                <Button 
                  onClick={() => window.location.href = '/track-order'}
                  className="w-full bg-[#e63946] text-white font-bold h-14"
                >
                  Track Your Order
                </Button>
                <Button 
                  onClick={() => {
                    setOrderSuccess(false);
                    // Reset form
                    setBookingType(null);
                    setCameraType("");
                    setBrand("");
                    setChannels("");
                    setCustName("");
                    setCustPhone("");
                    setIsVerified(false);
                    setOtpSent(false);
                    setDeliveryDate("");
                    setInstallationDate("");
                    setUseAutomatedTools(false);
                  }}
                  variant="outline"
                  className="w-full h-12"
                >
                  Place Another Order
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* ===== HERO CAROUSEL ===== */}
      <section className="mt-[80px] md:mt-[148px] bg-slate-50 py-6 sm:py-8 print:hidden">
        <div className="max-w-7xl mx-auto px-4">
          <HeroCarousel />
          {/* Sale category tabs */}
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 rounded-2xl bg-white shadow-sm overflow-hidden">
            {[
              { title: "CCTV SALE", off: "Upto 70% OFF", href: "/bestsellers" },
              { title: "BIOMETRIC SALE", off: "Upto 60% OFF", href: "/categories" },
              { title: "DVR / NVR DEALS", off: "Upto 50% OFF", href: "/categories" },
              { title: "ACCESSORIES", off: "Upto 65% OFF", href: "/categories" },
              { title: "BULK OFFERS", off: "Upto 40% OFF", href: "/quotation-management" },
            ].map((t, i) => (
              <button
                key={i}
                type="button"
                onClick={() => router.push(t.href)}
                className="group px-3 py-3.5 text-center transition-colors hover:bg-red-50"
              >
                <p className="text-xs sm:text-sm font-bold text-slate-800 group-hover:text-[#e63946] transition-colors">{t.title}</p>
                <p className="text-[11px] text-slate-500">{t.off}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ===== 3 PROMO BANNERS ===== */}
      <section className="py-8 bg-white print:hidden">
        <div className="max-w-7xl mx-auto px-4 grid sm:grid-cols-3 gap-5">
          {/* Blue */}
          <div className="relative overflow-hidden rounded-xl bg-blue-600 p-6 text-white min-h-[150px] flex flex-col justify-center">
            <span className="inline-block w-fit rounded bg-white/20 px-2 py-0.5 text-[10px] font-bold uppercase">Sale</span>
            <p className="mt-2 text-xs font-semibold text-white/80">Discover Smart</p>
            <h3 className="text-xl font-black leading-tight">Smart Cameras</h3>
            <button type="button" onClick={() => router.push('/categories')} className="mt-3 w-fit rounded-full bg-white px-4 py-1.5 text-xs font-bold text-blue-700 hover:bg-slate-100">Shop Now</button>
            <Camera className="absolute right-3 bottom-3 w-20 h-20 text-white/15" />
          </div>
          {/* Yellow */}
          <div className="relative overflow-hidden rounded-xl bg-amber-400 p-6 text-slate-900 min-h-[150px] flex flex-col justify-center">
            <p className="text-xs font-bold uppercase">Flat 15% OFF</p>
            <h3 className="mt-1 text-xl font-black leading-tight">Biometric Locks</h3>
            <button type="button" onClick={() => router.push('/categories')} className="mt-3 w-fit rounded-full bg-slate-900 px-4 py-1.5 text-xs font-bold text-white hover:bg-slate-800">Shop Now</button>
            <Lock className="absolute right-3 bottom-3 w-20 h-20 text-slate-900/10" />
          </div>
          {/* Red */}
          <div className="relative overflow-hidden rounded-xl bg-[#e63946] p-6 text-white min-h-[150px] flex flex-col justify-center">
            <p className="text-xs font-bold uppercase text-white/90">Flat 15% OFF</p>
            <h3 className="mt-1 text-xl font-black leading-tight">GPS Trackers</h3>
            <button type="button" onClick={() => router.push('/categories')} className="mt-3 w-fit rounded-full bg-white px-4 py-1.5 text-xs font-bold text-[#e63946] hover:bg-slate-100">Shop Now</button>
            <MapPin className="absolute right-3 bottom-3 w-20 h-20 text-white/15" />
          </div>
        </div>
      </section>

      {/* ===== SHOP BY USE-CASE ===== */}
      <section className="py-10 sm:py-12 bg-white print:hidden">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: "Home Security", off: "Up to 30% off", cta: "Shop Now", img: "/cc.jpg" },
              { label: "Outdoor Cameras", off: "Up to 40% off", cta: "For Outdoors", img: "/ae.png" },
              { label: "Business CCTV", off: "Up to 35% off", cta: "For Business", img: "/prod3.jpg" },
              { label: "Smart Surveillance", off: "Up to 25% off", cta: "Explore", img: "/cctv.jpg" },
              { label: "Accessories", off: "Up to 60% off", cta: "Shop Now", img: "/hero1.jpg" },
            ].map((c, i) => (
              <button key={i} type="button" onClick={() => router.push('/categories')} className="group relative overflow-hidden rounded-xl text-left h-44 sm:h-52">
                <img src={c.img} alt={c.label} className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/30 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <p className="text-sm font-bold leading-tight">{c.label}</p>
                  <p className="text-base font-black text-[#ff8b94]">{c.off}</p>
                  <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold group-hover:gap-2 transition-all">+ {c.cta}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ===== WIDE SAVINGS BANNER ===== */}
      <section className="py-8 sm:py-10 bg-white print:hidden">
        <div className="max-w-7xl mx-auto px-4">
          <div className="relative overflow-hidden rounded-2xl bg-linear-to-r from-indigo-600 to-blue-600 px-6 py-8 sm:px-12 sm:py-10">
            <div className="absolute -right-10 -top-10 w-52 h-52 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
            <div className="relative flex flex-col sm:flex-row items-center justify-between gap-5 text-center sm:text-left">
              <div>
                <p className="text-sm font-semibold text-white/80">Big Saving on Top-Selling Cameras</p>
                <h2 className="mt-1 text-2xl sm:text-4xl font-black text-white">Get Up To 85% OFF this Festive Season</h2>
              </div>
              <Button onClick={() => router.push('/bestsellers')} className="h-12 px-8 rounded-full bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold shrink-0">
                Shop Now <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Bestseller Section */}
      <section className="py-16 bg-white border-t border-slate-100">
        <div className="container mx-auto px-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
            <div className="relative">
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900">New Arrival Items</h2>
              <span className="mt-2 block h-1 w-20 rounded-full bg-amber-400" />
            </div>
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
              {bestSellerSectionForSearch && (
                <>
                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      value={bestsellerSearchTerms[bestSellerSectionForSearch.business_key] || ''}
                      onChange={(event) =>
                        setBestsellerSearchTerms((prev) => ({
                          ...prev,
                          [bestSellerSectionForSearch.business_key]: event.target.value,
                        }))
                      }
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          handleBestsellerSegmentSearch(bestSellerSectionForSearch);
                        }
                      }}
                      placeholder="Search Best Sellers"
                      className="h-10 pl-9"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleBestsellerSegmentSearch(bestSellerSectionForSearch)}
                    disabled={!!searchingBestsellerSections[bestSellerSectionForSearch.business_key]}
                    className="w-full sm:w-auto"
                  >
                    <Search className="w-4 h-4" />
                    {searchingBestsellerSections[bestSellerSectionForSearch.business_key] ? 'Searching' : 'Search'}
                  </Button>
                </>
              )}
              <Button
                variant="outline"
                onClick={() => router.push('/bestsellers')}
                className="w-full sm:w-auto"
              >
                View All
              </Button>
            </div>
          </div>

          {loadingBestsellers ? (
            <div className="flex items-center justify-center py-10">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#e63946]"></div>
            </div>
          ) : businessBestsellerSections.some((section) => section.products.length > 0) ? (
            <div className="space-y-10">
              {businessBestsellerSections.filter((section) => section.products.length > 0).map((section, index) => {
                const rowKey = `${section.business_key || 'best-seller'}-${index}`;
                const arrows = bestsellerArrowState[rowKey] || { left: false, right: false };

                return (
                <div key={rowKey}>
                  {section.business_key !== 'best-seller' && (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                      <h3 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-wide">
                        {section.business_name}
                      </h3>
                      <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                        <div className="relative w-full sm:w-64">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                          <Input
                            value={bestsellerSearchTerms[section.business_key] || ''}
                            onChange={(event) =>
                              setBestsellerSearchTerms((prev) => ({
                                ...prev,
                                [section.business_key]: event.target.value,
                              }))
                            }
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') {
                                handleBestsellerSegmentSearch(section);
                              }
                            }}
                            placeholder={`Search ${section.business_name}`}
                            className="h-10 pl-9"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => handleBestsellerSegmentSearch(section)}
                          disabled={!!searchingBestsellerSections[section.business_key]}
                          className="w-full sm:w-auto"
                        >
                          <Search className="w-4 h-4" />
                          {searchingBestsellerSections[section.business_key] ? 'Searching' : 'Search'}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => router.push(`/bestsellers?business=${section.business_key}`)}
                          className="w-full sm:w-auto"
                        >
                          View All
                        </Button>
                      </div>
                    </div>
                  )}

                  {section.products.length === 0 ? (
                    <div className="text-sm text-slate-500 border border-dashed border-slate-300 rounded-xl px-4 py-6">
                      No products selected yet for {section.business_name}.
                    </div>
                  ) : (
                    <div className="relative">
                      {arrows.left && (
                        <button
                          type="button"
                          onClick={() => scrollBestsellerRow(rowKey, 'left')}
                          className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/95 border border-slate-200 shadow-md flex items-center justify-center text-slate-700 hover:text-[#e63946] hover:border-[#e63946] transition-colors"
                          aria-label="Scroll bestsellers left"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                      )}

                      <div
                        ref={(node) => {
                          bestsellerScrollRefs.current[rowKey] = node;
                        }}
                        className="flex gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory scrollbar-hide px-1 py-1"
                      >
                      {section.products.map((product) => (
                        <div
                          key={`${section.business_key}-${product.id}`}
                          className="group min-w-[170px] max-w-[170px] sm:min-w-[200px] sm:max-w-[200px] shrink-0 snap-start bg-white rounded-lg border border-transparent hover:border-slate-200 hover:shadow-md transition-all p-3 text-center"
                        >
                          <div className="relative cursor-pointer" onClick={() => router.push(`/products/${product.id}`)}>
                            {product.original_price !== null && product.original_price > product.base_price && (
                              <span className="absolute top-0 left-0 z-10 bg-[#e63946] text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                                {Math.round(((Number(product.original_price) - product.base_price) / Number(product.original_price)) * 100)}%
                              </span>
                            )}
                            <img
                              src={product.image || '/pdt.png'}
                              alt={product.product_name}
                              className="mx-auto h-32 sm:h-36 w-auto object-contain group-hover:scale-105 transition-transform duration-300"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src = '/pdt.png';
                              }}
                            />
                          </div>
                          <h3
                            className="mt-3 text-xs sm:text-sm text-slate-700 leading-snug line-clamp-2 min-h-[2.5rem] cursor-pointer hover:text-[#e63946] transition-colors"
                            onClick={() => router.push(`/products/${product.id}`)}
                          >
                            {product.product_name}
                          </h3>
                          <div className="mt-1.5 flex items-center justify-center gap-0.5">
                            {[0, 1, 2, 3, 4].map((s) => (
                              <Star key={s} className="w-3 h-3 text-amber-400" fill="currentColor" />
                            ))}
                            <span className="ml-1 text-[11px] text-slate-400">({product.sold})</span>
                          </div>
                          <div className="mt-1.5 flex items-center justify-center gap-2">
                            <span className="text-[#e63946] font-black">RS {product.base_price.toLocaleString()}</span>
                            {product.original_price !== null && product.original_price > product.base_price && (
                              <span className="text-xs text-slate-400 line-through">RS {Number(product.original_price).toLocaleString()}</span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAddBestsellerToCart(product)}
                            className="mt-3 w-full rounded-md bg-amber-400 hover:bg-amber-500 text-slate-900 text-xs font-bold py-2.5 transition-colors"
                          >
                            Add to Cart
                          </button>
                        </div>
                      ))}

                      </div>

                      {arrows.right && (
                        <button
                          type="button"
                          onClick={() => scrollBestsellerRow(rowKey, 'right')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/95 border border-slate-200 shadow-md flex items-center justify-center text-slate-700 hover:text-[#e63946] hover:border-[#e63946] transition-colors"
                          aria-label="Scroll bestsellers right"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )})}
            </div>
          ) : (
            <div className="text-center py-8 border border-dashed border-slate-300 rounded-xl">
              <p className="text-slate-500">No bestseller products available right now.</p>
            </div>
          )}
        </div>
      </section>

      {/* ===== DEAL OF THE DAY ===== */}
      <section className="py-12 sm:py-16 bg-slate-50 print:hidden">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between mb-6">
            <div className="relative">
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900">Deal Of The Day</h2>
              <span className="mt-2 block h-1 w-20 rounded-full bg-amber-400" />
            </div>
            <Button variant="outline" onClick={() => router.push('/bestsellers')} className="rounded-full">View All</Button>
          </div>
          {(() => {
            const dealProducts = (businessBestsellerSections[0]?.products || []).slice(0, 3);
            if (dealProducts.length === 0) {
              return (
                <div className="text-center py-8 border border-dashed border-slate-300 rounded-xl bg-white">
                  <p className="text-slate-500">Hot deals coming soon.</p>
                </div>
              );
            }
            return (
              <div className="grid md:grid-cols-3 gap-5">
                {dealProducts.map((product) => {
                  const discount = product.original_price !== null && product.original_price > product.base_price
                    ? Math.round(((Number(product.original_price) - product.base_price) / Number(product.original_price)) * 100)
                    : 0;
                  return (
                    <div key={product.id} className="flex gap-4 rounded-xl border border-slate-200 bg-white p-4">
                      <div className="relative w-28 sm:w-32 shrink-0 cursor-pointer" onClick={() => router.push(`/products/${product.id}`)}>
                        {discount > 0 && (
                          <span className="absolute top-0 left-0 bg-[#e63946] text-white text-[10px] font-bold px-1.5 py-0.5 rounded">{discount}%</span>
                        )}
                        <img src={product.image || '/pdt.png'} alt={product.product_name} className="h-28 sm:h-32 w-full object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/pdt.png'; }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-bold text-slate-800 leading-snug line-clamp-2 cursor-pointer hover:text-[#e63946]" onClick={() => router.push(`/products/${product.id}`)}>{product.product_name}</h3>
                        <div className="mt-1 flex items-center gap-0.5">
                          {[0, 1, 2, 3, 4].map((s) => <Star key={s} className="w-3 h-3 text-amber-400" fill="currentColor" />)}
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-[#e63946] font-black">RS {product.base_price.toLocaleString()}</span>
                          {discount > 0 && <span className="text-xs text-slate-400 line-through">RS {Number(product.original_price).toLocaleString()}</span>}
                        </div>
                        <div className="mt-2"><DealCountdown endsInDays={3} /></div>
                        <button type="button" onClick={() => handleAddBestsellerToCart(product)} className="mt-3 rounded-md bg-amber-400 hover:bg-amber-500 text-slate-900 text-xs font-bold px-4 py-2 transition-colors">Add to Cart</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </section>

      {/* ===== TRUSTED BRANDS ===== */}
      <section className="py-12 sm:py-16 bg-slate-50 print:hidden">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">Trusted Brands</h2>
            <p className="mt-1 text-slate-500 text-sm">We stock genuine products from the industry&apos;s best</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
            {BRAND_LOGOS.map((b, i) => (
              <button
                key={i}
                type="button"
                onClick={() => router.push('/categories')}
                className="flex items-center justify-center h-20 rounded-2xl bg-white border border-slate-200 p-4 shadow-sm hover:shadow-md hover:border-slate-300 transition-all"
                title={b.name}
              >
                <img src={b.src} alt={b.name} className="max-h-10 max-w-full object-contain grayscale hover:grayscale-0 transition-all" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ===== 2 BOTTOM BANNERS ===== */}
      <section className="py-10 sm:py-12 bg-white print:hidden">
        <div className="max-w-7xl mx-auto px-4 grid md:grid-cols-2 gap-5">
          {/* Consumer */}
          <div className="relative overflow-hidden rounded-2xl bg-[#e63946] p-8 text-white min-h-[180px] flex flex-col justify-center">
            <span className="inline-block w-fit rounded bg-white/20 px-2 py-0.5 text-[10px] font-bold uppercase">Sale</span>
            <p className="mt-2 text-sm font-semibold text-white/85">Discover our Latest Collection</p>
            <h3 className="text-2xl sm:text-3xl font-black leading-tight">Best Quality Cameras</h3>
            <button type="button" onClick={() => router.push('/bestsellers')} className="mt-4 w-fit rounded-full bg-white px-6 py-2 text-sm font-bold text-[#e63946] hover:bg-slate-100">Shop Now</button>
            <Camera className="absolute -right-3 -bottom-3 w-32 h-32 text-white/10" />
          </div>
          {/* Business */}
          <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-indigo-600 to-blue-600 p-8 text-white min-h-[180px] flex flex-col justify-center">
            <p className="text-xs font-bold uppercase text-white/85">For Businesses &amp; Dealers</p>
            <h3 className="mt-1 text-2xl sm:text-3xl font-black leading-tight">Bulk Orders &amp; GST Billing</h3>
            <p className="mt-1 text-sm text-white/80 max-w-xs">Volume discounts, GST invoicing and a dedicated team.</p>
            <button type="button" onClick={() => router.push('/quotation-management')} className="mt-4 w-fit rounded-full bg-amber-400 px-6 py-2 text-sm font-bold text-slate-900 hover:bg-amber-500">Get Bulk Quote</button>
            <Box className="absolute -right-3 -bottom-3 w-32 h-32 text-white/10" />
          </div>
        </div>
      </section>

      {/* Interactive 3D Section (disabled) */}
      {/*
      <section className="bg-white py-24 overflow-hidden">
        <div className="container mx-auto px-4">
          <SplineSceneBasic />
        </div>
      </section>
      */}

      {/* Why Choose Us Section */}
      {/*
      <section className="py-24 bg-slate-50">
        <div className="container mx-auto px-4 text-center">
          <div className="flex items-center justify-center mb-4">
            <BlinkingDot />
            <p className="text-[#e63946] text-xs font-bold tracking-[0.3em] uppercase">Trusted quality</p>
          </div>
          <h2 className="text-4xl font-black text-slate-900 uppercase tracking-wider mb-16">Only the Best for Your Safety</h2>
          <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {[
              { icon: MapPin, title: "Verified Local Experts", desc: "Fast service from dealers within a 5-10km radius." },
              { icon: Star, title: "Rated Performance", desc: "Every dealer is vetted based on past performance scores." },
              { icon: DollarSign, title: "Fixed Pricing", desc: "No hidden costs. Transparent pricing fixed by the platform." }
            ].map((item, i) => (
              <div key={i} className="bg-white border border-slate-100 p-8 rounded-2xl group hover:bg-[#e63946] transition-all cursor-default shadow-sm hover:shadow-xl">
                <item.icon className="w-12 h-12 text-[#e63946] group-hover:text-white mx-auto mb-6 transition-colors" />
                <h3 className="text-xl font-bold text-slate-900 group-hover:text-white uppercase mb-4 transition-colors">{item.title}</h3>
                <p className="text-slate-500 group-hover:text-white/90 text-sm transition-colors">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      */}

      {/* Security Systems Showcase */}
      {/* <section className="py-20 bg-slate-200">
        <div className="max-w-7xl mx-auto px-4 md:px-8">
          <div className="text-center mb-12">
            <div className="flex items-center justify-center gap-3 mb-4">
              <span className="h-px w-14 bg-slate-400" />
              <Camera className="w-5 h-5 text-black" />
              <span className="h-px w-14 bg-slate-400" />
            </div>
            <p className="text-black text-3xl md:text-4xl font-medium mb-2">360 total Security Services</p>
            <h2 className="text-5xl md:text-6xl font-semibold text-[#e63946]">CCTV Surveillance Systems</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {[
              { image: "/imga.jpg", alt: "Door access security" },
              { image: "/imgd.jpg", alt: "Mobile controlled smart lock" },
              { image: "/imgp.jpg", alt: "Bullet camera surveillance" }
            ].map((item, i) => (
              <div key={i} className="relative h-146 overflow-hidden group cursor-pointer">
                <Image
                  src={item.image}
                  alt={item.alt}
                  fill
                  className="object-cover brightness-110 contrast-105 saturate-110 transition-transform duration-500 ease-out group-hover:scale-105 group-active:scale-105"
                />
                <div className="absolute inset-0 bg-black/20" />
                <div className="absolute inset-0 bg-black/45 translate-x-full transition-transform duration-500 ease-out group-hover:translate-x-0 group-active:translate-x-0" />
                <div className="absolute inset-0 flex items-center justify-center px-8 text-center translate-x-full transition-transform duration-500 ease-out group-hover:translate-x-0 group-active:translate-x-0">
                  <p className="text-white font-extrabold text-3xl leading-snug">
                    Suspendisse urna nibh, viverra non, semper suscipit, posuere a, pede. Donec nec justo eget felis facilisis fermentum.
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section> */}

      {/* ===== NEWSLETTER ===== */}
      <section className="py-14 sm:py-20 bg-linear-to-br from-slate-900 via-slate-900 to-[#3a0d12] print:hidden border-t border-white/5">
        <div className="max-w-5xl mx-auto px-4">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="text-center lg:text-left">
              <h2 className="text-3xl sm:text-4xl font-black text-white">Subscribe &amp; save</h2>
              <p className="mt-2 text-slate-300 max-w-md">Get exclusive deals, new arrivals and security tips delivered to your inbox.</p>
            </div>
            <NewsletterForm />
          </div>
        </div>
      </section>

      {/* ===== TRUST STRIP (after newsletter) ===== */}
      <section className="py-8 bg-white border-t border-slate-100 print:hidden">
        <div className="max-w-7xl mx-auto px-4 grid grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { icon: Truck, title: "Easy to buy & return", desc: "Single click to buy & return" },
            { icon: Lock, title: "Secure Payments", desc: "100% payment security" },
            { icon: Headphones, title: "24x7 Support Available", desc: "Support 24 hours a day" },
            { icon: BadgeCheck, title: "Genuine Products", desc: "100% authentic & warranted" },
          ].map((f, i) => (
            <div key={i} className="flex items-center gap-3">
              <f.icon className="w-9 h-9 text-[#e63946] shrink-0" strokeWidth={1.6} />
              <div>
                <p className="text-sm font-bold text-slate-900 leading-tight">{f.title}</p>
                <p className="text-xs text-slate-500">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <Marquee />

      <Footer />
    </div>
  );
}
