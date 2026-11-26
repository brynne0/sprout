import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import type { Session } from '@supabase/supabase-js'
import { toast } from 'vue-sonner'
import { useAuth } from '@/composables/useAuth'
import { arg, mockResponse, queriesFor } from '@/test/supabase'
import { byText, click, render } from '@/test/render'
import type { CataloguePlant, Plant, Reminder } from '@/types'
import PlantActions from '@/components/PlantActions.vue'
import PlantDatesField from '@/components/PlantDatesField.vue'
import PlantRow from '@/components/PlantRow.vue'
import RemindersCard from '@/components/RemindersCard.vue'
import TaskDatePicker from '@/components/TaskDatePicker.vue'
import PlantDetailView from './PlantDetailView.vue'

// happy-dom has no layout
const timelineWidth = vi.hoisted(() => ({ value: 120 }))
vi.mock('@vueuse/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@vueuse/core')>()),
  useElementSize: () => ({ width: ref(timelineWidth.value), height: ref(0) }),
}))

const Blank = { render: () => null }
const routes = [
  { path: '/plants/:id', component: Blank },
  { path: '/catalogue/:id', component: Blank, meta: { cataloguePlant: true } },
]

const may = [{ start: '05-01', end: '05-31' }]

const tomato: Plant = {
  id: 'p1',
  name: 'Tomato',
  variety: 'Sungold',
  category_name: 'Fruiting',
  position: 'Full sun',
  pests: 'Aphids',
  suitability: ['interplant'],
  sowing_windows: may,
  transplant_windows: [{ start: '08-01', end: '08-31' }],
  harvest_windows: may,
  sow_dates: ['2026-03-01'],
  harvest_dates: ['2026-05-01'],
  notes: 'Pinch out side shoots',
  year: 2026,
}

const reminders: Reminder[] = [{ id: 'r1', plant_id: 'p1', type: 'harvest', due_date: '2026-05-20' }]

async function renderPlant(plant: Plant | null = tomato) {
  mockResponse('plants_with_details', { data: plant })
  mockResponse('reminders', { data: reminders })
  return render(PlantDetailView, { route: '/plants/p1', routes })
}

function card(title: string) {
  return byText(title, '[data-slot=card-title]').closest<HTMLElement>('[data-slot=card]')!
}

function cardButton(title: string, label: string) {
  return [...card(title).querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!
}

describe('PlantDetailView', () => {
  beforeEach(() => {
    timelineWidth.value = 120
  })

  it('says when the plant does not exist', async () => {
    const { wrapper, router } = await renderPlant(null)
    const back = vi.spyOn(router, 'back')
    expect(wrapper.text()).toContain('Plant not found')
    await click(byText('Go back', 'button'))
    expect(back).toHaveBeenCalled()
  })

  it('shows the plant', async () => {
    const { wrapper } = await renderPlant()
    expect(wrapper.find('h1').text()).toBe('Tomato')
    expect(wrapper.text()).toContain("'Sungold'")
    expect(wrapper.text()).toContain('Fruiting')
  })

  it('shows what can be done now and what it suits', async () => {
    const { wrapper } = await renderPlant()
    expect(wrapper.findAll('[data-slot=badge]').map((b) => b.text())).toEqual([
      'Sow now',
      'Harvest now',
      'interplant',
    ])
  })

  it('has no chips when nothing applies', async () => {
    const { wrapper } = await renderPlant({ id: 'p1', name: 'Tomato' })
    expect(wrapper.find('[data-slot=badge]').exists()).toBe(false)
  })

  it('lists the growing details it has', async () => {
    await renderPlant()
    const text = card('Growing').textContent!
    expect(text).toContain('PositionFull sun')
    expect(text).toContain('PestsAphids')
    expect(text).not.toContain('Hardiness')
  })

  it('has no growing card without details', async () => {
    const { wrapper } = await renderPlant({ id: 'p1', name: 'Tomato' })
    expect(wrapper.text()).not.toContain('Growing')
  })

  it('draws a timeline row for each task with windows or dates', async () => {
    const { wrapper } = await renderPlant()
    const rows = wrapper.findAllComponents(PlantRow)
    expect(rows.map((r) => r.props('tracks')![0]!.type)).toEqual(['sowing', 'transplant', 'harvest'])
    expect(rows[2]!.props('tracks')![0]!.dots!.map((d) => d.date)).toEqual(['2026-05-01', '2026-05-20'])
    expect(rows[0]!.props('todayX')).toBeCloseTo(4 * 10 + (14 / 31) * 10)
  })

  it('leaves out today before the timeline has a width', async () => {
    timelineWidth.value = 0
    const { wrapper } = await renderPlant()
    expect(wrapper.findComponent(PlantRow).props('todayX')).toBeNull()
  })

  it('logs what has been done, newest first', async () => {
    await renderPlant({ ...tomato, transplant_dates: ['2026-04-01'] })
    expect(
      [...card('Log').querySelectorAll('[data-slot=item-content]')].map((i) => i.textContent!.trim()),
    ).toEqual(['Harvested · 1 May 2026', 'Transplanted · 1 Apr 2026', 'Sown · 1 Mar 2026'])
  })

  it('says when nothing is logged', async () => {
    await renderPlant({ id: 'p1', name: 'Tomato' })
    expect(card('Log').textContent).toContain('Nothing logged yet.')
  })

  it('edits the log', async () => {
    const { wrapper } = await renderPlant()
    await click(cardButton('Log', 'Edit'))
    const field = wrapper.findComponent(PlantDatesField)
    expect(field.props()).toMatchObject({ sow: ['2026-03-01'], repot: [], year: 2026 })
    for (const [event, column] of [
      ['update:sow', 'sow_dates'],
      ['update:repot', 'repot_dates'],
      ['update:transplant', 'transplant_dates'],
      ['update:harvest', 'harvest_dates'],
    ]) {
      field.vm.$emit(event!, ['2026-05-02'])
      await flushPromises()
      expect(arg(queriesFor('plants').slice(-1)[0], 'update')).toEqual([{ [column!]: ['2026-05-02'] }])
    }
    await click(cardButton('Log', 'Done'))
    expect(card('Log').textContent).toContain('Sown · 2 May 2026')
  })

  it('reports a failed log edit', async () => {
    const { wrapper } = await renderPlant()
    mockResponse('plants', { error: new Error('nope') })
    await click(cardButton('Log', 'Edit'))
    wrapper.findComponent(PlantDatesField).vm.$emit('update:sow', [])
    await flushPromises()
    expect(toast.error).toHaveBeenCalledWith('Failed to save dates')
    expect(wrapper.findComponent(PlantDatesField).props('sow')).toEqual(['2026-03-01'])
  })

  it('shows notes', async () => {
    await renderPlant()
    expect(card('Notes').textContent).toContain('Pinch out side shoots')
  })

  it('says when there are no notes', async () => {
    await renderPlant({ ...tomato, notes: undefined })
    expect(card('Notes').textContent).toContain('No notes yet.')
  })

  it('edits notes', async () => {
    const { wrapper } = await renderPlant()
    await click(cardButton('Notes', 'Edit'))
    await wrapper.find('textarea').setValue('Water daily')
    await click(cardButton('Notes', 'Done'))
    expect(arg(queriesFor('plants')[0], 'update')).toEqual([{ notes: 'Water daily' }])
    expect(toast.success).toHaveBeenCalledWith('Notes saved')
    expect(card('Notes').textContent).toContain('Water daily')
    expect(wrapper.find('textarea').exists()).toBe(false)
  })

  it('reports failed note saves', async () => {
    mockResponse('plants', { error: new Error('nope') })
    const { wrapper } = await renderPlant()
    await click(cardButton('Notes', 'Edit'))
    await click(cardButton('Notes', 'Done'))
    expect(toast.error).toHaveBeenCalledWith('Failed to save notes')
    expect(wrapper.find('textarea').exists()).toBe(false)
  })

  it('shows reminders and adds new ones', async () => {
    const { wrapper } = await renderPlant()
    expect(wrapper.findComponent(RemindersCard).props('reminders')).toEqual(reminders)
    await click(byText('Remind me', 'button'))
    const picker = wrapper.findComponent(TaskDatePicker)
    expect(picker.props()).toMatchObject({ when: 'future', year: 2026 })
    picker.vm.$emit('pick', 'transplant', '2026-08-10')
    await flushPromises()
    expect(arg(queriesFor('reminders').slice(-2)[0], 'insert')).toEqual([
      { plant_id: 'p1', type: 'transplant', due_date: '2026-08-10' },
    ])
    expect(wrapper.findComponent(TaskDatePicker).exists()).toBe(false)
  })

  it('can close the reminder picker', async () => {
    const { wrapper } = await renderPlant()
    await click(byText('Remind me', 'button'))
    await click(byText('Done', 'button'))
    expect(wrapper.findComponent(TaskDatePicker).exists()).toBe(false)
  })

  it('reports a failed reminder', async () => {
    const { wrapper } = await renderPlant()
    mockResponse('reminders', { error: new Error('nope') })
    await click(byText('Remind me', 'button'))
    wrapper.findComponent(TaskDatePicker).vm.$emit('pick', 'sow', '2026-06-01')
    await flushPromises()
    expect(toast.error).toHaveBeenCalledWith('Failed to add reminder')
    expect(wrapper.findComponent(TaskDatePicker).exists()).toBe(true)
  })

  it('refreshes quietly when a reminder changes', async () => {
    const { wrapper } = await renderPlant()
    wrapper.findComponent(RemindersCard).vm.$emit('changed')
    expect(wrapper.find('h1').text()).toBe('Tomato')
    await flushPromises()
    expect(queriesFor('plants_with_details')).toHaveLength(2)
  })

  it.each(['archived', 'restored', 'deleted'])('goes back once %s', async (event) => {
    const { wrapper, router } = await renderPlant()
    const back = vi.spyOn(router, 'back')
    wrapper.findComponent(PlantActions).vm.$emit(event, 'p1')
    expect(back).toHaveBeenCalled()
  })

  it('goes back from the back button', async () => {
    const { router } = await renderPlant()
    const back = vi.spyOn(router, 'back')
    await click(byText('', '[aria-label=Back]'))
    expect(back).toHaveBeenCalled()
  })

  it('loads another plant when the route changes', async () => {
    const { router } = await renderPlant()
    await router.push('/plants/p2')
    await flushPromises()
    expect(arg(queriesFor('plants_with_details').slice(-1)[0], 'eq')).toEqual(['id', 'p2'])
  })

  it('reports a failed load', async () => {
    useAuth().session.value = {} as Session
    mockResponse('plants_with_details', { error: new Error('nope') })
    await render(PlantDetailView, { route: '/plants/p1', routes })
    expect(toast.error).toHaveBeenCalledWith('Failed to load plant', expect.anything())
    useAuth().session.value = null
  })

  describe('catalogue plants', () => {
    const kale: CataloguePlant = { id: 'c1', name: 'Kale', sowing_windows: may, care: 'Net it' }

    it('shows the catalogue entry without garden features', async () => {
      mockResponse('catalogue_with_details', { data: kale })
      const { wrapper } = await render(PlantDetailView, { route: '/catalogue/c1', routes })
      expect(wrapper.find('h1').text()).toBe('Kale')
      expect(card('Growing').textContent).toContain('CareNet it')
      expect(wrapper.findComponent(PlantActions).exists()).toBe(false)
      expect(wrapper.findComponent(RemindersCard).exists()).toBe(false)
      expect(wrapper.text()).not.toContain('Notes')
      expect(queriesFor('reminders')).toHaveLength(0)
      expect(arg(queriesFor('catalogue_with_details')[0], 'eq')).toEqual(['id', 'c1'])
    })
  })
})
