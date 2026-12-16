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
  widthClass = 'min-w-[155px]',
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
        className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left transition-all ${
          open
            ? 'border-[#EA580C] bg-white shadow-sm ring-2 ring-[#FED7AA]'
            : isFiltered
              ? 'border-[#EA580C]/60 bg-[#FFF7ED]'
              : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-white'
        } ${disabled ? 'opacity-60' : ''}`}
      >
        <div className="min-w-0">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
            {label}
          </span>
          <span className="block max-w-[190px] truncate text-xs font-semibold text-[#0F172A]">
            {selectedOption?.label || 'Pilih'}
          </span>
        </div>

        <ChevronDown
          size={15}
          className={`shrink-0 text-[#475569] transition-transform duration-150 ${
            open ? 'rotate-180 text-[#EA580C]' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute left-0 z-[80] mt-1.5 w-full min-w-[235px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_18px_40px_-10px_rgba(15,23,42,0.2)]"
        >
          {searchable && (
            <div className="border-b border-slate-100 bg-slate-50 p-2">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5">
                <Search size={13} className="shrink-0 text-[#475569]" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full bg-transparent text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => setQuery('')}
                    className="text-[#475569] hover:text-[#0F172A]"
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
                      ? 'bg-[#FFF7ED] font-bold text-[#C2410C]'
                      : 'text-[#0F172A] hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block truncate">{opt.label}</span>
                    {opt.sublabel && (
                      <span className="block truncate text-[10px] text-[#64748B]">
                        {opt.sublabel}
                      </span>
                    )}
                  </div>
                  {isSelected && (
                    <Check size={14} className="shrink-0 text-[#EA580C]" />
                  )}
                </button>
              )
            })}

            {filteredOptions.length === 0 && (
              <p className="px-3 py-5 text-center text-xs text-[#475569]">
                Tidak ada pilihan yang cocok.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
