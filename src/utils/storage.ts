import {
  AddonOption,
  CustomerOrder,
  PriceTier,
  PromoRule,
  ShopSettings,
  WeddingCard,
} from '../types/wedding';

export const STORAGE_KEYS = {
  CARDS: 'sm_wedding_cards_v3',
  FAVORITES: 'sm_wedding_favorites_v3',
  ORDERS: 'sm_wedding_orders_v3',
  SETTINGS: 'sm_wedding_settings_v3',
} as const;

export function resolveAssetUrl(path: string): string {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const base = import.meta.env.BASE_URL || '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = path.replace(/^\/+/, '');
  return `${cleanBase}${cleanPath}`;
}

export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error('Failed to save to localStorage:', err);
  }
}

export function getLowestUnitPrice(card: WeddingCard): number {
  if (!card.pricingTiers.length) return 0;
  return Math.min(...card.pricingTiers.map((t) => t.unitPrice));
}

export function getHighestUnitPrice(card: WeddingCard): number {
  if (!card.pricingTiers.length) return 0;
  return Math.max(...card.pricingTiers.map((t) => t.unitPrice));
}

export function getActivePriceTier(
  card: WeddingCard,
  quantity: number
): PriceTier | null {
  if (!card.pricingTiers.length) return null;
  const sorted = [...card.pricingTiers].sort((a, b) => a.minQty - b.minQty);

  if (card.isFlatPackage) {
    return sorted[0];
  }

  // Check from highest minQty downward so shared boundaries (e.g. 100-300 & 300-500)
  // give the customer the better tier at 300 and 500.
  for (let i = sorted.length - 1; i >= 0; i--) {
    const tier = sorted[i];
    const withinMin = quantity >= tier.minQty;
    const withinMax = tier.maxQty === null || quantity <= tier.maxQty;
    if (withinMin && withinMax) {
      return tier;
    }
  }

  if (quantity < sorted[0].minQty) {
    return sorted[0];
  }
  return sorted[sorted.length - 1];
}

export function getUnlockedPromos(
  card: WeddingCard,
  quantity: number
): PromoRule[] {
  if (!card.promoRules?.length) return [];
  const sorted = [...card.promoRules].sort((a, b) => a.minQty - b.minQty);
  return sorted.filter((rule) => quantity >= rule.minQty);
}

export function getNextPromoRule(
  card: WeddingCard,
  quantity: number
): PromoRule | null {
  if (!card.promoRules?.length) return null;
  const sorted = [...card.promoRules].sort((a, b) => a.minQty - b.minQty);
  return sorted.find((rule) => quantity < rule.minQty) || null;
}

export function calculateOrderEstimate(
  card: WeddingCard,
  quantity: number,
  selectedAddonIds: string[],
  availableAddons: AddonOption[],
  selectedTierId?: string
) {
  const safeQty = card.isFlatPackage
    ? 1
    : Math.max(
        card.minOrderQty,
        Number.isFinite(quantity) ? Math.floor(quantity) : card.minOrderQty
      );

  const activeTier = card.isFlatPackage
    ? card.pricingTiers.find((t) => t.id === selectedTierId) ||
      card.pricingTiers[0] ||
      null
    : getActivePriceTier(card, safeQty);

  const unitPrice = activeTier ? activeTier.unitPrice : 0;
  const baseTotal = card.isFlatPackage
    ? unitPrice
    : Math.round(unitPrice * safeQty);

  const selectedAddons = availableAddons
    .filter((addon) => selectedAddonIds.includes(addon.id))
    .map((addon) => {
      const total = addon.flatPrice
        ? addon.flatPrice
        : Math.round((addon.pricePerUnit || 0) * safeQty);
      return {
        id: addon.id,
        name: addon.name,
        total,
      };
    });

  const addonsTotal = selectedAddons.reduce((sum, a) => sum + a.total, 0);
  const totalPrice = baseTotal + addonsTotal;
  const unlockedPromos = getUnlockedPromos(card, safeQty);
  const nextPromo = getNextPromoRule(card, safeQty);

  return {
    quantity: safeQty,
    activeTier,
    unitPrice,
    baseTotal,
    selectedAddons,
    addonsTotal,
    totalPrice,
    unlockedPromos,
    nextPromo,
  };
}

export function formatRiel(amountKHR: number): string {
  return `${Math.round(amountKHR).toLocaleString('en-US')}៛`;
}

export function formatApproxUSD(amountKHR: number, rate = 4000): string {
  const usd = amountKHR / (rate || 4000);
  return `$${usd.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function generateOrderCode(existingCount: number): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const seq = String(existingCount + 101).padStart(3, '0');
  return `SM-${yy}${mm}-${seq}`;
}

export function buildOrderTelegramMessage(
  order: CustomerOrder,
  settings: ShopSettings
): string {
  const lines = [
    `✨ ការកុម្ម៉ង់ធៀបថ្មី — ${settings.shopName}`,
    `━━━━━━━━━━━━━━━━━━`,
    `• លេខកូដកុម្ម៉ង់៖ ${order.orderCode}`,
    `• ម៉ូដធៀប៖ ${order.cardName} (${order.cardCode})`,
    `• ពណ៌ដែលជ្រើស៖ ${order.selectedColor}`,
    order.isFlatPackage
      ? `• កញ្ចប់សេវាកម្ម៖ ${formatRiel(order.unitPrice)}`
      : `• ចំនួនសន្លឹក៖ ${order.quantity.toLocaleString()} សន្លឹក (${formatRiel(order.unitPrice)}/សន្លឹក)`,
  ];

  if (order.unlockedPromos?.length) {
    lines.push(`• ប្រូម៉ូសិនដែលទទួលបាន៖ ${order.unlockedPromos.join(' | ')}`);
  }

  if (order.selectedAddons.length > 0) {
    lines.push(
      `• សេវាកម្មបន្ថែម៖ ${order.selectedAddons
        .map((a) => `${a.name} (+${formatRiel(a.total)})`)
        .join(', ')}`
    );
  }

  lines.push(
    `• តម្លៃសរុបប៉ាន់ស្មាន៖ ${formatRiel(order.totalPrice)} (ប្រមាណ ${formatApproxUSD(order.totalPrice, settings.exchangeRate)})`,
    `━━━━━━━━━━━━━━━━━━`,
    `• ឈ្មោះអតិថិជន៖ ${order.customerName}`,
    `• លេខទូរស័ព្ទ៖ ${order.customerPhone}`
  );

  if (order.eventType === 'wedding' && (order.groomName || order.brideName)) {
    lines.push(
      `• គូស្វាមីភរិយា៖ ${order.groomName || '—'} & ${order.brideName || '—'}`
    );
  } else if (order.hostName) {
    lines.push(`• ម្ចាស់កម្មវិធី៖ ${order.hostName}`);
  }

  if (order.weddingDate) {
    lines.push(`• ថ្ងៃប្រារព្ធកម្មវិធី៖ ${order.weddingDate}`);
  }
  if (order.deliveryAddress) {
    lines.push(`• ទីតាំងដឹកជញ្ជូន៖ ${order.deliveryAddress}`);
  }
  if (order.notes) {
    lines.push(`• កំណត់ចំណាំ៖ ${order.notes}`);
  }

  return lines.join('\n');
}

export function buildTelegramUrl(username: string, message: string): string {
  const cleanHandle = username
    .replace(/^https?:\/\/(www\.)?t\.me\//i, '')
    .replace(/^@/, '')
    .replace(/\/.*$/, '')
    .trim();
  return `https://t.me/${cleanHandle}?text=${encodeURIComponent(message)}`;
}

export async function compressImageFile(
  file: File,
  maxWidth = 1200,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
