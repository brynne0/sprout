import { describe, expect, it } from 'vitest'
import { render } from '@/test/render'
import AppNav from './AppNav.vue'

function activeLinks() {
  return [...document.querySelectorAll('nav a.text-primary')].map((a) => a.getAttribute('href'))
}

describe('AppNav', () => {
  it('links to the garden and the catalogue', async () => {
    const { wrapper } = await render(AppNav)
    expect(wrapper.findAll('a').map((a) => a.text())).toEqual(['Your Garden', 'Catalogue'])
  })

  it('highlights the current page', async () => {
    await render(AppNav, { route: '/catalogue' })
    expect(activeLinks()).toEqual(['/catalogue'])
  })

  it('highlights the section a page belongs to', async () => {
    await render(AppNav, {
      route: '/plants/p1',
      routes: [{ path: '/plants/:id', component: {}, meta: { activeNav: '/' } }],
    })
    expect(activeLinks()).toEqual(['/'])
  })

  it('highlights nothing on other pages', async () => {
    await render(AppNav, { route: '/settings' })
    expect(activeLinks()).toEqual([])
  })
})
