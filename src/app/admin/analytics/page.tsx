'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type TrafficPoint = { label: string; visitors: number; pageViews: number };

type AnalyticsEventRow = {
  id: number;
  event_text: string;
  page_path: string | null;
  page_title: string | null;
  source_name: string | null;
  device_type: 'Desktop' | 'Mobile' | 'Tablet' | null;
  dot_color: string | null;
  created_at: string;
};

type CanonicalSource =
  | 'Google Organic Search'
  | 'Direct Traffic'
  | 'Social Media'
  | 'Referrals';

function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.max(0, n));
}

function formatRelativeTime(iso: string): string {
  const parsed = new Date(iso).getTime();
  if (Number.isNaN(parsed)) return 'Just now';
  const diffSec = Math.max(5, Math.floor((Date.now() - parsed) / 1000));
  if (diffSec < 60) return `${diffSec} seconds ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} minute${diffMin === 1 ? '' : 's'} ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? '' : 's'} ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} day${diffDay === 1 ? '' : 's'} ago`;
}

function buildConicGradient(
  slices: Array<{ value: number; color: string }>,
  emptyColor = '#e5e7eb'
): string {
  const total = slices.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  if (total <= 0) return emptyColor;

  let current = 0;
  const parts: string[] = [];

  for (const slice of slices) {
    const val = Math.max(0, slice.value);
    if (val <= 0) continue;
    const start = current;
    const end = Math.min(100, current + (val / total) * 100);
    parts.push(`${slice.color} ${start.toFixed(2)}% ${end.toFixed(2)}%`);
    current = end;
  }

  if (parts.length === 0) return emptyColor;
  return `conic-gradient(${parts.join(', ')})`;
}

function normalizePath(rawPath: string | null | undefined): string {
  const clean = (rawPath || '/').trim().toLowerCase();
  if (!clean || clean === '/home') return '/';
  return clean.length > 1 ? clean.replace(/\/+$/, '') : clean;
}

function isHomePath(path: string | null | undefined): boolean {
  return normalizePath(path) === '/';
}

function getProjectPageMeta(
  path: string,
  customTitle?: string | null
): { title: string; icon: string } {
  if (path === '/') return { title: customTitle || 'Home', icon: 'fa-house' };
  if (path.startsWith('/services'))
    return { title: customTitle || 'Services', icon: 'fa-briefcase' };
  if (path.startsWith('/portfolio') || path.startsWith('/projects'))
    return { title: customTitle || 'Portfolio', icon: 'fa-layer-group' };
  if (path.startsWith('/blog'))
    return { title: customTitle || 'Blog', icon: 'fa-file-lines' };
  if (path.startsWith('/about'))
    return { title: customTitle || 'About Us', icon: 'fa-circle-info' };
  if (path.startsWith('/contact'))
    return { title: customTitle || 'Contact Us', icon: 'fa-envelope' };
  if (path.startsWith('/erp') || path.startsWith('/products'))
    return { title: customTitle || 'Software & ERP', icon: 'fa-code' };
  return { title: customTitle || path, icon: 'fa-file' };
}

function normalizeTrafficSource(raw: string | null | undefined): CanonicalSource {
  const s = (raw || '').trim().toLowerCase();
  if (!s || s === 'direct' || s === 'direct traffic' || s === '(direct)') {
    return 'Direct Traffic';
  }
  if (
    s.includes('google') ||
    s.includes('organic') ||
    s.includes('search') ||
    s.includes('bing')
  ) {
    return 'Google Organic Search';
  }
  if (
    s.includes('facebook') ||
    s.includes('instagram') ||
    s.includes('linkedin') ||
    s.includes('twitter') ||
    s.includes('x.com') ||
    s.includes('youtube') ||
    s.includes('social')
  ) {
    return 'Social Media';
  }
  return 'Referrals';
}

function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`min-w-0 rounded-xl border border-[#e6e9f1] bg-white shadow-[0_2px_8px_rgba(20,35,70,.055)] ${className}`}
    >
      {children}
    </section>
  );
}

function PanelHeading({
  icon,
  title,
  action,
}: {
  icon: string;
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-[12px] font-extrabold tracking-[-.02em] text-[#171b2b]">
        <i className={`fa-solid ${icon} text-[13px] text-[#e3262e]`} />
        {title}
      </h2>
      {action}
    </div>
  );
}

function MetricCard({
  icon,
  title,
  value,
  change,
  tone,
  points,
}: {
  icon: string;
  title: string;
  value: string;
  change: string;
  tone: 'blue' | 'green' | 'purple' | 'orange';
  points: string;
}) {
  const tones = {
    blue: {
      bg: 'bg-blue-50',
      text: 'text-blue-600',
      ring: 'ring-blue-100',
      line: '#2584ee',
    },
    green: {
      bg: 'bg-emerald-50',
      text: 'text-emerald-600',
      ring: 'ring-emerald-100',
      line: '#20bf78',
    },
    purple: {
      bg: 'bg-purple-50',
      text: 'text-purple-600',
      ring: 'ring-purple-100',
      line: '#b52cf1',
    },
    orange: {
      bg: 'bg-orange-50',
      text: 'text-orange-600',
      ring: 'ring-orange-100',
      line: '#ff941f',
    },
  }[tone];

  return (
    <Panel className="flex min-h-[76px] items-center gap-3 px-3 py-2">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${tones.bg} ring-4 ${tones.ring}`}
      >
        <i className={`fa-solid ${icon} text-[17px] ${tones.text}`} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[9px] font-semibold text-[#58617b]">
          {title}
        </p>
        <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
          <strong className="text-[16px] font-black leading-none tracking-tight text-[#171b2b]">
            {value}
          </strong>
          <span
            className={`text-[8px] font-bold ${
              change.startsWith('↓')
                ? 'text-red-500'
                : change === 'Live DB'
                  ? 'text-slate-500'
                  : 'text-green-600'
            }`}
          >
            {change}
          </span>
        </div>
      </div>
      <svg
        viewBox="0 0 74 34"
        className="h-8 w-[58px] shrink-0"
        aria-hidden="true"
      >
        <path
          d={`M ${points}`}
          fill="none"
          stroke={tones.line}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </Panel>
  );
}

function TrafficChart({ data }: { data: TrafficPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 560;
  const height = 190;
  const left = 42;
  const right = 14;
  const top = 12;
  const bottom = 28;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;

  const rawMax = Math.max(
    4,
    ...data.map((d) => Math.max(d.visitors, d.pageViews))
  );
  const maxVal = Math.ceil(rawMax / 4) * 4;

  const x = (index: number) =>
    left + (data.length <= 1 ? 0 : (index / (data.length - 1)) * plotWidth);
  const y = (value: number) =>
    top + plotHeight - (Math.max(0, value) / maxVal) * plotHeight;

  const makeLine = (key: 'visitors' | 'pageViews') =>
    data
      .map(
        (point, index) =>
          `${index === 0 ? 'M' : 'L'} ${x(index)} ${y(point[key])}`
      )
      .join(' ');

  const visitorLine = makeLine('visitors');
  const pageLine = makeLine('pageViews');

  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : null;
  const ticks = Array.from(
    new Set([0, 0.25, 0.5, 0.75, 1].map((ratio) => Math.round(maxVal * ratio)))
  );

  return (
    <div className="relative w-full">
      {activePoint && (
        <div className="pointer-events-none absolute right-2 top-1 z-10 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-[9px] shadow-md">
          <p className="font-extrabold text-[#171b2b]">{activePoint.label}</p>
          <p className="text-[#2584ee]">Visitors: {activePoint.visitors}</p>
          <p className="text-[#f12631]">Page Views: {activePoint.pageViews}</p>
        </div>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[185px] w-full overflow-visible"
        role="img"
        aria-label="Website visitors and page views trend chart"
      >
        <defs>
          <linearGradient id="pageArea" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#f22d35" stopOpacity=".13" />
            <stop offset="100%" stopColor="#f22d35" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="visitorArea" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#2584ee" stopOpacity=".16" />
            <stop offset="100%" stopColor="#2584ee" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((tick) => (
          <g key={`tick-${tick}`}>
            <line
              x1={left}
              x2={width - right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="#e9edf5"
              strokeWidth="1"
            />
            <text
              x={left - 9}
              y={y(tick) + 3}
              textAnchor="end"
              fontSize="10"
              fill="#64708b"
            >
              {tick}
            </text>
          </g>
        ))}
        {data.map((point, index) => (
          <g key={`${point.label}-${index}`}>
            <line
              x1={x(index)}
              x2={x(index)}
              y1={top}
              y2={top + plotHeight}
              stroke="#f0f2f7"
              strokeWidth="1"
            />
            <text
              x={x(index)}
              y={height - 7}
              textAnchor="middle"
              fontSize="9"
              fill="#59647f"
            >
              {point.label}
            </text>
          </g>
        ))}
        {data.length > 1 && (
          <>
            <path
              d={`${pageLine} L ${x(data.length - 1)} ${top + plotHeight} L ${x(0)} ${top + plotHeight} Z`}
              fill="url(#pageArea)"
            />
            <path
              d={`${visitorLine} L ${x(data.length - 1)} ${top + plotHeight} L ${x(0)} ${top + plotHeight} Z`}
              fill="url(#visitorArea)"
            />
            <path
              d={pageLine}
              fill="none"
              stroke="#f12631"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={visitorLine}
              fill="none"
              stroke="#2584ee"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
        {data.map((point, index) => {
          const sameSpot = point.pageViews === point.visitors;
          return (
            <g
              key={`dots-${point.label}-${index}`}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(index)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <circle
                cx={x(index) + (sameSpot ? 2 : 0)}
                cy={y(point.pageViews)}
                r={hoveredIdx === index ? '5.2' : '3.8'}
                fill="#f12631"
                stroke="white"
                strokeWidth="1.5"
              />
              <circle
                cx={x(index) - (sameSpot ? 2 : 0)}
                cy={y(point.visitors)}
                r={hoveredIdx === index ? '5.2' : '3.8'}
                fill="#2584ee"
                stroke="white"
                strokeWidth="1.5"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function AdminAnalyticsPage() {
  const supabase = useMemo(() => createClient(), []);

  const [timeRange, setTimeRange] = useState<'7D' | '30D' | '90D' | '1Y'>('30D');
  const [showAllPages, setShowAllPages] = useState(false);
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [events, setEvents] = useState<AnalyticsEventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [isClearing, setIsClearing] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [toast, setToast] = useState('');

  const loadEvents = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('analytics_events')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) {
      setToast(`Failed to load analytics: ${error.message}`);
    } else if (Array.isArray(data)) {
      setEvents(data as AnalyticsEventRow[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void loadEvents();

    const channel = supabase
      .channel('realtime-analytics-events')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'analytics_events',
        },
        () => {
          void loadEvents();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadEvents, supabase]);

  const filteredEvents = useMemo(() => {
    const days =
      timeRange === '7D'
        ? 7
        : timeRange === '90D'
          ? 90
          : timeRange === '1Y'
            ? 365
            : 30;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return events.filter((ev) => {
      const t = new Date(ev.created_at).getTime();
      return !Number.isNaN(t) && t >= cutoff;
    });
  }, [events, timeRange]);

  const kpis = useMemo(() => {
    const totalPageViews = filteredEvents.length;

    const uniqueVisitors = new Set(
      filteredEvents.map((ev) => {
        const dayKey = (ev.created_at || '').slice(0, 10) || 'unknown';
        const device = ev.device_type || 'Desktop';
        const source = normalizeTrafficSource(ev.source_name);
        return `${dayKey}|${device}|${source}`;
      })
    ).size;

    const totalVisitors = totalPageViews > 0 ? Math.max(1, uniqueVisitors) : 0;
    const avgViewsPerVisit =
      totalVisitors > 0 ? (totalPageViews / totalVisitors).toFixed(1) : '0.0';
    const homeVisits = filteredEvents.filter((ev) =>
      isHomePath(ev.page_path)
    ).length;
    const homeShare =
      totalPageViews > 0
        ? `${Math.min(100, Math.round((homeVisits / totalPageViews) * 100))}%`
        : '0%';

    return {
      totalVisitorsRaw: totalVisitors,
      totalVisitorsLabel: formatCount(totalVisitors),
      totalViewsLabel: formatCount(totalPageViews),
      avgSessionLabel: `${avgViewsPerVisit} pgs`,
      homeShareLabel: homeShare,
    };
  }, [filteredEvents]);

  const chartData = useMemo<TrafficPoint[]>(() => {
    const bucketCount = timeRange === '7D' ? 7 : timeRange === '1Y' ? 12 : 8;
    const days =
      timeRange === '7D'
        ? 7
        : timeRange === '90D'
          ? 90
          : timeRange === '1Y'
            ? 365
            : 30;
    const now = Date.now();
    const spanMs = days * 24 * 60 * 60 * 1000;
    const stepMs = spanMs / bucketCount;

    const points: TrafficPoint[] = [];
    for (let i = 0; i < bucketCount; i++) {
      const start = now - spanMs + i * stepMs;
      const end = i === bucketCount - 1 ? now + 5000 : start + stepMs;
      const bucketEvents = filteredEvents.filter((ev) => {
        const t = new Date(ev.created_at).getTime();
        return t >= start && t < end;
      });
      const labelDate = new Date(
        i === bucketCount - 1 ? now : start + stepMs / 2
      );
      const label =
        timeRange === '7D'
          ? labelDate.toLocaleDateString('en-US', { weekday: 'short' })
          : timeRange === '1Y'
            ? labelDate.toLocaleDateString('en-US', { month: 'short' })
            : labelDate.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              });

      const pageViews = bucketEvents.length;
      const visitors = new Set(
        bucketEvents.map(
          (ev) =>
            `${ev.device_type || 'Desktop'}|${normalizeTrafficSource(ev.source_name)}`
        )
      ).size;

      points.push({ label, visitors, pageViews });
    }

    return points;
  }, [filteredEvents, timeRange]);

  const computedTopPages = useMemo(() => {
    const total = Math.max(1, filteredEvents.length);
    const counts = new Map<
      string,
      { title: string; path: string; count: number; icon: string }
    >();

    for (const ev of filteredEvents) {
      const path = normalizePath(ev.page_path);
      const meta = getProjectPageMeta(path, ev.page_title);
      const prev = counts.get(path);
      counts.set(path, {
        path,
        title: meta.title,
        icon: meta.icon,
        count: (prev?.count || 0) + 1,
      });
    }

    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .map((item) => ({
        path: item.path,
        title: item.title,
        views: formatCount(item.count),
        percentage: `${((item.count / total) * 100).toFixed(1)}%`,
        icon: item.icon,
      }));
  }, [filteredEvents]);

  const computedTrafficSources = useMemo(() => {
    const total = filteredEvents.length;
    const defs: Array<{ source: CanonicalSource; color: string }> = [
      { source: 'Google Organic Search', color: '#2584ee' },
      { source: 'Direct Traffic', color: '#19bd75' },
      { source: 'Social Media', color: '#ff9b20' },
      { source: 'Referrals', color: '#b52cf1' },
    ];

    if (total === 0) {
      return defs.map((d) => ({ ...d, count: 0, share: 0 }));
    }

    const countsBySource = new Map<CanonicalSource, number>();
    for (const ev of filteredEvents) {
      const canonical = normalizeTrafficSource(ev.source_name);
      countsBySource.set(canonical, (countsBySource.get(canonical) || 0) + 1);
    }

    return defs.map((d) => {
      const count = countsBySource.get(d.source) || 0;
      return {
        ...d,
        count,
        share: Number(((count / total) * 100).toFixed(1)),
      };
    });
  }, [filteredEvents]);

  const deviceSplit = useMemo(() => {
    const total = filteredEvents.length;
    if (total === 0) {
      return {
        desktopCount: 0,
        mobileCount: 0,
        tabletCount: 0,
        desktop: 0,
        mobile: 0,
        tablet: 0,
      };
    }
    const desktopCount = filteredEvents.filter(
      (e) => e.device_type === 'Desktop'
    ).length;
    const mobileCount = filteredEvents.filter(
      (e) => e.device_type === 'Mobile'
    ).length;
    const tabletCount = filteredEvents.filter(
      (e) => e.device_type === 'Tablet'
    ).length;

    const d = Number(((desktopCount / total) * 100).toFixed(1));
    const m = Number(((mobileCount / total) * 100).toFixed(1));
    const t = Number(Math.max(0, 100 - d - m).toFixed(1));
    return {
      desktopCount,
      mobileCount,
      tabletCount,
      desktop: d,
      mobile: m,
      tablet: t,
    };
  }, [filteredEvents]);

  const visiblePages = showAllPages
    ? computedTopPages
    : computedTopPages.slice(0, 5);
  const visibleActivity = showAllActivity
    ? filteredEvents
    : filteredEvents.slice(0, 5);

  const exportReport = () => {
    const rows = [
      ['Time Range', timeRange],
      ['Metric', 'Value'],
      ['Total Visitors', kpis.totalVisitorsLabel],
      ['Page Views', kpis.totalViewsLabel],
      ['Pages Per Visit', kpis.avgSessionLabel],
      ['Home Share Rate', kpis.homeShareLabel],
      [],
      ['Period Label', 'Visitors', 'Page Views'],
      ...chartData.map((pt) => [pt.label, pt.visitors, pt.pageViews]),
      [],
      ['Top Page', 'Path', 'Views', 'Share'],
      ...computedTopPages.map((page) => [
        page.title,
        page.path,
        page.views,
        page.percentage,
      ]),
      [],
      ['Traffic Source', 'Events', 'Share %'],
      ...computedTrafficSources.map((src) => [
        src.source,
        src.count,
        `${src.share}%`,
      ]),
    ];

    const csv = rows
      .map((row) =>
        row
          .map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`)
          .join(',')
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `indian-soft-solution-analytics-${timeRange.toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setToast(`Real analytics CSV report (${timeRange}) exported.`);
  };

  const clearAllEvents = async () => {
    setIsClearing(true);
    const { error } = await supabase
      .from('analytics_events')
      .delete()
      .gte('id', 0);
    setIsClearing(false);

    if (error) {
      setToast(`Could not clear events: ${error.message}`);
      return;
    }

    setEvents([]);
    setToast('All recorded analytics events cleared.');
  };

  const trafficConicBackground = useMemo(
    () =>
      buildConicGradient(
        computedTrafficSources.map((s) => ({
          value: s.count,
          color: s.color,
        }))
      ),
    [computedTrafficSources]
  );

  const deviceConicBackground = useMemo(
    () =>
      buildConicGradient([
        { value: deviceSplit.desktopCount, color: '#2584ee' },
        { value: deviceSplit.mobileCount, color: '#19bd75' },
        { value: deviceSplit.tabletCount, color: '#ff9b20' },
      ]),
    [deviceSplit]
  );

  return (
    <main className="min-h-screen w-full bg-[#f7f8fc] px-2.5 py-3 text-[#171b2b] sm:px-4 lg:px-5">
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css"
      />
      <div className="mx-auto max-w-[1600px] space-y-2.5">
        {/* Analytics hero */}
        <section className="relative isolate flex min-h-[94px] items-center overflow-hidden rounded-xl border border-[#edc7c9] bg-gradient-to-r from-[#650612] via-[#a40b21] to-[#680715] px-4 py-3 text-white shadow-sm sm:min-h-[106px] sm:px-6">
          <div className="absolute inset-y-0 left-[37%] hidden w-[28%] -skew-x-[27deg] bg-gradient-to-r from-transparent via-white/10 to-transparent md:block" />
          <div className="absolute right-[27%] top-[-35px] hidden h-36 w-36 rounded-full bg-[#ffb21c]/20 blur-2xl md:block" />
          <div className="relative z-10 flex items-center gap-3">
            <i className="fa-solid fa-chart-line text-3xl text-white sm:text-4xl" />
            <div>
              <h1 className="text-xl font-black leading-tight text-[#ffd52c] sm:text-2xl">
                Analytics
              </h1>
              <p className="mt-1 max-w-[370px] text-[9px] text-white/90 sm:text-[10px]">
                Live website traffic, page visits, sources, and device metrics
                from Supabase.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={exportReport}
                  className="rounded-full bg-[#ffc928] px-4 py-1.5 text-[9px] font-extrabold text-[#34100c] shadow transition hover:bg-[#ffdc67]"
                >
                  Export Report <i className="fa-solid fa-arrow-right ml-1" />
                </button>
                <button
                  type="button"
                  onClick={() => void loadEvents()}
                  disabled={loading}
                  className="rounded-full border border-white/50 bg-white/10 px-3 py-1.5 text-[9px] font-bold text-white transition hover:bg-white/20 disabled:opacity-60"
                >
                  {loading ? 'Loading...' : '↻ Refresh'}
                </button>
                <button
                  type="button"
                  onClick={clearAllEvents}
                  disabled={isClearing}
                  className="rounded-full border border-red-200/50 bg-red-950/40 px-3 py-1.5 text-[9px] font-bold text-red-100 transition hover:bg-red-950/70 disabled:opacity-60"
                >
                  {isClearing ? 'Clearing...' : 'Clear Events'}
                </button>
              </div>
            </div>
          </div>
          <div className="absolute right-[22%] top-1/2 hidden -translate-y-1/2 items-end gap-1 md:flex">
            {[22, 34, 48, 62, 78].map((height, index) => (
              <div
                key={index}
                className="w-3 rounded-t-sm bg-gradient-to-t from-[#ff9e18] to-[#ffe15a]"
                style={{ height: `${height}px` }}
              />
            ))}
            <i className="fa-solid fa-arrow-trend-up -ml-2 -mt-8 text-4xl text-[#ffc329]" />
          </div>
          <div className="absolute right-5 top-1/2 hidden -translate-y-1/2 -rotate-6 font-serif text-base italic leading-tight text-white sm:block md:right-7 md:text-lg">
            Real-Time
            <br />
            Traffic Insights
            <div className="ml-auto mt-1 h-1 w-16 rotate-[-9deg] rounded-full bg-[#ffd52e]" />
          </div>
        </section>

        {/* KPI cards */}
        <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <MetricCard
            icon="fa-users"
            title="Total Visitors"
            value={loading ? '...' : kpis.totalVisitorsLabel}
            change="Live DB"
            tone="blue"
            points="2,27 12,22 22,24 32,12 42,16 52,8 62,15 72,3"
          />
          <MetricCard
            icon="fa-eye"
            title="Page Views"
            value={loading ? '...' : kpis.totalViewsLabel}
            change="Live DB"
            tone="green"
            points="2,28 12,23 22,25 32,15 42,18 52,7 62,12 72,2"
          />
          <MetricCard
            icon="fa-clock"
            title="Pages / Visit"
            value={loading ? '...' : kpis.avgSessionLabel}
            change="Live DB"
            tone="purple"
            points="2,29 12,19 22,22 32,10 42,15 52,6 62,14 72,1"
          />
          <MetricCard
            icon="fa-arrow-right-arrow-left"
            title="Home Share"
            value={loading ? '...' : kpis.homeShareLabel}
            change="Live DB"
            tone="orange"
            points="2,27 12,17 22,22 32,10 42,17 52,6 62,12 72,2"
          />
        </section>

        {/* Main charts row */}
        <section className="grid grid-cols-1 gap-2.5 xl:grid-cols-[1.85fr_1fr_.9fr]">
          <Panel className="p-3">
            <PanelHeading
              icon="fa-chart-column"
              title="Website Traffic Overview"
              action={
                <div className="flex items-center rounded-full border border-[#e7eaf2] bg-[#fbfcff] p-0.5">
                  {(['7D', '30D', '90D', '1Y'] as const).map((range) => (
                    <button
                      key={range}
                      type="button"
                      onClick={() => setTimeRange(range)}
                      className={`rounded-full px-2.5 py-1 text-[8px] font-bold transition ${
                        timeRange === range
                          ? 'bg-[#bd101e] text-white shadow-sm'
                          : 'text-[#46506c] hover:bg-slate-100'
                      }`}
                    >
                      {range}
                    </button>
                  ))}
                </div>
              }
            />
            <div className="mt-3 flex items-center justify-center gap-4 text-[8px] font-semibold text-[#47516c]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#2584ee]" />
                Visitors
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#f12631]" />
                Page Views
              </span>
            </div>
            <div className="mt-1">
              <TrafficChart data={chartData} />
            </div>
          </Panel>

          <Panel className="p-3">
            <PanelHeading
              icon="fa-star"
              title="Top Pages"
              action={
                computedTopPages.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllPages((value) => !value)}
                    className="text-[9px] font-bold text-red-600 hover:text-red-800"
                  >
                    {showAllPages ? 'Show Less' : 'View All'}{' '}
                    <i className="fa-solid fa-arrow-right ml-0.5" />
                  </button>
                )
              }
            />
            <div className="mt-3 overflow-hidden rounded-lg">
              <div className="grid grid-cols-[1fr_auto_auto] gap-2 bg-[#f3f4f8] px-2 py-2 text-[8px] font-bold text-[#33394e]">
                <span>Page</span>
                <span>Views</span>
                <span className="w-10 text-right">%</span>
              </div>
              {visiblePages.length > 0 ? (
                visiblePages.map((page) => (
                  <div
                    key={page.path}
                    className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-b border-[#eef0f5] px-2 py-[9px] last:border-0"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <i
                        className={`fa-solid ${page.icon} w-3 text-[10px] text-[#192a5a]`}
                      />
                      <span className="truncate text-[9px] font-semibold text-[#303750]">
                        {page.title}
                      </span>
                    </div>
                    <span className="text-[9px] font-semibold text-[#33394e]">
                      {page.views}
                    </span>
                    <span className="w-10 text-right text-[9px] font-bold text-green-700">
                      {page.percentage}
                    </span>
                  </div>
                ))
              ) : (
                <p className="py-8 text-center text-[9px] text-slate-400">
                  No real page visits recorded yet. Open your website pages to
                  capture live traffic.
                </p>
              )}
            </div>
          </Panel>

          <Panel className="p-3">
            <PanelHeading icon="fa-bullseye" title="Traffic Sources" />
            <div className="flex flex-col items-center">
              <div
                className="relative mt-3 h-[126px] w-[126px] rounded-full"
                style={{ background: trafficConicBackground }}
              >
                <div className="absolute inset-[26px] flex flex-col items-center justify-center rounded-full bg-white">
                  <strong className="text-[15px] font-black text-[#171b2b]">
                    {kpis.totalViewsLabel}
                  </strong>
                  <span className="text-[8px] font-semibold text-[#68718a]">
                    Total Views
                  </span>
                </div>
              </div>
              <div className="mt-3 w-full space-y-1.5">
                {computedTrafficSources.map((item) => (
                  <div
                    key={item.source}
                    className="flex items-center justify-between gap-2 text-[8px]"
                  >
                    <span className="flex items-center gap-1.5 text-[#343b55]">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.source}
                    </span>
                    <strong className="text-[#30364d]">{item.share}%</strong>
                  </div>
                ))}
              </div>
            </div>
          </Panel>
        </section>

        {/* Lower insights row */}
        <section className="grid grid-cols-1 gap-2.5 xl:grid-cols-[1.2fr_1fr_1.12fr]">
          <Panel className="p-3">
            <PanelHeading
              icon="fa-bolt"
              title="Recent Activity"
              action={
                filteredEvents.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllActivity((value) => !value)}
                    className="text-[9px] font-bold text-red-600 hover:text-red-800"
                  >
                    {showAllActivity ? 'Show Less' : 'View All'}{' '}
                    <i className="fa-solid fa-arrow-right ml-0.5" />
                  </button>
                )
              }
            />
            <div className="mt-2 space-y-0.5">
              {visibleActivity.length > 0 ? (
                visibleActivity.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 border-b border-[#f0f1f5] py-[6px] last:border-0"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: item.dot_color || '#2687f5' }}
                    />
                    <span className="min-w-0 flex-1 truncate text-[9px] font-medium text-[#303750]">
                      {item.event_text}
                    </span>
                    <span className="shrink-0 text-[8px] text-[#68718a]">
                      {formatRelativeTime(item.created_at)}
                    </span>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-[9px] text-slate-400">
                  No recent activity yet.
                </p>
              )}
            </div>
          </Panel>

          <Panel className="p-3">
            <PanelHeading icon="fa-mobile-screen" title="Device Overview" />
            <div className="mt-3 flex items-center justify-center gap-4">
              <div
                className="relative h-[108px] w-[108px] shrink-0 rounded-full"
                style={{ background: deviceConicBackground }}
              >
                <div className="absolute inset-[22px] flex flex-col items-center justify-center rounded-full bg-white">
                  <strong className="text-[14px] font-black">
                    {deviceSplit.desktop}%
                  </strong>
                  <span className="text-[8px] font-semibold text-[#68718a]">
                    Desktop
                  </span>
                </div>
              </div>
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-[#2584ee]" />
                  <div>
                    <p className="text-[9px] font-bold text-[#303750]">
                      Desktop
                    </p>
                    <p className="text-[9px] font-semibold text-[#303750]">
                      {deviceSplit.desktop}%
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-[#19bd75]" />
                  <div>
                    <p className="text-[9px] font-bold text-[#303750]">
                      Mobile
                    </p>
                    <p className="text-[9px] font-semibold text-[#303750]">
                      {deviceSplit.mobile}%
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-[#ff9b20]" />
                  <div>
                    <p className="text-[9px] font-bold text-[#303750]">
                      Tablet
                    </p>
                    <p className="text-[9px] font-semibold text-[#303750]">
                      {deviceSplit.tablet}%
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </Panel>

          <section className="relative isolate flex min-h-[155px] flex-col justify-center overflow-hidden rounded-xl border border-[#e8a0a5] bg-gradient-to-br from-[#e3293d] via-[#a20b24] to-[#680715] px-4 py-4 text-white shadow-[0_2px_8px_rgba(20,35,70,.08)]">
            <div className="absolute -right-5 -top-8 h-36 w-36 rounded-full bg-[#ff9f28]/20 blur-2xl" />
            <div className="absolute -bottom-8 right-7 h-24 w-24 rounded-full bg-[#ffb8a9]/25 blur-xl" />
            <div className="relative z-10 max-w-[65%]">
              <h2 className="text-lg font-black leading-[1.05] sm:text-xl">
                Turn Insights
                <br />
                <span className="text-[#ffdb35]">into Growth</span>
              </h2>
              <p className="mt-2 text-[9px] leading-4 text-white/90">
                Use live traffic analytics to make better decisions for your
                business.
              </p>
              <button
                type="button"
                onClick={() => setPlanModalOpen(true)}
                className="mt-2 rounded-full bg-[#ffce24] px-3.5 py-1.5 text-[8px] font-extrabold text-[#3b120d] transition hover:bg-[#ffe16d]"
              >
                Upgrade Plan <i className="fa-solid fa-arrow-right ml-1" />
              </button>
            </div>
            <div className="absolute bottom-3 right-3 z-0 rotate-[-25deg] text-[72px] text-[#ffb5b9] drop-shadow-[0_8px_8px_rgba(0,0,0,.25)]">
              <i className="fa-solid fa-rocket" />
            </div>
            <div className="absolute bottom-0 right-0 h-10 w-36 rounded-tl-full bg-gradient-to-r from-[#ffb1a5]/0 to-[#ffb1a5]/50" />
          </section>
        </section>

        {planModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-xl border border-[#e6e9f1] bg-white p-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="text-xs font-extrabold text-[#171b2b]">
                  Analytics Pro Plan
                </h3>
                <button
                  type="button"
                  onClick={() => setPlanModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>
              <p className="mt-2.5 text-[10px] leading-relaxed text-[#47516c]">
                Real-time visit tracking is active via Supabase{' '}
                <code>analytics_events</code>. You can also connect Google
                Analytics 4 in Settings for search console &amp; ad attribution.
              </p>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPlanModalOpen(false)}
                  className="rounded-md bg-[#a40b21] px-3.5 py-1.5 text-[10px] font-bold text-white hover:bg-[#82081a]"
                >
                  Got It
                </button>
              </div>
            </div>
          </div>
        )}

        {toast && (
          <div
            role="status"
            className="fixed bottom-4 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-lg bg-[#171b2b] px-3.5 py-2.5 text-[10px] font-semibold text-white shadow-xl"
          >
            <i className="fa-solid fa-circle-info text-[#ffd52c]" />
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast('')}
              className="ml-1 text-white/70 hover:text-white"
              aria-label="Close notification"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        )}

        <p className="px-1 pb-1 text-[8px] text-[#9096a8]">
          Live analytics overview · Powered by real client page visits in
          Supabase.
        </p>
      </div>
    </main>
  );
}