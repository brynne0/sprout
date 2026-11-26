import { afterEach, describe, expect, it } from 'vitest'
import { mockResponse } from '@/test/supabase'
import { byText, click, render } from '@/test/render'
import { PRODUCE_COLOURS } from '@/lib/plants'
import ShowcaseView from './ShowcaseView.vue'

describe('ShowcaseView', () => {
  afterEach(() => localStorage.clear())

  it('lists every plant type', async () => {
    mockResponse('plant_types', {
      data: [{ id: 't1', name: 'Kale', icon: 'kale', colour: 'deep' }],
    })
    const { wrapper } = await render(ShowcaseView)
    expect(wrapper.text()).toContain('kale · deep')
    for (const c of PRODUCE_COLOURS) expect(wrapper.text()).toContain(c)
  })

  it('copes with no plant types', async () => {
    const { wrapper } = await render(ShowcaseView)
    expect(wrapper.text()).toContain('Plant icons 0')
  })

  it('switches theme and the demo toggle', async () => {
    await render(ShowcaseView)
    await click(byText('Dark', 'button'))
    expect(localStorage.getItem('sprout-theme')).toBe('dark')
    await click(byText('Dark', 'button'))
    expect(localStorage.getItem('sprout-theme')).toBe('dark')
    await click(byText('Veg', 'button'))
    expect(byText('Veg', 'button').getAttribute('data-state')).toBe('on')
    await click(byText('Veg', 'button'))
    expect(byText('Veg', 'button').getAttribute('data-state')).toBe('on')
  })
})
