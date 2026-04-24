import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null

function App() {
  const [items, setItems] = useState([])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [quotaExceeded, setQuotaExceeded] = useState(false)
  const [generatingIds, setGeneratingIds] = useState(new Set())

  const setGenerating = (id, isGenerating) => {
    setGeneratingIds((current) => {
      const next = new Set(current)
      isGenerating ? next.add(id) : next.delete(id)
      return next
    })
  }

  const ensureItemImage = async (item) => {
    if (!supabase || item.image_url || quotaExceeded) return

    setGenerating(item.id, true)
    try {
      const { data, error: fnError } = await supabase.functions.invoke(
        'generate-item-image',
        { body: { itemId: item.id, itemName: item.name } },
      )

      if (fnError) throw fnError

      setItems((current) =>
        current.map((row) =>
          row.id === item.id ? { ...row, image_url: data.imageUrl } : row,
        ),
      )
      setError('')
    } catch (imageError) {
      const message = imageError?.message ?? 'Image generation failed.'
      setError(message)
      if (message.toLowerCase().includes('quota')) {
        setQuotaExceeded(true)
      }
    } finally {
      setGenerating(item.id, false)
    }
  }

  useEffect(() => {
    const fetchItems = async () => {
      if (!supabase) {
        setLoading(false)
        return
      }

      const { data, error: fetchError } = await supabase
        .from('grocery_items')
        .select('id,name,bought,image_url,created_at')
        .order('created_at', { ascending: true })

      if (fetchError) {
        setError(fetchError.message)
      } else {
        setItems(data ?? [])
        const missingImages = (data ?? []).filter((row) => !row.image_url)
        for (const row of missingImages.slice(0, 2)) {
          await ensureItemImage(row)
        }
      }
      setLoading(false)
    }

    fetchItems()
  }, [])

  const remainingCount = useMemo(
    () => items.filter((item) => !item.bought).length,
    [items],
  )

  const addItem = async () => {
    const name = draft.trim()
    if (!name || !supabase) return

    const { data, error: insertError } = await supabase
      .from('grocery_items')
      .insert({ name, bought: false, image_url: null })
      .select('id,name,bought,image_url,created_at')
      .single()

    if (insertError) {
      setError(insertError.message)
      return
    }

    setItems((current) => [...current, data])
    setDraft('')
    setError('')
    await ensureItemImage(data)
  }

  const toggleItem = async (id, currentBought) => {
    if (!supabase) return

    const { error: updateError } = await supabase
      .from('grocery_items')
      .update({ bought: !currentBought })
      .eq('id', id)

    if (updateError) {
      setError(updateError.message)
      return
    }

    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, bought: !item.bought } : item,
      ),
    )
    setError('')
  }

  const removeItem = async (id) => {
    if (!supabase) return

    const { error: deleteError } = await supabase
      .from('grocery_items')
      .delete()
      .eq('id', id)

    if (deleteError) {
      setError(deleteError.message)
      return
    }

    setItems((current) => current.filter((item) => item.id !== id))
    setError('')
  }

  const clearBought = async () => {
    if (!supabase) return

    const { error: clearError } = await supabase
      .from('grocery_items')
      .delete()
      .eq('bought', true)

    if (clearError) {
      setError(clearError.message)
      return
    }

    setItems((current) => current.filter((item) => !item.bought))
    setError('')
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
            disabled={!isSupabaseConfigured}
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50"
          >
            Add
          </button>
        </div>

        {!isSupabaseConfigured && (
          <p className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
            Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to enable
            data storage.
          </p>
        )}

        {error && (
          <p className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        {quotaExceeded && (
          <p className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
            Image quota reached. Items still work normally, but new images are
            paused until quota resets.
          </p>
        )}

        {loading && (
          <p className="mb-3 text-sm text-slate-500">Loading items...</p>
        )}

        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2"
            >
              <button
                type="button"
                onClick={() => toggleItem(item.id, item.bought)}
                disabled={!isSupabaseConfigured}
                className={`relative h-5 w-5 shrink-0 rounded border transition-all duration-200 ${
                  item.bought
                    ? 'border-emerald-500 bg-emerald-500'
                    : 'border-slate-400 bg-white hover:border-slate-500'
                }`}
                aria-label={
                  item.bought
                    ? `Mark ${item.name} not bought`
                    : `Mark ${item.name} bought`
                }
              >
                <span
                  className={`absolute left-1 top-[1px] h-2.5 w-1.5 origin-center rotate-45 border-b-2 border-r-2 border-white transition-all duration-200 ${
                    item.bought ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
                  }`}
                />
              </button>

              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-slate-100">
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-500">
                    {generatingIds.has(item.id) ? 'AI…' : 'No img'}
                  </div>
                )}
              </div>

              <span
                className={`flex-1 break-words text-sm transition-colors ${
                  item.bought ? 'text-slate-400 line-through' : 'text-slate-800'
                }`}
              >
                {item.name}
              </span>

              <button
                type="button"
                onClick={() => removeItem(item.id)}
                disabled={!isSupabaseConfigured}
                className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
                aria-label={`Delete ${item.name}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={clearBought}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!isSupabaseConfigured || !items.some((item) => item.bought)}
          >
            Clear bought
          </button>
        </div>
      </section>
    </main>
  )
}

export default App
