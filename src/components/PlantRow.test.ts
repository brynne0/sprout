import { describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { hasText, render } from '@/test/render'
import type { Track } from '@/lib/trackUtils'
import PlantRow from './PlantRow.vue'

const bar = (x: number, width: number) => ({ x, width, start: '', end: '' })

async function row(props: Record<string, unknown>) {
  const { wrapper } = await render(PlantRow, { props: { monthWidth: 10, ...props } })
  return wrapper
}

async function hover(el: Element) {
  el.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
  await flushPromises()
}

async function leave(el: Element) {
  el.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))
  await flushPromises()
}

describe('PlantRow', () => {
  it('is empty without tracks', async () => {
    const { wrapper } = await render(PlantRow)
    expect(wrapper.attributes('style')).toContain('width: 0px')
    expect(wrapper.findAll('div.absolute')).toHaveLength(0)
  })

  it('draws a bar for each window', async () => {
    const wrapper = await row({
      tracks: [{ type: 'sowing', bars: [bar(20, 10), bar(60, 5)] }] satisfies Track[],
    })
    const bars = wrapper.findAll('.track-sowing-bg')
    expect(bars).toHaveLength(2)
    expect(bars[0]!.attributes('style')).toContain('left: 20px; width: 10px')
  })

  it('labels labelled tracks, from the left when there is room', async () => {
    const wrapper = await row({ tracks: [{ type: 'harvest', label: 'Leaves', bars: [bar(20, 10)] }] })
    const label = wrapper.find('.track-harvest-text')
    expect(label.text()).toBe('Leaves')
    expect(label.attributes('style')).toContain('left: 20px')
  })

  it('right-aligns labels that would run off the end', async () => {
    const wrapper = await row({
      tracks: [{ type: 'harvest', label: 'A long label', bars: [bar(110, 8)] }],
    })
    expect(wrapper.find('.track-harvest-text').attributes('style')).toContain('right: 2px')
  })

  it('hides hidden track types', async () => {
    const wrapper = await row({
      tracks: [
        { type: 'sowing', bars: [bar(0, 10)] },
        { type: 'harvest', bars: [bar(0, 10)] },
      ],
      hiddenTracks: new Set(['sowing']),
    })
    expect(wrapper.find('.track-sowing-bg').isVisible()).toBe(false)
    expect(wrapper.find('.track-harvest-bg').isVisible()).toBe(true)
  })

  it('marks today', async () => {
    const wrapper = await row({ todayX: 45 })
    expect(wrapper.find('.border-dashed').attributes('style')).toContain('left: 44px')
  })

  it('leaves out today when not given', async () => {
    expect((await row({})).find('.border-dashed').exists()).toBe(false)
  })

  it('only shows dots when asked', async () => {
    const tracks: Track[] = [{ type: 'sowing', bars: [], dots: [{ x: 5, date: '2026-03-01' }] }]
    expect((await row({ tracks })).find('button').exists()).toBe(false)
    expect((await row({ tracks, showDots: true })).find('button').exists()).toBe(true)
  })

  it('handles tracks without dots', async () => {
    const wrapper = await row({ tracks: [{ type: 'sowing', bars: [] }], showDots: true })
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('fades planned dots and colours repots differently', async () => {
    const wrapper = await row({
      showDots: true,
      tracks: [
        {
          type: 'transplant',
          bars: [],
          dots: [
            { x: 5, date: '2026-03-01', planned: true },
            { x: 9, date: '2026-03-02', variant: 'repot' },
          ],
        },
      ],
    })
    const [planned, repot] = wrapper.findAll('button')
    expect(planned!.classes()).toEqual(expect.arrayContaining(['track-transplant-dot', 'opacity-40']))
    expect(repot!.classes()).toContain('track-repot-dot')
    expect(repot!.classes()).not.toContain('opacity-40')
  })

  it.each([
    ['sowing', {}, 'Sown on 1 Mar 2026'],
    ['sowing', { planned: true }, 'Sow on 1 Mar 2026'],
    ['transplant', {}, 'Transplanted on 1 Mar 2026'],
    ['transplant', { planned: true }, 'Transplant on 1 Mar 2026'],
    ['transplant', { variant: 'repot' }, 'Repotted on 1 Mar 2026'],
    ['transplant', { variant: 'repot', planned: true }, 'Repot on 1 Mar 2026'],
    ['harvest', {}, 'Harvested on 1 Mar 2026'],
    ['harvest', { planned: true }, 'Harvest on 1 Mar 2026'],
  ])('shows the date when hovering a %s dot %o', async (type, extra, text) => {
    const wrapper = await row({
      showDots: true,
      tracks: [{ type, bars: [], dots: [{ x: 5, date: '2026-03-01', ...extra }] }],
    })
    await hover(wrapper.find('button').element)
    expect(hasText(text)).toBe(true)
    await leave(wrapper.find('button').element)
    expect(hasText(text)).toBe(false)
  })

  it('ignores touch hovers, which open on tap instead', async () => {
    const wrapper = await row({
      showDots: true,
      tracks: [{ type: 'sowing', bars: [], dots: [{ x: 5, date: '2026-03-01' }] }],
    })
    const dot = wrapper.find('button').element
    dot.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch' }))
    await flushPromises()
    expect(hasText('Sown on')).toBe(false)
    await hover(dot)
    dot.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'touch' }))
    await flushPromises()
    expect(hasText('Sown on')).toBe(true)
  })

  it('opens a dot on tap and closes it on a second tap', async () => {
    const wrapper = await row({
      showDots: true,
      tracks: [{ type: 'sowing', bars: [], dots: [{ x: 5, date: '2026-03-01' }] }],
    })
    const dot = wrapper.find('button')
    await dot.trigger('click')
    expect(hasText('Sown on 1 Mar 2026')).toBe(true)
    await dot.trigger('click')
    await flushPromises()
    expect(hasText('Sown on')).toBe(false)
  })
})
