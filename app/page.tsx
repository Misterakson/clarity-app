"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useAuth } from "@/lib/auth-context"

type Screen = "intensity" | "input" | "clarify1Loading" | "clarify1" | "clarify2Loading" | "clarify2" | "loading" | "step1" | "step2" | "step3" | "step4" | "completion"
type PostFeeling = "better" | "same" | "worse" | null

interface ApiResult {
  understanding: string
  mechanism: string
  alternatives: string[]
  balanced_thought: string
}

interface ClarifyData {
  question: string
  chips: string[]
}

const loadingPhrases = [
  "Читаю внимательно...",
  "Разбираю ситуацию...",
  "Ищу другой угол...",
  "Почти готово...",
]

export default function ClarityApp() {
  const { user, logout, loading: authLoading } = useAuth()
  const [screen, setScreen] = useState<Screen>("intensity")
  const [intensity, setIntensity] = useState<number>(5)
  const [initialInput, setInitialInput] = useState("")
  const [result, setResult] = useState<ApiResult | null>(null)
  const [postFeeling, setPostFeeling] = useState<PostFeeling>(null)
  const [endIntensity, setEndIntensity] = useState<number>(5)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [loadingPhraseIndex, setLoadingPhraseIndex] = useState(0)
  const [showRecheck, setShowRecheck] = useState(false)

  // Request Builder state
  const [clarify1Data, setClarify1Data] = useState<ClarifyData | null>(null)
  const [clarify2Data, setClarify2Data] = useState<ClarifyData | null>(null)
  const [freeText1, setFreeText1] = useState("")
  const [freeText2, setFreeText2] = useState("")
  const [flashingChip, setFlashingChip] = useState<string | null>(null)

  // Loading phrase cycling
  useEffect(() => {
    if (screen !== "loading") return
    const interval = setInterval(() => {
      setLoadingPhraseIndex((prev) => (prev + 1) % loadingPhrases.length)
    }, 2000)
    return () => clearInterval(interval)
  }, [screen])

  // Show recheck section after delay on step4
  useEffect(() => {
    if (screen !== "step4") {
      setShowRecheck(false)
      return
    }
    const timeout = setTimeout(() => setShowRecheck(true), 3000)
    return () => clearTimeout(timeout)
  }, [screen])

  const handleClarify1Submit = async () => {
    setScreen("clarify1Loading")
    setError("")

    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 15000)

      const response = await fetch("/api/clarify1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ initialInput, intensity }),
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      if (!response.ok) {
        throw new Error("API error")
      }

      const data = await response.json()
      if (data.ok && data.result) {
        setClarify1Data(data.result)
        setScreen("clarify1")
      } else {
        throw new Error(data.error || "Unknown error")
      }
    } catch {
      setError("Что-то пошло не так. Попробуй ещё раз.")
      setScreen("input")
    }
  }

  const handleClarify2Submit = async () => {
    setScreen("clarify2Loading")
    setError("")

    const answer1 = freeText1.trim()

    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 15000)

      const response = await fetch("/api/clarify2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ initialInput, intensity, answer1 }),
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      if (!response.ok) {
        throw new Error("API error")
      }

      const data = await response.json()
      if (data.ok && data.result) {
        setClarify2Data(data.result)
        setScreen("clarify2")
      } else {
        throw new Error(data.error || "Unknown error")
      }
    } catch {
      setError("Что-то пошло не так. Попробуй ещё раз.")
      setScreen("clarify1")
    }
  }

  const handleSubmit = async () => {
    setScreen("loading")
    setIsLoading(true)
    setError("")
    setLoadingPhraseIndex(0)

    const answer1 = freeText1.trim()
    const answer2 = freeText2.trim()

    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 15000)

      const response = await fetch("/api/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intensity, initialInput, answer1, answer2 }),
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      if (!response.ok) {
        throw new Error("API error")
      }

      const data = await response.json()
      setResult(data)
      setScreen("step1")
    } catch {
      setError("Что-то пошло не так. Попробуй ещё раз.")
      setScreen("clarify2")
    } finally {
      setIsLoading(false)
    }
  }

  const handleReset = () => {
    setScreen("intensity")
    setIntensity(5)
    setInitialInput("")
    setResult(null)
    setPostFeeling(null)
    setEndIntensity(5)
    setError("")
    setShowRecheck(false)
    setClarify1Data(null)
    setClarify2Data(null)
    setFreeText1("")
    setFreeText2("")
    setFlashingChip(null)
  }

  const handleChipTap = (chipText: string, currentText: string, setText: (v: string) => void) => {
    // Flash effect
    setFlashingChip(chipText)
    setTimeout(() => setFlashingChip(null), 150)
    
    // Insert text
    if (currentText.trim()) {
      setText(currentText.trimEnd() + ". " + chipText)
    } else {
      setText(chipText)
    }
  }

  const handlePostFeeling = (feeling: PostFeeling) => {
    setPostFeeling(feeling)
    if (feeling !== "better") {
      setScreen("completion")
    }
  }

  const handleFinalSubmit = async () => {
    // Save session to database if user is logged in
    if (user && result) {
      try {
        await fetch("/api/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            situationPreview: initialInput.slice(0, 100),
            intensityBefore: intensity,
            intensityAfter: endIntensity,
            fullInput: initialInput,
            clarifyAnswer1: freeText1,
            clarifyAnswer2: freeText2,
            aiResult: result,
          }),
        })
      } catch (error) {
        console.error("Failed to save session:", error)
      }
    }
    setScreen("completion")
  }

  const getDelta = () => {
    return intensity - endIntensity
  }

  const canProceedClarify1 = freeText1.trim().length > 0
  const canProceedClarify2 = freeText2.trim().length > 0

  if (authLoading) {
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
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#FAF8F5]/90 backdrop-blur-sm border-b border-[#E8E5E0]">
        <div className="max-w-[480px] mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="font-semibold text-[#2C2C2C]">Clarity</h1>
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <Link
                  href="/history"
                  className="text-sm text-[#6B6B6B] hover:text-[#2C2C2C] transition-colors"
                >
                  История
                </Link>
                <button
                  onClick={logout}
                  className="text-sm text-[#6B6B6B] hover:text-[#2C2C2C] transition-colors"
                >
                  Выйти
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="text-sm text-[#1A6B6A] font-medium hover:underline"
              >
                Войти
              </Link>
            )}
          </div>
        </div>
      </header>
      
      <div className="flex items-center justify-center p-4 min-h-[calc(100vh-57px)]">
        <div className="w-full max-w-[480px]">
        
        {/* Screen 1: Intensity Check */}
        {screen === "intensity" && (
          <div className="animate-fadeInUp space-y-8">
            <div className="text-center space-y-2">
              <h1 className="text-2xl font-semibold text-[#2C2C2C]">
                Насколько сильна твоя тревога сейчас?
              </h1>
              <p className="text-[#6B6B6B]">
                Останься на секунду. Почувствуй.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between text-sm text-[#6B6B6B] px-1">
                <span>Слабая</span>
                <span>Сильная</span>
              </div>
              
              <div className="flex gap-2 justify-center flex-wrap">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                  <button
                    key={num}
                    onClick={() => setIntensity(num)}
                    className={`w-10 h-10 rounded-full text-sm font-medium transition-all ${
                      intensity === num
                        ? "bg-[#1A6B6A] text-white"
                        : "bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#E8E5E0]"
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>

              <div className="text-center">
                <span className="text-5xl font-semibold text-[#2C2C2C]">{intensity}</span>
                <span className="text-2xl text-[#6B6B6B]">/10</span>
              </div>
            </div>

            <div className="flex justify-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[#1A6B6A]" />
              <div className="w-2 h-2 rounded-full bg-[#E8E5E0]" />
            </div>

            <button
              onClick={() => setScreen("input")}
              className="w-full py-4 rounded-full bg-[#1A6B6A] text-white font-medium text-lg transition-all hover:opacity-90"
            >
              Продолжить →
            </button>
          </div>
        )}

        {/* Screen 2: Initial Input (minimal) */}
        {screen === "input" && (
          <div className="animate-fadeInUp space-y-6">
            <div className="text-center space-y-2">
              <h1 className="text-2xl font-semibold text-[#2C2C2C]">
                Что тебя тревожит прямо сейчас?
              </h1>
              <p className="text-[#6B6B6B]">
                Одно предложение — этого достаточно
              </p>
            </div>

            <input
              type="text"
              value={initialInput}
              onChange={(e) => setInitialInput(e.target.value)}
              placeholder="Начальник позвал на разговор завтра"
              className="w-full p-4 rounded-2xl border border-[#E8E5E0] bg-white text-[#2C2C2C] placeholder:text-[#9B9B9B] focus:outline-none focus:ring-2 focus:ring-[#1A6B6A]"
            />

            <p className="text-sm text-[#9B9B9B] text-center">
              Например: поссорились с партнёром · не могу уснуть из-за работы · сравниваю себя с другими
            </p>

            {error && (
              <div className="p-4 rounded-2xl bg-red-50 text-red-700 text-sm">
                {error}
              </div>
            )}

            <div className="flex justify-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[#1A6B6A]" />
              <div className="w-2 h-2 rounded-full bg-[#1A6B6A]" />
            </div>

            <button
              onClick={handleClarify1Submit}
              disabled={initialInput.trim().length < 3}
              className="w-full py-4 rounded-full bg-[#1A6B6A] text-white font-medium text-lg transition-all hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Продолжить →
            </button>
          </div>
        )}

        {/* Screen: Clarify1 Loading */}
        {screen === "clarify1Loading" && (
          <div className="animate-fadeIn flex flex-col items-center justify-center space-y-8 py-20">
            <div className="flex gap-2">
              <div className="w-3 h-3 rounded-full bg-[#1A6B6A] animate-bounce-dot" style={{ animationDelay: "0ms" }} />
              <div className="w-3 h-3 rounded-full bg-[#1A6B6A] animate-bounce-dot" style={{ animationDelay: "150ms" }} />
              <div className="w-3 h-3 rounded-full bg-[#1A6B6A] animate-bounce-dot" style={{ animationDelay: "300ms" }} />
            </div>
            <p className="text-[#6B6B6B]">
              Хочу лучше понять ситуацию...
            </p>
          </div>
        )}

        {/* Screen: Clarify2 Loading */}
        {screen === "clarify2Loading" && (
          <div className="animate-fadeIn flex flex-col items-center justify-center space-y-8 py-20">
            <div className="flex gap-2">
              <div className="w-3 h-3 rounded-full bg-[#1A6B6A] animate-bounce-dot" style={{ animationDelay: "0ms" }} />
              <div className="w-3 h-3 rounded-full bg-[#1A6B6A] animate-bounce-dot" style={{ animationDelay: "150ms" }} />
              <div className="w-3 h-3 rounded-full bg-[#1A6B6A] animate-bounce-dot" style={{ animationDelay: "300ms" }} />
            </div>
            <p className="text-[#6B6B6B]">
              Уточняю ещё кое-что...
            </p>
          </div>
        )}

        {/* Screen: Clarifying Question 1 */}
        {screen === "clarify1" && clarify1Data && (
          <div className="animate-fadeInUp space-y-6">
            <button
              onClick={() => setScreen("input")}
              className="text-sm text-[#6B6B6B] hover:text-[#2C2C2C] transition-colors"
            >
              ← Назад
            </button>

            <h1 className="text-xl font-semibold text-[#2C2C2C] leading-relaxed">
              {clarify1Data.question}
            </h1>

            <div className="flex flex-wrap gap-2">
              {clarify1Data.chips.map((chip, i) => (
                <button
                  key={chip}
                  onClick={() => handleChipTap(chip, freeText1, setFreeText1)}
                  className={`px-4 py-2 rounded-full text-sm transition-all ${
                    flashingChip === chip
                      ? "bg-[#1A6B6A] text-white"
                      : "bg-[#F0EEEB] border border-[#E0DDD8] text-[#6B6B6B] hover:bg-[#E8E5E0]"
                  }`}
                  style={{ animationDelay: `${i * 80}ms` }}
                >
                  {chip}
                </button>
              ))}
            </div>

            <textarea
              value={freeText1}
              onChange={(e) => setFreeText1(e.target.value)}
              placeholder="Напиши или выбери из подсказок выше..."
              className="w-full p-3 rounded-xl border border-[#E8E5E0] bg-white text-[#2C2C2C] placeholder:text-[#9B9B9B] text-sm focus:outline-none focus:ring-2 focus:ring-[#1A6B6A] resize-none"
              style={{ minHeight: "48px", maxHeight: "120px" }}
              rows={2}
            />

            <button
              onClick={handleClarify2Submit}
              disabled={!canProceedClarify1}
              className="w-full py-4 rounded-full bg-[#1A6B6A] text-white font-medium text-lg transition-all hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Дальше →
            </button>
          </div>
        )}

        {/* Screen: Clarifying Question 2 */}
        {screen === "clarify2" && clarify2Data && (
          <div className="animate-fadeInUp space-y-6">
            <button
              onClick={() => setScreen("clarify1")}
              className="text-sm text-[#6B6B6B] hover:text-[#2C2C2C] transition-colors"
            >
              ← Назад
            </button>

            <h1 className="text-xl font-semibold text-[#2C2C2C] leading-relaxed">
              {clarify2Data.question}
            </h1>

            <div className="flex flex-wrap gap-2">
              {clarify2Data.chips.map((chip, i) => (
                <button
                  key={chip}
                  onClick={() => handleChipTap(chip, freeText2, setFreeText2)}
                  className={`px-4 py-2 rounded-full text-sm transition-all ${
                    flashingChip === chip
                      ? "bg-[#1A6B6A] text-white"
                      : "bg-[#F0EEEB] border border-[#E0DDD8] text-[#6B6B6B] hover:bg-[#E8E5E0]"
                  }`}
                  style={{ animationDelay: `${i * 80}ms` }}
                >
                  {chip}
                </button>
              ))}
            </div>

            <textarea
              value={freeText2}
              onChange={(e) => setFreeText2(e.target.value)}
              placeholder="Напиши или выбери из подсказок выше..."
              className="w-full p-3 rounded-xl border border-[#E8E5E0] bg-white text-[#2C2C2C] placeholder:text-[#9B9B9B] text-sm focus:outline-none focus:ring-2 focus:ring-[#1A6B6A] resize-none"
              style={{ minHeight: "48px", maxHeight: "120px" }}
              rows={2}
            />

            {error && (
              <div className="p-4 rounded-2xl bg-red-50 text-red-700 text-sm">
                {error}
              </div>
            )}

            <button
              onClick={handleSubmit}
              disabled={!canProceedClarify2 || isLoading}
              className="w-full py-4 rounded-full bg-[#1A6B6A] text-white font-medium text-lg transition-all hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Разобраться →
            </button>
          </div>
        )}

        {/* Screen: Main Loading */}
        {screen === "loading" && (
          <div className="animate-fadeIn flex flex-col items-center justify-center space-y-8 py-20">
            <div className="flex gap-2">
              <div className="w-3 h-3 rounded-full bg-[#1A6B6A] animate-bounce-dot" style={{ animationDelay: "0ms" }} />
              <div className="w-3 h-3 rounded-full bg-[#1A6B6A] animate-bounce-dot" style={{ animationDelay: "150ms" }} />
              <div className="w-3 h-3 rounded-full bg-[#1A6B6A] animate-bounce-dot" style={{ animationDelay: "300ms" }} />
            </div>
            <p className="text-[#6B6B6B] animate-fadeIn" key={loadingPhraseIndex}>
              {loadingPhrases[loadingPhraseIndex]}
            </p>
          </div>
        )}

        {/* Screen: Step 1 - Understanding */}
        {screen === "step1" && result && (
          <div className="animate-fadeInUp space-y-6">
            <button
              onClick={() => setScreen("clarify2")}
              className="text-sm text-[#6B6B6B] hover:text-[#2C2C2C] transition-colors"
            >
              ← Назад
            </button>

            <div className="text-sm text-[#1A6B6A] font-medium">Шаг 1 из 4</div>

            <h1 className="text-2xl font-semibold text-[#2C2C2C]">
              Вот что я слышу
            </h1>

            <div className="p-5 rounded-2xl bg-white shadow-sm border border-[#E8E5E0]">
              <p className="text-[#2C2C2C] leading-relaxed">
                {result.understanding}
              </p>
            </div>

            <button
              onClick={() => setScreen("step2")}
              className="w-full py-4 rounded-full bg-[#1A6B6A] text-white font-medium text-lg transition-all hover:opacity-90"
            >
              Дальше →
            </button>
          </div>
        )}

        {/* Screen: Step 2 - Mechanism */}
        {screen === "step2" && result && (
          <div className="animate-fadeInUp space-y-6">
            <button
              onClick={() => setScreen("step1")}
              className="text-sm text-[#6B6B6B] hover:text-[#2C2C2C] transition-colors"
            >
              ← Назад
            </button>

            <div className="text-sm text-[#1A6B6A] font-medium">Шаг 2 из 4</div>

            <h1 className="text-2xl font-semibold text-[#2C2C2C]">
              Что делает твой мозг
            </h1>

            <div className="p-5 rounded-2xl bg-white shadow-sm border border-[#E8E5E0]">
              <p className="text-[#2C2C2C] leading-relaxed">
                {result.mechanism}
              </p>
            </div>

            <button
              onClick={() => setScreen("step3")}
              className="w-full py-4 rounded-full bg-[#1A6B6A] text-white font-medium text-lg transition-all hover:opacity-90"
            >
              Дальше →
            </button>
          </div>
        )}

        {/* Screen: Step 3 - Alternatives */}
        {screen === "step3" && result && (
          <div className="animate-fadeInUp space-y-6">
            <button
              onClick={() => setScreen("step2")}
              className="text-sm text-[#6B6B6B] hover:text-[#2C2C2C] transition-colors"
            >
              ← Назад
            </button>

            <div className="text-sm text-[#1A6B6A] font-medium">Шаг 3 из 4</div>

            <h1 className="text-2xl font-semibold text-[#2C2C2C]">
              А если посмотреть иначе?
            </h1>

            <div className="p-5 rounded-2xl bg-white shadow-sm border border-[#E8E5E0] space-y-4">
              {result.alternatives.map((alt, i) => (
                <div key={i} className="flex gap-3">
                  <span className="text-[#1A6B6A] font-semibold">{i + 1}.</span>
                  <p className="text-[#2C2C2C] leading-relaxed">{alt}</p>
                </div>
              ))}
            </div>

            <button
              onClick={() => setScreen("step4")}
              className="w-full py-4 rounded-full bg-[#1A6B6A] text-white font-medium text-lg transition-all hover:opacity-90"
            >
              Дальше →
            </button>
          </div>
        )}

        {/* Screen: Step 4 - Balanced Thought */}
        {screen === "step4" && result && (
          <div className="animate-fadeInUp space-y-6">
            <button
              onClick={() => setScreen("step3")}
              className="text-sm text-[#6B6B6B] hover:text-[#2C2C2C] transition-colors"
            >
              ← Назад
            </button>

            <div className="text-sm text-[#1A6B6A] font-medium">Шаг 4 из 4</div>

            <h1 className="text-2xl font-semibold text-[#2C2C2C]">
              Мысль, которую можно взять с собой
            </h1>

            <div className="p-6 rounded-2xl bg-white shadow-sm border-l-4 border-l-[#1A6B6A] border border-[#E8E5E0]">
              <p className="text-xl font-serif text-[#2C2C2C] leading-relaxed text-center">
                {result.balanced_thought}
              </p>
            </div>

            <p className="text-center text-sm text-[#6B6B6B]">
              Останься с этой мыслью на секунду
            </p>

            {showRecheck && (
              <div className="animate-fadeIn space-y-4 pt-4">
                <p className="text-center text-[#2C2C2C] font-medium">
                  Как ты себя чувствуешь сейчас?
                </p>

                {!postFeeling && (
                  <div className="space-y-3">
                    <button
                      onClick={() => handlePostFeeling("better")}
                      className="w-full py-3 rounded-full bg-[#7A9E7E]/20 text-[#2C2C2C] border border-[#7A9E7E]/30 font-medium transition-all hover:bg-[#7A9E7E]/30"
                    >
                      Стало легче
                    </button>
                    <button
                      onClick={() => handlePostFeeling("same")}
                      className="w-full py-3 rounded-full bg-[#F5F3F0] text-[#6B6B6B] font-medium transition-all hover:bg-[#E8E5E0]"
                    >
                      Примерно так же
                    </button>
                    <button
                      onClick={() => handlePostFeeling("worse")}
                      className="w-full py-3 rounded-full bg-orange-50 text-[#2C2C2C] border border-orange-100 font-medium transition-all hover:bg-orange-100"
                    >
                      Стало тяжелее
                    </button>
                  </div>
                )}

                {postFeeling === "better" && (
                  <div className="animate-fadeIn space-y-4">
                    <p className="text-center text-[#6B6B6B]">
                      Насколько сильна тревога сейчас?
                    </p>
                    <div className="flex gap-2 justify-center flex-wrap">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                        <button
                          key={num}
                          onClick={() => setEndIntensity(num)}
                          className={`w-9 h-9 rounded-full text-sm font-medium transition-all ${
                            endIntensity === num
                              ? "bg-[#1A6B6A] text-white"
                              : "bg-[#F5F3F0] text-[#6B6B6B] hover:bg-[#E8E5E0]"
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={handleFinalSubmit}
                      className="w-full py-4 rounded-full bg-[#1A6B6A] text-white font-medium text-lg transition-all hover:opacity-90"
                    >
                      Готово
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Screen: Completion */}
        {screen === "completion" && (
          <div className="animate-fadeInUp space-y-6 text-center">
            {postFeeling === "better" && getDelta() > 0 && (
              <>
                <div className="animate-scaleIn w-16 h-16 mx-auto rounded-full bg-[#7A9E7E] flex items-center justify-center">
                  <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>

                <h1 className="text-2xl font-semibold text-[#2C2C2C]">
                  Ты сдвинулся
                </h1>

                <div className="flex items-center justify-center gap-4 text-lg">
                  <span className="text-[#6B6B6B]">Было {intensity}/10</span>
                  <span className="text-[#2C2C2C]">→</span>
                  <span className="text-[#2C2C2C]">Стало {endIntensity}/10</span>
                </div>

                <div className="text-3xl font-semibold text-[#7A9E7E]">
                  −{getDelta()}
                </div>

                <p className="text-[#6B6B6B] leading-relaxed">
                  За пару минут ты дал мозгу шанс посмотреть на ситуацию иначе. Это и есть навык.
                </p>
              </>
            )}

            {postFeeling === "better" && getDelta() <= 0 && (
              <>
                <h1 className="text-2xl font-semibold text-[#2C2C2C]">
                  Ты сделал важный шаг
                </h1>
                <p className="text-[#6B6B6B] leading-relaxed">
                  Иногда просто назвать тревогу — уже облегчение. Если хочешь, можно копнуть глубже.
                </p>
              </>
            )}

            {postFeeling === "same" && (
              <>
                <h1 className="text-2xl font-semibold text-[#2C2C2C]">
                  Ты сделал важный шаг
                </h1>
                <p className="text-[#6B6B6B] leading-relaxed">
                  Иногда просто назвать тревогу — уже облегчение. Если хочешь, можно копнуть глубже.
                </p>
              </>
            )}

            {postFeeling === "worse" && (
              <>
                <h1 className="text-2xl font-semibold text-[#2C2C2C]">
                  Это нормально
                </h1>
                <p className="text-[#6B6B6B] leading-relaxed">
                  Иногда при разборе тревога обостряется — значит ты копнул глубже. Это не шаг назад.
                </p>
              </>
            )}

            <div className="space-y-3 pt-4">
              <button
                onClick={handleReset}
                className="w-full py-4 rounded-full bg-[#1A6B6A] text-white font-medium text-lg transition-all hover:opacity-90"
              >
                Разобрать ещё одну тревогу ↻
              </button>
              <button
                onClick={handleReset}
                className="w-full py-4 rounded-full bg-transparent text-[#2C2C2C] border border-[#E8E5E0] font-medium text-lg transition-all hover:bg-[#F5F3F0]"
              >
                На главную
              </button>
            </div>
          </div>
        )}

        </div>
      </div>
    </div>
  )
}
