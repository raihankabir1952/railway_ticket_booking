
"use client"

import { useEffect, useRef, useState } from "react"
import {
  Bot,
  MessageCircle,
  Send,
  Sparkles,
  X,
  User,
  TrainFront,
  RotateCcw,
} from "lucide-react"
import { authenticatedFetch } from "@/lib/api/auth-fetch"
import { getApiBaseUrl } from "@/lib/api/base-url"

interface ChatMessage {
  id: number
  role: "user" | "assistant"
  content: string
}

const apiBaseUrl = getApiBaseUrl()

const quickQuestions = [
  "How can I book a ticket?",
  "How do I check my booking?",
  "What if my payment fails?",
]

export default function AiChatbot() {
  const [isOpen, setIsOpen] = useState(false)
  const [message, setMessage] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      role: "assistant",
      content:
        "Hello! Welcome to RailWay Assistant. 👋\n\nI'm here to help you with train journeys, ticket booking, payments and more. How can I help you today?",
    },
  ])

  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, isLoading])

  const sendMessage = async (text: string) => {
    const trimmedMessage = text.trim()

    if (!trimmedMessage || isLoading) return

    const history = messages.slice(1).map((item) => ({
      role: item.role,
      content: item.content,
    }))

    const userMessage: ChatMessage = {
      id: Date.now(),
      role: "user",
      content: trimmedMessage,
    }

    setMessages((prev) => [...prev, userMessage])
    setMessage("")
    setIsLoading(true)

    try {
      const response = await authenticatedFetch(`${apiBaseUrl}/api/v1/ai/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          message: trimmedMessage,
          history,
        }),
      })

      const payload = await response.json()

      if (!response.ok) {
        const message =
          payload?.message ||
          (typeof payload?.error === "string"
            ? payload.error
            : payload?.error?.message) ||
          "Something went wrong."
        throw new Error(message)
      }

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "assistant",
          content: payload.data.reply,
        },
      ])
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "assistant",
          content:
            error instanceof Error
              ? error.message
              : "Sorry, something went wrong. Please try again.",
        },
      ])
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    sendMessage(message)
  }

  const resetChat = () => {
    setMessages([
      {
        id: Date.now(),
        role: "assistant",
        content:
          "Hello again! 👋 How can I help you with your railway journey?",
      },
    ])
  }

  return (
    <div className="fixed bottom-5 right-5 z-[100] flex flex-col items-end gap-4 sm:bottom-7 sm:right-7">

      {/* Chat Window */}
      {isOpen && (
        <div className="flex h-[min(620px,calc(100dvh-110px))] w-[calc(100vw-32px)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-[#142B45]/20 animate-in fade-in slide-in-from-bottom-3 duration-200">

          {/* Header */}
          <div className="relative overflow-hidden bg-[#142B45] px-5 py-5 text-white">
            <div className="absolute -right-8 -top-12 h-36 w-36 rounded-full bg-[#35C77A]/20 blur-2xl" />

            <div className="relative flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#35C77A] text-[#142B45] shadow-lg">
                  <TrainFront size={23} strokeWidth={2.5} />
                </div>

                <div>
                  <h3 className="font-semibold tracking-tight">
                    RailWay Assistant
                  </h3>

                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#35C77A]" />
                    <span className="text-xs text-slate-300">
                      AI Assistant · Online
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={resetChat}
                  aria-label="Reset conversation"
                  title="New conversation"
                  className="rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  <RotateCcw size={17} />
                </button>

                <button
                  onClick={() => setIsOpen(false)}
                  aria-label="Close chatbot"
                  className="rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  <X size={19} />
                </button>
              </div>
            </div>

            <div className="relative mt-4 flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
              <Sparkles size={14} className="text-[#35C77A]" />
              <p className="text-xs text-slate-300">
                Your friendly railway travel companion
              </p>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-5 overflow-y-auto bg-[#F8FAFC] px-4 py-5">

            {messages.map((item) => (
              <div
                key={item.id}
                className={`flex items-end gap-2 ${
                  item.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {item.role === "assistant" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#142B45] text-white">
                    <Bot size={17} />
                  </div>
                )}

                <div
                  className={`max-w-[82%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${
                    item.role === "user"
                      ? "rounded-br-sm bg-[#142B45] text-white"
                      : "rounded-bl-sm border border-slate-100 bg-white text-slate-700 shadow-sm"
                  }`}
                >
                  {item.content}
                </div>

                {item.role === "user" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#35C77A] text-[#142B45]">
                    <User size={17} />
                  </div>
                )}
              </div>
            ))}

            {/* Typing Indicator */}
            {isLoading && (
              <div className="flex items-end gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#142B45] text-white">
                  <Bot size={17} />
                </div>

                <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm border border-slate-100 bg-white px-4 py-4 shadow-sm">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[#35C77A]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[#35C77A] [animation-delay:150ms]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[#35C77A] [animation-delay:300ms]" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Questions */}
          {messages.length === 1 && (
            <div className="border-t border-slate-100 bg-white px-4 py-3">
              <p className="mb-2 text-xs font-semibold text-slate-500">
                QUICK QUESTIONS
              </p>

              <div className="flex flex-wrap gap-2">
                {quickQuestions.map((question) => (
                  <button
                    key={question}
                    onClick={() => sendMessage(question)}
                    disabled={isLoading}
                    className="rounded-full border border-[#35C77A]/40 bg-[#35C77A]/5 px-3 py-2 text-xs font-medium text-[#142B45] transition hover:border-[#35C77A] hover:bg-[#35C77A]/15 disabled:opacity-50"
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-slate-200 bg-white p-3"
          >
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1.5 transition focus-within:border-[#35C77A] focus-within:ring-2 focus-within:ring-[#35C77A]/15">
              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Ask anything about RailWay..."
                disabled={isLoading}
                className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-slate-700 outline-none placeholder:text-slate-400 disabled:opacity-50"
              />

              <button
                type="submit"
                disabled={!message.trim() || isLoading}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#142B45] text-white transition hover:bg-[#1d3d5e] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send size={17} />
              </button>
            </div>

            <p className="mt-2 text-center text-[10px] text-slate-400">
              Powered by Gemini AI · RailWay Assistant
            </p>
          </form>
        </div>
      )}

      {/* Floating Button */}
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? "Close chat" : "Open RailWay AI Assistant"}
        className="group relative flex h-16 w-16 items-center justify-center rounded-full bg-[#142B45] text-white shadow-xl shadow-[#142B45]/25 transition duration-300 hover:scale-105 hover:bg-[#1d3d5e] active:scale-95"
      >
        {!isOpen && (
          <span className="absolute inset-0 animate-ping rounded-full bg-[#35C77A]/30" />
        )}

        <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[#35C77A] text-[#142B45] transition group-hover:rotate-6">
          {isOpen ? <X size={25} /> : <MessageCircle size={26} />}
        </span>

        {!isOpen && (
          <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#35C77A] text-xs font-bold text-[#142B45]">
            <Sparkles size={12} />
          </span>
        )}
      </button>
    </div>
  )
}
