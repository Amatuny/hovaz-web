// src/components/sections/EventsFilterGrid.tsx
'use client'

import { useMemo, useState, type FormEvent } from 'react'
import { EventCard, type EventCardData } from '@/components/ui/EventCard'
import { DateFilterCalendar } from '@/components/ui/DateFilterCalendar'
import { fig } from '@/lib/figmaScale'
import type { Event } from '@/types/sanity'
import { EVENTS_DEFAULTS, type EventCardLabels, type EventFilterLabels } from '@/content/defaults'

interface EventsFilterGridProps {
  events: Event[]
  // Every estate is a location option, even before it has events.
  estateNames?: string[]
  /** From Events Page → Events List → Search Bar */
  labels?: EventFilterLabels
  cardLabels?: EventCardLabels
}

const PAGE_SIZE = 16

function formatEventDate(startDate?: string) {
  if (!startDate) return null
  const date = new Date(startDate)
  const day = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const time = date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  return `${day} · ${time}`
}

function isEventPast(status?: string, startDate?: string) {
  if (status === 'completed') return true
  return !!startDate && new Date(startDate).getTime() < Date.now()
}

function toEventCardData(event: Event): EventCardData {
  return {
    href: `/events/${event.slug.current}`,
    title: event.title,
    description: event.description,
    image: event.mainImage,
    badgeLabel: event.estate?.name ?? event.location,
    badgeKey: event.estate?._id ?? event.location,
    tags: event.tags?.length
      ? event.tags
      : event.eventType
        ? [event.eventType.replace(/_/g, ' ')]
        : undefined,
    dateLabel: formatEventDate(event.startDate),
    isPast: isEventPast(event.status, event.startDate),
  }
}

function SearchIcon() {
  return (
    <svg
      width={fig(20.5)}
      height={fig(20.5)}
      viewBox="0 0 20.5 20.5"
      fill="none"
      className="shrink-0"
      style={{ color: 'var(--surface-value, #4f4542)' }}
    >
      <path
        d="M19.25 19.25L14.9 14.9M17.25 9.25C17.25 13.6683 13.6683 17.25 9.25 17.25C4.83172 17.25 1.25 13.6683 1.25 9.25C1.25 4.83172 4.83172 1.25 9.25 1.25C13.6683 1.25 17.25 4.83172 17.25 9.25Z"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ChevronIcon() {
  return (
    <svg
      width={fig(10)}
      height={fig(6)}
      viewBox="0 0 10 6"
      fill="none"
      className="pointer-events-none shrink-0"
      style={{ color: 'var(--surface-value, #4f4542)' }}
    >
      <path
        d="M1 1L5 5L9 1"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function FilterSelect({
  label,
  placeholder,
  options,
  value,
  onChange,
}: {
  label: string
  placeholder: string
  options: string[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col justify-center" style={{ height: fig(38), gap: fig(4) }}>
      <p
        className="uppercase"
        style={{
          fontFamily: 'var(--font-montserrat)',
          fontWeight: 600,
          fontSize: fig(10),
          letterSpacing: fig(1),
          color: 'var(--surface-label, #a8a290)',
        }}
      >
        {label}
      </p>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full cursor-pointer appearance-none bg-transparent outline-none"
          style={{
            fontFamily: 'var(--font-hanken)',
            fontWeight: 600,
            fontSize: fig(14),
            color: 'var(--surface-value, #4f4542)',
            paddingRight: fig(20),
          }}
        >
          <option value="">{placeholder}</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2">
          <ChevronIcon />
        </span>
      </div>
    </div>
  )
}

function PageButton({
  children,
  onClick,
  disabled,
  active,
}: {
  children: React.ReactNode
  onClick: () => void
  disabled?: boolean
  active?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      // Handoff §5.3 (Pattern A): white → cream hover (100ms) → forest press
      // (60ms); the current page is filled and doesn't react to the pointer.
      aria-current={active ? 'page' : undefined}
      className="surface-row surface-row--white flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: fig(40),
        height: fig(40),
        boxShadow: active ? 'none' : '0px 1px 1px 0px rgba(0,0,0,0.08)',
        fontFamily: 'var(--font-hanken)',
        fontWeight: 600,
        fontSize: fig(14),
      }}
    >
      {children}
    </button>
  )
}

export function EventsFilterGrid({
  events,
  estateNames = [],
  labels = EVENTS_DEFAULTS.filters,
  cardLabels,
}: EventsFilterGridProps) {
  const [searchInput, setSearchInput] = useState('')
  const [dateInput, setDateInput] = useState<Date | null>(null)
  const [locationInput, setLocationInput] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [appliedDate, setAppliedDate] = useState<Date | null>(null)
  const [appliedLocation, setAppliedLocation] = useState('')
  const [page, setPage] = useState(1)

  const eventDates = useMemo(() => {
    const dates = new Set<string>()
    events.forEach((event) => {
      if (!event.startDate) return
      const d = new Date(event.startDate)
      dates.add(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      )
    })
    return dates
  }, [events])

  const locationOptions = useMemo(() => {
    // Locations are the estates; a venue name like "HOVAZ Wine Rooms" is part
    // of an estate, not a location of its own. Only fall back to the events'
    // own locations when no estates are loaded.
    const names = estateNames.filter(Boolean)
    if (names.length > 0) return names
    const locations = new Set<string>()
    events.forEach((event) => {
      const location = event.estate?.name ?? event.location
      if (location) locations.add(location)
    })
    return Array.from(locations)
  }, [events, estateNames])

  const filteredEvents = useMemo(() => {
    return events.filter((event) => {
      if (appliedSearch && !event.title.toLowerCase().includes(appliedSearch.toLowerCase())) {
        return false
      }
      if (appliedDate) {
        if (!event.startDate) return false
        const eventDate = new Date(event.startDate)
        const sameDay =
          eventDate.getFullYear() === appliedDate.getFullYear() &&
          eventDate.getMonth() === appliedDate.getMonth() &&
          eventDate.getDate() === appliedDate.getDate()
        if (!sameDay) return false
      }
      if (appliedLocation) {
        const location = event.estate?.name ?? event.location
        if (location !== appliedLocation) return false
      }
      return true
    })
  }, [events, appliedSearch, appliedDate, appliedLocation])

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageEvents = filteredEvents.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setAppliedSearch(searchInput)
    setAppliedDate(dateInput)
    setAppliedLocation(locationInput)
    setPage(1)
  }

  return (
    // Figma: search bar, grid and pagination are 82px apart (48px on phones)
    <div className="flex flex-col gap-12 lg:gap-[82px]">
      <form
        onSubmit={handleSubmit}
        className="flex flex-wrap items-center bg-white"
        style={{
          gap: fig(16),
          borderRadius: fig(20),
          paddingInline: fig(24),
          paddingBlock: fig(20),
          boxShadow: '0px 1px 1px 0px rgba(0,0,0,0.05)',
        }}
      >
        <label
          // Figma field widths 474 : 319.5 : 318.5. A <label>, so a click
          // anywhere in the field (it is all one hover target) focuses the input.
          className="surface-row surface-field flex min-w-[240px] flex-[474_1_0] cursor-text items-center border-r"
          style={{ height: fig(38), gap: fig(10), paddingInline: fig(12), borderColor: '#e6e1d2' }}
        >
          <SearchIcon />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={labels.searchPlaceholder}
            className="w-full bg-transparent outline-none placeholder:text-[color:var(--surface-placeholder)]"
            style={{
              fontFamily: 'var(--font-hanken)',
              fontSize: fig(15),
              color: 'var(--surface-value)',
            }}
          />
        </label>

        <div
          className="surface-row surface-field min-w-[200px] flex-[319.5_1_0] border-r"
          style={{ paddingInline: fig(12), borderColor: '#e6e1d2' }}
        >
          <DateFilterCalendar
            value={dateInput}
            onChange={(date) => {
              setDateInput(date)
              // Clearing the date drops the filter right away — no need to press Search.
              if (!date) {
                setAppliedDate(null)
                setPage(1)
              }
            }}
            eventDates={eventDates}
            labels={{
              label: labels.dateLabel,
              placeholder: labels.datePlaceholder,
              clear: labels.clearDate,
            }}
          />
        </div>

        <div
          className="surface-row surface-field min-w-[200px] flex-[318.5_1_0]"
          style={{ paddingInline: fig(12) }}
        >
          <FilterSelect
            label={labels.locationLabel}
            placeholder={labels.locationPlaceholder}
            options={locationOptions}
            value={locationInput}
            onChange={setLocationInput}
          />
        </div>

        <button
          type="submit"
          // Handoff §3.3 Outline: hover 15% forest, press 30%
          className="btn-outline shrink-0 capitalize"
          style={{
            borderWidth: '1.5px',
            borderStyle: 'solid',
            borderColor: 'var(--color-brand-olive)',
            paddingInline: fig(64),
            paddingBlock: fig(12),
            fontFamily: 'var(--font-hanken)',
            fontWeight: 600,
            fontSize: fig(16),
            letterSpacing: fig(2),
            color: 'var(--color-brand-olive)',
          }}
        >
          {labels.searchButton}
        </button>
      </form>

      {/* Event grid (handoff §4): 4 columns, centred, same card size as the
          homepage carousel — at 1600px that's 4 × 320 + 3 × 32 = 1376px with
          112px free each side. Columns are fixed-width tracks, so a short last
          row stays on the column lines. Sizing lives in .event-grid. */}
      {pageEvents.length === 0 ? (
        <p
          className="text-center"
          style={{
            fontFamily: 'var(--font-hanken)',
            fontSize: '14px',
            color: 'var(--color-brand-stone)',
          }}
        >
          {labels.noResults}
        </p>
      ) : (
        <div className="event-grid">
          <div className="event-grid__cards">
            {pageEvents.map((event) => (
              <EventCard
                key={event._id}
                card={toEventCardData(event)}
                variant="grid"
                labels={cardLabels}
              />
            ))}
          </div>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center" style={{ gap: fig(10) }}>
          <PageButton
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
          >
            ‹
          </PageButton>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <PageButton key={p} active={p === currentPage} onClick={() => setPage(p)}>
              {p}
            </PageButton>
          ))}
          <PageButton
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
          >
            ›
          </PageButton>
        </div>
      )}
    </div>
  )
}
