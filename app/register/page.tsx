"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/lib/auth-context"

export default function RegisterPage() {
  const router = useRouter()
  const { register } = useAuth()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    const result = await register(email, password, name || undefined)
    
    if (result.ok) {
      router.push("/")
    } else {
      setError(result.error || "Ошибка регистрации")
    }
    
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center">
          <h1 className="text-2xl font-semibold text-[#2C2C2C]">Регистрация</h1>
          <p className="mt-2 text-sm text-[#6B6B6B]">
            Создай аккаунт, чтобы сохранять историю
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium text-[#2C2C2C]">Имя (необязательно)</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full p-3 rounded-xl border border-[#E8E5E0] bg-white text-[#2C2C2C] placeholder:text-[#9B9B9B] focus:outline-none focus:ring-2 focus:ring-[#1A6B6A]"
              placeholder="Как тебя зовут?"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-[#2C2C2C]">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full p-3 rounded-xl border border-[#E8E5E0] bg-white text-[#2C2C2C] placeholder:text-[#9B9B9B] focus:outline-none focus:ring-2 focus:ring-[#1A6B6A]"
              placeholder="mail@example.com"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-[#2C2C2C]">Пароль</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full p-3 rounded-xl border border-[#E8E5E0] bg-white text-[#2C2C2C] placeholder:text-[#9B9B9B] focus:outline-none focus:ring-2 focus:ring-[#1A6B6A]"
              placeholder="Минимум 6 символов"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 rounded-full bg-[#1A6B6A] text-white font-medium text-lg transition-all hover:opacity-90 disabled:opacity-50"
          >
            {loading ? "Создаём аккаунт..." : "Создать аккаунт"}
          </button>
        </form>

        <p className="text-center text-sm text-[#6B6B6B]">
          Уже есть аккаунт?{" "}
          <Link href="/login" className="text-[#1A6B6A] font-medium hover:underline">
            Войти
          </Link>
        </p>
      </div>
    </div>
  )
}
