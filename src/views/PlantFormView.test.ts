import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import type { Session } from '@supabase/supabase-js'
import { toast } from 'vue-sonner'
import { useAuth } from '@/composables/useAuth'
import { arg, mockResponse, queriesFor } from '@/test/supabase'
import { byLabel, byText, calendarDay, click, open, render } from '@/test/render'
import type { CataloguePlant, PlantType } from '@/types'
import { Select } from '@/components/ui/select'
import { TagsInputItem } from '@/components/ui/tags-input'
import PlantDatesField from '@/components/PlantDatesField.vue'
import PlantFormView from './PlantFormView.vue'

const Blank = { render: () => null }
const routes = [{ path: '/plants/:id/edit', component: Blank }]

const types: PlantType[] = [
  { id: 'basil', name: 'Basil' },
  { id: 'rhubarb', name: 'Rhubarb', perennial: true },
  { id: 'tomato', name: 'Tomato', icon: 'tomato', colour: 'red' },
]

const spring = [{ start: '03-01', end: '04-01' }]
const summer = [{ start: '06-01', end: '07-01' }]

const tomatoes: CataloguePlant[] = [
  { id: 'tomato-base', name: 'Tomato', position: 'Sun', suitability: ['interplant'], sowing_windows: spring },
  { id: 'sungold', name: 'Tomato', variety: 'Sungold', position: 'Full sun', sowing_windows: summer },
]

type Wrapper = Awaited<ReturnType<typeof render>>['wrapper']

async function renderNew() {
  mockResponse('plant_types', { data: types })
  return render(PlantFormView, { route: '/plants/new' })
}

async function pick(buttonText: string, option: string) {
  await open(byText(buttonText, 'button'))
  await click(byText(option, '[data-slot=command-item]'))
}

async function pickType(name: string, catalogue: CataloguePlant[]) {
  mockResponse('catalogue_with_details', { data: catalogue })
  await pick('Select plant...', name)
}

async function openDetails() {
  await click(byText('Growing details · optional', 'button'))
}

function field(label: string) {
  return byLabel(label) as HTMLTextAreaElement
}

async function type(wrapper: Wrapper, label: string, value: string) {
  await wrapper.find(`[aria-label="${label}"]`).setValue(value)
}

const submitButton = () => byText('Add plant', 'button[type=submit]')

async function submit(wrapper: Wrapper) {
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

const body = (method: 'insert' | 'update') =>
  arg(queriesFor('plants').slice(-1)[0], method)![0] as Record<string, unknown>

describe('PlantFormView', () => {
  afterEach(() => {
    useAuth().session.value = null
    window.history.replaceState(null, '')
  })

  describe('adding', () => {
    it('needs a plant type first', async () => {
      const { wrapper } = await renderNew()
      expect(wrapper.find('h1').text()).toBe('Add plant')
      expect(submitButton().hasAttribute('disabled')).toBe(true)
    })

    it('adds a plant on the catalogue base entry', async () => {
      mockResponse('plants', { data: { id: 'new' } })
      const { wrapper, router } = await renderNew()
      await pickType('Tomato', tomatoes)
      expect(arg(queriesFor('catalogue_with_details')[0], 'eq')).toEqual(['plant_type_id', 'tomato'])
      expect(byText('Select variety...', 'button')).toBeTruthy()
      await submit(wrapper)
      expect(body('insert')).toEqual({
        plant_type_id: 'tomato',
        catalogue_id: 'tomato-base',
        custom_variety: null,
        sow_dates: [],
        transplant_dates: [],
        repot_dates: [],
        harvest_dates: [],
        year: 2026,
        overrides: null,
      })
      expect(toast.success).toHaveBeenCalledWith('Tomato added to your garden')
      expect(router.currentRoute.value.path).toBe('/plants/new')
      await flushPromises()
      expect(router.currentRoute.value.fullPath).toBe('/plants/new')
    })

    it('fills growing details from the catalogue', async () => {
      await renderNew()
      await pickType('Tomato', tomatoes)
      await openDetails()
      expect(field('Position').value).toBe('Sun')
      expect(byText('1 Mar → 1 Apr')).toBeTruthy()
      expect(byText('Pre-filled from the catalogue. Changes here only apply to your plant, not the catalogue entry.')).toBeTruthy()
    })

    it('switches the defaults when picking a variety, keeping what was typed', async () => {
      const { wrapper } = await renderNew()
      await pickType('Tomato', tomatoes)
      await openDetails()
      await type(wrapper, 'Care', 'Stake it')
      await pick('Select variety...', 'Sungold')
      expect(field('Position').value).toBe('Full sun')
      expect(field('Care').value).toBe('Stake it')
      expect(byText('1 Jun → 1 Jul')).toBeTruthy()
      await submit(wrapper)
      expect(body('insert')).toMatchObject({ catalogue_id: 'sungold', overrides: { care: 'Stake it' } })
    })

    it('keeps changed suitability but refills cleared windows when switching variety', async () => {
      const { wrapper } = await renderNew()
      await pickType('Tomato', tomatoes)
      await openDetails()
      await click(document.getElementById('suitability-multisow')!)
      await click(wrapper.findAllComponents(TagsInputItem)[0]!.find('button').element)
      await pick('Select variety...', 'Sungold')
      expect(wrapper.findAllComponents(TagsInputItem).map((t) => t.text())).toEqual(['1 Jun → 1 Jul'])
      expect(document.getElementById('suitability-multisow')!.getAttribute('data-state')).toBe('checked')
    })

    it('clears the variety when picking it again', async () => {
      await renderNew()
      await pickType('Tomato', tomatoes)
      await pick('Select variety...', 'Sungold')
      await pick('Sungold', 'Sungold')
      expect(byText('Select variety...', 'button')).toBeTruthy()
    })

    it('adds a custom variety', async () => {
      const { wrapper } = await renderNew()
      await pickType('Tomato', tomatoes)
      await pick('Select variety...', 'Custom...')
      expect(byText('Custom', 'button')).toBeTruthy()
      expect(submitButton().hasAttribute('disabled')).toBe(true)
      await type(wrapper, 'Variety name', 'Grandad’s')
      await submit(wrapper)
      expect(body('insert')).toMatchObject({ catalogue_id: null, custom_variety: 'Grandad’s' })
    })

    it('goes back from a custom variety to a named one', async () => {
      const { wrapper } = await renderNew()
      await pickType('Tomato', tomatoes)
      await pick('Select variety...', 'Custom...')
      await pick('Custom', 'Sungold')
      await submit(wrapper)
      expect(body('insert')).toMatchObject({ catalogue_id: 'sungold' })
    })

    it('needs a variety when the catalogue has no base entry', async () => {
      const { wrapper } = await renderNew()
      await pickType('Rhubarb', [{ id: 'victoria', name: 'Rhubarb', variety: 'Victoria' }])
      expect(wrapper.text()).toContain('Variety*')
      expect(submitButton().hasAttribute('disabled')).toBe(true)
      await pick('Select variety...', 'Victoria')
      expect(submitButton().hasAttribute('disabled')).toBe(false)
    })

    it('bases a custom variety on the first entry when there is no base', async () => {
      const { wrapper } = await renderNew()
      await pickType('Rhubarb', [{ id: 'victoria', name: 'Rhubarb', variety: 'Victoria', care: 'Mulch' }])
      await pick('Select variety...', 'Custom...')
      await openDetails()
      expect(field('Care').value).toBe('Mulch')
      expect(wrapper.text()).toContain('Variety name*')
    })

    it('defaults perennials to every year', async () => {
      const { wrapper } = await renderNew()
      await pickType('Rhubarb', [])
      await submit(wrapper)
      expect(body('insert')).toMatchObject({ year: null })
    })

    it('has an optional variety name when the catalogue has none', async () => {
      const { wrapper } = await renderNew()
      await pickType('Basil', [])
      expect(wrapper.find('[aria-label="Variety name"]').attributes('placeholder')).toBe('Optional')
      expect(wrapper.text()).not.toContain('Pre-filled from the catalogue')
      expect(submitButton().hasAttribute('disabled')).toBe(false)
    })

    it('copes with a missing catalogue', async () => {
      const { wrapper } = await renderNew()
      await pickType('Basil', [])
      mockResponse('catalogue_with_details', {})
      await pick('Basil', 'Tomato')
      expect(wrapper.text()).toContain('Variety name')
    })

    it('saves the icon colour unless it is the plant type’s own', async () => {
      const { wrapper } = await renderNew()
      await pickType('Tomato', tomatoes)
      await click(byLabel('blue'))
      await click(byLabel('blue'))
      await submit(wrapper)
      expect(body('insert')).toMatchObject({ overrides: { colour: 'blue' } })
      await click(byLabel('red'))
      await submit(wrapper)
      expect(body('insert')).toMatchObject({ overrides: null })
    })

    it('saves only details that differ from the catalogue', async () => {
      const { wrapper } = await renderNew()
      await pickType('Tomato', tomatoes)
      await openDetails()
      for (const label of [
        'Hardiness',
        'Germination',
        'Sowing to transplant',
        'Spacing',
        'Seed to harvest',
        'Pests',
        'Harvest notes',
      ]) {
        await type(wrapper, label, label.toLowerCase())
      }
      await type(wrapper, 'Position', 'Sun')
      document.getElementById('suitability-interplant')!.click()
      await flushPromises()
      await submit(wrapper)
      expect(body('insert').overrides).toEqual({
        hardiness: 'hardiness',
        germination: 'germination',
        sowing_to_transplant: 'sowing to transplant',
        spacing: 'spacing',
        seed_to_harvest: 'seed to harvest',
        pests: 'pests',
        harvest: 'harvest notes',
        suitability: [],
      })
    })

    it.each([
      ['sowing', 'sowing_windows'],
      ['transplant', 'transplant_windows'],
      ['harvest', 'harvest_windows'],
    ])('adds a %s window', async (kind, key) => {
      const { wrapper } = await renderNew()
      await pickType('Basil', [])
      await openDetails()
      await open(byText(`Add ${kind} window`, 'button'))
      const add = byText('Add window', 'button')
      expect(add.hasAttribute('disabled')).toBe(true)
      await click(add)
      await click(calendarDay('2026-05-10'))
      // Reka only sets a range end after hovering it
      calendarDay('2026-05-20').dispatchEvent(new MouseEvent('mouseenter'))
      await click(calendarDay('2026-05-20'))
      await click(byText('Add window', 'button'))
      expect(byText('10 May → 20 May')).toBeTruthy()
      await submit(wrapper)
      expect(body('insert').overrides).toEqual({ [key]: [{ start: '05-10', end: '05-20' }] })
    })

    it('saves logged dates', async () => {
      const { wrapper } = await renderNew()
      await pickType('Basil', [])
      const dates = wrapper.findComponent(PlantDatesField)
      dates.vm.$emit('update:sow', ['2026-03-01'])
      dates.vm.$emit('update:repot', ['2026-03-02'])
      dates.vm.$emit('update:transplant', ['2026-03-03'])
      dates.vm.$emit('update:harvest', ['2026-03-04'])
      await submit(wrapper)
      expect(body('insert')).toMatchObject({
        sow_dates: ['2026-03-01'],
        repot_dates: ['2026-03-02'],
        transplant_dates: ['2026-03-03'],
        harvest_dates: ['2026-03-04'],
      })
    })

    it('picks a year, or every year', async () => {
      const { wrapper } = await renderNew()
      await pickType('Basil', [])
      const select = wrapper.findComponent(Select)
      select.vm.$emit('update:modelValue', 'all')
      await submit(wrapper)
      expect(body('insert')).toMatchObject({ year: null })
      select.vm.$emit('update:modelValue', '2024')
      await submit(wrapper)
      expect(body('insert')).toMatchObject({ year: 2024 })
    })

    it('reports a failed add', async () => {
      mockResponse('plants', { error: new Error('nope') })
      const { wrapper } = await renderNew()
      await pickType('Basil', [])
      await submit(wrapper)
      expect(toast.error).toHaveBeenCalledWith('Failed to add plant.')
      expect(submitButton().hasAttribute('disabled')).toBe(false)
    })

    it('reports network errors', async () => {
      mockResponse('plants', { error: new TypeError('Failed to fetch') })
      const { wrapper } = await renderNew()
      await pickType('Basil', [])
      await submit(wrapper)
      expect(toast.error).toHaveBeenCalledWith('Network error', {
        description: 'Check your connection and try again.',
      })
    })

    it('cancels to the garden when opened directly', async () => {
      const { router } = await renderNew()
      await click(byText('Cancel', 'button'))
      expect(router.currentRoute.value.path).toBe('/')
    })

    it('goes back when there is somewhere to go back to', async () => {
      window.history.replaceState({ back: '/' }, '')
      const { router } = await renderNew()
      const back = vi.spyOn(router, 'back')
      await click(byLabel('Back'))
      expect(back).toHaveBeenCalled()
    })
  })

  describe('editing', () => {
    const row = {
      plant_type_id: 'tomato',
      catalogue_id: 'sungold',
      custom_variety: null,
      sow_dates: ['2026-03-01'],
      transplant_dates: [],
      repot_dates: [],
      harvest_dates: [],
      year: 2025,
      overrides: {
        position: 'Shade',
        colour: 'blue',
        suitability: ['multisow'],
        sowing_windows: [{ start: '02-01', end: '02-15' }],
      },
    }

    async function renderEdit(plant: object = row, ...afterLoad: { error?: Error }[]) {
      mockResponse('plant_types', { data: types })
      mockResponse('plants', { data: plant }, ...afterLoad)
      mockResponse('catalogue_with_details', { data: tomatoes })
      return render(PlantFormView, { route: '/plants/p1/edit', routes })
    }

    it('loads the plant with its own overrides', async () => {
      const { wrapper } = await renderEdit()
      expect(wrapper.find('h1').text()).toBe('Edit plant')
      expect(byText('Tomato', 'button').hasAttribute('disabled')).toBe(true)
      expect(byText('Sungold', 'button')).toBeTruthy()
      expect(wrapper.findComponent(PlantDatesField).props('sow')).toEqual(['2026-03-01'])
      await openDetails()
      expect(field('Position').value).toBe('Shade')
      expect(field('Care').value).toBe('')
      expect(byText('1 Feb → 15 Feb')).toBeTruthy()
    })

    it('saves changes and goes to the plant', async () => {
      const { wrapper, router } = await renderEdit(row, {})
      await submit(wrapper)
      const q = queriesFor('plants').slice(-1)[0]
      expect(arg(q, 'eq')).toEqual(['id', 'p1'])
      expect(body('update')).toMatchObject({
        catalogue_id: 'sungold',
        year: 2025,
        overrides: {
          colour: 'blue',
          position: 'Shade',
          suitability: ['multisow'],
          sowing_windows: [{ start: '02-01', end: '02-15' }],
        },
      })
      expect(toast.success).toHaveBeenCalledWith('Plant saved')
      expect(router.currentRoute.value.path).toBe('/plants/p1')
    })

    it('loads a custom variety', async () => {
      const { wrapper } = await renderEdit({ ...row, catalogue_id: null, custom_variety: 'Mine', overrides: null })
      expect(byText('Custom', 'button')).toBeTruthy()
      expect((wrapper.find('[aria-label="Variety name"]').element as HTMLInputElement).value).toBe('Mine')
    })

    it('loads a plant with no variety', async () => {
      const { wrapper } = await renderEdit({ ...row, catalogue_id: null, custom_variety: null })
      expect(wrapper.text()).toContain('Select variety...')
    })

    it('reports a failed save', async () => {
      const { wrapper } = await renderEdit(row, { error: new Error('nope') })
      await submit(wrapper)
      expect(toast.error).toHaveBeenCalledWith('Failed to save plant.')
    })

    it('reports a failed load', async () => {
      useAuth().session.value = {} as Session
      mockResponse('plant_types', { data: types })
      mockResponse('plants', { error: new Error('nope') })
      const { wrapper } = await render(PlantFormView, { route: '/plants/p1/edit', routes })
      expect(toast.error).toHaveBeenCalledWith('Failed to load plant', expect.anything())
      expect(wrapper.find('form').exists()).toBe(true)
    })

    it('cancels back to the plant', async () => {
      const { router } = await renderEdit()
      await click(byText('Cancel', 'button'))
      expect(router.currentRoute.value.path).toBe('/plants/p1')
    })
  })
})
