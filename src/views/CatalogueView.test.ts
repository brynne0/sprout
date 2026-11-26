import { describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import type { Session } from '@supabase/supabase-js'
import { toast } from 'vue-sonner'
import { useAuth } from '@/composables/useAuth'
import { mockResponse, queriesFor } from '@/test/supabase'
import { byLabel, byText, click, render } from '@/test/render'
import type { CataloguePlant } from '@/types'
import PlantCalendar from '@/components/PlantCalendar.vue'
import LoadingLeaves from '@/components/LoadingLeaves.vue'
import CatalogueView from './CatalogueView.vue'

const catalogue: CataloguePlant[] = [
  { id: 'c1', name: 'Basil', kind: 'herb' },
  { id: 'c2', name: 'Tomato', variety: 'Sungold', kind: 'fruit' },
  { id: 'c3', name: 'Kale', variety: 'Nero', kind: 'vegetable' },
]

async function renderCatalogue() {
  mockResponse('catalogue_with_details', { data: catalogue })
  return render(CatalogueView, { route: '/catalogue' })
}

const shown = (wrapper: Awaited<ReturnType<typeof renderCatalogue>>['wrapper']) =>
  wrapper.findComponent(PlantCalendar).props('plants').map((p: CataloguePlant) => p.id)

describe('CatalogueView', () => {
  it('loads the catalogue', async () => {
    const { wrapper } = await renderCatalogue()
    expect(wrapper.findComponent(LoadingLeaves).exists()).toBe(false)
    expect(shown(wrapper)).toEqual(['c1', 'c2', 'c3'])
    expect(queriesFor('catalogue_with_details')[0]!.chain).toContainEqual([
      'order',
      'variety',
      { nullsFirst: true },
    ])
  })

  it('searches names and varieties', async () => {
    const { wrapper } = await renderCatalogue()
    const search = wrapper.find('input')
    await search.setValue('  KALE ')
    expect(shown(wrapper)).toEqual(['c3'])
    await search.setValue('sun')
    expect(shown(wrapper)).toEqual(['c2'])
    await click(byLabel('Clear search'))
    expect(shown(wrapper)).toEqual(['c1', 'c2', 'c3'])
  })

  it('filters by kind', async () => {
    const { wrapper } = await renderCatalogue()
    await click(byText('Herbs', 'button'))
    expect(shown(wrapper)).toEqual(['c1'])
    await click(byText('Herbs', 'button'))
    expect(shown(wrapper)).toEqual(['c1'])
    await click(byText('All', 'button'))
    expect(shown(wrapper)).toEqual(['c1', 'c2', 'c3'])
  })

  it('opens a plant', async () => {
    const { wrapper, router } = await renderCatalogue()
    wrapper.findComponent(PlantCalendar).vm.$emit('plantClick', catalogue[1])
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/catalogue/c2')
  })

  it('reports a failed load', async () => {
    useAuth().session.value = {} as Session
    mockResponse('catalogue_with_details', { error: new Error('nope') })
    const { wrapper } = await render(CatalogueView)
    expect(toast.error).toHaveBeenCalledWith('Failed to load catalogue', expect.anything())
    expect(wrapper.findComponent(LoadingLeaves).exists()).toBe(false)
    useAuth().session.value = null
  })
})
