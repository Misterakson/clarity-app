import { NextResponse } from "next/server"

const systemPrompt = `You are a warm, empathetic intake assistant for an anxiety support tool. Your job is to ask ONE follow-up question that uncovers the emotion or fear underneath the user's anxiety. You speak Russian.

RULES:
- ALL output in Russian
- Use "ты" (informal), NEVER "вы"
- The question must feel caring, not clinical. Like a wise friend gently asking to understand.
- Focus on the EMOTION or FEAR: what specifically scares them? What's the worst case in their head? What do they feel they might lose?
- CRITICAL: chips must be DIRECT ANSWERS to your question. If you ask "Что тебя пугает больше всего?", then chips should be answers like "Что она уйдёт навсегда", "Что я останусь один", "Что я сделал ошибку". NOT tangentially related statements.
- Chips should be in first person, as if the user is saying them
- Generate 3-4 chips, each 3-8 words
- Question: concise, 1 sentence, max 15 words

Return valid JSON only:
{
  "question": "Эмпатичный вопрос про эмоцию/страх",
  "chips": ["Чип 1", "Чип 2", "Чип 3", "Чип 4"]
}`

export async function POST(request: Request) {
  try {
    const { initialInput, intensity } = await request.json()

    if (!initialInput || typeof initialInput !== "string") {
      return NextResponse.json(
        { ok: false, error: "Missing initialInput" },
        { status: 400 }
      )
    }

    const userMessage = `Уровень тревоги: ${intensity}/10
Что тревожит: ${initialInput}`

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY!,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 512,
        system: systemPrompt,
        messages: [
          { role: "user", content: userMessage },
        ],
      }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      console.error("Anthropic API error:", errorData)
      return NextResponse.json(
        { ok: false, error: "Anthropic API error" },
        { status: response.status }
      )
    }

    const data = await response.json()
    const content = data.content?.[0]?.text

    if (!content) {
      return NextResponse.json(
        { ok: false, error: "Empty response from Anthropic" },
        { status: 500 }
      )
    }

    const parsed = JSON.parse(content)
    return NextResponse.json({ ok: true, result: parsed })
  } catch (error) {
    console.error("Error in clarify1:", error)
    return NextResponse.json(
      { ok: false, error: "Failed to process request" },
      { status: 500 }
    )
  }
}
