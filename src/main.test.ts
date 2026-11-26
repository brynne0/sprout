import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { supabase } from '@/test/supabase'

describe('main', () => {
  it('mounts the app and goes to login when signed out', async () => {
    document.body.innerHTML = '<div id="app"></div>'
    await import('./main')
    const router = (await import('./router')).default
    await router.isReady()
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/login')
    expect(document.querySelector('#app')!.children.length).toBeGreaterThan(0)

    const push = vi.spyOn(router, 'push')
    for (const [onChange] of supabase.auth.onAuthStateChange.mock.calls) {
      ;(onChange as (event: string) => void)('TOKEN_REFRESHED')
    }
    expect(push).not.toHaveBeenCalled()
    for (const [onChange] of supabase.auth.onAuthStateChange.mock.calls) {
      ;(onChange as (event: string) => void)('SIGNED_OUT')
    }
    expect(push).toHaveBeenCalledWith('/login')
  })
})
