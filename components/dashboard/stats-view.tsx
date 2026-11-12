'use client'

import { useSyncExternalStore, type ReactNode } from 'react'
import Link from 'next/link'
import { toast } from 'react-hot-toast'
import { ArrowDownRight, ArrowUpRight, Copy } from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import type { Profile } from '@/types'
import type { WhisprStats, WhisprType } from '@/types/whispr'
import { APP_URL_CLEAN } from '@/configs'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { AppShell } from './app-shell'
import { WhisprTypeBadge } from './whispr-type-badge'

export function StatsView({ user, profile, stats, recentDates }: StatsViewProps) {
  const username = profile?.username || (user.user_metadata?.username as string) || 'user'
  const displayName = profile?.display_name || username
  const avatarUrl = profile?.avatar_url || (user.user_metadata?.avatar_url as string) || ''
  const profileUrl = `${APP_URL_CLEAN}/${username}`
  const views = profile?.total_views ?? 0

  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false)
  const days = isClient ? bucketByLocalDay(recentDates, 14) : null
  const thisWeek = days?.slice(7) ?? null
  const weekTotal = thisWeek ? sumCounts(thisWeek) : null
  const lastWeekTotal = days ? sumCounts(days.slice(0, 7)) : null

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`https://${profileUrl}`)
      toast.success('Link copied')
    } catch {
      toast.error('Could not copy')
    }
  }

  return (
    <AppShell username={username} displayName={displayName} avatarUrl={avatarUrl} profileUrl={profileUrl} unreadCount={stats.unread}>
      <header className="border-b border-border px-5 py-3.5">
        <h1 className="font-display text-xl font-bold tracking-tight text-ink">Stats</h1>
      </header>

      <div className="mx-auto w-full max-w-4xl space-y-4 px-5 py-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Total whisprs" value={formatCount(stats.total)}>
            {stats.unread > 0 ? (
              <Link href="/dashboard" className="font-medium text-flame-ink hover:underline">
                {formatCount(stats.unread)} unread →
              </Link>
            ) : (
              'All caught up'
            )}
          </StatTile>
          <StatTile label="This week" value={weekTotal === null ? '—' : formatCount(weekTotal)}>
            {weekTotal !== null && lastWeekTotal !== null && <WeekDelta current={weekTotal} previous={lastWeekTotal} />}
          </StatTile>
          <StatTile label="Profile views" value={formatCount(views)}>
            All time
          </StatTile>
          <StatTile label="Send rate" value={views > 0 ? formatRate(stats.total / views) : '—'}>
            {views > 0 ? 'of views sent a whispr' : 'No views yet'}
          </StatTile>
        </div>

        {stats.total === 0 ? (
          <EmptyCard title="No whisprs yet" body="Share your link and your stats fill in here." onCopy={copyLink} />
        ) : (
          <div className="grid gap-4 lg:grid-cols-5 lg:items-start">
            <section className="rounded-xl border border-border bg-paper p-5 lg:col-span-3">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-display text-base font-bold text-ink">Last 7 days</h2>
                {weekTotal !== null && (
                  <p className="text-xs text-ink-faint">
                    {formatCount(weekTotal)} {weekTotal === 1 ? 'whispr' : 'whisprs'}
                  </p>
                )}
              </div>
              {thisWeek && weekTotal === 0 ? (
                <QuietWeek onCopy={copyLink} />
              ) : (
                <WeekChart days={thisWeek} />
              )}
            </section>

            <section className="rounded-xl border border-border bg-paper p-5 lg:col-span-2">
              <h2 className="font-display text-base font-bold text-ink">What people send</h2>
              <TypeBreakdown byType={stats.byType} />
            </section>
          </div>
        )}
      </div>
    </AppShell>
  )
}

function StatTile({ label, value, children }: StatTileProps) {
  return (
    <div className="rounded-xl border border-border bg-paper p-4">
      <p className="text-xs font-medium text-ink-faint">{label}</p>
      <p className="mt-1.5 font-display text-2xl font-bold tracking-tight text-ink tabular-nums">{value}</p>
      <p className="mt-1 min-h-4 text-xs text-ink-faint">{children}</p>
    </div>
  )
}

function WeekDelta({ current, previous }: { current: number; previous: number }) {
  const diff = current - previous
  if (diff === 0) return <>Same as last week</>

  const isUp = diff > 0
  const Icon = isUp ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn('inline-flex items-center gap-0.5 font-medium', isUp ? 'text-mint-ink' : 'text-ember-ink')}>
      <Icon className="size-3.5" aria-hidden />
      {isUp ? '+' : '−'}
      {formatCount(Math.abs(diff))} vs last week
    </span>
  )
}

function WeekChart({ days }: { days: DayBucket[] | null }) {
  const max = days ? Math.max(...days.map((d) => d.count)) : 0
  const { top, ticks } = niceScale(max)
  const peakIndex = days ? days.findIndex((d) => d.count === max) : -1
  const todayIndex = 6

  return (
    <div className="mt-5">
      <div className="relative h-40">
        {ticks.map((tick) => (
          <div key={tick} className="absolute inset-x-0 flex translate-y-1/2 items-center gap-2" style={{ bottom: `${(tick / top) * 100}%` }}>
            <span className="w-5 text-right font-voice text-[10px] tabular-nums text-ink-faint">{tick}</span>
            <span className="h-px flex-1 bg-border" />
          </div>
        ))}

        <ol className="absolute inset-y-0 left-7 right-0 flex">
          {(days ?? EMPTY_WEEK).map((day, i) => {
            const height = (day.count / top) * 100
            const isToday = i === todayIndex
            const isLabeled = days !== null && (isToday || i === peakIndex)
            return (
              <li
                key={day.key}
                tabIndex={days ? 0 : -1}
                aria-label={days ? `${day.name}: ${day.count} ${day.count === 1 ? 'whispr' : 'whisprs'}` : undefined}
                className="group relative flex flex-1 items-end justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span
                  aria-hidden
                  className={cn(
                    'absolute left-1/2 -translate-x-1/2 font-voice text-[11px] tabular-nums transition-opacity',
                    isToday ? 'font-semibold text-ink' : 'text-ink-soft',
                    isLabeled ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
                  )}
                  style={{ bottom: `calc(${height}% + 4px)` }}
                >
                  {day.count}
                </span>
                {day.count > 0 && (
                  <span
                    aria-hidden
                    className={cn(
                      'block w-full max-w-6 rounded-t-[4px] transition-colors',
                      isToday ? 'bg-flame-ink' : 'bg-ink/45 group-hover:bg-ink/65 group-focus-visible:bg-ink/65',
                    )}
                    style={{ height: `${height}%` }}
                  />
                )}
              </li>
            )
          })}
        </ol>
      </div>

      <ol aria-hidden className="ml-7 mt-2 flex">
        {(days ?? EMPTY_WEEK).map((day, i) => (
          <li key={day.key} className={cn('flex-1 text-center font-voice text-[11px]', i === todayIndex ? 'font-semibold text-ink' : 'text-ink-faint')}>
            {i === todayIndex ? 'Today' : day.label}
          </li>
        ))}
      </ol>
    </div>
  )
}

function TypeBreakdown({ byType }: { byType: WhisprStats['byType'] }) {
  const rows = (Object.entries(byType) as [WhisprType, number][])
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
  const total = rows.reduce((sum, [, count]) => sum + count, 0)

  return (
    <ul className="mt-4 space-y-3.5">
      {rows.map(([type, count]) => {
        const share = count / total
        return (
          <li key={type}>
            <div className="flex items-center justify-between gap-3">
              <WhisprTypeBadge type={type} />
              <p className="font-voice text-xs tabular-nums text-ink-faint">
                <span className="font-semibold text-ink">{formatCount(count)}</span> · {formatShare(share)}
              </p>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-paper-sink">
              <div className="h-full rounded-full bg-ink-soft/70" style={{ width: `${share * 100}%` }} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function QuietWeek({ onCopy }: { onCopy: () => void }) {
  return (
    <div className="flex flex-col items-center py-10 text-center">
      <p className="text-sm text-ink-faint">Quiet week. Share your link and this chart fills up.</p>
      <Button variant="flame" className="mt-4" onClick={onCopy}>
        <Copy /> Copy your link
      </Button>
    </div>
  )
}

function EmptyCard({ title, body, onCopy }: { title: string; body: string; onCopy: () => void }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-border bg-paper px-6 py-14 text-center">
      <p className="font-display text-lg font-semibold text-ink">{title}</p>
      <p className="mt-1 text-sm text-ink-faint">{body}</p>
      <Button variant="flame" className="mt-5" onClick={onCopy}>
        <Copy /> Copy your link
      </Button>
    </div>
  )
}

function subscribeNoop() {
  return () => {}
}

function bucketByLocalDay(dates: string[], dayCount: number): DayBucket[] {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const days = Array.from({ length: dayCount }, (_, i) => {
    const d = new Date(today)
    d.setDate(today.getDate() - (dayCount - 1 - i))
    return { key: d.toDateString(), label: SHORT_DAY.format(d), name: LONG_DAY.format(d), count: 0 }
  })
  const byKey = new Map(days.map((d) => [d.key, d]))
  for (const createdAt of dates) {
    const d = new Date(createdAt)
    d.setHours(0, 0, 0, 0)
    const bucket = byKey.get(d.toDateString())
    if (bucket) bucket.count++
  }
  return days
}

function sumCounts(days: DayBucket[]) {
  return days.reduce((sum, d) => sum + d.count, 0)
}

function niceScale(max: number) {
  const step = NICE_STEPS.find((s) => Math.ceil(max / s) <= 4) ?? Math.ceil(max / 4)
  const top = Math.max(Math.ceil(max / step) * step, step)
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step)
  return { top, ticks }
}

function formatCount(value: number) {
  return value >= 10_000 ? COMPACT.format(value) : NUMBER.format(value)
}

function formatRate(rate: number) {
  const pct = rate * 100
  return `${pct < 10 ? pct.toFixed(1) : Math.round(pct)}%`
}

function formatShare(share: number) {
  const pct = share * 100
  return pct < 1 ? '<1%' : `${Math.round(pct)}%`
}

const NUMBER = new Intl.NumberFormat('en-US')
const COMPACT = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
const SHORT_DAY = new Intl.DateTimeFormat('en-US', { weekday: 'short' })
const LONG_DAY = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
const NICE_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]
const EMPTY_WEEK: DayBucket[] = Array.from({ length: 7 }, (_, i) => ({ key: `empty-${i}`, label: '', name: '', count: 0 }))

interface StatsViewProps {
  user: User
  profile: Profile | null
  stats: WhisprStats
  recentDates: string[]
}

interface StatTileProps {
  label: string
  value: string
  children?: ReactNode
}

interface DayBucket {
  key: string
  label: string
  name: string
  count: number
}
