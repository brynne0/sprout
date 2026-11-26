import { describe, expect, it } from 'vitest'
import { toast } from 'vue-sonner'
import { arg, mockResponse, queriesFor } from '@/test/supabase'
import { archivePlant, restorePlant } from './plants'

const tomato = { id: 'p1', name: 'Tomato' }

describe('archivePlant', () => {
  it('stamps the plant as archived now', async () => {
    expect(await archivePlant(tomato)).toBe(true)
    const [q] = queriesFor('plants')
    expect(arg(q, 'update')).toEqual([{ archived_at: '2026-05-15T08:00:00.000Z' }])
    expect(arg(q, 'eq')).toEqual(['id', 'p1'])
    expect(toast.success).toHaveBeenCalledWith('Tomato archived')
  })

  it('reports failure', async () => {
    mockResponse('plants', { error: new Error('nope') })
    expect(await archivePlant(tomato)).toBe(false)
    expect(toast.error).toHaveBeenCalledWith('Failed to archive plant')
  })
})

describe('restorePlant', () => {
  it('clears the archived date', async () => {
    expect(await restorePlant(tomato)).toBe(true)
    const [q] = queriesFor('plants')
    expect(arg(q, 'update')).toEqual([{ archived_at: null }])
    expect(arg(q, 'eq')).toEqual(['id', 'p1'])
    expect(toast.success).toHaveBeenCalledWith('Tomato restored')
  })

  it('reports failure', async () => {
    mockResponse('plants', { error: new Error('nope') })
    expect(await restorePlant(tomato)).toBe(false)
    expect(toast.error).toHaveBeenCalledWith('Failed to restore plant')
  })
})
