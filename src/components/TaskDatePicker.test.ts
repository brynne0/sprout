import { describe, expect, it } from 'vitest'
import { byText, calendarDay, hasText, open, click, render } from '@/test/render'
import type { Window } from '@/types'
import TaskDatePicker from './TaskDatePicker.vue'

type Props = {
  when: 'past' | 'future'
  windows?: { sow?: Window[]; transplant?: Window[]; harvest?: Window[] }
  year?: number | null
}

async function openPicker(task: string, props: Props) {
  const result = await render(TaskDatePicker, { props })
  await open(byText(task, 'button'))
  return result
}

function shownMonth() {
  const labels = [...document.querySelectorAll('[role=dialog] .pointer-events-none')]
  return labels
    .map((l) => l.textContent?.trim())
    .filter(Boolean)
    .join(' ')
}

describe('TaskDatePicker', () => {
  it('has a button per task', async () => {
    const { wrapper } = await render(TaskDatePicker, { props: { when: 'past' } })
    expect(wrapper.findAll('button').map((b) => b.text())).toEqual([
      'Sow',
      'Repot',
      'Transplant',
      'Harvest',
    ])
  })

  it('logs a past date', async () => {
    const { wrapper } = await openPicker('Sow', { when: 'past' })
    expect(hasText('Sow date')).toBe(true)
    await click(calendarDay('2026-05-10'))
    expect(wrapper.emitted('pick')).toEqual([['sow', '2026-05-10']])
    expect(hasText('Sow date')).toBe(false)
  })

  it('does not allow future days when logging', async () => {
    await openPicker('Sow', { when: 'past' })
    expect(calendarDay('2026-05-20').hasAttribute('data-disabled')).toBe(true)
    expect(calendarDay('2026-05-10').hasAttribute('data-disabled')).toBe(false)
  })

  it('sets a reminder for a future date', async () => {
    const { wrapper } = await openPicker('Harvest', { when: 'future' })
    expect(hasText('Harvest reminder')).toBe(true)
    expect(calendarDay('2026-05-10').hasAttribute('data-disabled')).toBe(true)
    await click(calendarDay('2026-05-20'))
    expect(wrapper.emitted('pick')).toEqual([['harvest', '2026-05-20']])
  })

  it('shows the task windows', async () => {
    await openPicker('Sow', {
      when: 'past',
      windows: {
        sow: [
          { start: '03-01', end: '04-15' },
          { start: '08-01', end: '08-31' },
        ],
      },
    })
    expect(hasText('Window: 1 Mar → 15 Apr, 1 Aug → 31 Aug')).toBe(true)
  })

  it('never shows windows for repotting', async () => {
    await openPicker('Repot', { when: 'past', windows: { sow: [{ start: '03-01', end: '04-15' }] } })
    expect(hasText('Window')).toBe(false)
  })

  it('highlights the days in a window', async () => {
    await openPicker('Sow', {
      when: 'past',
      windows: {
        sow: [
          { start: '05-05', end: '05-07' },
          { start: '05-12', end: '05-12' },
        ],
      },
    })
    const cell = (date: string) => calendarDay(date).closest('td')!.className
    expect(cell('2026-05-04')).not.toContain('bg-primary/15')
    expect(cell('2026-05-05')).toContain('rounded-l-md')
    expect(cell('2026-05-06')).toContain('rounded-none')
    expect(cell('2026-05-07')).toContain('rounded-r-md')
    expect(cell('2026-05-12')).toContain('bg-primary/15 rounded-md')
  })

  it('opens on today when today is in the window', async () => {
    await openPicker('Sow', { when: 'past', windows: { sow: [{ start: '05-01', end: '06-30' }] } })
    expect(shownMonth()).toBe('May 2026')
  })

  it('opens on the earliest window when today is outside them', async () => {
    await openPicker('Sow', {
      when: 'past',
      windows: {
        sow: [
          { start: '04-01', end: '04-30' },
          { start: '02-01', end: '02-28' },
        ],
      },
    })
    expect(shownMonth()).toBe('Feb 2026')
  })

  it("opens in the plant's year", async () => {
    await openPicker('Sow', { when: 'past', year: 2024, windows: { sow: [{ start: '05-01', end: '06-30' }] } })
    expect(shownMonth()).toBe('May 2024')
  })

  it("opens on this month in the plant's year without windows", async () => {
    await openPicker('Repot', { when: 'past', year: 2024 })
    expect(shownMonth()).toBe('May 2024')
  })

  it('never opens on a day that cannot be picked', async () => {
    await openPicker('Sow', { when: 'past', windows: { sow: [{ start: '09-01', end: '09-30' }] } })
    expect(shownMonth()).toBe('May 2026')
  })

  it('opens future pickers on today rather than a past window', async () => {
    await openPicker('Sow', { when: 'future', windows: { sow: [{ start: '02-01', end: '02-28' }] } })
    expect(shownMonth()).toBe('May 2026')
  })

  it('offers the last six years when logging, and the next six for reminders', async () => {
    await openPicker('Sow', { when: 'past' })
    const years = () =>
      [...document.querySelectorAll('[role=dialog] select')[1]!.querySelectorAll('option')].map(
        (o) => o.textContent!.trim(),
      )
    expect(years()).toEqual(['2021', '2022', '2023', '2024', '2025', '2026'])
  })

  it('offers the next six years for reminders', async () => {
    await openPicker('Sow', { when: 'future' })
    const years = [
      ...document.querySelectorAll('[role=dialog] select')[1]!.querySelectorAll('option'),
    ].map((o) => o.textContent!.trim())
    expect(years).toEqual(['2026', '2027', '2028', '2029', '2030', '2031'])
  })
})
