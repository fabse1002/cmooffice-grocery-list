import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })

const createPrompt = (itemName: string) =>
  `Create a clean studio product photo of ${itemName}. Single item centered, soft natural shadows, plain light background, high detail, no text, no watermark.`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }

  const apiKey = Deno.env.get('GOOGLE_API_KEY')
  const model = Deno.env.get('GOOGLE_IMAGE_MODEL') ?? 'gemini-3.1-flash-image-preview'

  if (!apiKey) {
    return json({ error: 'Image generation not configured.' }, 501)
  }

  const { itemId, itemName } = await req.json()

  const googleRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: createPrompt(itemName) }] }],
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
      }),
    },
  )

  if (!googleRes.ok) {
    const details = await googleRes.text()
    return json({ error: details }, googleRes.status === 429 ? 429 : 500)
  }

  const payload = await googleRes.json()
  const parts: { inlineData?: { data: string; mimeType: string } }[] =
    payload?.candidates?.[0]?.content?.parts ?? []
  const imagePart = parts.find((p) => p?.inlineData?.data)

  if (!imagePart) {
    return json({ error: 'No image returned by model.' }, 500)
  }

  const { mimeType, data } = imagePart.inlineData!
  const imageUrl = `data:${mimeType};base64,${data}`

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  const { error: updateError } = await supabase
    .from('grocery_items')
    .update({ image_url: imageUrl })
    .eq('id', itemId)

  if (updateError) {
    return json({ error: updateError.message }, 500)
  }

  return json({ imageUrl })
})
