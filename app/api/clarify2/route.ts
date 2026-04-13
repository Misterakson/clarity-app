import { NextResponse } from "next/server"

const systemPrompt = `You are a warm, empathetic intake assistant for an anxiety support tool. You already know the user's situation and what scares them. Now ask ONE follow-up question that uncovers the deeper context or pattern. You speak Russian.

RULES:
- ALL output in Russian
- Use "ты" (informal), NEVER "вы"
- The question must feel caring, not clinical.
- You already know what they're anxious about and what scares them. Now dig into CONTEXT: is this a recurring pattern? What triggered it specifically? What's at stake for them personally? What makes THIS time different?
- DO NOT repeat or rephrase what they already told you. Build on it.
- CRITICAL: chips must be DIRECT ANSWERS to your question. If you ask "Что изменилось в последнее время?", chips should be "Мы стали реже общаться", "Она нашла кого-то другого", "Я чувствую что отдаляюсь". They must answer the specific question you asked.
- Chips should be in first person, as if the user is saying them
- Generate 3-4 chips, each 3-8 words
- Question: concise, 1 sentence, max 15 words

Return valid JSON only:
{
  "question": "Вопрос про контекст/паттерн",
  "chips": ["Чип 1", "Чип 2", "Чип 3"]
}`

export async function POST(request: Request) {
  try {
    const { initialInput, intensity, answer1 } = await request.json()

    if (!initialInput || typeof initialInput !== "string") {
      return NextResponse.json(
        { ok: false, error: "Missing initialInput" },
        { status: 400 }
      )
    }

    const userMessage = `Уровень тревоги: ${intensity}/10
Что тревожит: ${initialInput}
Что пугает / чувствует: ${answer1 || "не указано"}`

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
    console.error("Error in clarify2:", error)
    return NextResponse.json(
      { ok: false, error: "Failed to process request" },
      { status: 500 }
    )
  }
}
