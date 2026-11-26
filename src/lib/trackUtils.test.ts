import { describe, expect, it } from 'vitest'
import type { Plant, Reminder } from '@/types'
import {
  LABEL_HEIGHT,
  ROW_PADDING,
  TRACK_GAP,
  TRACK_HEIGHT,
  computeTracksForPlant,
  dateToX,
  daysInMonth,
  extractTracks,
  inWindow,
  parseDateMonthDay,
  rowHeightForTracks,
  todayMonthDay,
  trackTops,
  windowBars,
  type Track,
} from './trackUtils'

const W = 10

const plant = (fields: Partial<Plant> = {}): Plant => ({ id: 'p1', name: 'Tomato', ...fields })

const reminder = (type: Reminder['type'], due_date: string): Reminder => ({
  id: `${type}-${due_date}`,
  plant_id: 'p1',
  type,
  due_date,
})

describe('trackTops / rowHeightForTracks', () => {
  const track = (label?: string): Track => ({ type: 'sowing', label, bars: [] })

  it('stacks tracks with a gap between them', () => {
    expect(trackTops([track(), track()])).toEqual([
      ROW_PADDING,
      ROW_PADDING + TRACK_HEIGHT + TRACK_GAP,
    ])
  })

  it('leaves room above labelled tracks for the label', () => {
    expect(trackTops([track('Salad'), track('Hearts')])).toEqual([
      ROW_PADDING + LABEL_HEIGHT,
      ROW_PADDING + LABEL_HEIGHT * 2 + TRACK_HEIGHT + TRACK_GAP,
    ])
  })

  it('pads the row below the last track', () => {
    expect(rowHeightForTracks([track()])).toBe(ROW_PADDING + TRACK_HEIGHT + ROW_PADDING)
  })

  it('still has a height with no tracks', () => {
    expect(trackTops([])).toEqual([])
    expect(rowHeightForTracks([])).toBe(ROW_PADDING + TRACK_HEIGHT + ROW_PADDING)
  })
})

describe('daysInMonth', () => {
  it('knows month lengths, using a leap year for February', () => {
    expect(daysInMonth(1)).toBe(31)
    expect(daysInMonth(2)).toBe(29)
    expect(daysInMonth(4)).toBe(30)
    expect(daysInMonth(12)).toBe(31)
  })
})

describe('parseDateMonthDay', () => {
  it('reads month and day from plain dates', () => {
    expect(parseDateMonthDay('2026-03-09')).toEqual({ month: 3, day: 9 })
  })

  it('reads timestamps in local time', () => {
    expect(parseDateMonthDay('2026-03-31T23:30:00Z')).toEqual({ month: 4, day: 1 })
  })
})

describe('inWindow', () => {
  const spring = { start: '03-15', end: '05-31' }
  const winter = { start: '11-01', end: '02-15' }

  it('includes both ends of a window', () => {
    expect(inWindow({ month: 3, day: 15 }, spring)).toBe(true)
    expect(inWindow({ month: 5, day: 31 }, spring)).toBe(true)
    expect(inWindow({ month: 4, day: 20 }, spring)).toBe(true)
  })

  it('excludes days outside a window', () => {
    expect(inWindow({ month: 3, day: 14 }, spring)).toBe(false)
    expect(inWindow({ month: 6, day: 1 }, spring)).toBe(false)
  })

  it('handles windows that run over New Year', () => {
    expect(inWindow({ month: 12, day: 25 }, winter)).toBe(true)
    expect(inWindow({ month: 1, day: 10 }, winter)).toBe(true)
    expect(inWindow({ month: 2, day: 16 }, winter)).toBe(false)
    expect(inWindow({ month: 10, day: 31 }, winter)).toBe(false)
  })

  it('treats a single-day window as just that day', () => {
    expect(inWindow({ month: 6, day: 1 }, { start: '06-01', end: '06-01' })).toBe(true)
    expect(inWindow({ month: 6, day: 2 }, { start: '06-01', end: '06-01' })).toBe(false)
  })
})

describe('todayMonthDay', () => {
  it('is today', () => {
    expect(todayMonthDay()).toEqual({ month: 5, day: 15 })
  })
})

describe('dateToX', () => {
  it('puts the 1st of a month at the start of its column', () => {
    expect(dateToX(1, 1, W)).toBe(0)
    expect(dateToX(3, 1, W)).toBe(20)
  })

  it('moves through the column by how far into the month the day is', () => {
    expect(dateToX(4, 16, W)).toBeCloseTo(35) // 15 of 30 days in
  })
})

describe('windowBars', () => {
  it('makes one bar for a window inside the year', () => {
    expect(windowBars('03-01', '05-01', W)).toEqual([
      { x: 20, width: 20, start: '03-01', end: '05-01' },
    ])
  })

  it('splits a window over New Year into a bar at each end', () => {
    expect(windowBars('11-01', '02-01', W)).toEqual([
      { x: 100, width: 20, start: '11-01', end: '12-31' },
      { x: 0, width: 10, start: '01-01', end: '02-01' },
    ])
  })

  it('wraps when the end is earlier in the same month', () => {
    expect(windowBars('03-20', '03-10', W)).toHaveLength(2)
  })

  it('makes no bar for an empty window', () => {
    expect(windowBars('03-01', '03-01', W)).toEqual([])
  })
})

describe('extractTracks', () => {
  it('keeps unlabelled windows together and groups labelled ones by label', () => {
    const { unlabelledBars, labelGroups } = extractTracks(
      [
        { start: '03-01', end: '04-01' },
        { start: '06-01', end: '07-01', label: 'Salad' },
        { start: '08-01', end: '09-01', label: 'Salad' },
        { start: '09-01', end: '10-01', label: 'Hearts' },
      ],
      W,
    )
    expect(unlabelledBars).toHaveLength(1)
    expect([...labelGroups.keys()]).toEqual(['Salad', 'Hearts'])
    expect(labelGroups.get('Salad')).toHaveLength(2)
  })

  it('skips windows with no length', () => {
    const { unlabelledBars, labelGroups } = extractTracks(
      [
        { start: '03-01', end: '03-01' },
        { start: '03-01', end: '03-01', label: 'X' },
      ],
      W,
    )
    expect(unlabelledBars).toEqual([])
    expect(labelGroups.size).toBe(0)
  })
})

describe('computeTracksForPlant', () => {
  it('has no tracks for a plant with no windows or dates', () => {
    expect(computeTracksForPlant(plant(), W)).toEqual([])
  })

  it('makes a track per window type, in sow, transplant, harvest order', () => {
    const tracks = computeTracksForPlant(
      plant({
        harvest_windows: [{ start: '07-01', end: '09-01' }],
        sowing_windows: [{ start: '03-01', end: '04-01' }],
        transplant_windows: [{ start: '05-01', end: '06-01' }],
      }),
      W,
    )
    expect(tracks.map((t) => t.type)).toEqual(['sowing', 'transplant', 'harvest'])
    expect(tracks[0]!.bars).toEqual([{ x: 20, width: 10, start: '03-01', end: '04-01' }])
  })

  it('turns logged dates into dots, with repots on the transplant track', () => {
    const tracks = computeTracksForPlant(
      plant({
        sow_dates: ['2026-03-01'],
        repot_dates: ['2026-04-01'],
        transplant_dates: ['2026-05-01'],
        harvest_dates: ['2026-07-01'],
      }),
      W,
    )
    expect(tracks).toEqual([
      { type: 'sowing', bars: [], dots: [{ x: 20, date: '2026-03-01' }] },
      {
        type: 'transplant',
        bars: [],
        dots: [
          { x: 40, date: '2026-05-01' },
          { x: 30, date: '2026-04-01', variant: 'repot' },
        ],
      },
      { type: 'harvest', bars: [], dots: [{ x: 60, date: '2026-07-01' }] },
    ])
  })

  it('reads timestamps as local dates', () => {
    const [sowing] = computeTracksForPlant(plant({ sow_dates: ['2026-02-28T23:30:00Z'] }), W)
    expect(sowing!.dots).toEqual([{ x: 20, date: '2026-03-01' }])
  })

  it('only shows dates from the selected year', () => {
    const tracks = computeTracksForPlant(
      plant({
        sow_dates: ['2025-03-01', '2026-03-02'],
        repot_dates: ['2025-04-01'],
        transplant_dates: ['2025-05-01'],
        harvest_dates: ['2025-07-01'],
      }),
      W,
      2026,
    )
    expect(tracks).toHaveLength(1)
    expect(tracks[0]!.dots!.map((d) => d.date)).toEqual(['2026-03-02'])
  })

  it('shows reminders as planned dots on the matching track', () => {
    const tracks = computeTracksForPlant(plant(), W, undefined, [
      reminder('sow', '2026-03-01'),
      reminder('transplant', '2026-05-01'),
      reminder('repot', '2026-04-01'),
      reminder('harvest', '2026-07-01'),
    ])
    expect(tracks.map((t) => t.dots)).toEqual([
      [{ x: 20, date: '2026-03-01', planned: true }],
      [
        { x: 40, date: '2026-05-01', planned: true },
        { x: 30, date: '2026-04-01', planned: true, variant: 'repot' },
      ],
      [{ x: 60, date: '2026-07-01', planned: true }],
    ])
  })

  it('only shows reminders from the selected year', () => {
    const tracks = computeTracksForPlant(plant(), W, 2026, [
      reminder('sow', '2025-03-01'),
      reminder('sow', '2026-03-01'),
    ])
    expect(tracks[0]!.dots!.map((d) => d.date)).toEqual(['2026-03-01'])
  })

  it('puts dots on the labelled track whose window they fall in', () => {
    const tracks = computeTracksForPlant(
      plant({
        harvest_windows: [
          { start: '06-01', end: '07-01', label: 'Leaves' },
          { start: '09-01', end: '10-01', label: 'Roots' },
        ],
        harvest_dates: ['2026-09-15'],
      }),
      W,
    )
    expect(tracks.map((t) => [t.label, t.dots!.length])).toEqual([
      ['Leaves', 0],
      ['Roots', 1],
    ])
  })

  it('puts dots outside every labelled window on the first labelled track', () => {
    const tracks = computeTracksForPlant(
      plant({
        harvest_windows: [
          { start: '06-01', end: '07-01', label: 'Leaves' },
          { start: '09-01', end: '10-01', label: 'Roots' },
        ],
        harvest_dates: ['2026-12-01'],
      }),
      W,
    )
    expect(tracks[0]!.dots).toHaveLength(1)
  })

  it('keeps dots on the unlabelled track when there are unlabelled windows too', () => {
    const tracks = computeTracksForPlant(
      plant({
        harvest_windows: [
          { start: '06-01', end: '07-01' },
          { start: '09-01', end: '10-01', label: 'Roots' },
        ],
        harvest_dates: ['2026-09-15'],
      }),
      W,
    )
    expect(tracks).toHaveLength(2)
    expect(tracks[0]).not.toHaveProperty('label')
    expect(tracks[0]!.dots).toHaveLength(1)
    expect(tracks[1]).toMatchObject({ label: 'Roots', dots: [] })
  })

  it('works for catalogue plants, which have no logged dates', () => {
    const tracks = computeTracksForPlant(
      { id: 'c1', name: 'Kale', sowing_windows: [{ start: '03-01', end: '04-01' }] },
      W,
      2026,
    )
    expect(tracks).toEqual([
      { type: 'sowing', bars: [{ x: 20, width: 10, start: '03-01', end: '04-01' }], dots: [] },
    ])
  })
})
