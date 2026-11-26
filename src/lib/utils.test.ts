import { describe, expect, it, vi } from 'vitest'
import { toast } from 'vue-sonner'
import { useAuth } from '@/composables/useAuth'
import { cn, formatDate, handleApiError, isDateUpcoming, localToday, toLocalDateStr } from './utils'
import type { Session } from '@supabase/supabase-js'

describe('cn', () => {
  it('joins classes and lets later Tailwind classes win', () => {
    expect(cn('px-2', null, 'px-4', { 'text-sm': true, hidden: false })).toBe('px-4 text-sm')
  })
})

describe('toLocalDateStr', () => {
  it('keeps plain dates as they are', () => {
    expect(toLocalDateStr('2026-03-01')).toBe('2026-03-01')
  })

  it('cuts anything after the date off plain strings', () => {
    expect(toLocalDateStr('2026-03-01 extra')).toBe('2026-03-01')
  })

  it('converts UTC timestamps to the local day', () => {
    expect(toLocalDateStr('2026-03-31T23:30:00Z')).toBe('2026-04-01')
    expect(toLocalDateStr('2026-03-31T10:00:00.000Z')).toBe('2026-03-31')
  })

  it('handles strings that only end in Z', () => {
    expect(toLocalDateStr('2026-01-05 12:00Z')).toBe('2026-01-05')
  })
})

describe('localToday', () => {
  it('is today in local time', () => {
    expect(localToday()).toBe('2026-05-15')
  })

  it('has rolled over past local midnight even when UTC has not', () => {
    vi.setSystemTime(new Date('2026-05-15T22:30:00Z')) // 00:30 on the 16th in Berlin
    expect(localToday()).toBe('2026-05-16')
  })
})

describe('isDateUpcoming', () => {
  it('is true only for days after today', () => {
    expect(isDateUpcoming('2026-05-16')).toBe(true)
    expect(isDateUpcoming('2026-05-15')).toBe(false)
    expect(isDateUpcoming('2026-05-14')).toBe(false)
  })
})

describe('formatDate', () => {
  it('shows a dash for missing dates', () => {
    expect(formatDate(null)).toBe('—')
    expect(formatDate(undefined)).toBe('—')
    expect(formatDate('')).toBe('—')
  })

  it('formats plain dates without shifting the day', () => {
    expect(formatDate('2026-03-01')).toBe('1 Mar 2026')
  })

  it('uses Australian month names', () => {
    expect(formatDate('2026-06-10')).toBe('10 June 2026')
  })

  it('formats timestamps in local time', () => {
    expect(formatDate('2026-03-31T23:30:00Z')).toBe('1 Apr 2026')
  })

  it('returns strings it cannot parse unchanged', () => {
    expect(formatDate('not a date')).toBe('not a date')
  })
})

describe('handleApiError', () => {
  const { session } = useAuth()

  it('stays quiet when signed out, since the redirect to login explains it', () => {
    session.value = null
    handleApiError(new Error('boom'), 'Failed to load')
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('shows a network message for fetch failures', () => {
    session.value = {} as Session
    handleApiError(new TypeError('Failed to fetch'), 'Failed to load')
    expect(toast.error).toHaveBeenCalledWith('Network error', {
      description: 'Check your connection and try again.',
    })
  })

  it('shows the given message for other errors', () => {
    session.value = {} as Session
    handleApiError(new Error('boom'), 'Failed to load plants')
    expect(toast.error).toHaveBeenCalledWith('Failed to load plants', {
      description: 'Please try refreshing.',
    })
    session.value = null
  })
})
