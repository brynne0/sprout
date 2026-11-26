import { vi } from 'vitest'

type Result = { data?: unknown; error?: Error }
export type Query = { table: string; chain: unknown[][] }

const responses = new Map<string, Result[]>()
export const queries: Query[] = []

// Key is a table or `rpc:<name>`; the last result repeats
export function mockResponse(key: string, ...results: Result[]) {
  responses.set(key, results)
}

export function queriesFor(table: string) {
  return queries.filter((q) => q.table === table)
}

export function arg(query: Query | undefined, method: string) {
  return query?.chain.find(([m]) => m === method)?.slice(1)
}

function nextResult(key: string): Result {
  const queue = responses.get(key)
  if (!queue?.length) return {}
  return queue.length > 1 ? queue.shift()! : queue[0]!
}

function query(key: string, table: string, first: unknown[]) {
  const record: Query = { table, chain: [first] }
  queries.push(record)
  let throwOnError = false
  const builder: object = new Proxy(
    {},
    {
      get(_, prop) {
        if (typeof prop === 'symbol') return undefined
        if (prop === 'then') {
          const { data = null, error = null } = nextResult(key)
          const promise =
            throwOnError && error ? Promise.reject(error) : Promise.resolve({ data, error })
          return promise.then.bind(promise)
        }
        return (...args: unknown[]) => {
          if (prop === 'throwOnError') throwOnError = true
          record.chain.push([prop, ...args])
          return builder
        }
      },
    },
  )
  return builder
}

export const supabase = {
  from: vi.fn((table: string) => query(table, table, ['from', table])),
  rpc: vi.fn((name: string, args?: unknown) => query(`rpc:${name}`, name, ['rpc', args])),
  auth: {
    getSession: vi.fn(() => Promise.resolve({ data: { session: null } })),
    onAuthStateChange: vi.fn(),
    signInWithOtp: vi.fn(() => Promise.resolve({ error: null })),
    verifyOtp: vi.fn(() => Promise.resolve({ error: null })),
    signOut: vi.fn(() => Promise.resolve({ error: null })),
  },
}

export function resetSupabase() {
  responses.clear()
  queries.length = 0
}
