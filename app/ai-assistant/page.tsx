'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useModuleEnabled } from '@/lib/modules/module-hooks'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Loader2, Send, Trash2, Bot, User, GraduationCap } from 'lucide-react'
import { useChatMessages, useSendChatMessage, useClearChat, useStudyPalSettings } from '../../hooks/use-study-pal'
import type { ChatMessage } from '../../types'

const SUGGESTED_QUESTIONS = [
  'What should I study tonight?',
  'How should I prioritize my assignments?',
  'Am I spending enough time on each subject?',
  'What are my most urgent deadlines?',
]

export default function AIAssistantPage() {
  const router = useRouter()
  const { toast } = useToast()
  const { enabled: quotesEnabled, loading: quotesLoading } = useModuleEnabled('quotes')
  const [randomQuote, setRandomQuote] = useState<{ quote: string } | null>(null)

  const { data: settings, isLoading: settingsLoading } = useStudyPalSettings()
  const { data: messages = [], isLoading: messagesLoading } = useChatMessages()
  const sendMessage = useSendChatMessage()
  const clearChat = useClearChat()

  const [input, setInput] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!settingsLoading && settings && !settings.onboardingCompleted) router.replace('/study-pal')
  }, [settings, settingsLoading, router])

  useEffect(() => {
    if (!quotesEnabled || quotesLoading) return
    let cancelled = false
    fetch('/api/modules/quotes/quotes')
      .then((r) => r.ok ? r.json() : [])
      .then((quotes) => { if (!cancelled && quotes.length > 0) setRandomQuote(quotes[Math.floor(Math.random() * quotes.length)]) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [quotesEnabled, quotesLoading])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sendMessage.isPending])

  const handleSend = () => {
    const content = input.trim()
    if (!content || sendMessage.isPending) return
    setInput('')
    sendMessage.mutate(content, {
      onError: (err) => toast({ variant: 'destructive', title: 'Failed to send message', description: err.message }),
    })
  }

  const handleSuggest = (q: string) => {
    setInput(q)
    textareaRef.current?.focus()
  }

  const handleClear = () => {
    clearChat.mutate(undefined, {
      onError: () => toast({ variant: 'destructive', title: 'Failed to clear chat' }),
    })
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const isEmpty = messages.length === 0 && !messagesLoading

  return (
    <div className="flex flex-col h-full p-6 space-y-4">
      <div className="flex items-start justify-between shrink-0">
        <div>
          <h1 className="text-4xl font-medium">AI Assistant</h1>
          {quotesEnabled && randomQuote && (
            <p className="text-sm text-[#aa2020] mt-1">{randomQuote.quote}</p>
          )}
          <p className="text-sm text-muted-foreground mt-1">
            Ask anything about your study schedule, priorities, or workload.
          </p>
        </div>
        {messages.length > 0 && (
          <Button variant="outline" size="sm" onClick={handleClear} disabled={clearChat.isPending}>
            <Trash2 className="w-3.5 h-3.5 mr-2" />
            Clear Chat
          </Button>
        )}
      </div>

      {/* Chat area */}
      <div className="flex-1 overflow-y-auto space-y-4 min-h-0">
        {messagesLoading ? (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : isEmpty ? (
          <div className="flex flex-col items-center justify-center h-48 text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
              <GraduationCap className="w-8 h-8 text-primary" />
            </div>
            <p className="font-medium text-lg">Your AI Study Advisor</p>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm">
              I have full context of your assignments, deadlines, and study sessions. Ask me anything!
            </p>
            <div className="flex flex-wrap gap-2 mt-4 justify-center">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => handleSuggest(q)}
                  className="text-xs px-3 py-1.5 rounded-full border border-border hover:bg-accent transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
            {sendMessage.isPending && (
              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4 text-primary" />
                </div>
                <div className="bg-muted rounded-2xl rounded-tl-sm px-4 py-2.5">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                </div>
              </div>
            )}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Suggested questions (shown when there's a chat) */}
      {!isEmpty && (
        <div className="flex flex-wrap gap-1.5 shrink-0">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => handleSuggest(q)}
              className="text-xs px-2.5 py-1 rounded-full border border-border hover:bg-accent transition-colors text-muted-foreground"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="flex gap-2 shrink-0">
        <Textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask me about your study schedule… (Enter to send, Shift+Enter for newline)"
          rows={2}
          maxLength={2000}
          className="resize-none flex-1"
          disabled={sendMessage.isPending}
        />
        <Button
          onClick={handleSend}
          disabled={!input.trim() || sendMessage.isPending}
          className="self-end h-10"
        >
          {sendMessage.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </Button>
      </div>
    </div>
  )
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user'
  return (
    <div className={cn('flex items-start gap-3', isUser && 'flex-row-reverse')}>
      <div className={cn(
        'w-7 h-7 rounded-full flex items-center justify-center shrink-0',
        isUser ? 'bg-primary text-primary-foreground' : 'bg-primary/10'
      )}>
        {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4 text-primary" />}
      </div>
      <div className={cn(
        'max-w-[75%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap',
        isUser
          ? 'bg-primary text-primary-foreground rounded-tr-sm'
          : 'bg-muted rounded-tl-sm'
      )}>
        {message.content}
      </div>
    </div>
  )
}
