import { NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { sql } from "@/lib/db"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession()
    const { id } = await params

    if (!user) {
      return NextResponse.json(
        { error: "Требуется авторизация" },
        { status: 401 }
      )
    }

    const result = await sql`
      SELECT * FROM clarity_sessions
      WHERE id = ${id} AND user_id = ${user.id}
    `

    if (result.length === 0) {
      return NextResponse.json(
        { error: "Сессия не найдена" },
        { status: 404 }
      )
    }

    return NextResponse.json({ session: result[0] })
  } catch (error) {
    console.error("Get session error:", error)
    return NextResponse.json(
      { error: "Ошибка загрузки сессии" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession()
    const { id } = await params

    if (!user) {
      return NextResponse.json(
        { error: "Требуется авторизация" },
        { status: 401 }
      )
    }

    await sql`
      DELETE FROM clarity_sessions
      WHERE id = ${id} AND user_id = ${user.id}
    `

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("Delete session error:", error)
    return NextResponse.json(
      { error: "Ошибка удаления сессии" },
      { status: 500 }
    )
  }
}
