import { describe, expect, it } from 'vitest'
import { byText, calendarDay, click, open, render } from '@/test/render'
import PlantDatesField from './PlantDatesField.vue'
import TaskDatePicker from './TaskDatePicker.vue'

const empty = { sow: [], repot: [], transplant: [], harvest: [] }

describe('PlantDatesField', () => {
  it('says when nothing is logged', async () => {
    const { wrapper } = await render(PlantDatesField, { props: empty })
    expect(wrapper.text()).toContain('Nothing logged yet.')
  })

  it('lists every logged date in date order', async () => {
    const { wrapper } = await render(PlantDatesField, {
      props: {
        sow: ['2026-03-01'],
        repot: ['2026-04-01'],
        transplant: ['2026-05-01'],
        harvest: ['2026-02-01'],
      },
    })
    expect(wrapper.findAll('[data-reka-collection-item]').map((t) => t.text())).toEqual([
      'Harvested · 1 Feb 2026',
      'Sown · 1 Mar 2026',
      'Repotted · 1 Apr 2026',
      'Transplanted · 1 May 2026',
    ])
  })

  it('adds a picked date to its task', async () => {
    const { wrapper } = await render(PlantDatesField, {
      props: { ...empty, transplant: ['2026-04-01'] },
    })
    await open(byText('Transplant', 'button'))
    await click(calendarDay('2026-05-10'))
    expect(wrapper.emitted('update:transplant')).toEqual([[['2026-04-01', '2026-05-10']]])
  })

  it('removes a date', async () => {
    const { wrapper } = await render(PlantDatesField, {
      props: { ...empty, sow: ['2026-03-01', '2026-03-08'], harvest: ['2026-06-01'] },
    })
    const tag = wrapper.findAll('[data-reka-collection-item]')[1]!
    await click(tag.find('button').element)
    expect(wrapper.emitted('update:sow')![0]).toEqual([['2026-03-01']])
    expect(wrapper.emitted('update:harvest')![0]).toEqual([['2026-06-01']])
  })

  it('passes windows and year to the picker', async () => {
    const windows = { sow: [{ start: '03-01', end: '04-01' }] }
    const { wrapper } = await render(PlantDatesField, { props: { ...empty, windows, year: 2025 } })
    expect(wrapper.findComponent(TaskDatePicker).props()).toMatchObject({
      when: 'past',
      windows,
      year: 2025,
    })
  })
})
