'use client'

import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useModuleEnabled } from '@/lib/modules/module-hooks'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Loader2, AlertTriangle, Clock, TrendingUp, BookOpen, Plus } from 'lucide-react'
import { useStudyPalAssignments, useStudySessions, useStudyPalSettings } from '../../hooks/use-study-pal'
import type { Assignment, SubjectHours } from '../../types'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'

const STATUS_LABELS: Record<string, string> = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
}

function priorityColor(score: number): string {
  if (score >= 75) return 'text-red-600'
  if (score >= 50) return 'text-orange-500'
  return 'text-green-600'
}

function daysUntil(dateStr: string): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(dateStr)
  due.setHours(0, 0, 0, 0)
  return Math.floor((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

export default function StudyPalDashboardPage() {
  const router = useRouter()
  const { enabled: quotesEnabled, loading: quotesLoading } = useModuleEnabled('quotes')
  const [randomQuote, setRandomQuote] = useState<{ quote: string } | null>(null)

  const { data: settings, isLoading: settingsLoading } = useStudyPalSettings()
  const { data: assignments = [], isLoading: assignmentsLoading } = useStudyPalAssignments()
  const { data: sessions = [], isLoading: sessionsLoading } = useStudySessions()

  useEffect(() => {
    if (!settingsLoading && settings && !settings.onboardingCompleted) {
      router.replace('/study-pal')
    }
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

  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString().split('T')[0] }, [])
  const sevenDaysLater = useMemo(() => { const d = new Date(); d.setDate(d.getDate() + 7); return d.toISOString().split('T')[0] }, [])

  const incomplete = useMemo(() => assignments.filter((a) => a.status !== 'completed'), [assignments])
  const overdue = useMemo(() => incomplete.filter((a) => a.due_date < today).sort((a, b) => a.due_date.localeCompare(b.due_date)), [incomplete, today])
  const upcoming = useMemo(() => incomplete.filter((a) => a.due_date >= today && a.due_date <= sevenDaysLater).sort((a, b) => a.due_date.localeCompare(b.due_date)), [incomplete, today, sevenDaysLater])
  const prioritized = useMemo(() => [...incomplete].sort((a, b) => (b.priority_score ?? 0) - (a.priority_score ?? 0)).slice(0, 6), [incomplete])

  const subjectHours = useMemo(() => {
    const map: Record<string, number> = {}
    for (const s of sessions) { map[s.subject] = (map[s.subject] ?? 0) + s.duration_minutes }
    return Object.entries(map).map(([subject, mins]) => ({ subject, total_hours: Math.round(mins / 60 * 10) / 10 })).sort((a, b) => b.total_hours - a.total_hours)
  }, [sessions])

  const isLoading = settingsLoading || assignmentsLoading || sessionsLoading

  if (isLoading) {
    return <div className="flex items-center justify-center h-96"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-4xl font-medium">Dashboard</h1>
          {quotesEnabled && randomQuote && (
            <p className="text-sm text-[#aa2020] mt-1">{randomQuote.quote}</p>
          )}
          {settings?.degree && (
            <p className="text-sm text-muted-foreground mt-1">{settings.degree} · {settings.semester}</p>
          )}
        </div>
        <Button onClick={() => router.push('/study-pal/assignments')}>
          <Plus className="w-4 h-4 mr-2" />
          Add Assignment
        </Button>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-semibold text-red-600">{overdue.length}</div>
            <p className="text-xs text-muted-foreground">Overdue</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-semibold">{upcoming.length}</div>
            <p className="text-xs text-muted-foreground">Due This Week</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-semibold">{incomplete.length}</div>
            <p className="text-xs text-muted-foreground">Total Pending</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-2xl font-semibold">{sessions.reduce((sum, s) => sum + s.duration_minutes, 0) > 0 ? `${Math.round(sessions.reduce((sum, s) => sum + s.duration_minutes, 0) / 60 * 10) / 10}h` : '0h'}</div>
            <p className="text-xs text-muted-foreground">Hours Studied</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Overdue items */}
        {overdue.length > 0 && (
          <Card className="border-red-200 bg-red-50/50 dark:bg-red-950/20 dark:border-red-900">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-red-700 dark:text-red-400">
                <AlertTriangle className="w-5 h-5" />
                Overdue ({overdue.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {overdue.map((a) => (
                <div key={a.id} className="flex items-center justify-between p-2 rounded-md bg-red-100/60 dark:bg-red-900/30">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{a.title}</p>
                    <p className="text-xs text-muted-foreground">{a.subject} · {a.grade_weight}% · {Math.abs(daysUntil(a.due_date))}d overdue</p>
                  </div>
                  <Badge variant="outline" className={a.type === 'test' ? 'border-orange-400 text-orange-600 ml-2 shrink-0' : 'ml-2 shrink-0'}>
                    {a.type === 'test' ? '📝 Test' : 'Assignment'}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Upcoming deadlines */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Due This Week
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Nothing due in the next 7 days 🎉</p>
            ) : upcoming.map((a) => {
              const days = daysUntil(a.due_date)
              return (
                <div key={a.id} className="flex items-center justify-between p-2 rounded-md border">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{a.title}</p>
                    <p className="text-xs text-muted-foreground">{a.subject} · {a.grade_weight}%</p>
                  </div>
                  <div className="ml-2 text-right shrink-0">
                    <p className={`text-xs font-medium ${days === 0 ? 'text-red-600' : days <= 2 ? 'text-orange-500' : 'text-muted-foreground'}`}>
                      {days === 0 ? 'Today' : `${days}d`}
                    </p>
                    <Badge variant="outline" className="text-xs">{a.type === 'test' ? '📝 Test' : 'Assignment'}</Badge>
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>

        {/* Priority list */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              Priority Queue
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {prioritized.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                No pending assignments. Add some to get started!
              </p>
            ) : prioritized.map((a, i) => (
              <div key={a.id} className="flex items-center gap-3 p-2 rounded-md border">
                <span className="text-muted-foreground text-sm font-medium w-5 text-center">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{a.title}</p>
                  <p className="text-xs text-muted-foreground">{a.subject} · due {new Date(a.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
                </div>
                <span className={`text-sm font-semibold shrink-0 ${priorityColor(a.priority_score ?? 0)}`}>
                  {a.priority_score ?? 0}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Hours per subject bar chart */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5" />
              Hours Studied by Subject
            </CardTitle>
          </CardHeader>
          <CardContent>
            {subjectHours.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p className="text-sm">No study sessions logged yet.</p>
                <Button variant="link" className="text-xs mt-1" onClick={() => router.push('/study-pal/study-sessions')}>
                  Log your first session →
                </Button>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={subjectHours} margin={{ top: 4, right: 8, bottom: 40, left: 0 }}>
                  <XAxis
                    dataKey="subject"
                    tick={{ fontSize: 11 }}
                    angle={-30}
                    textAnchor="end"
                    interval={0}
                  />
                  <YAxis tick={{ fontSize: 11 }} unit="h" width={32} />
                  <Tooltip
                    formatter={(val: number) => [`${val}h`, 'Hours']}
                    contentStyle={{ fontSize: 12 }}
                  />
                  <Bar dataKey="total_hours" radius={[4, 4, 0, 0]}>
                    {subjectHours.map((_, index) => (
                      <Cell key={index} fill={`hsl(${210 + index * 30}, 70%, 55%)`} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
