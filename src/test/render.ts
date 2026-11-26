import { defineComponent, h, type Component } from 'vue'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import { flushPromises, mount } from '@vue/test-utils'
import { TooltipProvider } from '@/components/ui/tooltip'

const Blank = { render: () => null }

type Options = {
  props?: Record<string, unknown>
  slots?: Record<string, () => unknown>
  route?: string
  routes?: RouteRecordRaw[]
}

export async function render(component: Component, options: Options = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [...(options.routes ?? []), { path: '/:pathMatch(.*)*', component: Blank }],
  })
  await router.push(options.route ?? '/')
  await router.isReady()

  const Host = defineComponent({
    inheritAttrs: false,
    setup(_, { attrs }) {
      return () =>
        h(TooltipProvider, null, { default: () => h(component, attrs, options.slots) })
    },
  })

  const host = mount(Host, {
    props: options.props,
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  const wrapper = host.findComponent(component)
  return { host, wrapper, router }
}

export function pageText() {
  return document.body.textContent?.replace(/\s+/g, ' ') ?? ''
}


export function byLabel(label: string) {
  const el = document.body.querySelector<HTMLElement>(`[aria-label="${label}"]`)
  if (!el) throw new Error(`Nothing labelled "${label}"`)
  return el
}

export function byText(text: string, selector = '*') {
  const matches = [...document.body.querySelectorAll<HTMLElement>(selector)].filter(
    (el) => el.textContent?.replace(/\s+/g, ' ').trim() === text,
  )
  const el = matches[matches.length - 1]
  if (!el) throw new Error(`No element with text "${text}"`)
  return el
}

export function hasText(text: string) {
  return pageText().includes(text)
}

export async function click(el: Element) {
  ;(el as HTMLElement).click()
  await flushPromises()
}

// Reka opens on pointerdown
export async function open(el: Element) {
  el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
  el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0 }))
  ;(el as HTMLElement).click()
  await flushPromises()
}

export function calendarDay(date: string) {
  const el = [...document.body.querySelectorAll<HTMLElement>(`[data-value="${date}"]`)].find(
    (e) => e.getAttribute('role') === 'button' || e.tagName === 'DIV',
  )
  if (!el) throw new Error(`No calendar day ${date}`)
  return el
}
