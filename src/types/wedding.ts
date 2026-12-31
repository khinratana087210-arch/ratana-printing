export type EventTypeId =
  | 'all'
  | 'wedding'
  | 'ceremony'
  | 'housewarming'
  | 'birthday';

export type CategoryId =
  | 'all'
  | 'khmer'
  | 'luxury'
  | 'modern'
  | 'floral'
  | 'digital';

export type PriceRangeId =
  | 'all'
  | '800-1000'
  | '1000-2000'
  | '2000-4000'
  | 'digital';

export interface PriceTier {
  id: string;
  minQty: number;
  maxQty: number | null;
  unitPrice: number; // Price in Khmer Riel (KHR)
  label: string;
}

export interface PromoRule {
  id: string;
  minQty: number;
  title: string;
  detail: string;
}

export interface ColorOption {
  name: string;
  hex: string;
}

export interface AddonOption {
  id: string;
  name: string;
  description: string;
  pricePerUnit?: number; // KHR per card
  flatPrice?: number; // Flat KHR
}

export interface WeddingCard {
  id: string;
  code: string;
  name: string;
  eventType: Exclude<EventTypeId, 'all'>;
  category: Exclude<CategoryId, 'all'>;
  priceRange: Exclude<PriceRangeId, 'all'>;
  tagline: string;
  description: string;
  promotionDescription: string;
  promoRules: PromoRule[];
  images: string[];
  badge?: string;
  paperType: string;
  dimensions: string;
  leadTime: string;
  minOrderQty: number;
  includes: string[];
  pricingTiers: PriceTier[];
  isFlatPackage?: boolean;
  colors: ColorOption[];
  featured?: boolean;
  available: boolean;
  createdAt: string;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'printing'
  | 'completed'
  | 'cancelled';

export interface OrderAddonSnapshot {
  id: string;
  name: string;
  total: number; // KHR
}

export interface CustomerOrder {
  id: string;
  orderCode: string;
  createdAt: string;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  contactChannel: string;
  eventType: Exclude<EventTypeId, 'all'>;
  groomName: string;
  brideName: string;
  hostName?: string;
  weddingDate: string;
  deliveryAddress: string;
  notes: string;
  cardId: string;
  cardCode: string;
  cardName: string;
  cardImage: string;
  isFlatPackage?: boolean;
  selectedColor: string;
  quantity: number;
  unitPrice: number; // KHR
  baseTotal: number; // KHR
  selectedAddons: OrderAddonSnapshot[];
  addonsTotal: number; // KHR
  totalPrice: number; // KHR
  unlockedPromos: string[];
}

export interface ShopSettings {
  shopName: string;
  shopSubtitle: string;
  phone: string;
  telegramUsername: string;
  facebookPage: string;
  address: string;
  mapUrl: string;
  logoUrl?: string;
  heroImageUrl?: string;
  metaPixelId?: string;
  gaMeasurementId?: string;
  workingHours: string;
  exchangeRate: number;
}

export type VisitEventType = 'page_view' | 'card_view' | 'telegram_click';

export interface PageVisitRecord {
  id: string;
  shopSlug: string;
  visitorId: string;
  eventType: VisitEventType;
  cardCode: string;
  cardName: string;
  country: string;
  province: string;
  city: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
  source: string;
  createdAt: string;
}

export type AdminRole = 'super_admin' | 'shop_owner';

export interface AdminProfile {
  userId: string;
  email: string;
  role: AdminRole;
  shopSlug: string;
}

export interface LicenseKeyRecord {
  keyCode: string;
  note: string;
  includeStarterCards: boolean;
  isActive: boolean;
  redeemedShopSlug: string | null;
  redeemedShopName?: string;
  redeemedAt: string | null;
  createdAt: string;
}
