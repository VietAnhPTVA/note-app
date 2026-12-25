import type { Organization, ReminderSlot, Task } from './types'

interface Data {
  tasks?: Task[]
  reminders?: ReminderSlot[]
  organizations?: Organization[]
}

/** Máy chủ giả giữ dữ liệu trong bộ nhớ, đủ để test giao diện. Backend thật test ở server/. */
export function createFakeApi({ tasks = [], reminders = [], organizations = [] }: Data = {}) {
  const lists = new Map<string, { id: string }[]>([
    ['tasks', tasks],
    ['reminders', reminders],
    ['organizations', organizations],
    ['vault/items', []],
  ])

  let vault: object | null = null

  return async (input: string, init: RequestInit = {}) => {
    const [, name, id] = input.match(/^\/api\/(vault\/items|[^/]+)\/?(.*)$/) ?? []
    if (name === 'vault') {
      if (init.body) vault = { ...vault, ...JSON.parse(String(init.body)) }
      return Response.json(vault)
    }
    const items = lists.get(name) ?? []
    const body = init.body ? JSON.parse(String(init.body)) : undefined

    if (init.method === 'POST') lists.set(name, [...items, body])
    if (init.method === 'DELETE') {
      lists.set(
        name,
        items.filter((item) => item.id !== id),
      )
    }
    if (init.method === 'PATCH') {
      lists.set(
        name,
        items.map((item) => (item.id === id ? { ...item, ...body } : item)),
      )
    }
    return Response.json(init.method === 'GET' ? lists.get(name) : {})
  }
}
