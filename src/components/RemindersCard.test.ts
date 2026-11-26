import { describe, expect, it } from 'vitest'
import { toast } from 'vue-sonner'
import { arg, mockResponse, queriesFor } from '@/test/supabase'
import { byLabel, byText, calendarDay, click, hasText, open, render } from '@/test/render'
import type { Plant, Reminder } from '@/types'
import PlantIcon from './PlantIcon.vue'
import RemindersCard from './RemindersCard.vue'

const reminder = (id: string, due_date: string, type: Reminder['type'] = 'sow'): Reminder => ({
  id,
  plant_id: 'p1',
  type,
  due_date,
})

const tomato: Plant = { id: 'p1', name: 'Tomato', variety: 'Sungold' }

function groupLabels() {
  return [...document.querySelectorAll('p.uppercase')].map((p) => p.textContent!.trim())
}

function dueLabels() {
  return [...document.querySelectorAll('span.tabular-nums')].map((s) => s.textContent!.trim())
}

describe('RemindersCard', () => {
  it('says when nothing is planned', async () => {
    const { wrapper } = await render(RemindersCard, { props: { reminders: [] } })
    expect(wrapper.text()).toContain('Nothing planned.')
  })

  it('groups reminders by when they are due, soonest first', async () => {
    await render(RemindersCard, {
      props: {
        reminders: [
          reminder('later', '2026-06-10'),
          reminder('next', '2026-05-25'),
          reminder('tomorrow', '2026-05-16'),
          reminder('overdue', '2026-05-13'),
          reminder('yesterday', '2026-05-14'),
          reminder('today', '2026-05-15'),
          reminder('soon', '2026-05-18'),
        ],
      },
    })
    expect(groupLabels()).toEqual(['Overdue', 'This week', 'Next week', 'Later'])
    expect(dueLabels()).toEqual([
      '2 days ago',
      'Yesterday',
      'Today',
      'Tomorrow',
      'In 3 days',
      '25 May',
      '10 June',
    ])
  })

  it('shows the count', async () => {
    const { wrapper } = await render(RemindersCard, {
      props: { reminders: [reminder('a', '2026-05-15'), reminder('b', '2026-05-16')] },
    })
    expect(wrapper.find('h3, [data-slot=card-title]').text()).toContain('2')
  })

  it('names the task when not tied to plants', async () => {
    const { wrapper } = await render(RemindersCard, {
      props: { reminders: [reminder('a', '2026-05-15', 'harvest')] },
    })
    expect(wrapper.text()).toContain('Harvest')
    expect(wrapper.findComponent(PlantIcon).exists()).toBe(false)
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('names and links the plant when given plants', async () => {
    const { wrapper } = await render(RemindersCard, {
      props: { reminders: [reminder('a', '2026-05-15', 'transplant')], plants: [tomato] },
    })
    expect(wrapper.text()).toContain('Transplant Tomato')
    expect(wrapper.text()).toContain('Sungold')
    expect(wrapper.find('a').attributes('href')).toBe('/plants/p1')
    expect(wrapper.findComponent(PlantIcon).props('name')).toBe('Tomato')
  })

  it("hides reminders for plants that aren't shown", async () => {
    const { wrapper } = await render(RemindersCard, {
      props: {
        reminders: [reminder('a', '2026-05-15'), { ...reminder('b', '2026-05-15'), plant_id: 'gone' }],
        plants: [tomato],
      },
    })
    expect(wrapper.findAll('[role=checkbox]')).toHaveLength(1)
  })

  it('shows only the first few, with a toggle for the rest', async () => {
    const { wrapper } = await render(RemindersCard, {
      props: {
        reminders: [
          reminder('a', '2026-05-13'),
          reminder('b', '2026-05-15'),
          reminder('c', '2026-05-16'),
          reminder('d', '2026-06-20'),
        ],
        limit: 2,
      },
    })
    expect(dueLabels()).toEqual(['2 days ago', 'Today'])
    expect(groupLabels()).toEqual(['Overdue', 'This week'])
    await click(byText('Show all', 'button'))
    expect(dueLabels()).toHaveLength(4)
    await click(byText('Show less', 'button'))
    expect(dueLabels()).toHaveLength(2)
    expect(wrapper.text()).toContain('Show all')
  })

  it('stops at the limit even when it falls between groups', async () => {
    await render(RemindersCard, {
      props: {
        reminders: [reminder('a', '2026-05-13'), reminder('b', '2026-05-14'), reminder('c', '2026-05-16')],
        limit: 2,
      },
    })
    expect(groupLabels()).toEqual(['Overdue'])
  })

  it('has no toggle when everything fits', async () => {
    const { wrapper } = await render(RemindersCard, {
      props: { reminders: [reminder('a', '2026-05-15')], limit: 2 },
    })
    expect(wrapper.text()).not.toContain('Show all')
  })

  it('logs a reminder as done today, with undo', async () => {
    const { wrapper } = await render(RemindersCard, {
      props: { reminders: [{ ...reminder('r1', '2026-05-13'), plant_id: 'p1' }], plants: [tomato] },
    })
    await click(byLabel('Mark Sow Tomato as done today'))
    expect(arg(queriesFor('complete_reminder')[0], 'rpc')).toEqual([
      { reminder_id: 'r1', done_on: '2026-05-15' },
    ])
    expect(wrapper.emitted('changed')).toHaveLength(1)

    const [message, options] = (toast.success as unknown as { mock: { calls: unknown[][] } }).mock
      .calls[0] as [string, { action: { label: string; onClick: () => Promise<void> } }]
    expect(message).toBe('Sow Tomato logged')
    expect(options.action.label).toBe('Undo')
    await options.action.onClick()
    expect(arg(queriesFor('uncomplete_reminder')[0], 'rpc')).toEqual([
      { reminder_id: 'r1', for_plant: 'p1', task: 'sow', due: '2026-05-13', done_on: '2026-05-15' },
    ])
    expect(wrapper.emitted('changed')).toHaveLength(2)
  })

  it('reports a failed undo', async () => {
    mockResponse('rpc:uncomplete_reminder', { error: new Error('nope') })
    const { wrapper } = await render(RemindersCard, { props: { reminders: [reminder('r1', '2026-05-15')] } })
    await click(byLabel('Mark Sow as done today'))
    const options = (toast.success as unknown as { mock: { calls: unknown[][] } }).mock
      .calls[0]![1] as { action: { onClick: () => Promise<void> } }
    await options.action.onClick()
    expect(toast.error).toHaveBeenCalledWith('Failed to undo')
    expect(wrapper.emitted('changed')).toHaveLength(1)
  })

  it('reports a failure to log', async () => {
    mockResponse('rpc:complete_reminder', { error: new Error('nope') })
    const { wrapper } = await render(RemindersCard, { props: { reminders: [reminder('r1', '2026-05-15')] } })
    await click(byLabel('Mark Sow as done today'))
    expect(toast.error).toHaveBeenCalledWith('Failed to update reminder')
    expect(wrapper.emitted('changed')).toBeUndefined()
    expect(byLabel('Mark Sow as done today').hasAttribute('disabled')).toBe(false)
  })

  it('skips a reminder', async () => {
    const { wrapper } = await render(RemindersCard, { props: { reminders: [reminder('r1', '2026-05-15')] } })
    await open(byLabel('Reminder actions'))
    await click(byText('Skip', '[role=menuitem]'))
    const [q] = queriesFor('reminders')
    expect(arg(q, 'delete')).toEqual([])
    expect(arg(q, 'eq')).toEqual(['id', 'r1'])
    expect(wrapper.emitted('changed')).toHaveLength(1)
  })

  it('reports a failed skip', async () => {
    mockResponse('reminders', { error: new Error('nope') })
    const { wrapper } = await render(RemindersCard, { props: { reminders: [reminder('r1', '2026-05-15')] } })
    await open(byLabel('Reminder actions'))
    await click(byText('Skip', '[role=menuitem]'))
    expect(toast.error).toHaveBeenCalledWith('Failed to skip reminder')
    expect(wrapper.emitted('changed')).toBeUndefined()
  })

  it('logs a reminder as done on another day', async () => {
    const { wrapper } = await render(RemindersCard, {
      props: { reminders: [reminder('r1', '2026-05-15', 'harvest')] },
    })
    await open(byLabel('Reminder actions'))
    await click(byText('Done on another day', '[role=menuitem]'))
    expect(hasText('When did you harvest?')).toBe(true)
    await click(calendarDay('2026-05-11'))
    expect(arg(queriesFor('complete_reminder')[0], 'rpc')).toEqual([
      { reminder_id: 'r1', done_on: '2026-05-11' },
    ])
    expect(wrapper.emitted('changed')).toHaveLength(1)
    expect(hasText('When did you harvest?')).toBe(false)
  })

  it('can close the other-day picker without logging', async () => {
    await render(RemindersCard, { props: { reminders: [reminder('r1', '2026-05-15')] } })
    await open(byLabel('Reminder actions'))
    await click(byText('Done on another day', '[role=menuitem]'))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await new Promise((r) => setTimeout(r))
    expect(hasText('When did you sow?')).toBe(false)
    expect(queriesFor('complete_reminder')).toHaveLength(0)
  })

  it('renders anything passed in below the list', async () => {
    const { wrapper } = await render(RemindersCard, {
      props: { reminders: [] },
      slots: { default: () => 'Extra' },
    })
    expect(wrapper.text()).toContain('Extra')
  })
})
