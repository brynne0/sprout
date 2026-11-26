import { describe, expect, it } from 'vitest'
import { TASKS, TASK_ORDER } from './tasks'

describe('TASKS', () => {
  it('has an entry for every task, in the order they happen', () => {
    expect(TASK_ORDER).toEqual(['sow', 'repot', 'transplant', 'harvest'])
    expect(Object.keys(TASKS).sort()).toEqual([...TASK_ORDER].sort())
  })

  it('points each task at its date column', () => {
    for (const t of TASK_ORDER) expect(TASKS[t].column).toBe(`${t}_dates`)
  })
})
