import { describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { toast } from 'vue-sonner'
import { supabase } from '@/test/supabase'
import { byText, click, render } from '@/test/render'
import LoginView from './LoginView.vue'

async function sendTo(email: string) {
  const result = await render(LoginView, { route: '/login' })
  await result.wrapper.find('input[type=email]').setValue(email)
  await result.wrapper.find('form').trigger('submit')
  await flushPromises()
  return result
}

async function enterCode(wrapper: Awaited<ReturnType<typeof sendTo>>['wrapper'], code: string) {
  await wrapper.find('form input').setValue(code)
  await flushPromises()
}

describe('LoginView', () => {
  it('asks for an email address', async () => {
    const { wrapper } = await sendTo('  ')
    expect(wrapper.text()).toContain('Enter your email address.')
    expect(supabase.auth.signInWithOtp).not.toHaveBeenCalled()
  })

  it('rejects invalid email addresses', async () => {
    const { wrapper } = await sendTo('me@example')
    expect(wrapper.text()).toContain('Enter a valid email address.')
    expect(wrapper.find('input[type=email]').attributes('aria-invalid')).toBe('true')
  })

  it('clears the error when typing again', async () => {
    const { wrapper } = await sendTo('nope')
    await wrapper.find('input[type=email]').setValue('nope2')
    expect(wrapper.text()).not.toContain('Enter a valid email address.')
  })

  it('emails a sign-in link and asks for the code', async () => {
    const { wrapper } = await sendTo(' me@example.com ')
    expect(supabase.auth.signInWithOtp).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'me@example.com' }),
    )
    expect(wrapper.text()).toContain("We've sent a sign-in code to")
    expect(wrapper.text()).toContain('me@example.com')
  })

  it('says when the link could not be sent', async () => {
    supabase.auth.signInWithOtp.mockResolvedValueOnce({ error: new Error('nope') } as never)
    const { wrapper } = await sendTo('me@example.com')
    expect(toast.error).toHaveBeenCalledWith('Could not send the sign-in link. Please try again.')
    expect(wrapper.find('input[type=email]').exists()).toBe(true)
  })

  it('signs in with the emailed code', async () => {
    const { wrapper, router } = await sendTo('me@example.com')
    expect(byText('Sign in', 'button').hasAttribute('disabled')).toBe(true)
    await enterCode(wrapper, '123456')
    expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({
      email: 'me@example.com',
      token: '123456',
      type: 'email',
    })
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('only checks the code once when it is also submitted', async () => {
    const { wrapper } = await sendTo('me@example.com')
    await wrapper.find('form input').setValue('123456')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(supabase.auth.verifyOtp).toHaveBeenCalledTimes(1)
  })

  it('clears a wrong code so it can be tried again', async () => {
    supabase.auth.verifyOtp.mockResolvedValueOnce({ error: new Error('nope') } as never)
    const { wrapper, router } = await sendTo('me@example.com')
    await enterCode(wrapper, '000000')
    expect(toast.error).toHaveBeenCalledWith('That code is invalid or has expired.')
    expect(router.currentRoute.value.path).toBe('/login')
    expect((wrapper.find('form input').element as HTMLInputElement).value).toBe('')
  })

  it('can go back to use a different email', async () => {
    const { wrapper } = await sendTo('me@example.com')
    await click(byText('Use a different email', 'button'))
    expect(wrapper.find('input[type=email]').exists()).toBe(true)
  })
})
