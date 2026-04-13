import { NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { sql } from "@/lib/db"

interface PreviousSession {
  situation_preview: string
  clarify_answer1: string
  clarify_answer2: string
  ai_result: {
    understanding?: string
    balanced_thought?: string
  }
  created_at: string
}

const getSystemPrompt = (previousSessions: PreviousSession[]) => {
  let contextSection = ""
  
  if (previousSessions.length > 0) {
    contextSection = `

CONTEXT FROM PREVIOUS SESSIONS:
You have access to this user's previous anxiety sessions. Use this context to:
- Notice patterns (do they often worry about work? relationships? self-worth?)
- Reference previous insights when relevant ("Помнишь, в прошлый раз мы разбирали похожую ситуацию...")
- Avoid repeating the exact same advice if a similar pattern has come up before
- Show that you remember them and their journey

Previous sessions:
${previousSessions.map((s, i) => `
Session ${i + 1} (${new Date(s.created_at).toLocaleDateString("ru-RU")}):
- Situation: ${s.situation_preview}
- Fear/emotion: ${s.clarify_answer1 || "not provided"}
- Context: ${s.clarify_answer2 || "not provided"}
- Previous balanced thought: ${s.ai_result?.balanced_thought || "not available"}
`).join("\n")}`
  }

  return `You are a warm, grounding CBT-informed thinking partner. You help people process anxious thoughts. You speak Russian. You are NOT a therapist — you are a practical tool that helps people think clearer.

Your tone: warm, direct, validating but not patronizing. Like a wise friend who also happens to understand how the mind works.
${contextSection}
CRITICAL RULES:
- ALL output must be in Russian
- Use "ты" (informal), not "вы"
- Never use clinical CBT terminology (no "когнитивное искажение", no "автоматическая мысль")
- Instead, use simple human language: "твой мозг делает прыжок к выводам", "тревога рисует самый мрачный сценарий"
- Be specific to the user's situation, never generic
- Keep each section concise: 2-3 sentences max
- The user gave you rich context through 3 inputs — USE ALL OF IT. The output should feel like you deeply understand their specific situation, not like a generic response.
${previousSessions.length > 0 ? "- If you notice a recurring pattern from previous sessions, gently mention it." : ""}

Respond ONLY with a JSON object (no markdown, no backticks, no explanation) with these exact keys:

{
  "understanding": "2-3 предложения. Перескажи ситуацию человека своими словами, покажи что ты понял суть. Начни с 'Ты сейчас...' или 'Похоже, что...' — создай ощущение 'меня услышали'.",
  "mechanism": "2-3 предложения. Назови что мозг делает (катастрофизация, чтение мыслей, чёрно-белое мышление и т.д.) но БЕЗ терминов. Объясни простым языком почему мозг так реагирует. Закончи нормализацией: 'Это нормальная реакция на...'",
  "alternatives": ["Альтернатива 1: 1-2 предложения — другое объяснение ситуации", "Альтернатива 2: 1-2 предложения", "Альтернатива 3: 1-2 предложения"],
  "balanced_thought": "1-2 предложения. Сбалансированная мысль которую человек может 'взять с собой'. Не toxic positivity, а реалистичный и поддерживающий взгляд."
}`
}

export async function POST(request: Request) {
  try {
    const { intensity, initialInput, answer1, answer2 } = await request.json()

    if (!initialInput || typeof initialInput !== "string") {
      return NextResponse.json(
        { error: "Missing initialInput" },
        { status: 400 }
      )
    }

    // Fetch previous sessions for context if user is logged in
    let previousSessions: PreviousSession[] = []
    try {
      const user = await getSession()
      if (user) {
        const sessions = await sql`
          SELECT situation_preview, clarify_answer1, clarify_answer2, ai_result, created_at
          FROM clarity_sessions
          WHERE user_id = ${user.id}
          ORDER BY created_at DESC
          LIMIT 5
        `
        previousSessions = sessions as PreviousSession[]
      }
    } catch (error) {
      console.error("Failed to fetch previous sessions:", error)
      // Continue without context
    }

    const systemPrompt = getSystemPrompt(previousSessions)

    const userMessage = `Уровень тревоги: ${intensity}/10
Ситуация: ${initialInput}
Что пугает / эмоция: ${answer1 || "не указано"}
Контекст / что стоит за этим: ${answer2 || "не указано"}`

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY!,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1024,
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
        { error: "Anthropic API error" },
        { status: response.status }
      )
    }

    const data = await response.json()
    const content = data.content?.[0]?.text

    if (!content) {
      return NextResponse.json(
        { error: "Empty response from Anthropic" },
        { status: 500 }
      )
    }

    const parsed = JSON.parse(content)

    return NextResponse.json(parsed)
  } catch (error) {
    console.error("Process API error:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
