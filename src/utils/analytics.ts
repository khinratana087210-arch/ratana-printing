import { WeddingCard } from '../types/wedding';
import { getLowestUnitPrice } from './storage';

const VISITOR_ID_KEY = 'rp_visitor_id_v1';
const GEO_CACHE_KEY = 'rp_geo_cache_v1';

export interface VisitorGeoInfo {
  country: string;
  province: string;
  city: string;
}

const KH_REGION_CODE_MAP: Record<string, string> = {
  '1': 'បន្ទាយមានជ័យ',
  '01': 'បន្ទាយមានជ័យ',
  '2': 'បាត់ដំបង',
  '02': 'បាត់ដំបង',
  '3': 'កំពង់ចាម',
  '03': 'កំពង់ចាម',
  '4': 'កំពង់ឆ្នាំង',
  '04': 'កំពង់ឆ្នាំង',
  '5': 'កំពង់ស្ពឺ',
  '05': 'កំពង់ស្ពឺ',
  '6': 'កំពង់ធំ',
  '06': 'កំពង់ធំ',
  '7': 'កំពត',
  '07': 'កំពត',
  '8': 'កណ្តាល',
  '08': 'កណ្តាល',
  '9': 'កោះកុង',
  '09': 'កោះកុង',
  '10': 'ក្រចេះ',
  '11': 'មណ្ឌលគិរី',
  '12': 'ភ្នំពេញ',
  '13': 'ព្រះវិហារ',
  '14': 'ព្រៃវែង',
  '15': 'ពោធិ៍សាត់',
  '16': 'រតនគិរី',
  '17': 'សៀមរាប',
  '18': 'ព្រះសីហនុ',
  '19': 'ស្ទឹងត្រែង',
  '20': 'ស្វាយរៀង',
  '21': 'តាកែវ',
  '22': 'ឧត្តរមានជ័យ',
  '23': 'កែប',
  '24': 'ប៉ៃលិន',
  '25': 'ត្បូងឃ្មុំ',
};

const KH_NAME_PATTERNS: [RegExp, string][] = [
  [/phnom\s*penh/i, 'ភ្នំពេញ'],
  [/siem\s*reab|siem\s*reap/i, 'សៀមរាប'],
  [/battambang|batdambang/i, 'បាត់ដំបង'],
  [/kampong\s*cham|kompong\s*cham/i, 'កំពង់ចាម'],
  [/kandal|ta\s*khmau/i, 'កណ្តាល'],
  [/sihanouk|preah\s*seihanu/i, 'ព្រះសីហនុ'],
  [/takeo|takaev/i, 'តាកែវ'],
  [/banteay\s*meanchey|poipet|sisophon/i, 'បន្ទាយមានជ័យ'],
  [/kampong\s*speu|kompong\s*speu/i, 'កំពង់ស្ពឺ'],
  [/kampong\s*thom|kompong\s*thom/i, 'កំពង់ធំ'],
  [/kampong\s*chhnang|kompong\s*chhnang/i, 'កំពង់ឆ្នាំង'],
  [/kampot/i, 'កំពត'],
  [/prey\s*veng/i, 'ព្រៃវែង'],
  [/svay\s*rieng|bavet/i, 'ស្វាយរៀង'],
  [/pursat|pousat/i, 'ពោធិ៍សាត់'],
  [/kratie|kracheh/i, 'ក្រចេះ'],
  [/tboung\s*khmum|tbong\s*khmum/i, 'ត្បូងឃ្មុំ'],
  [/koh\s*kong/i, 'កោះកុង'],
  [/preah\s*vihear/i, 'ព្រះវិហារ'],
  [/stung\s*treng|stueng\s*traeng/i, 'ស្ទឹងត្រែង'],
  [/ratanakiri|rotanokiri/i, 'រតនគិរី'],
  [/mondulkiri|mondol\s*kiri/i, 'មណ្ឌលគិរី'],
  [/oddar\s*meanchey|otdar\s*meanchey/i, 'ឧត្តរមានជ័យ'],
  [/kep|kaeb/i, 'កែប'],
  [/pailin/i, 'ប៉ៃលិន'],
];

const COUNTRY_KH_NAMES: Record<string, string> = {
  KH: 'កម្ពុជា',
  TH: 'ថៃ',
  VN: 'វៀតណាម',
  KR: 'កូរ៉េខាងត្បូង',
  JP: 'ជប៉ុន',
  US: 'អាមេរិក',
  AU: 'អូស្ត្រាលី',
  FR: 'បារាំង',
  CA: 'កាណាដា',
  SG: 'សិង្ហបុរី',
  MY: 'ម៉ាឡេស៊ី',
  CN: 'ចិន',
};

export function mapCambodiaProvinceToKhmer(
  country: string,
  region: string,
  regionCode: string,
  city: string
): string {
  const cc = (country || 'KH').toUpperCase();
  if (cc !== 'KH') {
    const label = COUNTRY_KH_NAMES[cc] || cc;
    return `ក្រៅប្រទេស (${label})`;
  }

  const byCode = KH_REGION_CODE_MAP[(regionCode || '').trim()];
  if (byCode) return byCode;

  const combined = `${region || ''} ${city || ''}`.trim();
  for (const [pattern, khName] of KH_NAME_PATTERNS) {
    if (pattern.test(combined)) return khName;
  }

  if (region && region.trim()) return region.trim();
  if (city && city.trim()) return city.trim();
  return 'កម្ពុជា (ផ្សេងៗ)';
}

export function getOrCreateVisitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing && existing.length >= 6) return existing;
    const generated = `v_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 10)}`;
    localStorage.setItem(VISITOR_ID_KEY, generated);
    return generated;
  } catch {
    return `v_${Date.now().toString(36)}`;
  }
}

export function detectDeviceType(): 'mobile' | 'tablet' | 'desktop' {
  const ua = navigator.userAgent || '';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (window.innerWidth > 680 && window.innerWidth <= 1024 && 'ontouchstart' in window)) {
    return 'tablet';
  }
  if (/Mobi|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua) || window.innerWidth <= 680) {
    return 'mobile';
  }
  return 'desktop';
}

export function detectTrafficSource(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const utm = (params.get('utm_source') || '').toLowerCase();
    if (params.has('fbclid') || utm.includes('facebook') || utm === 'fb') {
      return 'facebook';
    }
    if (utm.includes('tiktok')) return 'tiktok';
    if (utm.includes('telegram') || utm === 'tg') return 'telegram';
    if (utm.includes('google')) return 'google';

    const ref = (document.referrer || '').toLowerCase();
    const ua = (navigator.userAgent || '').toLowerCase();
    if (ref.includes('facebook.com') || ref.includes('fb.com') || ref.includes('m.facebook') || ref.includes('l.facebook') || ua.includes('fban') || ua.includes('fbav')) {
      return 'facebook';
    }
    if (ref.includes('t.me') || ref.includes('telegram')) {
      return 'telegram';
    }
    if (ref.includes('tiktok.com') || ua.includes('musical_ly') || ua.includes('tiktok')) {
      return 'tiktok';
    }
    if (ref.includes('google.')) {
      return 'google';
    }
    if (ref && !ref.includes(window.location.hostname.toLowerCase())) {
      return 'other';
    }
    return 'direct';
  } catch {
    return 'direct';
  }
}

export async function fetchVisitorGeo(): Promise<VisitorGeoInfo> {
  try {
    const cached = sessionStorage.getItem(GEO_CACHE_KEY);
    if (cached) {
      return JSON.parse(cached) as VisitorGeoInfo;
    }
  } catch {
    // ignore storage errors
  }

  try {
    const res = await fetch('/api/geo', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as {
        country?: string;
        region?: string;
        regionCode?: string;
        city?: string;
      };
      const country = (data.country || 'KH').toUpperCase();
      const province = mapCambodiaProvinceToKhmer(
        country,
        data.region || '',
        data.regionCode || '',
        data.city || ''
      );
      const info: VisitorGeoInfo = {
        country,
        province,
        city: data.city || '',
      };
      try {
        sessionStorage.setItem(GEO_CACHE_KEY, JSON.stringify(info));
      } catch {
        // ignore
      }
      return info;
    }
  } catch {
    // Local dev or offline fallback
  }

  return { country: 'KH', province: 'ភ្នំពេញ', city: '' };
}

// ---- Meta Pixel (Facebook) & Google Analytics 4 Helpers ----
declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __rpLoadedMetaPixel?: string;
    __rpLoadedGaId?: string;
  }
}

export function initTrackingPixels(
  metaPixelId?: string,
  gaMeasurementId?: string
): void {
  const cleanPixel = (metaPixelId || '').trim();
  if (/^\d{6,20}$/.test(cleanPixel) && window.__rpLoadedMetaPixel !== cleanPixel) {
    window.__rpLoadedMetaPixel = cleanPixel;
    if (!window.fbq) {
      const fbqFn = function (...args: unknown[]) {
        (fbqFn as unknown as { callMethod?: (...a: unknown[]) => void; queue: unknown[] })
          .callMethod
          ? (fbqFn as unknown as { callMethod: (...a: unknown[]) => void }).callMethod(...args)
          : (fbqFn as unknown as { queue: unknown[] }).queue.push(args);
      };
      (fbqFn as unknown as { queue: unknown[]; loaded: boolean; version: string; push: unknown }).queue = [];
      (fbqFn as unknown as { loaded: boolean }).loaded = true;
      (fbqFn as unknown as { version: string }).version = '2.0';
      (fbqFn as unknown as { push: unknown }).push = fbqFn;
      window.fbq = fbqFn;
      window._fbq = fbqFn;

      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(script);
    }
    window.fbq('init', cleanPixel);
    window.fbq('track', 'PageView');
  }

  const cleanGa = (gaMeasurementId || '').trim().toUpperCase();
  if (/^G-[A-Z0-9]{4,20}$/.test(cleanGa) && window.__rpLoadedGaId !== cleanGa) {
    window.__rpLoadedGaId = cleanGa;
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanGa)}`;
    document.head.appendChild(script);

    window.dataLayer = window.dataLayer || [];
    if (!window.gtag) {
      window.gtag = function (...args: unknown[]) {
        window.dataLayer?.push(args);
      };
    }
    window.gtag('js', new Date());
    window.gtag('config', cleanGa);
  }
}

export function trackPixelCardView(card: WeddingCard): void {
  const lowest = getLowestUnitPrice(card);
  try {
    if (window.fbq) {
      window.fbq('track', 'ViewContent', {
        content_ids: [card.code],
        content_name: card.name,
        content_type: 'product',
        currency: 'KHR',
        value: lowest,
      });
    }
    if (window.gtag) {
      window.gtag('event', 'view_item', {
        currency: 'KHR',
        value: lowest,
        items: [{ item_id: card.code, item_name: card.name, price: lowest }],
      });
    }
  } catch {
    // Non-blocking
  }
}

export function trackPixelTelegramOrder(
  card: WeddingCard,
  totalKHR: number,
  qty: number
): void {
  try {
    if (window.fbq) {
      window.fbq('track', 'Contact', {
        content_ids: [card.code],
        content_name: card.name,
        currency: 'KHR',
        value: totalKHR,
        num_items: qty,
      });
    }
    if (window.gtag) {
      window.gtag('event', 'generate_lead', {
        currency: 'KHR',
        value: totalKHR,
        item_id: card.code,
        item_name: card.name,
      });
    }
  } catch {
    // Non-blocking
  }
}
