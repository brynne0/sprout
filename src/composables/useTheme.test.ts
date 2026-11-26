import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { useTheme } from './useTheme'

describe('useTheme', () => {
  let meta: HTMLMetaElement
  const scope = effectScope()

  beforeEach(() => {
    localStorage.clear()
    meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.appendChild(meta)
  })

  afterEach(() => {
    meta.remove()
  })

  it('colours the status bar to match the theme', async () => {
    const mode = scope.run(() => useTheme())!
    mode.value = 'dark'
    await nextTick()
    expect(meta.getAttribute('content')).toBe('#141615')
    mode.value = 'light'
    await nextTick()
    expect(meta.getAttribute('content')).toBe('#e8e5df')
  })

  it('remembers the choice', async () => {
    const mode = scope.run(() => useTheme())!
    mode.value = 'dark'
    await nextTick()
    expect(localStorage.getItem('sprout-theme')).toBe('dark')
  })

  it('shares one theme between callers', () => {
    const a = scope.run(() => useTheme())!
    const b = scope.run(() => useTheme())!
    expect(a).toBe(b)
  })
})
