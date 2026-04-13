"use client"

import { useState, useEffect, use } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/lib/auth-context"

interface ClaritySession {
  id: string
  situation_preview: string
  intensity_before: number
  intensity_after: number
  full_input: string
  clarify_answer1: string
  clarify_answer2: string
  ai_result: {
    understanding: string
    mechanism: string
    alternatives: string[]
    balanced_thought: string
  }
  created_at: string
}

export default function SessionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const [session, setSession] = useState<ClaritySession | null>(null)
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login")
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (user && id) {
      fetch(`/api/sessions/${id}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.session) {
            setSession(data.session)
          }
          setLoading(false)
        })
        .catch(() => setLoading(false))
    }
  }, [user, id])

  const handleDelete = async () => {
    if (!confirm("Удалить эту запись?")) return
    
    setDeleting(true)
    try {
      await fetch(`/api/sessions/${id}`, { method: "DELETE" })
      router.push("/history")
    } catch {
      setDeleting(false)
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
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

  if (!session) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-center p-6">
        <p className="text-[#6B6B6B] mb-4">Запись не найдена</p>
        <Link href="/history" className="text-[#1A6B6A] font-medium">
          ← Вернуться к истории
        </Link>
      </div>
    )
  }

  const delta = session.intensity_after - session.intensity_before

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      <div className="max-w-md mx-auto px-5 py-6 space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/history" className="text-sm text-[#6B6B6B] hover:text-[#2C2C2C]">
            ← История
          </Link>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="text-sm text-red-500 hover:text-red-600 disabled:opacity-50"
          >
            {deleting ? "Удаление..." : "Удалить"}
          </button>
        </div>

        <div>
          <p className="text-xs text-[#9B9B9B]">{formatDate(session.created_at)}</p>
          <h1 className="text-xl font-semibold text-[#2C2C2C] mt-1">
            {session.situation_preview}
          </h1>
        </div>

        {/* Delta */}
        <div className="flex items-center gap-4 p-4 rounded-2xl bg-white border border-[#E8E5E0]">
          <div className="text-center">
            <p className="text-2xl font-bold text-[#2C2C2C]">{session.intensity_before}</p>
            <p className="text-xs text-[#9B9B9B]">До</p>
          </div>
          <div className="text-2xl text-[#9B9B9B]">→</div>
          <div className="text-center">
            <p className="text-2xl font-bold text-[#2C2C2C]">{session.intensity_after}</p>
            <p className="text-xs text-[#9B9B9B]">После</p>
          </div>
          <div className="flex-1 text-right">
            <p className={`text-xl font-bold ${
              delta < 0 ? "text-[#7A9E7E]" : delta > 0 ? "text-red-500" : "text-[#6B6B6B]"
            }`}>
              {delta < 0 ? delta : delta > 0 ? `+${delta}` : "0"}
            </p>
          </div>
        </div>

        {/* AI Result */}
        {session.ai_result && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-white border border-[#E8E5E0]">
              <h3 className="text-sm font-medium text-[#1A6B6A] mb-2">Понимание</h3>
              <p className="text-[#2C2C2C] text-sm leading-relaxed">{session.ai_result.understanding}</p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E8E5E0]">
              <h3 className="text-sm font-medium text-[#1A6B6A] mb-2">Механизм тревоги</h3>
              <p className="text-[#2C2C2C] text-sm leading-relaxed">{session.ai_result.mechanism}</p>
            </div>

            {session.ai_result.alternatives && session.ai_result.alternatives.length > 0 && (
              <div className="p-4 rounded-2xl bg-white border border-[#E8E5E0]">
                <h3 className="text-sm font-medium text-[#1A6B6A] mb-2">Альтернативные объяснения</h3>
                <ul className="space-y-2">
                  {session.ai_result.alternatives.map((alt, i) => (
                    <li key={i} className="text-[#2C2C2C] text-sm leading-relaxed flex gap-2">
                      <span className="text-[#1A6B6A]">•</span>
                      <span>{alt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-[#1A6B6A]/5 border border-[#1A6B6A]/20">
              <h3 className="text-sm font-medium text-[#1A6B6A] mb-2">Сбалансированная мысль</h3>
              <p className="text-[#2C2C2C] text-sm leading-relaxed">{session.ai_result.balanced_thought}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
