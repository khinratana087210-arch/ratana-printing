import { createClient } from '@supabase/supabase-js';
import {
  AdminProfile,
  CustomerOrder,
  LicenseKeyRecord,
  OrderStatus,
  PageVisitRecord,
  ShopSettings,
  VisitEventType,
  WeddingCard,
} from '../types/wedding';
import { compressImageFile } from '../utils/storage';

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ||
  'https://dhzhqsrgxdqofnlusypq.supabase.co';
const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_QiZmV6n312G-RF1fPsrw2Q_pYYgxx0s';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

// ---- Row Mappers ----
interface CardRow {
  id: string;
  code: string;
  name: string;
  event_type: WeddingCard['eventType'];
  category: WeddingCard['category'];
  price_range: WeddingCard['priceRange'];
  tagline: string;
  description: string;
  promotion_description: string;
  promo_rules: WeddingCard['promoRules'];
  images: string[];
  badge: string | null;
  paper_type: string;
  dimensions: string;
  lead_time: string;
  min_order_qty: number;
  includes: string[];
  pricing_tiers: WeddingCard['pricingTiers'];
  is_flat_package: boolean;
  colors: WeddingCard['colors'];
  featured: boolean;
  available: boolean;
  created_at: string;
}

interface SettingsRow {
  slug?: string;
  id?: number;
  shop_name: string;
  shop_subtitle: string;
  phone: string;
  telegram_username: string;
  facebook_page: string;
  address: string;
  map_url?: string;
  logo_url?: string;
  hero_image_url?: string;
  meta_pixel_id?: string;
  ga_measurement_id?: string;
  working_hours: string;
  exchange_rate: number;
  is_active?: boolean;
}

interface OrderRow {
  id: string;
  order_code: string;
  created_at: string;
  status: OrderStatus;
  customer_name: string;
  customer_phone: string;
  contact_channel: string;
  event_type: CustomerOrder['eventType'];
  groom_name: string;
  bride_name: string;
  host_name: string;
  wedding_date: string;
  delivery_address: string;
  notes: string;
  card_id: string;
  card_code: string;
  card_name: string;
  card_image: string;
  is_flat_package: boolean;
  selected_color: string;
  quantity: number;
  unit_price: number;
  base_total: number;
  selected_addons: CustomerOrder['selectedAddons'];
  addons_total: number;
  total_price: number;
  unlocked_promos: string[];
}

function rowToCard(row: CardRow): WeddingCard {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    eventType: row.event_type,
    category: row.category,
    priceRange: row.price_range,
    tagline: row.tagline || '',
    description: row.description || '',
    promotionDescription: row.promotion_description || '',
    promoRules: Array.isArray(row.promo_rules) ? row.promo_rules : [],
    images: Array.isArray(row.images) && row.images.length
      ? row.images
      : ['/images/card-khmer-royal.jpg'],
    badge: row.badge || undefined,
    paperType: row.paper_type || '',
    dimensions: row.dimensions || '',
    leadTime: row.lead_time || '៤ – ៦ ថ្ងៃធ្វើការ',
    minOrderQty: row.min_order_qty || 100,
    includes: Array.isArray(row.includes) ? row.includes : [],
    pricingTiers: Array.isArray(row.pricing_tiers) ? row.pricing_tiers : [],
    isFlatPackage: Boolean(row.is_flat_package),
    colors: Array.isArray(row.colors) ? row.colors : [],
    featured: Boolean(row.featured),
    available: Boolean(row.available),
    createdAt: row.created_at ? row.created_at.slice(0, 10) : '',
  };
}

function cardToRow(card: WeddingCard): Omit<CardRow, 'created_at'> & {
  updated_at: string;
} {
  return {
    id: card.id,
    code: card.code,
    name: card.name,
    event_type: card.eventType,
    category: card.category,
    price_range: card.priceRange,
    tagline: card.tagline,
    description: card.description,
    promotion_description: card.promotionDescription,
    promo_rules: card.promoRules,
    images: card.images,
    badge: card.badge || null,
    paper_type: card.paperType,
    dimensions: card.dimensions,
    lead_time: card.leadTime,
    min_order_qty: card.minOrderQty,
    includes: card.includes,
    pricing_tiers: card.pricingTiers,
    is_flat_package: Boolean(card.isFlatPackage),
    colors: card.colors,
    featured: Boolean(card.featured),
    available: Boolean(card.available),
    updated_at: new Date().toISOString(),
  };
}

function rowToSettings(row: SettingsRow): ShopSettings {
  return {
    shopName: row.shop_name,
    shopSubtitle: row.shop_subtitle,
    phone: row.phone,
    telegramUsername: row.telegram_username,
    facebookPage: row.facebook_page || '',
    address: row.address,
    mapUrl: row.map_url || '',
    logoUrl: row.logo_url || '',
    heroImageUrl: row.hero_image_url || '',
    metaPixelId: row.meta_pixel_id || '',
    gaMeasurementId: row.ga_measurement_id || '',
    workingHours: row.working_hours,
    exchangeRate: row.exchange_rate || 4000,
  };
}

function rowToOrder(row: OrderRow): CustomerOrder {
  return {
    id: row.id,
    orderCode: row.order_code,
    createdAt: row.created_at,
    status: row.status,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    contactChannel: row.contact_channel,
    eventType: row.event_type || 'wedding',
    groomName: row.groom_name || '',
    brideName: row.bride_name || '',
    hostName: row.host_name || '',
    weddingDate: row.wedding_date || '',
    deliveryAddress: row.delivery_address || '',
    notes: row.notes || '',
    cardId: row.card_id,
    cardCode: row.card_code,
    cardName: row.card_name,
    cardImage: row.card_image,
    isFlatPackage: Boolean(row.is_flat_package),
    selectedColor: row.selected_color,
    quantity: row.quantity,
    unitPrice: row.unit_price,
    baseTotal: row.base_total,
    selectedAddons: Array.isArray(row.selected_addons) ? row.selected_addons : [],
    addonsTotal: row.addons_total || 0,
    totalPrice: row.total_price,
    unlockedPromos: Array.isArray(row.unlocked_promos) ? row.unlocked_promos : [],
  };
}

// ---- Public & Admin Cloud Operations (Multi-Shop Isolated) ----
export async function fetchCloudCards(
  shopSlug = 'main'
): Promise<WeddingCard[]> {
  const { data, error } = await supabase
    .from('invitation_cards')
    .select('*')
    .eq('shop_slug', shopSlug)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as CardRow[]).map(rowToCard);
}

export async function upsertCloudCard(
  card: WeddingCard,
  shopSlug = 'main'
): Promise<WeddingCard> {
  const { data, error } = await supabase
    .from('invitation_cards')
    .upsert({ ...cardToRow(card), shop_slug: shopSlug }, { onConflict: 'id' })
    .select('*')
    .single();
  if (error) throw error;
  return rowToCard(data as CardRow);
}

export async function deleteCloudCard(cardId: string): Promise<void> {
  const { error } = await supabase
    .from('invitation_cards')
    .delete()
    .eq('id', cardId);
  if (error) throw error;
}

export async function deleteCloudCardsBulk(cardIds: string[]): Promise<void> {
  if (cardIds.length === 0) return;
  const { error } = await supabase
    .from('invitation_cards')
    .delete()
    .in('id', cardIds);
  if (error) throw error;
}

export async function toggleCloudCardAvailability(
  cardId: string,
  nextAvailable: boolean
): Promise<void> {
  const { error } = await supabase
    .from('invitation_cards')
    .update({ available: nextAvailable, updated_at: new Date().toISOString() })
    .eq('id', cardId);
  if (error) throw error;
}

export async function fetchCloudSettings(
  shopSlug = 'main'
): Promise<ShopSettings | null> {
  const { data, error } = await supabase
    .from('shops')
    .select('*')
    .eq('slug', shopSlug)
    .maybeSingle();
  if (error) throw error;
  return data ? rowToSettings(data as SettingsRow) : null;
}

export async function updateCloudSettings(
  settings: ShopSettings,
  shopSlug = 'main'
): Promise<ShopSettings> {
  const payload = {
    shop_name: settings.shopName,
    shop_subtitle: settings.shopSubtitle,
    phone: settings.phone,
    telegram_username: settings.telegramUsername,
    facebook_page: settings.facebookPage,
    address: settings.address,
    map_url: settings.mapUrl || '',
    logo_url: settings.logoUrl || '',
    hero_image_url: settings.heroImageUrl || '',
    meta_pixel_id: (settings.metaPixelId || '').trim(),
    ga_measurement_id: (settings.gaMeasurementId || '').trim().toUpperCase(),
    working_hours: settings.workingHours,
    exchange_rate: settings.exchangeRate,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('shops')
    .update(payload)
    .eq('slug', shopSlug)
    .select('*')
    .single();
  if (error) throw error;

  // Keep legacy shop_settings row 1 synced for main shop
  if (shopSlug === 'main') {
    await supabase
      .from('shop_settings')
      .upsert({ id: 1, ...payload }, { onConflict: 'id' });
  }

  return rowToSettings(data as SettingsRow);
}

export async function fetchCloudOrders(
  shopSlug = 'main'
): Promise<CustomerOrder[]> {
  const { data, error } = await supabase
    .from('customer_orders')
    .select('*')
    .eq('shop_slug', shopSlug)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as OrderRow[]).map(rowToOrder);
}

export async function insertCloudOrder(
  order: CustomerOrder,
  shopSlug = 'main'
): Promise<void> {
  const { error } = await supabase.from('customer_orders').insert({
    id: order.id,
    shop_slug: shopSlug,
    order_code: order.orderCode,
    status: 'pending',
    customer_name: order.customerName,
    customer_phone: order.customerPhone,
    contact_channel: order.contactChannel,
    event_type: order.eventType,
    groom_name: order.groomName,
    bride_name: order.brideName,
    host_name: order.hostName || '',
    wedding_date: order.weddingDate,
    delivery_address: order.deliveryAddress,
    notes: order.notes,
    card_id: order.cardId,
    card_code: order.cardCode,
    card_name: order.cardName,
    card_image: order.cardImage,
    is_flat_package: Boolean(order.isFlatPackage),
    selected_color: order.selectedColor,
    quantity: order.quantity,
    unit_price: order.unitPrice,
    base_total: order.baseTotal,
    selected_addons: order.selectedAddons,
    addons_total: order.addonsTotal,
    total_price: order.totalPrice,
    unlocked_promos: order.unlockedPromos,
  });
  if (error) throw error;
}

export async function updateCloudOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<void> {
  const { error } = await supabase
    .from('customer_orders')
    .update({ status })
    .eq('id', orderId);
  if (error) throw error;
}

export async function deleteCloudOrder(orderId: string): Promise<void> {
  const { error } = await supabase
    .from('customer_orders')
    .delete()
    .eq('id', orderId);
  if (error) throw error;
}

// ---- Storage Upload for Real Card Photos ----
export async function uploadCardPhotoToCloud(file: File): Promise<string> {
  const compressedDataUrl = await compressImageFile(file, 1400, 0.86);
  const res = await fetch(compressedDataUrl);
  const blob = await res.blob();

  const fileName = `card-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error: uploadError } = await supabase.storage
    .from('card-images')
    .upload(fileName, blob, {
      contentType: 'image/jpeg',
      cacheControl: '31536000',
      upsert: true,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('card-images').getPublicUrl(fileName);
  return data.publicUrl;
}

export async function uploadShopAssetToCloud(
  file: File,
  kind: 'logo' | 'hero'
): Promise<string> {
  let blob: Blob = file;
  let contentType = file.type || 'image/jpeg';
  let ext = 'jpg';

  if (kind === 'logo' && /png|webp/i.test(file.type || file.name)) {
    // Keep PNG/WebP transparency intact for logos
    ext = /webp/i.test(file.type || file.name) ? 'webp' : 'png';
    contentType = ext === 'webp' ? 'image/webp' : 'image/png';
  } else {
    const maxW = kind === 'logo' ? 600 : 1800;
    const quality = kind === 'logo' ? 0.9 : 0.88;
    const compressedDataUrl = await compressImageFile(file, maxW, quality);
    const res = await fetch(compressedDataUrl);
    blob = await res.blob();
    contentType = 'image/jpeg';
    ext = 'jpg';
  }

  const fileName = `shop-${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from('card-images')
    .upload(fileName, blob, {
      contentType,
      cacheControl: '31536000',
      upsert: true,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('card-images').getPublicUrl(fileName);
  return data.publicUrl;
}

// ---- Admin Auth Helpers ----
export async function checkHasRegisteredAdmin(): Promise<boolean> {
  const { data, error } = await supabase
    .from('shop_settings')
    .select('has_admin')
    .eq('id', 1)
    .maybeSingle();
  if (error || !data) return true;
  return Boolean(data.has_admin);
}

export async function checkCurrentUserIsAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) return false;
  return Boolean(data);
}

export async function getCurrentAdminProfile(
  userId: string
): Promise<AdminProfile | null> {
  const { data, error } = await supabase
    .from('admin_users')
    .select('user_id, email, role, shop_slug')
    .eq('user_id', userId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    userId: data.user_id,
    email: data.email || '',
    role: data.role === 'super_admin' ? 'super_admin' : 'shop_owner',
    shopSlug: data.shop_slug || 'main',
  };
}

// ---- License Key & Shop Activation APIs ----
export async function checkLicenseKeyValid(keyCode: string): Promise<{
  valid: boolean;
  reason?: string;
  includeStarterCards?: boolean;
}> {
  const { data, error } = await supabase.rpc('check_license_key_valid', {
    p_key_code: keyCode.trim(),
  });
  if (error) throw error;
  const res = data as {
    valid: boolean;
    reason?: string;
    include_starter_cards?: boolean;
  };
  return {
    valid: Boolean(res?.valid),
    reason: res?.reason,
    includeStarterCards: Boolean(res?.include_starter_cards),
  };
}

export async function activateShopWithKey(
  keyCode: string,
  shopName: string,
  shopSlug: string
): Promise<{
  shopSlug: string;
  shopName: string;
  copiedCardsCount: number;
}> {
  const { data, error } = await supabase.rpc('activate_shop_with_key', {
    p_key_code: keyCode.trim(),
    p_shop_name: shopName.trim(),
    p_shop_slug: shopSlug.trim(),
  });
  if (error) throw error;
  const res = data as {
    shop_slug: string;
    shop_name: string;
    copied_cards_count: number;
  };
  return {
    shopSlug: res.shop_slug,
    shopName: res.shop_name,
    copiedCardsCount: res.copied_cards_count || 0,
  };
}

function generateLicenseCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = (len: number) =>
    Array.from({ length: len }, () =>
      chars.charAt(Math.floor(Math.random() * chars.length))
    ).join('');
  return `RP-${part(4)}-${part(4)}`;
}

export async function fetchLicenseKeys(): Promise<LicenseKeyRecord[]> {
  const { data, error } = await supabase
    .from('license_keys')
    .select('*, shops:redeemed_shop_slug(shop_name)')
    .order('created_at', { ascending: false });
  if (error) throw error;

  interface KeyJoinRow {
    key_code: string;
    note: string;
    include_starter_cards: boolean;
    is_active: boolean;
    redeemed_shop_slug: string | null;
    redeemed_at: string | null;
    created_at: string;
    shops: { shop_name: string } | null;
  }

  return ((data || []) as KeyJoinRow[]).map((row) => ({
    keyCode: row.key_code,
    note: row.note || '',
    includeStarterCards: Boolean(row.include_starter_cards),
    isActive: Boolean(row.is_active),
    redeemedShopSlug: row.redeemed_shop_slug || null,
    redeemedShopName: row.shops?.shop_name || undefined,
    redeemedAt: row.redeemed_at || null,
    createdAt: row.created_at,
  }));
}

export async function createLicenseKey(
  note: string,
  includeStarterCards = true
): Promise<LicenseKeyRecord> {
  const keyCode = generateLicenseCode();
  const { data, error } = await supabase
    .from('license_keys')
    .insert({
      key_code: keyCode,
      note: note.trim(),
      include_starter_cards: includeStarterCards,
      is_active: true,
    })
    .select('*')
    .single();
  if (error) throw error;
  return {
    keyCode: data.key_code,
    note: data.note || '',
    includeStarterCards: Boolean(data.include_starter_cards),
    isActive: Boolean(data.is_active),
    redeemedShopSlug: data.redeemed_shop_slug || null,
    redeemedAt: data.redeemed_at || null,
    createdAt: data.created_at,
  };
}

export async function toggleLicenseKeyActive(
  keyCode: string,
  nextActive: boolean,
  redeemedShopSlug?: string | null
): Promise<void> {
  const { error } = await supabase
    .from('license_keys')
    .update({ is_active: nextActive })
    .eq('key_code', keyCode);
  if (error) throw error;

  if (redeemedShopSlug) {
    await supabase
      .from('shops')
      .update({ is_active: nextActive, updated_at: new Date().toISOString() })
      .eq('slug', redeemedShopSlug);
  }
}

export async function deleteLicenseKey(keyCode: string): Promise<void> {
  const { error } = await supabase
    .from('license_keys')
    .delete()
    .eq('key_code', keyCode);
  if (error) throw error;
}

// ---- Visitor & Province Analytics APIs ----
export async function recordCloudVisit(params: {
  shopSlug: string;
  visitorId: string;
  eventType: VisitEventType;
  cardCode?: string;
  cardName?: string;
  country: string;
  province: string;
  city: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
  source: string;
}): Promise<void> {
  await supabase.from('page_visits').insert({
    shop_slug: params.shopSlug,
    visitor_id: params.visitorId,
    event_type: params.eventType,
    card_code: params.cardCode || '',
    card_name: params.cardName || '',
    country: params.country || 'KH',
    province: params.province || 'ភ្នំពេញ',
    city: params.city || '',
    device_type: params.deviceType,
    source: params.source || 'direct',
  });
}

export async function fetchCloudVisits(
  shopSlug = 'main',
  sinceIso?: string
): Promise<PageVisitRecord[]> {
  let query = supabase
    .from('page_visits')
    .select('*')
    .eq('shop_slug', shopSlug)
    .order('created_at', { ascending: false })
    .limit(5000);

  if (sinceIso) {
    query = query.gte('created_at', sinceIso);
  }

  const { data, error } = await query;
  if (error) throw error;

  interface VisitRow {
    id: string;
    shop_slug: string;
    visitor_id: string;
    event_type: VisitEventType;
    card_code: string;
    card_name: string;
    country: string;
    province: string;
    city: string;
    device_type: 'mobile' | 'tablet' | 'desktop';
    source: string;
    created_at: string;
  }

  return ((data || []) as VisitRow[]).map((r) => ({
    id: r.id,
    shopSlug: r.shop_slug,
    visitorId: r.visitor_id,
    eventType: r.event_type,
    cardCode: r.card_code || '',
    cardName: r.card_name || '',
    country: r.country || 'KH',
    province: r.province || 'មិនស្គាល់',
    city: r.city || '',
    deviceType: r.device_type || 'mobile',
    source: r.source || 'direct',
    createdAt: r.created_at,
  }));
}
