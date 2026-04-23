import { useEffect, useMemo, useState } from 'react'

const STORAGE_KEY = 'grocery-items'

const loadStoredItems = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return []

    const parsed = JSON.parse(stored)
    if (!Array.isArray(parsed)) return []

    return parsed.filter(
      (item) =>
        typeof item?.id === 'string' &&
        typeof item?.name === 'string' &&
        typeof item?.bought === 'boolean',
    )
  } catch {
    return []
  }
}

function App() {
  const [items, setItems] = useState(() => loadStoredItems())
  const [draft, setDraft] = useState('')

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  const remainingCount = useMemo(
    () => items.filter((item) => !item.bought).length,
    [items],
  )

  const addItem = () => {
    const name = draft.trim()
    if (!name) return

    setItems((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        name,
        bought: false,
      },
    ])
    setDraft('')
  }

  const toggleItem = (id) => {
    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, bought: !item.bought } : item,
      ),
    )
  }

  const removeItem = (id) => {
    setItems((current) => current.filter((item) => item.id !== id))
  }

  const clearBought = () => {
    setItems((current) => current.filter((item) => !item.bought))
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 sm:py-12">
      <section className="mx-auto w-full max-w-xl rounded-2xl bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-5 flex items-center justify-between gap-2">
          <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">
            Grocery List
          </h1>
          <p className="text-sm font-medium text-slate-600">
            {remainingCount} of {items.length} items left
          </p>
        </div>

        <div className="mb-4 flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                addItem()
              }
            }}
            placeholder="Add groceries..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
          />
          <button
            type="button"
            onClick={addItem}
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 active:scale-[0.98]"
          >
            Add
          </button>
        </div>

        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2"
            >
              <button
                type="button"
                onClick={() => toggleItem(item.id)}
                className={`relative h-5 w-5 shrink-0 rounded border transition-all duration-200 ${
                  item.bought
                    ? 'border-emerald-500 bg-emerald-500'
                    : 'border-slate-400 bg-white hover:border-slate-500'
                }`}
                aria-label={
                  item.bought ? `Mark ${item.name} not bought` : `Mark ${item.name} bought`
                }
              >
                <span
                  className={`absolute left-1 top-[1px] h-2.5 w-1.5 origin-center rotate-45 border-b-2 border-r-2 border-white transition-all duration-200 ${
                    item.bought ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
                  }`}
                />
              </button>

              <span
                className={`flex-1 break-words text-sm transition-colors ${
                  item.bought
                    ? 'text-slate-400 line-through'
                    : 'text-slate-800'
                }`}
              >
                {item.name}
              </span>

              <button
                type="button"
                onClick={() => removeItem(item.id)}
                className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label={`Delete ${item.name}`}
              >
                X
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={clearBought}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!items.some((item) => item.bought)}
          >
            Clear bought
          </button>
        </div>
      </section>
    </main>
  )
}

export default App
