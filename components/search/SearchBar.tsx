"use client"

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { Search, X, Loader2, Clock, ArrowUpRight, Mic } from 'lucide-react'
import { useRouter } from 'next/navigation'

type Result = {
  id: string | number
  /** Source category key (e.g. "hd-combo"); ids are only unique *within* a category. */
  category?: string | null
  name: string
  image_url?: string | null
  retail_price?: number | null
  sku?: string | null
}

type SearchApiResponse = {
  products: Result[]
  total?: number
  fuzzy?: boolean
}

type Variant = 'inline' | 'icon'

const RECENT_KEY = 'recentSearches'
const MIN_CHARS = 2

function readRecent(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    return Array.isArray(parsed) ? parsed.slice(0, 8) : []
  } catch {
    return []
  }
}

/**
 * Moglix-style product search: a live autocomplete that fetches matching
 * products from `/api/search` as the user types, shows them in a rich dropdown
 * (thumbnail + name + price), supports keyboard navigation, and remembers recent
 * searches. Pressing Enter (or the search button) opens the full results page.
 *
 *  - variant="inline"  → always-visible search bar (desktop navbar)
 *  - variant="icon"    → search icon that opens a full-width overlay (mobile)
 */
export function SearchBar({
  variant = 'icon',
  className = '',
  placeholder = 'Search for cameras, DVRs, brands…',
}: {
  variant?: Variant
  className?: string
  placeholder?: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [products, setProducts] = useState<Result[]>([])
  const [fuzzy, setFuzzy] = useState(false)
  const [loading, setLoading] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [recent, setRecent] = useState<string[]>([])
  const [listening, setListening] = useState(false)
  const [voiceError, setVoiceError] = useState<string | null>(null)
  const [speechSupported, setSpeechSupported] = useState(false)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const debounceRef = useRef<number | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const voiceTimerRef = useRef<number | null>(null)

  // Close on outside click (inline variant).
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
        setActiveIndex(-1)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  // Refresh recent searches whenever the panel opens.
  useEffect(() => {
    if (open) setRecent(readRecent())
  }, [open])

  // Detect Web Speech API support (client-only) and clean up on unmount.
  useEffect(() => {
    setSpeechSupported(
      typeof window !== 'undefined' &&
        !!(window.SpeechRecognition || window.webkitSpeechRecognition)
    )
    return () => {
      recognitionRef.current?.abort()
      if (voiceTimerRef.current) window.clearTimeout(voiceTimerRef.current)
    }
  }, [])

  // Debounced fetch of live suggestions.
  useEffect(() => {
    const q = query.trim()
    setActiveIndex(-1)

    if (q.length < MIN_CHARS) {
      setProducts([])
      setFuzzy(false)
      setLoading(false)
      if (debounceRef.current) window.clearTimeout(debounceRef.current)
      return
    }

    setLoading(true)
    if (debounceRef.current) window.clearTimeout(debounceRef.current)
    debounceRef.current = window.setTimeout(async () => {
      try {
        abortRef.current?.abort()
        const controller = new AbortController()
        abortRef.current = controller
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}&limit=8`, {
          signal: controller.signal,
        })
        const data: SearchApiResponse = await res.json()
        setProducts(Array.isArray(data?.products) ? data.products : [])
        setFuzzy(Boolean(data?.fuzzy))
      } catch (e) {
        if ((e as Error).name !== 'AbortError') {
          setProducts([])
          setFuzzy(false)
        }
      } finally {
        setLoading(false)
      }
    }, 250)

    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current)
    }
  }, [query])

  const saveRecent = useCallback((q: string) => {
    try {
      const next = [q, ...readRecent().filter((s) => s.toLowerCase() !== q.toLowerCase())].slice(0, 8)
      localStorage.setItem(RECENT_KEY, JSON.stringify(next))
      setRecent(next)
    } catch {
      /* ignore */
    }
  }, [])

  const close = useCallback(() => {
    setOpen(false)
    setActiveIndex(-1)
  }, [])

  const goToResults = useCallback(
    (raw?: string) => {
      const q = (raw ?? query).trim()
      if (!q) return
      saveRecent(q)
      close()
      setQuery(q)
      router.push(`/search?q=${encodeURIComponent(q)}`)
    },
    [query, router, saveRecent, close]
  )

  const goToProduct = useCallback(
    (p: Result) => {
      saveRecent(query.trim())
      close()
      router.push(`/products/${p.id}`)
    },
    [query, router, saveRecent, close]
  )

  // Web Speech API: voice → text → fill the box → run the existing search.
  const startVoice = useCallback(() => {
    const SR =
      typeof window !== 'undefined'
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : undefined
    if (!SR) {
      setVoiceError('Voice search is not supported in this browser. Try Chrome or Edge.')
      return
    }
    setVoiceError(null)
    try {
      const recognition = new SR()
      recognition.lang = 'en-IN'
      recognition.interimResults = true
      recognition.continuous = false
      recognition.maxAlternatives = 1

      recognition.onstart = () => {
        setListening(true)
        setOpen(true)
      }

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let transcript = ''
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript
        }
        transcript = transcript.trim()
        // Live-fill the existing search box as the customer speaks.
        setQuery(transcript)

        const last = event.results[event.results.length - 1]
        if (last?.isFinal && transcript) {
          // Briefly show the recognised text, then trigger the existing search.
          if (voiceTimerRef.current) window.clearTimeout(voiceTimerRef.current)
          voiceTimerRef.current = window.setTimeout(() => goToResults(transcript), 350)
        }
      }

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        setListening(false)
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError('Microphone access is blocked. Allow it in your browser settings to search by voice.')
        } else if (event.error === 'no-speech') {
          setVoiceError("Didn't catch that — tap the mic and try again.")
        } else if (event.error !== 'aborted') {
          setVoiceError('Voice search is unavailable right now. Please type instead.')
        }
      }

      recognition.onend = () => setListening(false)

      recognitionRef.current = recognition
      recognition.start()
    } catch {
      setListening(false)
      setVoiceError('Could not start voice search. Please type instead.')
    }
  }, [goToResults])

  const stopVoice = useCallback(() => {
    recognitionRef.current?.stop()
    setListening(false)
  }, [])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => Math.min(i + 1, products.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(i - 1, -1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (activeIndex >= 0 && products[activeIndex]) goToProduct(products[activeIndex])
      else goToResults()
    } else if (e.key === 'Escape') {
      close()
    }
  }

  const showPanel =
    open && (listening || !!voiceError || query.trim().length >= MIN_CHARS || recent.length > 0)
  const hasQuery = query.trim().length >= MIN_CHARS

  const formatPrice = (price?: number | null) =>
    price != null && price > 0 ? `₹${Number(price).toLocaleString('en-IN')}` : null

  /* ---------------------------------------------------------------- Dropdown */
  const Panel = (
    <div className="max-h-[70vh] sm:max-h-96 overflow-y-auto">
      {/* Voice search status */}
      {listening && (
        <div className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-[#e63946] border-b border-slate-100">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#e63946] opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#e63946]" />
          </span>
          Listening… speak now
        </div>
      )}

      {voiceError && !listening && (
        <div className="px-4 py-3 text-sm text-amber-700 bg-amber-50 border-b border-slate-100">
          {voiceError}
        </div>
      )}

      {/* "Search for …" action row */}
      {hasQuery && (
        <button
          type="button"
          onMouseEnter={() => setActiveIndex(-1)}
          onClick={() => goToResults()}
          className="w-full flex items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-slate-50 border-b border-slate-100"
        >
          <Search className="w-4 h-4 text-[#e63946] shrink-0" />
          <span className="truncate">
            Search for <span className="font-semibold text-slate-900">“{query.trim()}”</span>
          </span>
          <ArrowUpRight className="w-4 h-4 text-slate-400 ml-auto shrink-0" />
        </button>
      )}

      {loading && (
        <div className="flex items-center gap-2 px-4 py-6 text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Searching…
        </div>
      )}

      {!loading && hasQuery && products.length === 0 && (
        <div className="px-4 py-6 text-sm text-slate-500">
          No products found for “{query.trim()}”. Press Enter to search anyway.
        </div>
      )}

      {!loading && fuzzy && products.length > 0 && (
        <div className="px-4 pt-2 text-[11px] font-medium uppercase tracking-wide text-amber-600">
          Showing closest matches
        </div>
      )}

      {!loading && products.length > 0 && (
        <ul role="listbox" aria-label="Product suggestions">
          {products.map((p, idx) => (
            <li
              key={`${p.category ?? 'p'}-${p.id}`}
              role="option"
              aria-selected={activeIndex === idx}
              onMouseEnter={() => setActiveIndex(idx)}
              onClick={() => goToProduct(p)}
              className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer ${
                activeIndex === idx ? 'bg-red-50' : 'hover:bg-slate-50'
              }`}
            >
              <div className="w-11 h-11 rounded-lg border border-slate-100 bg-white shrink-0 overflow-hidden">
                <img
                  src={p.image_url || '/pdt.png'}
                  alt={p.name}
                  className="w-full h-full object-contain p-1"
                  onError={(e) => {
                    ;(e.currentTarget as HTMLImageElement).src = '/pdt.png'
                  }}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-slate-900 truncate">{p.name}</div>
                {p.sku && <div className="text-xs text-slate-400 truncate">SKU: {p.sku}</div>}
              </div>
              {formatPrice(p.retail_price) && (
                <div className="text-sm font-bold text-slate-900 shrink-0">{formatPrice(p.retail_price)}</div>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Recent searches (only when there is no active query) */}
      {!hasQuery && recent.length > 0 && (
        <div className="px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Recent searches</span>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem(RECENT_KEY)
                setRecent([])
              }}
              className="text-xs font-medium text-[#e63946] hover:underline"
            >
              Clear
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {recent.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => goToResults(r)}
                className="flex items-center gap-1.5 text-sm bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1 rounded-full transition-colors"
              >
                <Clock className="w-3 h-3 text-slate-400" />
                {r}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )

  /* --------------------------------------------------------- voice mic button */
  const voiceButton = speechSupported ? (
    <button
      type="button"
      onClick={() => (listening ? stopVoice() : startVoice())}
      aria-label={listening ? 'Stop voice search' : 'Search by voice'}
      title={listening ? 'Listening… tap to stop' : 'Search by voice'}
      className={`shrink-0 p-1.5 rounded-full transition-colors ${
        listening
          ? 'text-[#e63946] bg-red-50 ring-1 ring-[#e63946]/30'
          : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
      }`}
    >
      <Mic className={`w-4 h-4 ${listening ? 'animate-pulse' : ''}`} />
    </button>
  ) : null

  /* ----------------------------------------------------------- icon variant */
  if (variant === 'icon') {
    return (
      <>
        <button
          type="button"
          aria-label="Search"
          className={`p-2 rounded-full hover:bg-slate-100 transition-colors ${className}`}
          onClick={() => {
            setOpen(true)
            setTimeout(() => inputRef.current?.focus(), 50)
          }}
        >
          <Search className="w-5 h-5 text-slate-700" />
        </button>

        {open && (
          <div className="fixed inset-0 z-[10000]" role="dialog" aria-modal="true">
            <div className="absolute inset-0 bg-black/40" onClick={close} aria-hidden="true" />
            <div className="absolute top-0 left-0 right-0 bg-white shadow-xl">
              <div className="flex items-center gap-2 p-3 border-b border-slate-100">
                <div className="flex items-center flex-1 h-11 rounded-lg border border-slate-300 px-3 focus-within:border-[#e63946]">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={onKeyDown}
                    placeholder={listening ? 'Listening…' : placeholder}
                    aria-label="Search products"
                    className="flex-1 px-2 text-sm outline-none bg-transparent"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Clear search"
                      className="shrink-0 p-1 rounded-full hover:bg-slate-100"
                    >
                      <X className="w-4 h-4 text-slate-400" />
                    </button>
                  )}
                  {voiceButton}
                </div>
                <button
                  type="button"
                  onClick={close}
                  className="text-sm font-semibold text-slate-600 px-2 shrink-0"
                >
                  Cancel
                </button>
              </div>
              {Panel}
            </div>
          </div>
        )}
      </>
    )
  }

  /* --------------------------------------------------------- inline variant */
  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          goToResults()
        }}
        className="flex w-full"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            placeholder={listening ? 'Listening…' : placeholder}
            aria-label="Search products"
            className={`w-full h-11 rounded-l-lg border border-r-0 border-slate-300 pl-9 ${
              speechSupported ? (query ? 'pr-[4.25rem]' : 'pr-10') : 'pr-9'
            } text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#e63946]`}
          />
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  inputRef.current?.focus()
                }}
                aria-label="Clear search"
                className="p-1 rounded-full hover:bg-slate-100"
              >
                <X className="w-4 h-4 text-slate-400" />
              </button>
            )}
            {voiceButton}
          </div>
        </div>
        <button
          type="submit"
          aria-label="Search"
          className="h-11 w-12 rounded-r-lg bg-[#e63946] hover:bg-[#d62839] flex items-center justify-center transition-colors shrink-0"
        >
          <Search className="w-5 h-5 text-white" />
        </button>
      </form>

      {showPanel && (
        <div className="absolute left-0 right-0 mt-2 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden z-50">
          {Panel}
        </div>
      )}
    </div>
  )
}

export default SearchBar
