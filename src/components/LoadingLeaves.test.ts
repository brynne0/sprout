import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import LoadingLeaves from './LoadingLeaves.vue'
import LoadingSprout from './LoadingSprout.vue'
import PageHeader from './layout/PageHeader.vue'

describe('LoadingLeaves', () => {
  it('fills the page by default', () => {
    const wrapper = mount(LoadingLeaves)
    expect(wrapper.findAll('svg')).toHaveLength(3)
    expect(wrapper.classes()).toContain('min-h-[70vh]')
  })

  it('can sit inline', () => {
    expect(mount(LoadingLeaves, { props: { small: true } }).classes()).not.toContain(
      'min-h-[70vh]',
    )
  })
})

describe('LoadingSprout', () => {
  it('shows a sprout', () => {
    expect(mount(LoadingSprout).find('svg').exists()).toBe(true)
  })
})

describe('PageHeader', () => {
  it('wraps its content in a header', () => {
    const wrapper = mount(PageHeader, { slots: { default: 'Title' } })
    expect(wrapper.element.tagName).toBe('HEADER')
    expect(wrapper.text()).toBe('Title')
  })
})
