import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from './App.vue'
import AppNav from '@/components/layout/AppNav.vue'
import LoadingLeaves from '@/components/LoadingLeaves.vue'

const Page = { name: 'Page', render: () => 'page content' }

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: Page },
      { path: '/login', component: Page },
      { path: '/auth/callback', component: Page },
      { path: '/:pathMatch(.*)*', component: Page },
    ],
  })
}

async function mountApp(path: string) {
  const router = makeRouter()
  const wrapper = mount(App, { global: { plugins: [router] } })
  expect(wrapper.findComponent(LoadingLeaves).exists()).toBe(true)
  await router.push(path)
  await flushPromises()
  return wrapper
}

describe('App', () => {
  it('shows the page with the nav once the router is ready', async () => {
    const wrapper = await mountApp('/')
    expect(wrapper.findComponent(LoadingLeaves).exists()).toBe(false)
    expect(wrapper.findComponent(AppNav).exists()).toBe(true)
    expect(wrapper.text()).toContain('page content')
  })

  it.each(['/login', '/auth/callback'])('hides the nav on %s', async (path) => {
    const wrapper = await mountApp(path)
    expect(wrapper.findComponent(AppNav).exists()).toBe(false)
    expect(wrapper.text()).toContain('page content')
  })
})
