import { describe, expect, it, vi } from 'vitest'
import type { Session } from '@supabase/supabase-js'

type MockSupabase = (typeof import('@/test/supabase'))['supabase']

// useAuth reads the session on import, so reload it per test
let supabase: MockSupabase

async function loadUseAuth(before?: (s: MockSupabase) => void) {
  vi.resetModules()
  supabase = (await import('@/lib/supabase')).supabase as unknown as MockSupabase
  before?.(supabase)
  return (await import('./useAuth')).useAuth
}

const session = { user: { email: 'me@example.com' } } as Session

describe('useAuth', () => {
  it('restores a saved session', async () => {
    const useAuth = await loadUseAuth((s) =>
      s.auth.getSession.mockResolvedValueOnce({ data: { session } } as never),
    )
    const auth = useAuth()
    await auth.ready
    expect(auth.session.value).toEqual(session)
    expect(auth.isAuthenticated.value).toBe(true)
  })

  it('is signed out with no saved session', async () => {
    const auth = (await loadUseAuth())()
    await auth.ready
    expect(auth.isAuthenticated.value).toBe(false)
  })

  it('follows sign-ins and sign-outs', async () => {
    const auth = (await loadUseAuth())()
    await auth.ready
    const onChange = supabase.auth.onAuthStateChange.mock.lastCall![0] as (
      event: string,
      s: Session | null,
    ) => void
    onChange('SIGNED_IN', session)
    expect(auth.isAuthenticated.value).toBe(true)
    onChange('SIGNED_OUT', null)
    expect(auth.isAuthenticated.value).toBe(false)
  })

  it('shares one session between callers', async () => {
    const useAuth = await loadUseAuth()
    useAuth().session.value = session
    expect(useAuth().isAuthenticated.value).toBe(true)
  })

  describe('signInWithEmail', () => {
    it('sends a magic link that comes back to the callback page', async () => {
      const auth = (await loadUseAuth())()
      await auth.signInWithEmail('me@example.com')
      expect(supabase.auth.signInWithOtp).toHaveBeenCalledWith({
        email: 'me@example.com',
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      })
    })

    it('throws when sending fails', async () => {
      const error = new Error('rate limited')
      const auth = (await loadUseAuth())()
      supabase.auth.signInWithOtp.mockResolvedValueOnce({ error } as never)
      await expect(auth.signInWithEmail('me@example.com')).rejects.toBe(error)
    })
  })

  describe('verifyCode', () => {
    it('checks the emailed code', async () => {
      const auth = (await loadUseAuth())()
      await auth.verifyCode('me@example.com', '123456')
      expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({
        email: 'me@example.com',
        token: '123456',
        type: 'email',
      })
    })

    it('throws for a wrong code', async () => {
      const error = new Error('invalid')
      const auth = (await loadUseAuth())()
      supabase.auth.verifyOtp.mockResolvedValueOnce({ error } as never)
      await expect(auth.verifyCode('me@example.com', '000000')).rejects.toBe(error)
    })
  })

  describe('signOut', () => {
    it('signs out everywhere by default', async () => {
      const auth = (await loadUseAuth())()
      await auth.signOut()
      expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'global' })
    })

    it('can sign out just this device', async () => {
      const auth = (await loadUseAuth())()
      await auth.signOut('local')
      expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
    })
  })
})
