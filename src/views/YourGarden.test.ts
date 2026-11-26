import { describe, expect, it } from 'vitest'
import { defineComponent, h, KeepAlive, nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Session } from '@supabase/supabase-js'
import { toast } from 'vue-sonner'
import { useAuth } from '@/composables/useAuth'
import { mockResponse, queriesFor } from '@/test/supabase'
import { byText, click, render } from '@/test/render'
import { TooltipProvider } from '@/components/ui/tooltip'
import type { Plant, Reminder } from '@/types'
import GardenPlantCard from '@/components/GardenPlantCard.vue'
import PlantCalendar from '@/components/PlantCalendar.vue'
import RemindersCard from '@/components/RemindersCard.vue'
import YourGarden from './YourGarden.vue'

const plant = (name: string, fields: Partial<Plant> = {}): Plant => ({ id: name, name, ...fields })

async function renderGarden(plants: Plant[], reminders: Reminder[] = []) {
  mockResponse('plants_with_details', { data: plants })
  mockResponse('reminders', { data: reminders })
  return render(YourGarden)
}

function sections() {
  return [...document.querySelectorAll('section h3')].map((h) =>
    h.textContent!.replace(/\s+/g, ' ').trim(),
  )
}

describe('YourGarden', () => {
  it('shows an empty state with no plants', async () => {
    const { wrapper } = await renderGarden([])
    expect(wrapper.text()).toContain('No Plants Yet')
    expect(wrapper.find('a[href="/plants/new"]').text()).toBe('Add Plant')
    expect(wrapper.find('[aria-label="Add plant"]').exists()).toBe(false)
  })

  it('shows the date', async () => {
    const { wrapper } = await renderGarden([])
    expect(wrapper.text()).toContain('Friday 15 May')
  })

  it('groups plants by how far along they are', async () => {
    await renderGarden([
      plant('Planned'),
      plant('Seedling', { sow_dates: ['2026-03-01'], transplant_windows: [{ start: '06-01', end: '07-01' }] }),
      plant('Repotted', { repot_dates: ['2026-04-01'], transplant_windows: [{ start: '06-01', end: '07-01' }] }),
      plant('Direct sown', { sow_dates: ['2026-03-01'] }),
      plant('Transplanted', { sow_dates: ['2026-03-01'], transplant_dates: ['2026-04-01'] }),
      plant('Harvesting', { harvest_dates: ['2026-05-01'] }),
      plant('Old', { year: 2025, sow_dates: ['2025-03-01'] }),
      plant('Carried over', { year: 2025, harvest_dates: ['2026-01-10'] }),
      plant('Reminded', { year: 2025 }),
      plant('Archived', { archived_at: '2026-01-01' }),
    ], [{ id: 'r', plant_id: 'Reminded', type: 'sow', due_date: '2026-06-01' }])
    expect(sections()).toEqual(['Seedlings 2', 'In the garden 4', 'Planned 2', 'Last season 1'])
  })

  it('sorts plants by name within a group', async () => {
    const { wrapper } = await renderGarden([plant('Tomato'), plant('Basil')])
    expect(wrapper.findAllComponents(GardenPlantCard).map((c) => c.props('plant').name)).toEqual([
      'Basil',
      'Tomato',
    ])
  })

  it('hints at what to do now', async () => {
    const may = [{ start: '05-01', end: '05-31' }]
    const { wrapper } = await renderGarden([
      plant('Sow', { sowing_windows: may }),
      plant('Wait', { sowing_windows: [{ start: '08-01', end: '08-31' }] }),
      plant('Transplant', { sow_dates: ['2026-03-01'], transplant_windows: may }),
      plant('Harvesting', { harvest_dates: ['2026-05-01'] }),
      plant('Season', { transplant_dates: ['2026-04-01'], harvest_windows: may }),
    ])
    const hints = Object.fromEntries(
      wrapper.findAllComponents(GardenPlantCard).map((c) => [c.props('plant').name, c.props('hint')]),
    )
    expect(hints).toEqual({
      Sow: { label: 'Sow now', task: 'sow' },
      Wait: null,
      Transplant: { label: 'Ready to transplant', task: 'transplant' },
      Harvesting: { label: 'Harvesting', task: 'harvest' },
      Season: { label: 'Harvest season', task: 'harvest' },
    })
  })

  it('offers quick archive only for last season', async () => {
    const { wrapper } = await renderGarden([plant('Old', { year: 2025 }), plant('New')])
    const quick = wrapper.findAllComponents(GardenPlantCard).map((c) => c.props('quickArchive'))
    expect(quick).toEqual([false, true])
  })

  it('keeps archived plants in a collapsed section', async () => {
    const { wrapper } = await renderGarden([
      plant('Active'),
      plant('Zinnia', { archived_at: '2026-01-01' }),
      plant('Aster', { archived_at: '2026-01-01' }),
    ])
    expect(wrapper.findAllComponents(GardenPlantCard)).toHaveLength(1)
    await click(byText('Archived 2', 'button'))
    expect(wrapper.findAllComponents(GardenPlantCard).map((c) => c.props('plant').name)).toEqual([
      'Active',
      'Aster',
      'Zinnia',
    ])
  })

  it('shows reminders for active plants and refreshes when they change', async () => {
    const reminders: Reminder[] = [{ id: 'r', plant_id: 'Active', type: 'sow', due_date: '2026-05-20' }]
    const { wrapper } = await renderGarden(
      [plant('Active'), plant('Gone', { archived_at: '2026-01-01' })],
      reminders,
    )
    const card = wrapper.findComponent(RemindersCard)
    expect(card.props()).toMatchObject({ reminders, limit: 6 })
    expect(card.props('plants')?.map((p) => p.name)).toEqual(['Active'])
    card.vm.$emit('changed')
    await flushPromises()
    expect(queriesFor('plants_with_details')).toHaveLength(2)
  })

  it('has no reminders card without reminders', async () => {
    const { wrapper } = await renderGarden([plant('Active')])
    expect(wrapper.findComponent(RemindersCard).exists()).toBe(false)
  })

  it('refreshes when a plant card changes', async () => {
    const { wrapper } = await renderGarden([plant('Active')])
    wrapper.findComponent(GardenPlantCard).vm.$emit('changed')
    await flushPromises()
    expect(queriesFor('plants_with_details')).toHaveLength(2)
  })

  it('shows every plant on the calendar tab and opens them', async () => {
    const plants = [plant('Active'), plant('Old', { archived_at: '2026-01-01' })]
    const { wrapper, router } = await renderGarden(plants)
    byText('Calendar', 'button').dispatchEvent(new MouseEvent('mousedown', { button: 0 }))
    await flushPromises()
    const calendar = wrapper.findComponent(PlantCalendar)
    expect(calendar.props()).toMatchObject({ plants, showDots: true, showYearNav: true })
    calendar.vm.$emit('plantClick', plants[0])
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/plants/Active')
  })

  it('reports a failed load', async () => {
    useAuth().session.value = {} as Session
    mockResponse('plants_with_details', { error: new Error('nope') })
    await render(YourGarden)
    expect(toast.error).toHaveBeenCalledWith('Failed to load plants', expect.anything())
    useAuth().session.value = null
  })

  it('refreshes when coming back to the page', async () => {
    mockResponse('plants_with_details', { data: [] })
    mockResponse('reminders', { data: [] })
    const showGarden = ref(true)
    const Host = defineComponent(() => () =>
      h(TooltipProvider, null, () =>
        h(KeepAlive, null, [showGarden.value ? h(YourGarden) : h('div', 'elsewhere')]),
      ),
    )
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:p(.*)*', component: { render: () => null } }],
    })
    mount(Host, { global: { plugins: [router] } })
    await flushPromises()
    expect(queriesFor('plants_with_details')).toHaveLength(1)
    showGarden.value = false
    await nextTick()
    showGarden.value = true
    await flushPromises()
    expect(queriesFor('plants_with_details')).toHaveLength(2)
  })
})
