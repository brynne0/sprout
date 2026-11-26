import { afterEach, describe, expect, it } from 'vitest'
import type { Session } from '@supabase/supabase-js'
import { toast } from 'vue-sonner'
import { useAuth } from '@/composables/useAuth'
import { mockResponse, queriesFor, supabase } from '@/test/supabase'
import { byText, click, hasText, render } from '@/test/render'
import SettingsView from './SettingsView.vue'

const { session } = useAuth()

async function confirmDelete() {
  await click(byText('Delete', 'button'))
  await click(byText('Delete', '[role=alertdialog] button'))
}

describe('SettingsView', () => {
  afterEach(() => {
    session.value = null
    localStorage.clear()
  })

  it('shows who is signed in', async () => {
    session.value = { user: { email: 'me@example.com' } } as Session
    const { wrapper } = await render(SettingsView)
    expect(wrapper.text()).toContain('me@example.com')
  })

  it('switches theme', async () => {
    await render(SettingsView)
    await click(byText('Dark', 'button'))
    expect(localStorage.getItem('sprout-theme')).toBe('dark')
    await click(byText('Dark', 'button'))
    expect(localStorage.getItem('sprout-theme')).toBe('dark')
    await click(byText('System', 'button'))
    expect(localStorage.getItem('sprout-theme')).toBe('auto')
  })

  it('asks before deleting the account', async () => {
    await render(SettingsView)
    await click(byText('Delete', 'button'))
    expect(hasText('Delete account?')).toBe(true)
    await click(byText('Cancel', 'button'))
    expect(queriesFor('delete_my_account')).toHaveLength(0)
  })

  it('deletes the account and signs out locally', async () => {
    await render(SettingsView)
    await confirmDelete()
    expect(queriesFor('delete_my_account')).toHaveLength(1)
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  it('stays signed in if deleting fails', async () => {
    mockResponse('rpc:delete_my_account', { error: new Error('nope') })
    await render(SettingsView)
    await confirmDelete()
    expect(toast.error).toHaveBeenCalledWith('Failed to delete account. Please try again.')
    expect(supabase.auth.signOut).not.toHaveBeenCalled()
  })
})
