import { describe, expect, it, vi } from 'vitest'

vi.unmock('@/lib/supabase')

describe('supabase', () => {
  it('creates a client from the env settings', async () => {
    const { supabase } = await import('./supabase')
    expect(supabase.auth).toBeDefined()
    expect(supabase.from('plants')).toBeDefined()
  })
})
