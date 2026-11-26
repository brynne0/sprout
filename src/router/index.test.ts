import { afterEach, describe, expect, it } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import { useAuth } from '@/composables/useAuth'
import router from './index'

const { session } = useAuth()

describe('router', () => {
  afterEach(() => {
    session.value = null
  })

  it.each([
    ['signed out', '/catalogue', '/login'],
    ['signed out', '/auth/callback', '/auth/callback'],
    ['signed in', '/catalogue', '/catalogue'],
    ['signed in', '/login', '/'],
    ['signed in', '/nope/nothing', '/'],
  ])('%s, %s goes to %s', async (state, path, expected) => {
    if (state === 'signed in') session.value = {} as Session
    await router.push(path)
    expect(router.currentRoute.value.path).toBe(expected)
  })

  it.each([
    ['/', undefined],
    ['/settings', undefined],
    ['/plants/new', '/'],
    ['/plants/p1/edit', '/'],
    ['/plants/p1', '/'],
    ['/catalogue/c1', '/catalogue'],
  ])('highlights the right nav tab on %s', async (path, activeNav) => {
    session.value = {} as Session
    await router.push(path)
    expect(router.currentRoute.value.path).toBe(path)
    expect(router.currentRoute.value.meta.activeNav).toBe(activeNav)
  })

  it('marks catalogue plant pages', async () => {
    session.value = {} as Session
    await router.push('/catalogue/c1')
    expect(router.currentRoute.value.meta.cataloguePlant).toBe(true)
  })

  it('has the showcase page in development', async () => {
    session.value = {} as Session
    await router.push('/showcase')
    expect(router.currentRoute.value.path).toBe('/showcase')
  })
})
