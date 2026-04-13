import { NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { sql } from "@/lib/db"

// GET: Get recent sessions for AI context
export async function GET() {
  try {
    const user = await getSession()

    if (!user) {
      return NextResponse.json({ sessions: [] })
    }

    // Get last 5 sessions for context
    const sessions = await sql`
      SELECT situation_preview, clarify_answer1, clarify_answer2, ai_result, created_at
      FROM clarity_sessions
      WHERE user_id = ${user.id}
      ORDER BY created_at DESC
      LIMIT 5
    `

    return NextResponse.json({ sessions })
  } catch (error) {
    console.error("Get context error:", error)
    return NextResponse.json({ sessions: [] })
  }
}
