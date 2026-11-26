import { describe, expect, it } from 'vitest'
import { mockResponse } from '@/test/supabase'
import { byLabel, click, render } from '@/test/render'
import type { Plant } from '@/types'
import GardenPlantCard from './GardenPlantCard.vue'
import PlantActions from './PlantActions.vue'
import PlantIcon from './PlantIcon.vue'

const tomato: Plant = { id: 'p1', name: 'Tomato', variety: 'Sungold', icon: 'tomato' }

describe('GardenPlantCard', () => {
  it('links to the plant and shows its name and variety', async () => {
    const { wrapper } = await render(GardenPlantCard, { props: { plant: tomato } })
    expect(wrapper.find('a').attributes('href')).toBe('/plants/p1')
    expect(wrapper.text()).toContain('Tomato')
    expect(wrapper.text()).toContain('· Sungold')
  })

  it('leaves out the variety when there is none', async () => {
    const { wrapper } = await render(GardenPlantCard, {
      props: { plant: { id: 'p1', name: 'Tomato' } },
    })
    expect(wrapper.text()).not.toContain('·')
  })

  it('passes the hint to the icon', async () => {
    const { wrapper } = await render(GardenPlantCard, {
      props: { plant: tomato, hint: { label: 'Sow now', task: 'sow' } },
    })
    expect(wrapper.findComponent(PlantIcon).props()).toMatchObject({
      task: 'sow',
      taskLabel: 'Sow now',
    })
  })

  it('fades archived plants', async () => {
    const { wrapper } = await render(GardenPlantCard, {
      props: { plant: { ...tomato, archived_at: '2026-01-01' } },
    })
    expect(wrapper.classes()).toContain('opacity-60')
  })

  it('has no quick archive button by default', async () => {
    const { wrapper } = await render(GardenPlantCard, { props: { plant: tomato } })
    expect(wrapper.find('[aria-label="Archive"]').exists()).toBe(false)
    expect(wrapper.findComponent(PlantActions).props('hideArchive')).toBeFalsy()
  })

  it('archives in one click with quick archive', async () => {
    const { wrapper } = await render(GardenPlantCard, {
      props: { plant: tomato, quickArchive: true },
    })
    expect(wrapper.findComponent(PlantActions).props('hideArchive')).toBe(true)
    await click(byLabel('Archive'))
    expect(wrapper.emitted('changed')).toHaveLength(1)
  })

  it('does not emit when quick archive fails', async () => {
    mockResponse('plants', { error: new Error('nope') })
    const { wrapper } = await render(GardenPlantCard, {
      props: { plant: tomato, quickArchive: true },
    })
    await click(byLabel('Archive'))
    expect(wrapper.emitted('changed')).toBeUndefined()
  })

  it.each(['archived', 'restored', 'deleted'])(
    'emits changed when the plant is %s from the menu',
    async (event) => {
      const { wrapper } = await render(GardenPlantCard, { props: { plant: tomato } })
      wrapper.findComponent(PlantActions).vm.$emit(event, 'p1')
      expect(wrapper.emitted('changed')).toHaveLength(1)
    },
  )
})
