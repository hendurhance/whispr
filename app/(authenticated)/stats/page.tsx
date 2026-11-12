import type { Metadata } from 'next'
import { requireProfile, getInboxSummary, getWhisprDatesSince } from '@/lib/server/profile-data'
import { StatsView } from '@/components/dashboard/stats-view'

export const metadata: Metadata = {
  title: 'Stats',
  robots: { index: false, follow: false },
}

export const revalidate = 60

// 15 days, not 14 (this week + last week): the chart buckets by the viewer's local day, which can start up to a day before UTC.
const RECENT_WINDOW_MS = 15 * 24 * 60 * 60 * 1000

export default async function StatsRoute() {
  const { user, profile } = await requireProfile()

  const since = new Date(Date.now() - RECENT_WINDOW_MS).toISOString()
  const [stats, recentDates] = await Promise.all([getInboxSummary(), getWhisprDatesSince(user.id, since)])

  return <StatsView user={user} profile={profile} stats={stats} recentDates={recentDates} />
}
