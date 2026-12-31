import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  Eye,
  Flame,
  Globe,
  MapPin,
  Monitor,
  RefreshCw,
  Send,
  Smartphone,
  Target,
  Users,
} from 'lucide-react';
import { fetchCloudVisits } from '../lib/supabase';
import { PageVisitRecord } from '../types/wedding';

interface AdminAnalyticsPanelProps {
  shopSlug: string;
}

type DateRangeKey = 'today' | '7d' | '30d' | 'all';

const SOURCE_LABELS: Record<string, { label: string; color: string }> = {
  facebook: { label: 'Facebook / Boost Page', color: '#1877f2' },
  telegram: { label: 'Telegram', color: '#0088cc' },
  tiktok: { label: 'TikTok', color: '#111827' },
  google: { label: 'Google Search', color: '#ea4335' },
  direct: { label: 'ចូលផ្ទាល់តាមលីង (Direct)', color: '#b8872b' },
  other: { label: 'ប្រភពផ្សេងៗ', color: '#6b7280' },
};

function getSinceIso(range: DateRangeKey): string | undefined {
  const now = new Date();
  if (range === 'today') {
    // Cambodia time UTC+7 start of day
    const khOffsetMs = 7 * 60 * 60 * 1000;
    const khNow = new Date(now.getTime() + khOffsetMs);
    const khMidnight = Date.UTC(
      khNow.getUTCFullYear(),
      khNow.getUTCMonth(),
      khNow.getUTCDate()
    );
    return new Date(khMidnight - khOffsetMs).toISOString();
  }
  if (range === '7d') {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  }
  if (range === '30d') {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  }
  return undefined;
}

export const AdminAnalyticsPanel: React.FC<AdminAnalyticsPanelProps> = ({
  shopSlug,
}) => {
  const [range, setRange] = useState<DateRangeKey>('30d');
  const [visits, setVisits] = useState<PageVisitRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedProvinces, setCopiedProvinces] = useState(false);

  const loadVisits = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchCloudVisits(shopSlug, getSinceIso(range));
      setVisits(data);
    } catch (err) {
      console.error('Failed to load analytics visits:', err);
    } finally {
      setLoading(false);
    }
  }, [shopSlug, range]);

  useEffect(() => {
    loadVisits();
  }, [loadVisits]);

  const metrics = useMemo(() => {
    const pageViews = visits.filter((v) => v.eventType === 'page_view');
    const cardViews = visits.filter((v) => v.eventType === 'card_view');
    const telegramClicks = visits.filter(
      (v) => v.eventType === 'telegram_click'
    );

    const uniqueVisitorIds = new Set(visits.map((v) => v.visitorId));

    // Province stats based on unique visitors + total page views
    const provinceMap = new Map<
      string,
      { visitors: Set<string>; views: number; leads: number }
    >();
    const deviceMap: Record<'mobile' | 'tablet' | 'desktop', Set<string>> = {
      mobile: new Set(),
      tablet: new Set(),
      desktop: new Set(),
    };
    const sourceMap = new Map<string, Set<string>>();

    for (const v of visits) {
      const prov = v.province || 'មិនស្គាល់';
      if (!provinceMap.has(prov)) {
        provinceMap.set(prov, { visitors: new Set(), views: 0, leads: 0 });
      }
      const entry = provinceMap.get(prov)!;
      entry.visitors.add(v.visitorId);
      if (v.eventType === 'page_view') entry.views += 1;
      if (v.eventType === 'telegram_click') entry.leads += 1;

      if (v.deviceType in deviceMap) {
        deviceMap[v.deviceType].add(v.visitorId);
      }

      const src = v.source || 'direct';
      if (!sourceMap.has(src)) sourceMap.set(src, new Set());
      sourceMap.get(src)!.add(v.visitorId);
    }

    const totalUnique = uniqueVisitorIds.size;

    const provinces = Array.from(provinceMap.entries())
      .map(([province, stat]) => ({
        province,
        uniqueVisitors: stat.visitors.size,
        views: stat.views || stat.visitors.size,
        leads: stat.leads,
        percent:
          totalUnique > 0
            ? Math.round((stat.visitors.size / totalUnique) * 100)
            : 0,
      }))
      .sort((a, b) => b.uniqueVisitors - a.uniqueVisitors);

    const khProvincesOnly = provinces.filter(
      (p) => !p.province.startsWith('ក្រៅប្រទេស')
    );

    const devices = [
      {
        key: 'mobile',
        label: 'ទូរស័ព្ទដៃ (Smartphone)',
        count: deviceMap.mobile.size,
      },
      {
        key: 'desktop',
        label: 'កុំព្យូទ័រ (PC / Laptop)',
        count: deviceMap.desktop.size,
      },
      {
        key: 'tablet',
        label: 'ថេប្លេត (Tablet)',
        count: deviceMap.tablet.size,
      },
    ].filter((d) => d.count > 0 || d.key !== 'tablet');

    const sources = Array.from(sourceMap.entries())
      .map(([key, set]) => ({
        key,
        label: SOURCE_LABELS[key]?.label || key,
        color: SOURCE_LABELS[key]?.color || '#6b7280',
        count: set.size,
        percent: totalUnique > 0 ? Math.round((set.size / totalUnique) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // Top viewed & clicked cards
    const cardMap = new Map<
      string,
      { code: string; name: string; views: number; telegramClicks: number }
    >();
    for (const v of visits) {
      if (v.eventType === 'card_view' || v.eventType === 'telegram_click') {
        const key = v.cardCode || v.cardName || 'unknown';
        if (!cardMap.has(key)) {
          cardMap.set(key, {
            code: v.cardCode,
            name: v.cardName || v.cardCode,
            views: 0,
            telegramClicks: 0,
          });
        }
        const c = cardMap.get(key)!;
        if (v.eventType === 'card_view') c.views += 1;
        if (v.eventType === 'telegram_click') c.telegramClicks += 1;
      }
    }

    const topCards = Array.from(cardMap.values())
      .sort(
        (a, b) =>
          b.telegramClicks * 3 + b.views - (a.telegramClicks * 3 + a.views)
      )
      .slice(0, 10);

    return {
      totalUnique,
      pageViewsCount: pageViews.length,
      cardViewsCount: cardViews.length,
      telegramClicksCount: telegramClicks.length,
      provinces,
      topBoostTargets: khProvincesOnly.slice(0, 5),
      devices,
      sources,
      topCards,
    };
  }, [visits]);

  const handleCopyBoostProvinces = async () => {
    const text = metrics.topBoostTargets
      .map((p, i) => `${i + 1}. ${p.province} (${p.uniqueVisitors} នាក់ - ${p.percent}%)`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedProvinces(true);
      setTimeout(() => setCopiedProvinces(false), 2200);
    } catch {
      window.prompt('ខេត្តគោលដៅសម្រាប់ Boost Page៖', text);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      {/* Range Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {(
            [
              ['today', 'ថ្ងៃនេះ'],
              ['7d', '៧ ថ្ងៃចុងក្រោយ'],
              ['30d', '៣០ ថ្ងៃចុងក្រោយ'],
              ['all', 'ទាំងអស់'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`qty-pill ${range === key ? 'active' : ''}`}
              onClick={() => setRange(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={loadVisits}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? 'spin-icon' : undefined} />
          <span>{loading ? 'កំពុងទាញទិន្នន័យ...' : 'ធ្វើបច្ចុប្បន្នភាព'}</span>
        </button>
      </div>

      {/* 4 Analytics KPI Cards */}
      <div className="admin-stats-grid" style={{ margin: 0 }}>
        <div className="admin-stat-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 13,
              color: 'var(--ink-muted)',
            }}
          >
            <Users size={15} color="#b8872b" />
            <span>អ្នកចូលមើលពិត (Unique)</span>
          </div>
          <div
            style={{
              fontSize: 28,
              fontWeight: 700,
              color: 'var(--navy-900)',
              marginTop: 4,
            }}
          >
            {metrics.totalUnique.toLocaleString()}
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            ចំនួននាក់ដែលចូលមើលវេបសាយ
          </div>
        </div>

        <div className="admin-stat-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 13,
              color: 'var(--ink-muted)',
            }}
          >
            <BarChart3 size={15} color="#1f5f8b" />
            <span>ចំនួនចូលមើលសរុប (Visits)</span>
          </div>
          <div
            style={{
              fontSize: 28,
              fontWeight: 700,
              color: '#1f5f8b',
              marginTop: 4,
            }}
          >
            {metrics.pageViewsCount.toLocaleString()}
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            សរុបដងដែលភ្ញៀវបើកទំព័រហាង
          </div>
        </div>

        <div className="admin-stat-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 13,
              color: 'var(--ink-muted)',
            }}
          >
            <Eye size={15} color="#7a2631" />
            <span>ចុចមើលម៉ូដធៀប (Card Views)</span>
          </div>
          <div
            style={{
              fontSize: 28,
              fontWeight: 700,
              color: 'var(--burgundy-700)',
              marginTop: 4,
            }}
          >
            {metrics.cardViewsCount.toLocaleString()}
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            ចំនួនដងដែលភ្ញៀវចុចមើលតម្លៃ &amp; រូប
          </div>
        </div>

        <div className="admin-stat-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 13,
              color: 'var(--ink-muted)',
            }}
          >
            <Send size={15} color="#1e6f43" />
            <span>ចុចកុម្ម៉ង់ Telegram</span>
          </div>
          <div
            style={{
              fontSize: 28,
              fontWeight: 700,
              color: '#1e6f43',
              marginTop: 4,
            }}
          >
            {metrics.telegramClicksCount.toLocaleString()}
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            អតិថិជនចុចប៊ូតុងផ្ញើសារកុម្ម៉ង់
          </div>
        </div>
      </div>

      {/* Cambodia Province Ranking for Facebook Page Boost */}
      <div className="analytics-panel-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div>
            <h3
              style={{
                margin: 0,
                fontSize: 17,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <MapPin size={19} color="#7a2631" />
              <span>ស្ថិតិអ្នកចូលមើលតាមខេត្ត-ក្រុង (សម្រាប់ Boost Page)</span>
            </h3>
            <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 2 }}>
              ចាប់ទីតាំងខេត្តដោយស្វ័យប្រវត្តិតាម Cloudflare Edge — ជួយបងជ្រើសខេត្តចាក់ Boost Facebook ឲ្យចំភ្ញៀវពិត
            </div>
          </div>

          {metrics.topBoostTargets.length > 0 && (
            <button
              type="button"
              className="btn btn-gold btn-sm"
              onClick={handleCopyBoostProvinces}
            >
              {copiedProvinces ? <Check size={14} /> : <Copy size={14} />}
              <span>
                {copiedProvinces ? 'បាន Copy ខេត្តគោលដៅ!' : 'Copy ខេត្តសម្រាប់ Boost'}
              </span>
            </button>
          )}
        </div>

        {metrics.topBoostTargets.length > 0 && (
          <div className="boost-recommendation-box">
            <Target size={18} color="#176038" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong style={{ color: '#176038' }}>
                🎯 ខេត្តគោលដៅល្អបំផុតសម្រាប់ Boost Facebook Page៖{' '}
              </strong>
              <span>
                {metrics.topBoostTargets
                  .map((p) => `${p.province} (${p.percent}%)`)
                  .join(' • ')}
              </span>
            </div>
          </div>
        )}

        {loading ? (
          <div style={{ padding: 28, textAlign: 'center', color: 'var(--ink-muted)' }}>
            កំពុងផ្ទុកស្ថិតិខេត្ត-ក្រុង...
          </div>
        ) : metrics.provinces.length === 0 ? (
          <div
            style={{
              padding: '28px 16px',
              textAlign: 'center',
              color: 'var(--ink-secondary)',
              background: 'var(--bg-ivory)',
              borderRadius: 14,
              border: '1px dashed var(--border-gold)',
            }}
          >
            មិនទាន់មានទិន្នន័យអ្នកចូលមើលក្នុងរយៈពេលនេះទេ — សាកបើកទំព័រហាងលើទូរស័ព្ទ ឬផ្ញើលីងឲ្យភ្ញៀវ នោះឈ្មោះខេត្តនឹងលោតចូលទីនេះភ្លាមៗ!
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 11 }}>
            {metrics.provinces.map((item, idx) => (
              <div key={item.province} className="analytics-bar-row">
                <div className="analytics-bar-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="analytics-rank-badge">{idx + 1}</span>
                    <strong style={{ fontSize: 14 }}>{item.province}</strong>
                    {item.leads > 0 && (
                      <span
                        className="status-pill"
                        style={{
                          background: '#e2f6ea',
                          color: '#1e6f43',
                          fontSize: 11,
                          padding: '2px 8px',
                        }}
                      >
                        កុម្ម៉ង់ {item.leads}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                    {item.uniqueVisitors.toLocaleString()} នាក់{' '}
                    <span style={{ color: 'var(--gold-600)', fontWeight: 600 }}>
                      ({item.percent}%)
                    </span>
                  </div>
                </div>
                <div className="analytics-bar-track">
                  <div
                    className="analytics-bar-fill"
                    style={{ width: `${Math.max(item.percent, 4)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Devices & Traffic Sources */}
      <div className="analytics-two-col">
        <div className="analytics-panel-card">
          <h3
            style={{
              margin: '0 0 14px',
              fontSize: 16,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Smartphone size={18} color="#b8872b" />
            <span>ឧបករណ៍ដែលភ្ញៀវប្រើប្រាស់</span>
          </h3>
          {metrics.totalUnique === 0 ? (
            <div style={{ color: 'var(--ink-muted)', fontSize: 13.5 }}>
              មិនទាន់មានទិន្នន័យ
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {metrics.devices.map((d) => {
                const pct =
                  metrics.totalUnique > 0
                    ? Math.round((d.count / metrics.totalUnique) * 100)
                    : 0;
                return (
                  <div key={d.key} className="analytics-bar-row">
                    <div className="analytics-bar-head">
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontWeight: 600,
                          fontSize: 13.5,
                        }}
                      >
                        {d.key === 'desktop' ? (
                          <Monitor size={15} color="#1f5f8b" />
                        ) : (
                          <Smartphone size={15} color="#7a2631" />
                        )}
                        <span>{d.label}</span>
                      </span>
                      <span style={{ fontSize: 13, fontWeight: 700 }}>
                        {d.count} នាក់ ({pct}%)
                      </span>
                    </div>
                    <div className="analytics-bar-track">
                      <div
                        className="analytics-bar-fill"
                        style={{
                          width: `${Math.max(pct, d.count > 0 ? 5 : 0)}%`,
                          background:
                            d.key === 'desktop'
                              ? 'linear-gradient(90deg, #1f5f8b, #3a82b5)'
                              : undefined,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="analytics-panel-card">
          <h3
            style={{
              margin: '0 0 14px',
              fontSize: 16,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Globe size={18} color="#1877f2" />
            <span>ប្រភពអ្នកចូលមើល (មកពីណាខ្លះ)</span>
          </h3>
          {metrics.sources.length === 0 ? (
            <div style={{ color: 'var(--ink-muted)', fontSize: 13.5 }}>
              មិនទាន់មានទិន្នន័យ
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {metrics.sources.map((s) => (
                <div key={s.key} className="analytics-bar-row">
                  <div className="analytics-bar-head">
                    <span style={{ fontWeight: 600, fontSize: 13.5 }}>
                      {s.label}
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>
                      {s.count} នាក់ ({s.percent}%)
                    </span>
                  </div>
                  <div className="analytics-bar-track">
                    <div
                      className="analytics-bar-fill"
                      style={{
                        width: `${Math.max(s.percent, 5)}%`,
                        background: s.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Top Viewed & Ordered Cards */}
      <div className="analytics-panel-card">
        <h3
          style={{
            margin: '0 0 12px',
            fontSize: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Flame size={18} color="#c2410c" />
          <span>ម៉ូដធៀបដែលភ្ញៀវចូលមើល និងចុចកុម្ម៉ង់ច្រើនជាងគេ (ល្អសម្រាប់យកទៅ Boost)</span>
        </h3>
        {metrics.topCards.length === 0 ? (
          <div style={{ color: 'var(--ink-muted)', fontSize: 13.5 }}>
            មិនទាន់មានភ្ញៀវចុចមើលម៉ូដធៀបក្នុងរយៈពេលនេះទេ។
          </div>
        ) : (
          <div className="pricing-table-scroll">
            <table className="luxury-table" style={{ minWidth: 520 }}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>កូដម៉ូដ</th>
                  <th>ឈ្មោះម៉ូដធៀប</th>
                  <th>ចំនួនចុចមើល</th>
                  <th>ចុចកុម្ម៉ង់ Telegram</th>
                </tr>
              </thead>
              <tbody>
                {metrics.topCards.map((c, idx) => (
                  <tr key={`${c.code}-${idx}`}>
                    <td style={{ fontWeight: 700 }}>{idx + 1}</td>
                    <td>
                      <span className="badge-code">{c.code || '—'}</span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{c.name}</td>
                    <td>{c.views.toLocaleString()} ដង</td>
                    <td>
                      <strong style={{ color: '#1e6f43' }}>
                        {c.telegramClicks.toLocaleString()} ដង
                      </strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
