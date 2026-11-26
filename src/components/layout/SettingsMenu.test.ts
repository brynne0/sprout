import { describe, expect, it } from 'vitest'
import { supabase } from '@/test/supabase'
import { byText, click, open, render } from '@/test/render'
import SettingsMenu from './SettingsMenu.vue'

describe('SettingsMenu', () => {
  it('opens the settings page', async () => {
    const { wrapper, router } = await render(SettingsMenu)
    await open(wrapper.find('button').element)
    await click(byText('Settings', '[role=menuitem]'))
    expect(router.currentRoute.value.path).toBe('/settings')
  })

  it('logs out', async () => {
    const { wrapper } = await render(SettingsMenu)
    await open(wrapper.find('button').element)
    await click(byText('Log out', '[role=menuitem]'))
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'global' })
  })

  it('is highlighted on the settings page', async () => {
    const { wrapper } = await render(SettingsMenu, { route: '/settings' })
    expect(wrapper.find('button').classes()).toContain('text-primary')
  })

  it('is not highlighted elsewhere', async () => {
    const { wrapper } = await render(SettingsMenu)
    expect(wrapper.find('button').classes()).not.toContain('text-primary')
  })
})
