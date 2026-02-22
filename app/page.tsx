'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Slider } from '@/components/ui/slider'
import { Skeleton } from '@/components/ui/skeleton'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  FiHome, FiEdit3, FiHeart, FiSettings, FiMenu, FiX, FiChevronRight,
  FiDownload, FiTrash2, FiClock, FiDroplet, FiSun, FiActivity,
  FiMusic, FiWind, FiAlertTriangle, FiPhone, FiStar, FiTrendingUp,
  FiBarChart2, FiSmile, FiMeh, FiFrown, FiZap, FiCheck, FiInfo,
  FiChevronDown, FiChevronUp
} from 'react-icons/fi'
import { HiOutlineFire, HiOutlineSparkles, HiOutlineLightBulb } from 'react-icons/hi'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts'

// ============ CONSTANTS ============
const EMOTIONAL_INSIGHT_AGENT_ID = '6999debab2c7fe30cb60b38d'
const TREND_ANALYSIS_AGENT_ID = '6999debab2c7fe30cb60b390'
const WELLBEING_RECOMMENDATION_AGENT_ID = '6999deba1868c611d869807e'

const STORAGE_KEY = 'mood_entries'
const SETTINGS_KEY = 'wellbeing_settings'

const CHART_COLORS = [
  'hsl(217, 91%, 50%)',
  'hsl(172, 66%, 45%)',
  'hsl(142, 71%, 45%)',
  'hsl(280, 65%, 55%)',
  'hsl(340, 75%, 55%)',
  'hsl(45, 93%, 47%)',
  'hsl(20, 90%, 55%)',
  'hsl(200, 80%, 50%)',
]

const MOODS = [
  { name: 'Happy', icon: FiSmile, color: 'from-yellow-400 to-amber-400' },
  { name: 'Calm', icon: FiSun, color: 'from-sky-400 to-cyan-400' },
  { name: 'Neutral', icon: FiMeh, color: 'from-slate-400 to-gray-400' },
  { name: 'Anxious', icon: FiZap, color: 'from-orange-400 to-amber-500' },
  { name: 'Sad', icon: FiFrown, color: 'from-blue-400 to-indigo-400' },
  { name: 'Angry', icon: FiAlertTriangle, color: 'from-red-400 to-rose-500' },
  { name: 'Stressed', icon: FiActivity, color: 'from-purple-400 to-violet-500' },
  { name: 'Excited', icon: FiStar, color: 'from-pink-400 to-fuchsia-400' },
]

const TAGS = ['Work', 'Family', 'Health', 'Studies', 'Relationships']

const THEME_VARS = {
  '--background': '220 60% 95%',
  '--foreground': '210 50% 10%',
  '--card': '200 35% 98%',
  '--card-foreground': '210 50% 10%',
  '--primary': '217 91% 50%',
  '--primary-foreground': '0 0% 100%',
  '--secondary': '172 66% 45%',
  '--secondary-foreground': '0 0% 100%',
  '--muted': '210 25% 92%',
  '--muted-foreground': '210 30% 45%',
  '--accent': '172 66% 45%',
  '--accent-foreground': '0 0% 100%',
  '--destructive': '0 84% 60%',
  '--border': '210 30% 90%',
  '--ring': '217 91% 50%',
  '--radius': '0.875rem',
} as React.CSSProperties

// ============ TYPES ============
interface MoodEntry {
  id: string
  date: string
  mood: string
  intensity: number
  tags: string[]
  journal: string
  habits: { sleep: number; exercise: boolean; water: number }
  sentiment?: {
    detected_emotion: string
    sentiment_score: number
    supportive_message: string
    stress_triggers?: string[]
    intensity_alignment?: string
    wellbeing_tip?: string
    crisis_detected?: boolean
    crisis_message?: string
  }
}

interface EmotionalInsightResponse {
  detected_emotion?: string
  sentiment_score?: number
  stress_triggers?: string[]
  supportive_message?: string
  intensity_alignment?: string
  crisis_detected?: boolean
  crisis_message?: string
  wellbeing_tip?: string
}

interface TrendAnalysisResponse {
  trend_summary?: string
  most_common_emotions?: Array<{ emotion?: string; count?: number; avg_intensity?: number }>
  stress_triggers?: string[]
  emotional_patterns?: string[]
  mood_predictions?: string
  habit_correlations?: Array<{ habit?: string; correlation?: string }>
  actionable_insights?: string[]
  report_title?: string
  report_period?: string
}

interface WellbeingRecommendationResponse {
  breathing_exercise?: { name?: string; description?: string; steps?: string[] }
  mindfulness_tip?: { title?: string; content?: string }
  affirmation?: string
  music_suggestion?: { genre?: string; artist?: string; song?: string; reason?: string }
  activity_suggestion?: string
  overall_message?: string
}

type Screen = 'welcome' | 'dashboard' | 'checkin' | 'recommendations' | 'settings'

// ============ HELPERS ============
function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
}

function getStoredEntries(): MoodEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveEntries(entries: MoodEntry[]) {
  if (typeof window === 'undefined') return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
}

function getSettings() {
  if (typeof window === 'undefined') return { displayName: '', localStorageEnabled: true, remindersEnabled: false, reminderTime: '09:00' }
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { displayName: '', localStorageEnabled: true, remindersEnabled: false, reminderTime: '09:00' }
    return JSON.parse(raw)
  } catch {
    return { displayName: '', localStorageEnabled: true, remindersEnabled: false, reminderTime: '09:00' }
  }
}

function saveSettings(s: any) {
  if (typeof window === 'undefined') return
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s))
}

function calculateStreak(entries: MoodEntry[]): number {
  if (entries.length === 0) return 0
  const sorted = [...entries].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  let streak = 0
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  for (let i = 0; i < 365; i++) {
    const checkDate = new Date(today)
    checkDate.setDate(checkDate.getDate() - i)
    const dateStr = checkDate.toISOString().split('T')[0]
    const hasEntry = sorted.some(e => e.date.split('T')[0] === dateStr)
    if (hasEntry) {
      streak++
    } else if (i > 0) {
      break
    }
  }
  return streak
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  } catch {
    return dateStr
  }
}

// ============ MARKDOWN RENDERER ============
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ============ SAMPLE DATA ============
function getSampleEntries(): MoodEntry[] {
  const now = new Date()
  return [
    {
      id: 'sample-1', date: new Date(now.getTime() - 0 * 86400000).toISOString(),
      mood: 'Happy', intensity: 8, tags: ['Family', 'Health'], journal: 'Had a wonderful family dinner and went for a jog this morning.',
      habits: { sleep: 8, exercise: true, water: 8 },
      sentiment: { detected_emotion: 'Joy', sentiment_score: 0.85, supportive_message: 'Your positive energy is infectious! Keep nurturing those family bonds.' }
    },
    {
      id: 'sample-2', date: new Date(now.getTime() - 1 * 86400000).toISOString(),
      mood: 'Calm', intensity: 6, tags: ['Health'], journal: 'Meditated for 20 minutes, feeling centered.',
      habits: { sleep: 7, exercise: false, water: 6 },
      sentiment: { detected_emotion: 'Serenity', sentiment_score: 0.7, supportive_message: 'Meditation is a powerful practice. Well done on prioritizing your mental health.' }
    },
    {
      id: 'sample-3', date: new Date(now.getTime() - 2 * 86400000).toISOString(),
      mood: 'Stressed', intensity: 7, tags: ['Work'], journal: 'Deadline approaching, lots of pressure at work.',
      habits: { sleep: 5, exercise: false, water: 4 },
      sentiment: { detected_emotion: 'Stress', sentiment_score: -0.3, supportive_message: 'Work pressures are temporary. Remember to take short breaks.', stress_triggers: ['Deadline pressure', 'Workload'] }
    },
    {
      id: 'sample-4', date: new Date(now.getTime() - 3 * 86400000).toISOString(),
      mood: 'Anxious', intensity: 5, tags: ['Studies', 'Work'], journal: 'Exam coming up while managing work projects.',
      habits: { sleep: 6, exercise: true, water: 5 },
      sentiment: { detected_emotion: 'Anxiety', sentiment_score: -0.2, supportive_message: 'Balancing studies and work is challenging. You are doing your best.' }
    },
    {
      id: 'sample-5', date: new Date(now.getTime() - 4 * 86400000).toISOString(),
      mood: 'Excited', intensity: 9, tags: ['Relationships'], journal: 'Got amazing news from a close friend!',
      habits: { sleep: 7, exercise: true, water: 7 },
      sentiment: { detected_emotion: 'Excitement', sentiment_score: 0.9, supportive_message: 'What wonderful news! Sharing joy with friends makes it even more special.' }
    },
  ]
}

// ============ GLASS CARD COMPONENT ============
function GlassCard({ children, className, ...props }: { children: React.ReactNode; className?: string; [key: string]: any }) {
  return (
    <div className={cn('backdrop-blur-xl bg-white/75 border border-white/20 rounded-[0.875rem] shadow-lg', className)} {...props}>
      {children}
    </div>
  )
}

// ============ NAV ITEM ============
function NavItem({ icon: Icon, label, isActive, onClick }: { icon: any; label: string; isActive: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-3 w-full px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200',
        isActive
          ? 'bg-[hsl(217,91%,50%)] text-white shadow-md shadow-blue-500/20'
          : 'text-[hsl(210,30%,45%)] hover:bg-white/50 hover:text-[hsl(210,50%,10%)]'
      )}
    >
      <Icon className="w-5 h-5 flex-shrink-0" />
      <span className="hidden lg:inline">{label}</span>
    </button>
  )
}

// ============ MOBILE NAV ITEM ============
function MobileNavItem({ icon: Icon, label, isActive, onClick }: { icon: any; label: string; isActive: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex flex-col items-center gap-1 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-200 min-w-[60px]',
        isActive
          ? 'text-[hsl(217,91%,50%)]'
          : 'text-[hsl(210,30%,45%)]'
      )}
    >
      <Icon className={cn('w-5 h-5', isActive && 'drop-shadow-sm')} />
      <span>{label}</span>
    </button>
  )
}

// ============ LOADING SKELETON ============
function LoadingSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-6 bg-[hsl(210,25%,92%)] rounded-lg w-3/4" />
      <div className="h-4 bg-[hsl(210,25%,92%)] rounded-lg w-full" />
      <div className="h-4 bg-[hsl(210,25%,92%)] rounded-lg w-5/6" />
      <div className="grid grid-cols-2 gap-4 mt-4">
        <div className="h-24 bg-[hsl(210,25%,92%)] rounded-xl" />
        <div className="h-24 bg-[hsl(210,25%,92%)] rounded-xl" />
      </div>
    </div>
  )
}

// ============ WELCOME SCREEN ============
function WelcomeScreen({ onGetStarted }: { onGetStarted: () => void }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <GlassCard className="max-w-md w-full p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-[hsl(217,91%,50%)] to-[hsl(172,66%,45%)] flex items-center justify-center shadow-lg shadow-blue-500/20">
          <FiHeart className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-2xl font-bold text-[hsl(210,50%,10%)] mb-2" style={{ letterSpacing: '-0.01em' }}>
          Emotional Wellbeing Monitor
        </h1>
        <p className="text-[hsl(210,30%,45%)] mb-6 text-sm leading-relaxed" style={{ lineHeight: '1.55' }}>
          Track your emotional health, discover patterns in your mood, and receive personalized wellbeing recommendations — all in a safe, private space.
        </p>
        <Button
          onClick={onGetStarted}
          className="w-full py-3 bg-[hsl(217,91%,50%)] hover:bg-[hsl(217,91%,45%)] text-white rounded-xl font-medium shadow-md shadow-blue-500/20 transition-all duration-200 hover:shadow-lg hover:shadow-blue-500/30"
        >
          Get Started
          <FiChevronRight className="w-4 h-4 ml-2" />
        </Button>
        <div className="mt-6 flex items-start gap-2 text-left">
          <FiInfo className="w-4 h-4 text-[hsl(210,30%,45%)] mt-0.5 flex-shrink-0" />
          <p className="text-xs text-[hsl(210,30%,45%)]" style={{ lineHeight: '1.55' }}>
            Your data stays on your device. We use anonymous mode by default — no sign-in required. You can clear all data anytime from Settings.
          </p>
        </div>
      </GlassCard>
    </div>
  )
}

// ============ DASHBOARD SCREEN ============
function DashboardScreen({
  entries,
  sampleMode,
  activeAgentId,
  setActiveAgentId,
}: {
  entries: MoodEntry[]
  sampleMode: boolean
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [trendData, setTrendData] = useState<TrendAnalysisResponse | null>(null)
  const [trendLoading, setTrendLoading] = useState(false)
  const [exportLoading, setExportLoading] = useState(false)
  const [trendError, setTrendError] = useState('')
  const [exportMsg, setExportMsg] = useState('')
  const [period, setPeriod] = useState<'week' | 'month'>('week')

  const displayEntries = sampleMode && entries.length === 0 ? getSampleEntries() : entries
  const streak = calculateStreak(displayEntries)

  const mostCommonMood = displayEntries.length > 0
    ? (() => {
        const counts: Record<string, number> = {}
        displayEntries.forEach(e => { counts[e.mood] = (counts[e.mood] || 0) + 1 })
        return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None'
      })()
    : 'None'

  const latestMood = displayEntries.length > 0 ? displayEntries[0] : null

  // Chart data
  const lineChartData = (() => {
    const filtered = period === 'week'
      ? displayEntries.filter(e => new Date(e.date).getTime() > Date.now() - 7 * 86400000)
      : displayEntries.filter(e => new Date(e.date).getTime() > Date.now() - 30 * 86400000)
    return [...filtered].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map(e => ({ date: formatDate(e.date), intensity: e.intensity, mood: e.mood }))
  })()

  const pieChartData = (() => {
    const counts: Record<string, number> = {}
    displayEntries.forEach(e => { counts[e.mood] = (counts[e.mood] || 0) + 1 })
    return Object.entries(counts).map(([mood, count]) => ({ name: mood, value: count }))
  })()

  const handleGenerateInsights = async () => {
    if (displayEntries.length === 0) return
    setTrendLoading(true)
    setTrendError('')
    setActiveAgentId(TREND_ANALYSIS_AGENT_ID)
    try {
      const message = JSON.stringify({
        action: 'analyze_trends',
        mood_history: displayEntries.map(e => ({
          date: e.date, mood: e.mood, intensity: e.intensity, tags: e.tags,
          journal: e.journal, habits: e.habits,
          sentiment: e.sentiment
        })),
        period: period
      })
      const result = await callAIAgent(message, TREND_ANALYSIS_AGENT_ID)
      if (result.success) {
        const parsed = parseLLMJson(result.response?.result || result.response)
        setTrendData(parsed as TrendAnalysisResponse)
      } else {
        setTrendError(result.error || 'Failed to generate insights')
      }
    } catch (err: any) {
      setTrendError(err?.message || 'Error generating insights')
    }
    setTrendLoading(false)
    setActiveAgentId(null)
  }

  const handleExport = async () => {
    if (displayEntries.length === 0) return
    setExportLoading(true)
    setExportMsg('')
    setActiveAgentId(TREND_ANALYSIS_AGENT_ID)
    try {
      const message = JSON.stringify({
        action: 'export_report',
        mood_history: displayEntries.map(e => ({
          date: e.date, mood: e.mood, intensity: e.intensity, tags: e.tags,
          journal: e.journal, habits: e.habits,
          sentiment: e.sentiment
        })),
        period: 'all',
        format: 'pdf'
      })
      const result = await callAIAgent(message, TREND_ANALYSIS_AGENT_ID)
      if (result.success) {
        if (result.module_outputs?.artifact_files) {
          const files = result.module_outputs.artifact_files
          if (Array.isArray(files) && files.length > 0) {
            const pdfFile = files[0]
            if (pdfFile?.file_url) {
              window.open(pdfFile.file_url, '_blank')
              setExportMsg('Report opened in new tab')
            } else {
              setExportMsg('Report generated but no download link available')
            }
          } else {
            setExportMsg('Report generated successfully')
          }
        } else {
          const parsed = parseLLMJson(result.response?.result || result.response)
          if (parsed?.trend_summary) {
            setTrendData(parsed as TrendAnalysisResponse)
            setExportMsg('Report data loaded below')
          } else {
            setExportMsg('Report generated successfully')
          }
        }
      } else {
        setExportMsg(result.error || 'Failed to export report')
      }
    } catch (err: any) {
      setExportMsg(err?.message || 'Error exporting report')
    }
    setExportLoading(false)
    setActiveAgentId(null)
  }

  const commonEmotions = Array.isArray(trendData?.most_common_emotions) ? trendData.most_common_emotions : []
  const stressTriggers = Array.isArray(trendData?.stress_triggers) ? trendData.stress_triggers : []
  const emotionalPatterns = Array.isArray(trendData?.emotional_patterns) ? trendData.emotional_patterns : []
  const habitCorrelations = Array.isArray(trendData?.habit_correlations) ? trendData.habit_correlations : []
  const actionableInsights = Array.isArray(trendData?.actionable_insights) ? trendData.actionable_insights : []

  return (
    <ScrollArea className="h-full">
      <div className="p-4 md:p-6 space-y-6 pb-24 md:pb-6">
        {/* Top Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <GlassCard className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-400 to-red-400 flex items-center justify-center">
              <HiOutlineFire className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-xs text-[hsl(210,30%,45%)] font-medium">Streak</p>
              <p className="text-xl font-bold text-[hsl(210,50%,10%)]">{streak} day{streak !== 1 ? 's' : ''}</p>
            </div>
          </GlassCard>

          <GlassCard className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[hsl(217,91%,50%)] to-[hsl(172,66%,45%)] flex items-center justify-center">
              <FiSmile className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-xs text-[hsl(210,30%,45%)] font-medium">Most Common</p>
              <p className="text-xl font-bold text-[hsl(210,50%,10%)]">{mostCommonMood}</p>
            </div>
          </GlassCard>

          <GlassCard className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[hsl(142,71%,45%)] to-[hsl(172,66%,45%)] flex items-center justify-center">
              <FiBarChart2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-xs text-[hsl(210,30%,45%)] font-medium">Latest Mood</p>
              <p className="text-xl font-bold text-[hsl(210,50%,10%)]">{latestMood?.mood ?? 'No data'}</p>
            </div>
          </GlassCard>
        </div>

        {/* Charts */}
        {displayEntries.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Line Chart */}
            <GlassCard className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-[hsl(210,50%,10%)] text-sm">Mood Intensity Trend</h3>
                <div className="flex gap-1 bg-[hsl(210,25%,92%)] rounded-lg p-0.5">
                  <button
                    onClick={() => setPeriod('week')}
                    className={cn('px-3 py-1 rounded-md text-xs font-medium transition-all', period === 'week' ? 'bg-white text-[hsl(217,91%,50%)] shadow-sm' : 'text-[hsl(210,30%,45%)]')}
                  >
                    Week
                  </button>
                  <button
                    onClick={() => setPeriod('month')}
                    className={cn('px-3 py-1 rounded-md text-xs font-medium transition-all', period === 'month' ? 'bg-white text-[hsl(217,91%,50%)] shadow-sm' : 'text-[hsl(210,30%,45%)]')}
                  >
                    Month
                  </button>
                </div>
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={lineChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(210,30%,90%)" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'hsl(210,30%,45%)' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: 'hsl(210,30%,45%)' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ background: 'rgba(255,255,255,0.9)', border: '1px solid hsl(210,30%,90%)', borderRadius: '0.5rem', fontSize: '12px' }}
                    />
                    <Line type="monotone" dataKey="intensity" stroke="hsl(217,91%,50%)" strokeWidth={2.5} dot={{ r: 4, fill: 'hsl(217,91%,50%)' }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>

            {/* Pie Chart */}
            <GlassCard className="p-5">
              <h3 className="font-semibold text-[hsl(210,50%,10%)] text-sm mb-4">Emotion Distribution</h3>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieChartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={75}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {pieChartData.map((_, idx) => (
                        <Cell key={`cell-${idx}`} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: 'rgba(255,255,255,0.9)', border: '1px solid hsl(210,30%,90%)', borderRadius: '0.5rem', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>
          </div>
        ) : (
          <GlassCard className="p-8 text-center">
            <FiEdit3 className="w-10 h-10 mx-auto text-[hsl(210,30%,45%)] mb-3" />
            <h3 className="font-semibold text-[hsl(210,50%,10%)] mb-1">No check-ins yet</h3>
            <p className="text-sm text-[hsl(210,30%,45%)]">Start your first daily check-in to see mood trends and charts here.</p>
          </GlassCard>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={handleGenerateInsights}
            disabled={trendLoading || displayEntries.length === 0}
            className="bg-[hsl(217,91%,50%)] hover:bg-[hsl(217,91%,45%)] text-white rounded-xl shadow-md shadow-blue-500/20"
          >
            {trendLoading ? (
              <><FiActivity className="w-4 h-4 mr-2 animate-spin" /> Analyzing...</>
            ) : (
              <><HiOutlineSparkles className="w-4 h-4 mr-2" /> Generate Insights</>
            )}
          </Button>
          <Button
            onClick={handleExport}
            disabled={exportLoading || displayEntries.length === 0}
            variant="outline"
            className="rounded-xl border-[hsl(210,30%,90%)] text-[hsl(210,50%,10%)]"
          >
            {exportLoading ? (
              <><FiActivity className="w-4 h-4 mr-2 animate-spin" /> Exporting...</>
            ) : (
              <><FiDownload className="w-4 h-4 mr-2" /> Export Report</>
            )}
          </Button>
        </div>

        {exportMsg && (
          <div className="px-4 py-2 rounded-xl bg-[hsl(172,66%,45%)]/10 border border-[hsl(172,66%,45%)]/20 text-sm text-[hsl(210,50%,10%)]">
            <FiInfo className="w-4 h-4 inline mr-2 text-[hsl(172,66%,45%)]" />
            {exportMsg}
          </div>
        )}

        {trendError && (
          <div className="px-4 py-2 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            <FiAlertTriangle className="w-4 h-4 inline mr-2" />
            {trendError}
          </div>
        )}

        {/* Trend Analysis Results */}
        {trendLoading && <LoadingSkeleton />}
        {trendData && !trendLoading && (
          <div className="space-y-4">
            {trendData.report_title && (
              <div className="flex items-center gap-2">
                <HiOutlineSparkles className="w-5 h-5 text-[hsl(217,91%,50%)]" />
                <h3 className="font-bold text-[hsl(210,50%,10%)]">{trendData.report_title}</h3>
                {trendData.report_period && (
                  <Badge variant="secondary" className="bg-[hsl(210,25%,92%)] text-[hsl(210,30%,45%)] text-xs">{trendData.report_period}</Badge>
                )}
              </div>
            )}

            {trendData.trend_summary && (
              <GlassCard className="p-5">
                <h4 className="font-semibold text-sm text-[hsl(210,50%,10%)] mb-2">Trend Summary</h4>
                {renderMarkdown(trendData.trend_summary)}
              </GlassCard>
            )}

            {commonEmotions.length > 0 && (
              <GlassCard className="p-5">
                <h4 className="font-semibold text-sm text-[hsl(210,50%,10%)] mb-3">Common Emotions</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {commonEmotions.map((em, i) => (
                    <div key={i} className="bg-white/50 rounded-xl p-3 text-center">
                      <p className="font-semibold text-sm text-[hsl(210,50%,10%)]">{em?.emotion ?? 'Unknown'}</p>
                      <p className="text-xs text-[hsl(210,30%,45%)] mt-1">Count: {em?.count ?? 0}</p>
                      <p className="text-xs text-[hsl(210,30%,45%)]">Avg: {em?.avg_intensity?.toFixed?.(1) ?? 'N/A'}</p>
                    </div>
                  ))}
                </div>
              </GlassCard>
            )}

            {stressTriggers.length > 0 && (
              <GlassCard className="p-5">
                <h4 className="font-semibold text-sm text-[hsl(210,50%,10%)] mb-2">Stress Triggers</h4>
                <div className="flex flex-wrap gap-2">
                  {stressTriggers.map((t, i) => (
                    <Badge key={i} variant="outline" className="text-xs border-orange-300 text-orange-700 bg-orange-50">{String(t)}</Badge>
                  ))}
                </div>
              </GlassCard>
            )}

            {emotionalPatterns.length > 0 && (
              <GlassCard className="p-5">
                <h4 className="font-semibold text-sm text-[hsl(210,50%,10%)] mb-2">Emotional Patterns</h4>
                <ul className="space-y-1.5">
                  {emotionalPatterns.map((p, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-[hsl(210,30%,45%)]">
                      <FiChevronRight className="w-3.5 h-3.5 mt-0.5 text-[hsl(217,91%,50%)] flex-shrink-0" />
                      {String(p)}
                    </li>
                  ))}
                </ul>
              </GlassCard>
            )}

            {trendData.mood_predictions && (
              <GlassCard className="p-5">
                <h4 className="font-semibold text-sm text-[hsl(210,50%,10%)] mb-2">Mood Predictions</h4>
                {renderMarkdown(trendData.mood_predictions)}
              </GlassCard>
            )}

            {habitCorrelations.length > 0 && (
              <GlassCard className="p-5">
                <h4 className="font-semibold text-sm text-[hsl(210,50%,10%)] mb-3">Habit Correlations</h4>
                <div className="space-y-2">
                  {habitCorrelations.map((hc, i) => (
                    <div key={i} className="flex items-center gap-3 bg-white/50 rounded-lg p-3">
                      <Badge className="bg-[hsl(172,66%,45%)] text-white text-xs">{hc?.habit ?? 'Unknown'}</Badge>
                      <span className="text-sm text-[hsl(210,30%,45%)]">{hc?.correlation ?? ''}</span>
                    </div>
                  ))}
                </div>
              </GlassCard>
            )}

            {actionableInsights.length > 0 && (
              <GlassCard className="p-5">
                <h4 className="font-semibold text-sm text-[hsl(210,50%,10%)] mb-2">Actionable Insights</h4>
                <ul className="space-y-2">
                  {actionableInsights.map((ins, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-[hsl(210,30%,45%)]">
                      <HiOutlineLightBulb className="w-4 h-4 mt-0.5 text-[hsl(45,93%,47%)] flex-shrink-0" />
                      {String(ins)}
                    </li>
                  ))}
                </ul>
              </GlassCard>
            )}
          </div>
        )}
      </div>
    </ScrollArea>
  )
}

// ============ CHECK-IN SCREEN ============
function CheckInScreen({
  entries,
  setEntries,
  activeAgentId,
  setActiveAgentId,
}: {
  entries: MoodEntry[]
  setEntries: (e: MoodEntry[]) => void
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [selectedMood, setSelectedMood] = useState('')
  const [intensity, setIntensity] = useState([5])
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [journal, setJournal] = useState('')
  const [sleepHours, setSleepHours] = useState(7)
  const [didExercise, setDidExercise] = useState(false)
  const [waterGlasses, setWaterGlasses] = useState(4)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<EmotionalInsightResponse | null>(null)
  const [saveError, setSaveError] = useState('')
  const [crisisModal, setCrisisModal] = useState(false)
  const [crisisMessage, setCrisisMessage] = useState('')
  const [nowStr, setNowStr] = useState('')

  useEffect(() => {
    setNowStr(new Date().toLocaleString())
  }, [])

  const toggleTag = (tag: string) => {
    setSelectedTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag])
  }

  const handleSave = async () => {
    if (!selectedMood) {
      setSaveError('Please select a mood first')
      return
    }
    setSaving(true)
    setSaveError('')
    setFeedback(null)
    setActiveAgentId(EMOTIONAL_INSIGHT_AGENT_ID)

    try {
      const message = JSON.stringify({
        mood: selectedMood,
        intensity: intensity[0],
        tags: selectedTags,
        journal: journal,
        habits: { sleep: sleepHours, exercise: didExercise, water: waterGlasses },
        timestamp: new Date().toISOString()
      })

      const result = await callAIAgent(message, EMOTIONAL_INSIGHT_AGENT_ID)
      let sentimentData: EmotionalInsightResponse = {}

      if (result.success) {
        const parsed = parseLLMJson(result.response?.result || result.response)
        sentimentData = (parsed || {}) as EmotionalInsightResponse
        setFeedback(sentimentData)

        if (sentimentData.crisis_detected) {
          setCrisisMessage(sentimentData.crisis_message || 'If you are in crisis, please reach out to a professional or call a helpline.')
          setCrisisModal(true)
        }
      }

      const newEntry: MoodEntry = {
        id: generateId(),
        date: new Date().toISOString(),
        mood: selectedMood,
        intensity: intensity[0],
        tags: selectedTags,
        journal: journal,
        habits: { sleep: sleepHours, exercise: didExercise, water: waterGlasses },
        sentiment: {
          detected_emotion: sentimentData?.detected_emotion || selectedMood,
          sentiment_score: sentimentData?.sentiment_score ?? 0,
          supportive_message: sentimentData?.supportive_message || '',
          stress_triggers: Array.isArray(sentimentData?.stress_triggers) ? sentimentData.stress_triggers : [],
          intensity_alignment: sentimentData?.intensity_alignment,
          wellbeing_tip: sentimentData?.wellbeing_tip,
          crisis_detected: sentimentData?.crisis_detected,
          crisis_message: sentimentData?.crisis_message,
        }
      }

      const updated = [newEntry, ...entries]
      setEntries(updated)
      saveEntries(updated)

      // Reset form
      setSelectedMood('')
      setIntensity([5])
      setSelectedTags([])
      setJournal('')
      setSleepHours(7)
      setDidExercise(false)
      setWaterGlasses(4)
    } catch (err: any) {
      setSaveError(err?.message || 'Error saving check-in')
    }

    setSaving(false)
    setActiveAgentId(null)
  }

  const sentimentColor = (score: number) => {
    if (score > 0.3) return 'text-[hsl(142,71%,45%)]'
    if (score < -0.3) return 'text-[hsl(0,84%,60%)]'
    return 'text-[hsl(45,93%,47%)]'
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-4 md:p-6 space-y-6 pb-24 md:pb-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[hsl(210,50%,10%)]">Daily Check-In</h2>
          {nowStr && (
            <span className="text-xs text-[hsl(210,30%,45%)] flex items-center gap-1">
              <FiClock className="w-3 h-3" /> {nowStr}
            </span>
          )}
        </div>

        {/* Mood Grid */}
        <GlassCard className="p-5">
          <h3 className="font-semibold text-sm text-[hsl(210,50%,10%)] mb-3">How are you feeling?</h3>
          <div className="grid grid-cols-4 gap-2">
            {MOODS.map(({ name, icon: Icon, color }) => (
              <button
                key={name}
                onClick={() => setSelectedMood(name)}
                className={cn(
                  'flex flex-col items-center gap-1.5 p-3 rounded-xl transition-all duration-200 text-xs font-medium',
                  selectedMood === name
                    ? `bg-gradient-to-br ${color} text-white shadow-md scale-105`
                    : 'bg-white/50 text-[hsl(210,30%,45%)] hover:bg-white/80 hover:scale-102'
                )}
              >
                <Icon className="w-5 h-5" />
                <span>{name}</span>
              </button>
            ))}
          </div>
        </GlassCard>

        {/* Intensity Slider */}
        <GlassCard className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm text-[hsl(210,50%,10%)]">Intensity</h3>
            <span className="text-lg font-bold text-[hsl(217,91%,50%)]">{intensity[0]}/10</span>
          </div>
          <Slider
            value={intensity}
            onValueChange={setIntensity}
            max={10}
            min={1}
            step={1}
            className="w-full"
          />
          <div className="flex justify-between mt-1.5">
            <span className="text-xs text-[hsl(210,30%,45%)]">Mild</span>
            <span className="text-xs text-[hsl(210,30%,45%)]">Intense</span>
          </div>
        </GlassCard>

        {/* Tags */}
        <GlassCard className="p-5">
          <h3 className="font-semibold text-sm text-[hsl(210,50%,10%)] mb-3">What is this related to?</h3>
          <div className="flex flex-wrap gap-2">
            {TAGS.map(tag => (
              <button
                key={tag}
                onClick={() => toggleTag(tag)}
                className={cn(
                  'px-4 py-1.5 rounded-full text-xs font-medium transition-all duration-200',
                  selectedTags.includes(tag)
                    ? 'bg-[hsl(217,91%,50%)] text-white shadow-sm'
                    : 'bg-white/60 text-[hsl(210,30%,45%)] border border-[hsl(210,30%,90%)] hover:border-[hsl(217,91%,50%)]/30'
                )}
              >
                {tag}
              </button>
            ))}
          </div>
        </GlassCard>

        {/* Journal */}
        <GlassCard className="p-5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold text-sm text-[hsl(210,50%,10%)]">Journal (Optional)</h3>
            <span className="text-xs text-[hsl(210,30%,45%)]">{journal.length}/2000</span>
          </div>
          <Textarea
            placeholder="What's on your mind?"
            value={journal}
            onChange={(e) => setJournal(e.target.value.slice(0, 2000))}
            rows={4}
            className="bg-white/50 border-[hsl(210,30%,90%)] rounded-xl resize-none text-sm"
          />
        </GlassCard>

        {/* Habits */}
        <GlassCard className="p-5">
          <h3 className="font-semibold text-sm text-[hsl(210,50%,10%)] mb-4">Daily Habits</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Sleep */}
            <div className="space-y-2">
              <Label className="text-xs text-[hsl(210,30%,45%)] flex items-center gap-1.5">
                <FiSun className="w-3.5 h-3.5" /> Sleep (hours)
              </Label>
              <Input
                type="number"
                min={0}
                max={24}
                value={sleepHours}
                onChange={(e) => setSleepHours(Number(e.target.value) || 0)}
                className="bg-white/50 border-[hsl(210,30%,90%)] rounded-lg text-sm h-9"
              />
            </div>
            {/* Exercise */}
            <div className="space-y-2">
              <Label className="text-xs text-[hsl(210,30%,45%)] flex items-center gap-1.5">
                <FiActivity className="w-3.5 h-3.5" /> Exercise
              </Label>
              <div className="flex items-center gap-3 h-9">
                <Switch checked={didExercise} onCheckedChange={setDidExercise} />
                <span className="text-sm text-[hsl(210,50%,10%)]">{didExercise ? 'Yes' : 'No'}</span>
              </div>
            </div>
            {/* Water */}
            <div className="space-y-2">
              <Label className="text-xs text-[hsl(210,30%,45%)] flex items-center gap-1.5">
                <FiDroplet className="w-3.5 h-3.5" /> Water (glasses)
              </Label>
              <div className="flex items-center gap-2 h-9">
                <Button variant="outline" size="sm" onClick={() => setWaterGlasses(Math.max(0, waterGlasses - 1))} className="h-8 w-8 p-0 rounded-lg border-[hsl(210,30%,90%)]">-</Button>
                <span className="text-sm font-semibold text-[hsl(210,50%,10%)] w-6 text-center">{waterGlasses}</span>
                <Button variant="outline" size="sm" onClick={() => setWaterGlasses(Math.min(20, waterGlasses + 1))} className="h-8 w-8 p-0 rounded-lg border-[hsl(210,30%,90%)]">+</Button>
              </div>
            </div>
          </div>
        </GlassCard>

        {saveError && (
          <div className="px-4 py-2 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            <FiAlertTriangle className="w-4 h-4 inline mr-2" />
            {saveError}
          </div>
        )}

        {/* Save Button */}
        <Button
          onClick={handleSave}
          disabled={saving || !selectedMood}
          className="w-full py-3 bg-[hsl(217,91%,50%)] hover:bg-[hsl(217,91%,45%)] text-white rounded-xl font-medium shadow-md shadow-blue-500/20 transition-all duration-200"
        >
          {saving ? (
            <><FiActivity className="w-4 h-4 mr-2 animate-spin" /> Analyzing & Saving...</>
          ) : (
            <><FiCheck className="w-4 h-4 mr-2" /> Save Check-In</>
          )}
        </Button>

        {/* Feedback Card */}
        {feedback && (
          <GlassCard className="p-5 border-l-4 border-l-[hsl(217,91%,50%)]">
            <div className="flex items-center gap-2 mb-3">
              <HiOutlineSparkles className="w-5 h-5 text-[hsl(217,91%,50%)]" />
              <h3 className="font-semibold text-sm text-[hsl(210,50%,10%)]">AI Insight</h3>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {feedback.detected_emotion && (
                  <Badge className="bg-[hsl(217,91%,50%)] text-white text-xs">{feedback.detected_emotion}</Badge>
                )}
                {feedback.sentiment_score != null && (
                  <span className={cn('text-sm font-semibold', sentimentColor(feedback.sentiment_score))}>
                    Score: {feedback.sentiment_score.toFixed(2)}
                  </span>
                )}
                {feedback.intensity_alignment && (
                  <Badge variant="outline" className="text-xs border-[hsl(210,30%,90%)] text-[hsl(210,30%,45%)]">{feedback.intensity_alignment}</Badge>
                )}
              </div>

              {feedback.supportive_message && (
                <div className="text-sm text-[hsl(210,30%,45%)]" style={{ lineHeight: '1.55' }}>
                  {renderMarkdown(feedback.supportive_message)}
                </div>
              )}

              {Array.isArray(feedback.stress_triggers) && feedback.stress_triggers.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-[hsl(210,50%,10%)] mb-1.5">Stress Triggers:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {feedback.stress_triggers.map((t, i) => (
                      <Badge key={i} variant="outline" className="text-xs border-orange-300 text-orange-700 bg-orange-50">{String(t)}</Badge>
                    ))}
                  </div>
                </div>
              )}

              {feedback.wellbeing_tip && (
                <div className="bg-[hsl(172,66%,45%)]/10 rounded-lg p-3 border border-[hsl(172,66%,45%)]/20">
                  <p className="text-xs font-medium text-[hsl(172,66%,45%)] mb-1 flex items-center gap-1">
                    <HiOutlineLightBulb className="w-3.5 h-3.5" /> Wellbeing Tip
                  </p>
                  <p className="text-sm text-[hsl(210,50%,10%)]">{feedback.wellbeing_tip}</p>
                </div>
              )}
            </div>
          </GlassCard>
        )}

        {/* Crisis Modal */}
        <Dialog open={crisisModal} onOpenChange={setCrisisModal}>
          <DialogContent className="backdrop-blur-xl bg-white/95 border border-white/20 rounded-2xl max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-[hsl(0,84%,60%)]">
                <FiHeart className="w-5 h-5" />
                We Care About You
              </DialogTitle>
              <DialogDescription className="text-[hsl(210,30%,45%)]">
                We noticed some concerning signals in your check-in. You are not alone.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {crisisMessage && (
                <div className="text-sm text-[hsl(210,50%,10%)]" style={{ lineHeight: '1.55' }}>
                  {renderMarkdown(crisisMessage)}
                </div>
              )}
              <div className="bg-red-50 rounded-xl p-4 space-y-2">
                <p className="text-sm font-semibold text-red-800 flex items-center gap-2">
                  <FiPhone className="w-4 h-4" /> Crisis Helplines
                </p>
                <p className="text-xs text-red-700">National Suicide Prevention Lifeline: 988</p>
                <p className="text-xs text-red-700">Crisis Text Line: Text HOME to 741741</p>
                <p className="text-xs text-red-700">International Association for Suicide Prevention: https://www.iasp.info/resources/Crisis_Centres/</p>
              </div>
              <p className="text-sm text-[hsl(210,30%,45%)]">
                Please consider reaching out to a trusted person — a friend, family member, or counselor.
              </p>
            </div>
            <DialogFooter>
              <Button onClick={() => setCrisisModal(false)} className="bg-[hsl(217,91%,50%)] hover:bg-[hsl(217,91%,45%)] text-white rounded-xl">
                I Understand
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ScrollArea>
  )
}

// ============ RECOMMENDATIONS SCREEN ============
function RecommendationsScreen({
  entries,
  sampleMode,
  activeAgentId,
  setActiveAgentId,
}: {
  entries: MoodEntry[]
  sampleMode: boolean
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [recs, setRecs] = useState<WellbeingRecommendationResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const displayEntries = sampleMode && entries.length === 0 ? getSampleEntries() : entries
  const latest = displayEntries.length > 0 ? displayEntries[0] : null

  const handleGetRecs = async () => {
    setLoading(true)
    setError('')
    setRecs(null)
    setActiveAgentId(WELLBEING_RECOMMENDATION_AGENT_ID)

    try {
      const recentEntries = displayEntries.slice(0, 7).map(e => ({
        date: e.date, mood: e.mood, intensity: e.intensity, tags: e.tags
      }))

      const message = JSON.stringify({
        current_mood: latest?.mood || 'Neutral',
        current_intensity: latest?.intensity ?? 5,
        recent_moods: recentEntries,
        tags: latest?.tags || []
      })

      const result = await callAIAgent(message, WELLBEING_RECOMMENDATION_AGENT_ID)
      if (result.success) {
        const parsed = parseLLMJson(result.response?.result || result.response)
        setRecs(parsed as WellbeingRecommendationResponse)
      } else {
        setError(result.error || 'Failed to get recommendations')
      }
    } catch (err: any) {
      setError(err?.message || 'Error fetching recommendations')
    }
    setLoading(false)
    setActiveAgentId(null)
  }

  const breathingSteps = Array.isArray(recs?.breathing_exercise?.steps) ? recs.breathing_exercise.steps : []

  return (
    <ScrollArea className="h-full">
      <div className="p-4 md:p-6 space-y-6 pb-24 md:pb-6">
        <h2 className="text-lg font-bold text-[hsl(210,50%,10%)]">Wellbeing Recommendations</h2>

        {/* Current Mood Context */}
        {latest ? (
          <GlassCard className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[hsl(217,91%,50%)] to-[hsl(172,66%,45%)] flex items-center justify-center">
              <FiSmile className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-xs text-[hsl(210,30%,45%)] font-medium">Current Mood</p>
              <p className="text-sm font-semibold text-[hsl(210,50%,10%)]">{latest.mood} (Intensity: {latest.intensity}/10)</p>
            </div>
          </GlassCard>
        ) : (
          <GlassCard className="p-4 text-center">
            <p className="text-sm text-[hsl(210,30%,45%)]">Complete a check-in first to get personalized recommendations.</p>
          </GlassCard>
        )}

        <Button
          onClick={handleGetRecs}
          disabled={loading}
          className="w-full py-3 bg-[hsl(172,66%,45%)] hover:bg-[hsl(172,66%,40%)] text-white rounded-xl font-medium shadow-md shadow-teal-500/20 transition-all duration-200"
        >
          {loading ? (
            <><FiActivity className="w-4 h-4 mr-2 animate-spin" /> Getting Recommendations...</>
          ) : (
            <><HiOutlineSparkles className="w-4 h-4 mr-2" /> Get Recommendations</>
          )}
        </Button>

        {error && (
          <div className="px-4 py-2 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            <FiAlertTriangle className="w-4 h-4 inline mr-2" />
            {error}
          </div>
        )}

        {loading && <LoadingSkeleton />}

        {recs && !loading && (
          <div className="space-y-4">
            {/* Overall Message */}
            {recs.overall_message && (
              <GlassCard className="p-5 border-l-4 border-l-[hsl(172,66%,45%)]">
                <div className="text-sm text-[hsl(210,50%,10%)]" style={{ lineHeight: '1.55' }}>
                  {renderMarkdown(recs.overall_message)}
                </div>
              </GlassCard>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Breathing Exercise */}
              {recs.breathing_exercise && (
                <GlassCard className="p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-400 to-cyan-400 flex items-center justify-center">
                      <FiWind className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm text-[hsl(210,50%,10%)]">{recs.breathing_exercise?.name || 'Breathing Exercise'}</h4>
                    </div>
                  </div>
                  {recs.breathing_exercise?.description && (
                    <p className="text-xs text-[hsl(210,30%,45%)] mb-3">{recs.breathing_exercise.description}</p>
                  )}
                  {breathingSteps.length > 0 && (
                    <ol className="space-y-1.5">
                      {breathingSteps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-[hsl(210,50%,10%)]">
                          <span className="w-5 h-5 rounded-full bg-[hsl(217,91%,50%)]/10 text-[hsl(217,91%,50%)] text-xs font-semibold flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
                          {String(step)}
                        </li>
                      ))}
                    </ol>
                  )}
                </GlassCard>
              )}

              {/* Mindfulness Tip */}
              {recs.mindfulness_tip && (
                <GlassCard className="p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-400 to-violet-400 flex items-center justify-center">
                      <FiStar className="w-4 h-4 text-white" />
                    </div>
                    <h4 className="font-semibold text-sm text-[hsl(210,50%,10%)]">{recs.mindfulness_tip?.title || 'Mindfulness Tip'}</h4>
                  </div>
                  {recs.mindfulness_tip?.content && (
                    <div className="text-sm text-[hsl(210,30%,45%)]" style={{ lineHeight: '1.55' }}>
                      {renderMarkdown(recs.mindfulness_tip.content)}
                    </div>
                  )}
                </GlassCard>
              )}

              {/* Affirmation */}
              {recs.affirmation && (
                <GlassCard className="p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-yellow-400 to-amber-400 flex items-center justify-center">
                      <FiSun className="w-4 h-4 text-white" />
                    </div>
                    <h4 className="font-semibold text-sm text-[hsl(210,50%,10%)]">Affirmation</h4>
                  </div>
                  <p className="text-sm text-[hsl(210,50%,10%)] italic font-medium" style={{ lineHeight: '1.55' }}>
                    &ldquo;{recs.affirmation}&rdquo;
                  </p>
                </GlassCard>
              )}

              {/* Music Suggestion */}
              {recs.music_suggestion && (
                <GlassCard className="p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-pink-400 to-rose-400 flex items-center justify-center">
                      <FiMusic className="w-4 h-4 text-white" />
                    </div>
                    <h4 className="font-semibold text-sm text-[hsl(210,50%,10%)]">Music Suggestion</h4>
                  </div>
                  <div className="space-y-1.5">
                    {recs.music_suggestion?.song && (
                      <p className="text-sm font-semibold text-[hsl(210,50%,10%)]">{recs.music_suggestion.song}</p>
                    )}
                    {recs.music_suggestion?.artist && (
                      <p className="text-xs text-[hsl(210,30%,45%)]">by {recs.music_suggestion.artist}</p>
                    )}
                    {recs.music_suggestion?.genre && (
                      <Badge variant="outline" className="text-xs border-[hsl(210,30%,90%)] text-[hsl(210,30%,45%)]">{recs.music_suggestion.genre}</Badge>
                    )}
                    {recs.music_suggestion?.reason && (
                      <p className="text-xs text-[hsl(210,30%,45%)] mt-2">{recs.music_suggestion.reason}</p>
                    )}
                  </div>
                </GlassCard>
              )}

              {/* Activity Suggestion */}
              {recs.activity_suggestion && (
                <GlassCard className="p-5 md:col-span-2">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-400 to-emerald-400 flex items-center justify-center">
                      <FiActivity className="w-4 h-4 text-white" />
                    </div>
                    <h4 className="font-semibold text-sm text-[hsl(210,50%,10%)]">Activity Suggestion</h4>
                  </div>
                  <div className="text-sm text-[hsl(210,30%,45%)]" style={{ lineHeight: '1.55' }}>
                    {renderMarkdown(recs.activity_suggestion)}
                  </div>
                </GlassCard>
              )}
            </div>
          </div>
        )}
      </div>
    </ScrollArea>
  )
}

// ============ SETTINGS SCREEN ============
function SettingsScreen({ entries, setEntries }: { entries: MoodEntry[]; setEntries: (e: MoodEntry[]) => void }) {
  const [settings, setSettingsState] = useState(() => getSettings())
  const [clearConfirm, setClearConfirm] = useState(false)
  const [cleared, setCleared] = useState(false)

  const updateSetting = (key: string, value: any) => {
    const updated = { ...settings, [key]: value }
    setSettingsState(updated)
    saveSettings(updated)
  }

  const handleClearData = () => {
    localStorage.removeItem(STORAGE_KEY)
    setEntries([])
    setClearConfirm(false)
    setCleared(true)
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-4 md:p-6 space-y-6 pb-24 md:pb-6 max-w-lg">
        <h2 className="text-lg font-bold text-[hsl(210,50%,10%)]">Settings</h2>

        {/* Profile */}
        <GlassCard className="p-5">
          <h3 className="font-semibold text-sm text-[hsl(210,50%,10%)] mb-4">Profile</h3>
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-[hsl(210,30%,45%)]">Display Name</Label>
              <Input
                placeholder="Anonymous"
                value={settings.displayName || ''}
                onChange={(e) => updateSetting('displayName', e.target.value)}
                className="bg-white/50 border-[hsl(210,30%,90%)] rounded-lg text-sm h-9 mt-1"
              />
            </div>
            <div className="flex items-center gap-2">
              <Badge className="bg-[hsl(172,66%,45%)] text-white text-xs">Anonymous Mode</Badge>
              <span className="text-xs text-[hsl(210,30%,45%)]">Your data stays local</span>
            </div>
          </div>
        </GlassCard>

        {/* Privacy */}
        <GlassCard className="p-5">
          <h3 className="font-semibold text-sm text-[hsl(210,50%,10%)] mb-4">Privacy</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-[hsl(210,50%,10%)]">Local Storage</p>
                <p className="text-xs text-[hsl(210,30%,45%)]">Save mood data on this device</p>
              </div>
              <Switch
                checked={settings.localStorageEnabled ?? true}
                onCheckedChange={(v) => updateSetting('localStorageEnabled', v)}
              />
            </div>
            <Separator className="bg-[hsl(210,30%,90%)]" />
            <div className="space-y-2">
              <Button
                variant="outline"
                onClick={() => setClearConfirm(true)}
                className="text-[hsl(0,84%,60%)] border-red-200 hover:bg-red-50 rounded-xl text-sm"
              >
                <FiTrash2 className="w-4 h-4 mr-2" />
                Clear All Data
              </Button>
              {cleared && (
                <p className="text-xs text-[hsl(142,71%,45%)]">All data cleared successfully.</p>
              )}
            </div>
          </div>
        </GlassCard>

        {/* Reminders */}
        <GlassCard className="p-5">
          <h3 className="font-semibold text-sm text-[hsl(210,50%,10%)] mb-4">Reminders</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-[hsl(210,50%,10%)]">Daily Reminder</p>
                <p className="text-xs text-[hsl(210,30%,45%)]">Get a notification to check in</p>
              </div>
              <Switch
                checked={settings.remindersEnabled ?? false}
                onCheckedChange={(v) => updateSetting('remindersEnabled', v)}
              />
            </div>
            {settings.remindersEnabled && (
              <div>
                <Label className="text-xs text-[hsl(210,30%,45%)]">Reminder Time</Label>
                <Input
                  type="time"
                  value={settings.reminderTime || '09:00'}
                  onChange={(e) => updateSetting('reminderTime', e.target.value)}
                  className="bg-white/50 border-[hsl(210,30%,90%)] rounded-lg text-sm h-9 mt-1 w-32"
                />
              </div>
            )}
          </div>
        </GlassCard>

        {/* Sign Out */}
        <Button
          variant="outline"
          onClick={() => {
            localStorage.removeItem(SETTINGS_KEY)
            localStorage.removeItem('wellbeing_started')
            window.location.reload()
          }}
          className="w-full rounded-xl border-[hsl(210,30%,90%)] text-[hsl(210,30%,45%)]"
        >
          Sign Out (Reset App)
        </Button>

        {/* Clear Confirmation */}
        <Dialog open={clearConfirm} onOpenChange={setClearConfirm}>
          <DialogContent className="backdrop-blur-xl bg-white/95 border border-white/20 rounded-2xl max-w-sm">
            <DialogHeader>
              <DialogTitle className="text-[hsl(210,50%,10%)]">Clear All Data?</DialogTitle>
              <DialogDescription className="text-[hsl(210,30%,45%)]">
                This will permanently delete all your mood entries from this device. This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setClearConfirm(false)} className="rounded-xl">Cancel</Button>
              <Button onClick={handleClearData} className="bg-[hsl(0,84%,60%)] hover:bg-[hsl(0,84%,55%)] text-white rounded-xl">
                <FiTrash2 className="w-4 h-4 mr-2" /> Delete All
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ScrollArea>
  )
}

// ============ AGENT STATUS ============
function AgentStatusPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: EMOTIONAL_INSIGHT_AGENT_ID, name: 'Emotional Insight', purpose: 'Analyzes mood entries' },
    { id: TREND_ANALYSIS_AGENT_ID, name: 'Trend Analysis', purpose: 'Charts & reports' },
    { id: WELLBEING_RECOMMENDATION_AGENT_ID, name: 'Recommendations', purpose: 'Wellness tips' },
  ]

  return (
    <GlassCard className="p-4 mt-auto">
      <p className="text-xs font-semibold text-[hsl(210,50%,10%)] mb-2">AI Agents</p>
      <div className="space-y-1.5">
        {agents.map(a => (
          <div key={a.id} className="flex items-center gap-2">
            <div className={cn('w-2 h-2 rounded-full flex-shrink-0', activeAgentId === a.id ? 'bg-[hsl(142,71%,45%)] animate-pulse' : 'bg-[hsl(210,25%,92%)]')} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[hsl(210,50%,10%)] truncate">{a.name}</p>
              <p className="text-[10px] text-[hsl(210,30%,45%)] truncate hidden lg:block">{a.purpose}</p>
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  )
}

// ============ ERROR BOUNDARY ============
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============ MAIN PAGE ============
export default function Page() {
  const [screen, setScreen] = useState<Screen>('welcome')
  const [entries, setEntries] = useState<MoodEntry[]>([])
  const [sampleMode, setSampleMode] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [started, setStarted] = useState(false)

  // Load entries from localStorage on mount
  useEffect(() => {
    const stored = getStoredEntries()
    setEntries(stored)
    const hasStarted = localStorage.getItem('wellbeing_started')
    if (hasStarted === 'true') {
      setStarted(true)
      setScreen('dashboard')
    }
  }, [])

  const handleGetStarted = () => {
    setStarted(true)
    setScreen('dashboard')
    localStorage.setItem('wellbeing_started', 'true')
  }

  const navItems: { screen: Screen; icon: any; label: string }[] = [
    { screen: 'dashboard', icon: FiHome, label: 'Dashboard' },
    { screen: 'checkin', icon: FiEdit3, label: 'Check-In' },
    { screen: 'recommendations', icon: FiHeart, label: 'Wellness' },
    { screen: 'settings', icon: FiSettings, label: 'Settings' },
  ]

  if (!started) {
    return (
      <ErrorBoundary>
        <div
          style={THEME_VARS}
          className="min-h-screen font-sans"
          data-bg="gradient"
        >
          <div className="min-h-screen bg-gradient-to-br from-[hsl(220,60%,95%)] via-[hsl(250,50%,94%)] via-[hsl(200,55%,94%)] to-[hsl(180,45%,93%)]">
            <WelcomeScreen onGetStarted={handleGetStarted} />
          </div>
        </div>
      </ErrorBoundary>
    )
  }

  return (
    <ErrorBoundary>
      <div
        style={THEME_VARS}
        className="min-h-screen font-sans"
      >
        <div className="min-h-screen bg-gradient-to-br from-[hsl(220,60%,95%)] via-[hsl(250,50%,94%)] via-[hsl(200,55%,94%)] to-[hsl(180,45%,93%)] flex">
          {/* Desktop Sidebar */}
          <aside className="hidden md:flex flex-col w-16 lg:w-56 h-screen sticky top-0 p-3 gap-2">
            <GlassCard className="flex flex-col h-full p-3 gap-1">
              {/* Logo */}
              <div className="flex items-center gap-2 px-2 py-3 mb-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[hsl(217,91%,50%)] to-[hsl(172,66%,45%)] flex items-center justify-center flex-shrink-0">
                  <FiHeart className="w-4 h-4 text-white" />
                </div>
                <span className="text-sm font-bold text-[hsl(210,50%,10%)] hidden lg:inline" style={{ letterSpacing: '-0.01em' }}>Wellbeing</span>
              </div>

              {/* Nav */}
              <nav className="space-y-1 flex-1">
                {navItems.map(item => (
                  <NavItem
                    key={item.screen}
                    icon={item.icon}
                    label={item.label}
                    isActive={screen === item.screen}
                    onClick={() => setScreen(item.screen)}
                  />
                ))}
              </nav>

              {/* Sample Toggle */}
              <div className="px-2 py-3 border-t border-white/20">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={sampleMode}
                    onCheckedChange={setSampleMode}
                  />
                  <span className="text-xs text-[hsl(210,30%,45%)] hidden lg:inline">Sample Data</span>
                </div>
              </div>

              {/* Agent Status */}
              <AgentStatusPanel activeAgentId={activeAgentId} />
            </GlassCard>
          </aside>

          {/* Main Content */}
          <main className="flex-1 h-screen overflow-hidden">
            {screen === 'dashboard' && (
              <DashboardScreen
                entries={entries}
                sampleMode={sampleMode}
                activeAgentId={activeAgentId}
                setActiveAgentId={setActiveAgentId}
              />
            )}
            {screen === 'checkin' && (
              <CheckInScreen
                entries={entries}
                setEntries={setEntries}
                activeAgentId={activeAgentId}
                setActiveAgentId={setActiveAgentId}
              />
            )}
            {screen === 'recommendations' && (
              <RecommendationsScreen
                entries={entries}
                sampleMode={sampleMode}
                activeAgentId={activeAgentId}
                setActiveAgentId={setActiveAgentId}
              />
            )}
            {screen === 'settings' && (
              <SettingsScreen entries={entries} setEntries={setEntries} />
            )}
          </main>

          {/* Mobile Bottom Nav */}
          <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50">
            <GlassCard className="flex items-center justify-around py-2 px-2 rounded-none border-x-0 border-b-0">
              {navItems.map(item => (
                <MobileNavItem
                  key={item.screen}
                  icon={item.icon}
                  label={item.label}
                  isActive={screen === item.screen}
                  onClick={() => setScreen(item.screen)}
                />
              ))}
              <div className="flex flex-col items-center gap-1 px-2">
                <Switch
                  checked={sampleMode}
                  onCheckedChange={setSampleMode}
                />
                <span className="text-[9px] text-[hsl(210,30%,45%)]">Sample</span>
              </div>
            </GlassCard>
          </nav>
        </div>
      </div>
    </ErrorBoundary>
  )
}
