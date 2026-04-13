"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/lib/auth-context"

interface Session {
  id: string
  situation_preview: string
  intensity_before: number
  intensity_after: number
  created_at: string
}

export default function HistoryPage() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const [sessions, setSessions] = useState<Session[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login")
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (user) {
      fetch("/api/sessions")
        .then((res) => res.json())
        .then((data) => {
          setSessions(data.sessions || [])
          setLoading(false)
        })
        .catch(() => setLoading(false))
    }
  }, [user])

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const getDeltaColor = (before: number, after: number) => {
    const diff = after - before
    if (diff < 0) return "text-[#7A9E7E]"
    if (diff > 0) return "text-red-500"
    return "text-[#6B6B6B]"
  }

  const getDeltaText = (before: number, after: number) => {
    const diff = after - before
    if (diff < 0) return `${diff}`
    if (diff > 0) return `+${diff}`
    return "0"
  }

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center">
        <div className="flex gap-2">
          <div className="w-3 h-3 rounded-full bg-[#1A6B6A] animate-bounce" style={{ animationDelay: "0ms" }} />
          <div className="w-3 h-3 rounded-full bg-[#1A6B6A] animate-bounce" style={{ animationDelay: "150ms" }} />
          <div className="w-3 h-3 rounded-full bg-[#1A6B6A] animate-bounce" style={{ animationDelay: "300ms" }} />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      <div className="max-w-md mx-auto px-5 py-6">
        <div className="flex items-center justify-between mb-6">
          <Link href="/" className="text-sm text-[#6B6B6B] hover:text-[#2C2C2C]">
            ← Назад
          </Link>
          <h1 className="text-lg font-semibold text-[#2C2C2C]">История</h1>
          <div className="w-16" />
        </div>

        {sessions.length === 0 ? (
          <div className="text-center py-12 text-[#6B6B6B]">
            <p>Пока нет записей</p>
            <p className="text-sm mt-1">Разбери тревожную мысль, чтобы начать</p>
          </div>
        ) : (
          <div className="space-y-3">
            {sessions.map((session) => (
              <Link
                key={session.id}
                href={`/history/${session.id}`}
                className="block p-4 rounded-2xl bg-white border border-[#E8E5E0] hover:border-[#1A6B6A]/30 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-[#2C2C2C] font-medium truncate">
                      {session.situation_preview}
                    </p>
                    <p className="text-xs text-[#9B9B9B] mt-1">
                      {formatDate(session.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm text-[#6B6B6B]">
                      {session.intensity_before} → {session.intensity_after}
                    </span>
                    <span className={`text-sm font-medium ${getDeltaColor(session.intensity_before, session.intensity_after)}`}>
                      ({getDeltaText(session.intensity_before, session.intensity_after)})
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
