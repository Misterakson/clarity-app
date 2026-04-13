import { NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { sql } from "@/lib/db"

// GET: List user's clarity sessions
export async function GET() {
  try {
    const user = await getSession()

    if (!user) {
      return NextResponse.json({ sessions: [] })
    }

    const sessions = await sql`
      SELECT id, situation_preview, intensity_before, intensity_after, created_at
      FROM clarity_sessions
      WHERE user_id = ${user.id}
      ORDER BY created_at DESC
      LIMIT 50
    `

    return NextResponse.json({ sessions })
  } catch (error) {
    console.error("Get sessions error:", error)
    return NextResponse.json({ sessions: [] })
  }
}

// POST: Save a new clarity session
export async function POST(request: Request) {
  try {
    const user = await getSession()

    if (!user) {
      return NextResponse.json(
        { error: "Требуется авторизация" },
        { status: 401 }
      )
    }

    const { 
      situationPreview, 
      intensityBefore, 
      intensityAfter, 
      fullInput, 
      clarifyAnswer1, 
      clarifyAnswer2, 
      aiResult 
    } = await request.json()

    const result = await sql`
      INSERT INTO clarity_sessions (
        user_id, situation_preview, intensity_before, intensity_after,
        full_input, clarify_answer1, clarify_answer2, ai_result
      )
      VALUES (
        ${user.id}, ${situationPreview}, ${intensityBefore}, ${intensityAfter},
        ${fullInput}, ${clarifyAnswer1}, ${clarifyAnswer2}, ${JSON.stringify(aiResult)}
      )
      RETURNING id
    `

    return NextResponse.json({ ok: true, sessionId: result[0].id })
  } catch (error) {
    console.error("Save session error:", error)
    return NextResponse.json(
      { error: "Ошибка сохранения сессии" },
      { status: 500 }
    )
  }
}
