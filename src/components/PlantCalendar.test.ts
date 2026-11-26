import { describe, expect, it } from 'vitest'
import { byLabel, byText, click, open, render } from '@/test/render'
import type { Plant, Reminder } from '@/types'
import PlantCalendar from './PlantCalendar.vue'
import PlantRow from './PlantRow.vue'

const plant = (id: string, fields: Partial<Plant> = {}): Plant => ({ id, name: id, ...fields })

function names() {
  return [...document.querySelectorAll('span.font-medium.leading-tight')].map((s) =>
    s.textContent!.trim(),
  )
}

async function calendar(props: Record<string, unknown>) {
  return render(PlantCalendar, { props })
}

async function sortBy(label: string) {
  await open(byLabel('Sort plants'))
  await click(byText(label, '[role=menuitemradio]'))
}

describe('PlantCalendar', () => {
  it('says when there are no plants', async () => {
    const { wrapper } = await calendar({ plants: [] })
    expect(wrapper.text()).toContain('No plants found.')
  })

  it('shows a row per plant, A-Z by default', async () => {
    const { wrapper } = await calendar({
      plants: [plant('Tomato'), plant('Basil'), plant('Kale')],
    })
    expect(names()).toEqual(['Basil', 'Kale', 'Tomato'])
    expect(wrapper.findAllComponents(PlantRow)).toHaveLength(3)
    expect(wrapper.text()).toContain('JanFebMarAprMayJunJulAugSepOctNovDec')
  })

  it('shows varieties under the name', async () => {
    const { wrapper } = await calendar({ plants: [plant('Tomato', { variety: 'Sungold' })] })
    expect(wrapper.text()).toContain('Sungold')
  })

  it('sorts by sow date, from logged dates, then windows, then today', async () => {
    await calendar({
      plants: [
        plant('Today'),
        plant('Window', { sowing_windows: [{ start: '02-01', end: '03-01' }] }),
        plant('Logged', { sow_dates: ['2026-03-10'], sowing_windows: [{ start: '01-01', end: '02-01' }] }),
        plant('Early', { sowing_windows: [{ start: '01-10', end: '02-01' }] }),
      ],
    })
    await sortBy('Sow date')
    expect(names()).toEqual(['Early', 'Window', 'Logged', 'Today'])
  })

  it('sorts by transplant date, with plants that have none last', async () => {
    await calendar({
      plants: [
        plant('None'),
        plant('Window', { transplant_windows: [{ start: '05-01', end: '06-01' }] }),
        plant('Logged', { transplant_dates: ['2026-04-10'] }),
      ],
    })
    await sortBy('Transplant date')
    expect(names()).toEqual(['Logged', 'Window', 'None'])
  })

  it('sorts by harvest window, with plants that have none last', async () => {
    await calendar({
      plants: [
        plant('None'),
        plant('Late', { harvest_windows: [{ start: '09-01', end: '10-01' }] }),
        plant('Early', { harvest_windows: [{ start: '06-01', end: '07-01' }] }),
        plant('Same month', { harvest_windows: [{ start: '06-15', end: '07-01' }] }),
      ],
    })
    await sortBy('Harvest date')
    expect(names()).toEqual(['Early', 'Same month', 'Late', 'None'])
    await sortBy('A-Z')
    expect(names()).toEqual(['Early', 'Late', 'None', 'Same month'])
  })

  it('emits clicks on plant names when clickable', async () => {
    const tomato = plant('Tomato')
    const { wrapper } = await calendar({ plants: [tomato], clickable: true })
    await click(byText('Tomato', 'span'))
    expect(wrapper.emitted('plantClick')).toEqual([[tomato]])
  })

  it('ignores clicks on names otherwise', async () => {
    const { wrapper } = await calendar({ plants: [plant('Tomato')] })
    await click(byText('Tomato', 'span'))
    expect(wrapper.emitted('plantClick')).toBeUndefined()
  })

  it('fades archived plants', async () => {
    await calendar({ plants: [plant('Tomato', { archived_at: '2026-01-01' })] })
    expect(byText('Tomato', 'span').parentElement!.classList).toContain('opacity-60')
  })

  it('hides a task type from the legend', async () => {
    const { wrapper } = await calendar({ plants: [plant('Tomato')] })
    await click(byText('Sow', 'button'))
    expect([...(wrapper.findComponent(PlantRow).props('hiddenTracks') ?? [])]).toEqual(['sowing'])
    await click(byText('Sow', 'button'))
    expect([...(wrapper.findComponent(PlantRow).props('hiddenTracks') ?? [])]).toEqual([])
  })

  it('turns row stripes off and on', async () => {
    await calendar({ plants: [plant('A'), plant('B')] })
    const striped = () => document.querySelectorAll('.bg-muted\\/50').length
    expect(striped()).toBeGreaterThan(0)
    await click(byLabel('Show row stripes'))
    expect(striped()).toBe(0)
  })

  it('shows dots only when asked', async () => {
    const { wrapper } = await calendar({ plants: [plant('A')], showDots: true })
    expect(wrapper.findComponent(PlantRow).props('showDots')).toBe(true)
  })

  it('renders a header slot', async () => {
    const { wrapper } = await render(PlantCalendar, {
      props: { plants: [] },
      slots: { header: () => 'Filters' },
    })
    expect(wrapper.text()).toContain('Filters')
  })

  describe('grouped by name', () => {
    const plants = [
      plant('k1', { name: 'Kale' }),
      plant('k2', { name: 'Kale', variety: 'Nero' }),
      plant('t1', { name: 'Tomato' }),
    ]

    it('shows one row per name, expanding to show varieties', async () => {
      await calendar({ plants, groupByName: true })
      expect(names()).toEqual(['Kale', 'Tomato'])
      await click(byText('Kale', 'span').closest('.sticky')!)
      expect(document.body.textContent).toContain('Nero')
      expect(document.querySelectorAll('.sticky .text-muted-foreground.leading-tight')).toHaveLength(1)
      await click(byText('Kale', 'span').closest('.sticky')!)
      expect(document.body.textContent).not.toContain('Nero')
    })

    it('labels a variety row with no variety as default', async () => {
      await calendar({
        plants: [plant('k1', { name: 'Kale', variety: 'Nero' }), plant('k2', { name: 'Kale' })],
        groupByName: true,
      })
      await click(byText('Kale', 'span').closest('.sticky')!)
      expect(document.body.textContent).toContain('(default)')
    })

    it('does not expand plants without varieties', async () => {
      await calendar({ plants, groupByName: true })
      await click(byText('Tomato', 'span').closest('.sticky')!)
      expect(names()).toEqual(['Kale', 'Tomato'])
    })
  })

  describe('year navigation', () => {
    const year = () => document.querySelector('span.tabular-nums')!.textContent!.trim()

    it('steps between years and back to this year', async () => {
      const { wrapper } = await calendar({ plants: [plant('A')], showYearNav: true })
      expect(year()).toBe('2026')
      expect(wrapper.findComponent(PlantRow).props('todayX')).not.toBeNull()
      await click(byLabel('Previous year'))
      expect(year()).toBe('2025')
      expect(wrapper.findComponent(PlantRow).props('todayX')).toBeNull()
      await click(byLabel('Next year'))
      await click(byLabel('Next year'))
      expect(year()).toBe('2027')
      await click(byText('2026', 'button'))
      expect(year()).toBe('2026')
    })

    it('has no year navigation by default', async () => {
      await calendar({ plants: [plant('A')] })
      expect(document.querySelector('[aria-label="Previous year"]')).toBeNull()
    })

    it("shows plants for every year, their own year, or years they've dates or reminders in", async () => {
      const reminders: Reminder[] = [
        { id: 'r', plant_id: 'Reminded', type: 'sow', due_date: '2026-06-01' },
      ]
      await calendar({
        showYearNav: true,
        reminders,
        plants: [
          plant('Every year', { year: undefined }),
          plant('This year', { year: 2026 }),
          plant('Last year', { year: 2025 }),
          plant('Carried over', { year: 2025, harvest_dates: ['2026-01-10'] }),
          plant('Reminded', { year: 2025 }),
          plant('Archived before', { archived_at: '2025-11-01T10:00:00Z' }),
          plant('Archived this year', { archived_at: '2026-02-01T10:00:00Z' }),
        ],
      })
      expect(names()).toEqual([
        'Archived this year',
        'Carried over',
        'Every year',
        'Reminded',
        'This year',
      ])
      await click(byLabel('Previous year'))
      expect(names()).toEqual([
        'Archived before',
        'Archived this year',
        'Carried over',
        'Every year',
        'Last year',
        'Reminded',
      ])
    })

    it('only plots dates from the selected year', async () => {
      const { wrapper } = await calendar({
        showYearNav: true,
        plants: [plant('A', { sow_dates: ['2025-03-01', '2026-03-01'] })],
      })
      const dots = wrapper.findComponent(PlantRow).props('tracks')?.[0]?.dots ?? []
      expect(dots.map((d) => d.date)).toEqual(['2026-03-01'])
    })
  })
})
