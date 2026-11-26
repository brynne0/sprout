import { describe, expect, it } from 'vitest'
import { render } from '@/test/render'
import PlantIcon from './PlantIcon.vue'

async function icon(props: Record<string, unknown>) {
  const { wrapper } = await render(PlantIcon, { props: { name: 'tomato', ...props } })
  return wrapper
}

describe('PlantIcon', () => {
  it('uses a Lucide icon when there is one', async () => {
    const wrapper = await icon({ icon: 'carrot' })
    expect(wrapper.find('svg.lucide-carrot-icon, svg.lucide-carrot, svg').exists()).toBe(true)
    expect(wrapper.find('span').exists()).toBe(false)
  })

  it('uses a custom SVG for other icons', async () => {
    const wrapper = await icon({ icon: 'basil' })
    expect(wrapper.find('span svg').exists()).toBe(true)
  })

  it('falls back to the first letter of the name', async () => {
    expect((await icon({ icon: 'no-such-icon' })).text()).toBe('T')
    expect((await icon({})).text()).toBe('T')
  })

  it('tints itself with the produce colour', async () => {
    const style = (await icon({ colour: 'red' })).attributes('style')
    expect(style).toContain('var(--produce-red, var(--primary))')
  })

  it('uses the primary colour when there is none', async () => {
    const style = (await icon({})).attributes('style')
    expect(style).toContain('color: var(--primary)')
  })

  it('has a larger tile size', async () => {
    expect((await icon({ size: 'tile' })).classes()).toContain('size-16')
    expect((await icon({})).classes()).toContain('size-8')
  })

  it('shows a task dot with its label for screen readers', async () => {
    const wrapper = await icon({ task: 'sow', taskLabel: 'Sow now' })
    const dot = wrapper.find('.track-sowing-dot')
    expect(dot.exists()).toBe(true)
    expect(dot.find('.sr-only').text()).toBe('Sow now')
  })

  it('shows a task dot without a label', async () => {
    const wrapper = await icon({ task: 'harvest' })
    expect(wrapper.find('.track-harvest-dot').exists()).toBe(true)
    expect(wrapper.find('.sr-only').exists()).toBe(false)
  })

  it('has no dot without a task', async () => {
    expect((await icon({})).find('[class*="-dot"]').exists()).toBe(false)
  })
})
