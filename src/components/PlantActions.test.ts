import { describe, expect, it } from 'vitest'
import { toast } from 'vue-sonner'
import { arg, mockResponse, queriesFor } from '@/test/supabase'
import { byLabel, byText, click, hasText, open, render } from '@/test/render'
import type { Plant } from '@/types'
import PlantActions from './PlantActions.vue'

const tomato: Plant = { id: 'p1', name: 'Tomato' }

async function renderMenu(props: { plant: Plant; hideArchive?: boolean }) {
  const result = await render(PlantActions, { props })
  await open(byLabel('Plant actions'))
  return result
}

describe('PlantActions', () => {
  it('goes to the edit page', async () => {
    const { router } = await renderMenu({ plant: tomato })
    await click(byText('Edit', '[role=menuitem]'))
    expect(router.currentRoute.value.path).toBe('/plants/p1/edit')
  })

  it('archives an active plant', async () => {
    const { wrapper } = await renderMenu({ plant: tomato })
    expect(hasText('Restore')).toBe(false)
    await click(byText('Archive', '[role=menuitem]'))
    expect(arg(queriesFor('plants')[0], 'update')![0]).toHaveProperty('archived_at')
    expect(wrapper.emitted('archived')).toEqual([['p1']])
  })

  it('does not emit when archiving fails', async () => {
    mockResponse('plants', { error: new Error('nope') })
    const { wrapper } = await renderMenu({ plant: tomato })
    await click(byText('Archive', '[role=menuitem]'))
    expect(wrapper.emitted('archived')).toBeUndefined()
  })

  it('can hide the archive option', async () => {
    await renderMenu({ plant: tomato, hideArchive: true })
    expect(hasText('Archive')).toBe(false)
    expect(hasText('Delete')).toBe(true)
  })

  it('restores an archived plant', async () => {
    const { wrapper } = await renderMenu({ plant: { ...tomato, archived_at: '2026-01-01' } })
    expect(hasText('Archive')).toBe(false)
    await click(byText('Restore', '[role=menuitem]'))
    expect(arg(queriesFor('plants')[0], 'update')).toEqual([{ archived_at: null }])
    expect(wrapper.emitted('restored')).toEqual([['p1']])
  })

  it('does not emit when restoring fails', async () => {
    mockResponse('plants', { error: new Error('nope') })
    const { wrapper } = await renderMenu({ plant: { ...tomato, archived_at: '2026-01-01' } })
    await click(byText('Restore', '[role=menuitem]'))
    expect(wrapper.emitted('restored')).toBeUndefined()
  })

  it('deletes the plant', async () => {
    const { wrapper } = await renderMenu({ plant: tomato })
    await click(byText('Delete', '[role=menuitem]'))
    const [q] = queriesFor('plants')
    expect(arg(q, 'delete')).toEqual([])
    expect(arg(q, 'eq')).toEqual(['id', 'p1'])
    expect(toast.success).toHaveBeenCalledWith('Tomato removed from your garden')
    expect(wrapper.emitted('deleted')).toEqual([['p1']])
  })

  it('reports a failed delete', async () => {
    mockResponse('plants', { error: new Error('nope') })
    const { wrapper } = await renderMenu({ plant: tomato })
    await click(byText('Delete', '[role=menuitem]'))
    expect(toast.error).toHaveBeenCalledWith('Failed to delete plant')
    expect(wrapper.emitted('deleted')).toBeUndefined()
  })

  it('uses a custom trigger when one is given', async () => {
    await render(PlantActions, {
      props: { plant: tomato },
      slots: { default: () => 'Custom trigger' },
    })
    expect(hasText('Custom trigger')).toBe(true)
    expect(document.querySelector('[aria-label="Plant actions"]')).toBeNull()
  })
})
