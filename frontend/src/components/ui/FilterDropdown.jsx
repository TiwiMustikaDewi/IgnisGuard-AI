import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'

export default function FilterDropdown({
  label,
  value,
  options = [],
  onChange,
  searchable = false,
  searchPlaceholder = 'Cari...',
  disabled = false,
  widthClass = 'min-w-[150px]',
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const containerRef = useRef(null)
  const searchInputRef = useRef(null)

  const selectedOption = useMemo(
    () =>
      options.find((opt) => String(opt.value) === String(value ?? '')) ||
      options[0],
    [options, value],
  )

  const filteredOptions = useMemo(() => {
    if (!searchable || !query.trim()) return options
    const q = query.trim().toLowerCase()
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q)),
    )
  }, [options, searchable, query])

  useEffect(() => {
    if (!open) return undefined

    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }

    const handleEsc = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [open])

  useEffect(() => {
    if (open && searchable && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [open, searchable])

  const isFiltered =
    selectedOption &&
    selectedOption.value !== '' &&
    selectedOption.value !== 'All' &&
    selectedOption.isDefault !== true

  return (
    <div ref={containerRef} className={`relative ${open ? 'z-50' : 'z-10'} ${widthClass}`}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => {
          if (!disabled) {
            setOpen((prev) => !prev)
            setQuery('')
          }
        }}
        className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-1.5 text-left transition-all ${
          open
            ? 'border-orange-500/70 bg-white/[0.08] ring-2 ring-orange-500/20'
            : isFiltered
              ? 'border-orange-500/45 bg-orange-500/12'
              : 'border-white/10 bg-white/[0.04] hover:border-white/20 hover:bg-white/[0.07]'
        } ${disabled ? 'opacity-55' : ''}`}
      >
        <div className="min-w-0">
          <span className="block text-[10px] font-medium uppercase tracking-[0.06em] text-zinc-400">
            {label}
          </span>
          <span className="block max-w-[185px] truncate text-[12.5px] font-medium text-zinc-100">
            {selectedOption?.label || 'Pilih'}
          </span>
        </div>

        <ChevronDown
          size={14}
          className={`shrink-0 text-zinc-400 transition-transform duration-150 ${
            open ? 'rotate-180 text-orange-400' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute left-0 z-[80] mt-1.5 w-full min-w-[235px] overflow-hidden rounded-2xl border border-white/14 bg-[#12151E]/95 shadow-[0_24px_48px_-10px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
        >
          {searchable && (
            <div className="border-b border-white/8 p-2">
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-1.5">
                <Search size={13} className="shrink-0 text-zinc-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => setQuery('')}
                    className="text-zinc-400 hover:text-white"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="max-h-64 overflow-y-auto p-1.5">
            {filteredOptions.map((opt) => {
              const isSelected =
                String(opt.value) === String(selectedOption?.value ?? '')
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value)
                    setOpen(false)
                    setQuery('')
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                    isSelected
                      ? 'bg-orange-500/20 font-semibold text-orange-200'
                      : 'font-normal text-zinc-200 hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block truncate">{opt.label}</span>
                    {opt.sublabel && (
                      <span className="block truncate text-[10.5px] text-zinc-500">
                        {opt.sublabel}
                      </span>
                    )}
                  </div>
                  {isSelected && (
                    <Check size={14} className="shrink-0 text-orange-400" />
                  )}
                </button>
              )
            })}

            {filteredOptions.length === 0 && (
              <p className="px-3 py-5 text-center text-xs text-zinc-500">
                Tidak ada pilihan yang cocok.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
