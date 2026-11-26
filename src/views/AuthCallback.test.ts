import { afterEach, describe, expect, it } from 'vitest'
import { toast } from 'vue-sonner'
import type { Session } from '@supabase/supabase-js'
import { useAuth } from '@/composables/useAuth'
import { render } from '@/test/render'
import AuthCallback from './AuthCallback.vue'

const { session } = useAuth()

describe('AuthCallback', () => {
  afterEach(() => {
    session.value = null
  })

  it('goes home once signed in', async () => {
    session.value = {} as Session
    const { router } = await render(AuthCallback, { route: '/auth/callback' })
    expect(router.currentRoute.value.path).toBe('/')
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('goes back to login when the link did not work', async () => {
    const { router } = await render(AuthCallback, { route: '/auth/callback' })
    expect(router.currentRoute.value.path).toBe('/login')
    expect(toast.error).toHaveBeenCalledWith('That sign-in link is invalid or has expired.')
  })
})
