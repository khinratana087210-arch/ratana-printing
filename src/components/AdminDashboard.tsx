import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Check,
  CheckSquare,
  Cloud,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  LayoutGrid,
  LogOut,
  Plus,
  Power,
  RotateCcw,
  Send,
  Settings,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  EVENT_TYPES,
  ORDER_STATUS_META,
  PRICE_RANGES,
} from '../data/initialData';
import {
  AdminProfile,
  CustomerOrder,
  LicenseKeyRecord,
  OrderStatus,
  ShopSettings,
  WeddingCard,
} from '../types/wedding';
import {
  buildOrderTelegramMessage,
  buildTelegramUrl,
  formatApproxUSD,
  formatRiel,
  getLowestUnitPrice,
  resolveAssetUrl,
} from '../utils/storage';
import {
  createLicenseKey,
  deleteLicenseKey,
  fetchLicenseKeys,
  toggleLicenseKeyActive,
  uploadShopAssetToCloud,
} from '../lib/supabase';
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel';
import { AdminCardEditorModal } from './AdminCardEditorModal';

interface AdminDashboardProps {
  cards: WeddingCard[];
  orders: CustomerOrder[];
  settings: ShopSettings;
  adminProfile: AdminProfile;
  shopSlug: string;
  initialTab?: AdminTab;
  onBackToStore: () => void;
  onLogout: () => void;
  onSaveCard: (card: WeddingCard) => void;
  onDeleteCard: (cardId: string) => void;
  onDeleteCardsBulk: (cardIds: string[]) => Promise<boolean>;
  onToggleCardAvailability: (cardId: string) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onDeleteOrder: (orderId: string) => void;
  onUpdateSettings: (settings: ShopSettings) => void;
  onImportBackup: (data: {
    cards: WeddingCard[];
    orders: CustomerOrder[];
    settings: ShopSettings;
  }) => void;
  onResetDemo: () => void;
}

export type AdminTab = 'cards' | 'orders' | 'analytics' | 'settings' | 'keys';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  cards,
  orders,
  settings,
  adminProfile,
  shopSlug,
  initialTab = 'cards',
  onBackToStore,
  onLogout,
  onSaveCard,
  onDeleteCard,
  onDeleteCardsBulk,
  onToggleCardAvailability,
  onUpdateOrderStatus,
  onDeleteOrder,
  onUpdateSettings,
  onImportBackup,
  onResetDemo,
}) => {
  const isSuperAdmin = adminProfile.role === 'super_admin';
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [licenseKeys, setLicenseKeys] = useState<LicenseKeyRecord[]>([]);
  const [keysLoading, setKeysLoading] = useState(false);
  const [newKeyNote, setNewKeyNote] = useState('');
  const [newKeyStarterCards, setNewKeyStarterCards] = useState(true);
  const [creatingKey, setCreatingKey] = useState(false);
  const [copiedKeyId, setCopiedKeyId] = useState('');
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [editingCard, setEditingCard] = useState<WeddingCard | null>(null);
  const [isAddingCard, setIsAddingCard] = useState(false);
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    'all' | OrderStatus
  >('all');
  const [settingsForm, setSettingsForm] = useState<ShopSettings>(settings);
  const [savedNotice, setSavedNotice] = useState('');
  const [uploadingAsset, setUploadingAsset] = useState<'logo' | 'hero' | null>(
    null
  );
  const [assetError, setAssetError] = useState('');
  const [draggingAsset, setDraggingAsset] = useState<'logo' | 'hero' | null>(
    null
  );
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const selectAllCheckboxRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  useEffect(() => {
    if (!isSuperAdmin || activeTab !== 'keys') return;
    let active = true;
    setKeysLoading(true);
    fetchLicenseKeys()
      .then((list) => {
        if (active) setLicenseKeys(list);
      })
      .catch((err) => console.error('Failed to load license keys:', err))
      .finally(() => {
        if (active) setKeysLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isSuperAdmin, activeTab]);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingKey) return;
    setCreatingKey(true);
    try {
      const created = await createLicenseKey(newKeyNote, newKeyStarterCards);
      setLicenseKeys((prev) => [created, ...prev]);
      setNewKeyNote('');
    } catch (err) {
      console.error(err);
      alert('មិនអាចបង្កើត Key បានទេ សូមសាកម្តងទៀត។');
    } finally {
      setCreatingKey(false);
    }
  };

  const handleToggleKey = async (rec: LicenseKeyRecord) => {
    try {
      const nextActive = !rec.isActive;
      await toggleLicenseKeyActive(
        rec.keyCode,
        nextActive,
        rec.redeemedShopSlug
      );
      setLicenseKeys((prev) =>
        prev.map((k) =>
          k.keyCode === rec.keyCode ? { ...k, isActive: nextActive } : k
        )
      );
    } catch (err) {
      console.error(err);
      alert('មិនអាចប្តូរស្ថានភាព Key បានទេ។');
    }
  };

  const handleDeleteKey = async (keyCode: string) => {
    if (!window.confirm(`តើអ្នកប្រាកដចង់លុប Key "${keyCode}" មែនទេ?`)) return;
    try {
      await deleteLicenseKey(keyCode);
      setLicenseKeys((prev) => prev.filter((k) => k.keyCode !== keyCode));
    } catch (err) {
      console.error(err);
      alert('មិនអាចលុប Key បានទេ។');
    }
  };

  const handleCopyKeyInvite = async (rec: LicenseKeyRecord) => {
    const activateUrl = `${window.location.origin}/?activate=1&key=${encodeURIComponent(rec.keyCode)}`;
    const msg = [
      `🔑 Key Activate សម្រាប់បើក Website ហាងធៀបការ (ប្រើបានរហូត)`,
      `• Key: ${rec.keyCode}`,
      `• ចុចលីងនេះដើម្បីចុះឈ្មោះបើកហាង៖ ${activateUrl}`,
      `• ជំហានដំបូងសូមបំពេញ «ឈ្មោះហាង» របស់បង រួចចាំដូរ Logo ទីតាំង និងកែតម្លៃតាមក្រោយ!`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedKeyId(rec.keyCode);
      setTimeout(() => setCopiedKeyId(''), 2200);
    } catch {
      window.prompt('សូម Copy សារខាងក្រោមផ្ញើឲ្យអតិថិជន៖', msg);
    }
  };

  const shopPublicUrl =
    shopSlug === 'main'
      ? `${window.location.origin}/`
      : `${window.location.origin}/?shop=${shopSlug}`;

  // Keep selectedCardIds clean if cards are removed externally
  useEffect(() => {
    const validIds = new Set(cards.map((c) => c.id));
    setSelectedCardIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [cards]);

  const allCardsSelected =
    cards.length > 0 && selectedCardIds.length === cards.length;
  const someCardsSelected =
    selectedCardIds.length > 0 && selectedCardIds.length < cards.length;

  useEffect(() => {
    if (selectAllCheckboxRef.current) {
      selectAllCheckboxRef.current.indeterminate = someCardsSelected;
    }
  }, [someCardsSelected]);

  const handleToggleSelectCard = (cardId: string) => {
    setSelectedCardIds((prev) =>
      prev.includes(cardId)
        ? prev.filter((id) => id !== cardId)
        : [...prev, cardId]
    );
  };

  const handleToggleSelectAllCards = () => {
    if (allCardsSelected) {
      setSelectedCardIds([]);
    } else {
      setSelectedCardIds(cards.map((c) => c.id));
    }
  };

  const handleBulkDeleteCards = async () => {
    if (selectedCardIds.length === 0 || isBulkDeleting) return;
    const confirmed = window.confirm(
      `តើអ្នកប្រាកដចង់លុបម៉ូដធៀបចំនួន ${selectedCardIds.length} ដែលបានធីកមែនទេ?\n(ការលុបនេះមិនអាចយកត្រឡប់វិញបានទេ)`
    );
    if (!confirmed) return;

    setIsBulkDeleting(true);
    try {
      const ok = await onDeleteCardsBulk(selectedCardIds);
      if (ok) {
        setSelectedCardIds([]);
      }
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const stats = useMemo(() => {
    const pendingCount = orders.filter((o) => o.status === 'pending').length;
    const totalRevenue = orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.totalPrice, 0);
    const activeCards = cards.filter((c) => c.available).length;
    return { pendingCount, totalRevenue, activeCards };
  }, [cards, orders]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return orders;
    return orders.filter((o) => o.status === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  const handleDuplicateCard = (card: WeddingCard) => {
    const copy: WeddingCard = {
      ...card,
      id: `card-${Date.now()}`,
      code: `${card.code}-COPY`,
      name: `${card.name} (ចម្លង)`,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onSaveCard(copy);
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      cards,
      orders,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `serey-mongkol-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed.cards) && parsed.settings) {
          onImportBackup({
            cards: parsed.cards,
            orders: Array.isArray(parsed.orders) ? parsed.orders : [],
            settings: parsed.settings,
          });
          setSettingsForm(parsed.settings);
        }
      } catch {
        alert('ឯកសារ JSON មិនត្រឹមត្រូវទេ។');
      }
    };
    reader.readAsText(file);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(settingsForm);
    setSavedNotice('បានរក្សាទុកព័ត៌មានហាងដោយជោគជ័យ!');
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const handleUploadShopAsset = async (file: File, kind: 'logo' | 'hero') => {
    if (!file.type.startsWith('image/')) {
      setAssetError('សូមជ្រើស ឬទម្លាក់តែឯកសាររូបភាព (JPG, PNG, WEBP) ប៉ុណ្ណោះ។');
      return;
    }
    setUploadingAsset(kind);
    setAssetError('');
    try {
      const publicUrl = await uploadShopAssetToCloud(file, kind);
      const nextSettings: ShopSettings =
        kind === 'logo'
          ? { ...settingsForm, logoUrl: publicUrl }
          : { ...settingsForm, heroImageUrl: publicUrl };
      setSettingsForm(nextSettings);
      onUpdateSettings(nextSettings);
      setSavedNotice(
        kind === 'logo'
          ? 'បានប្តូរ Logo ហាងថ្មីរួចរាល់!'
          : 'បានប្តូររូបភាព Banner មុខទំព័រថ្មីរួចរាល់!'
      );
      setTimeout(() => setSavedNotice(''), 2800);
    } catch (err) {
      console.error(err);
      setAssetError('មិនអាចផ្ទុករូបឡើង Cloud បានទេ សូមសាកម្តងទៀត។');
    } finally {
      setUploadingAsset(null);
    }
  };

  const handleResetShopAsset = (kind: 'logo' | 'hero') => {
    const nextSettings: ShopSettings =
      kind === 'logo'
        ? { ...settingsForm, logoUrl: '' }
        : { ...settingsForm, heroImageUrl: '' };
    setSettingsForm(nextSettings);
    onUpdateSettings(nextSettings);
    setSavedNotice(
      kind === 'logo'
        ? 'បានត្រឡប់ទៅ Logo ដើមវិញ'
        : 'បានត្រឡប់ទៅរូបភាព Banner ដើមវិញ'
    );
    setTimeout(() => setSavedNotice(''), 2500);
  };

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div
          className="container"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              src={resolveAssetUrl(
                settings.logoUrl || '/images/logo-ratana.png'
              )}
              alt={settings.shopName}
              className="brand-logo-img"
              width={50}
              height={50}
            />
            <div>
              <div
                className="font-moul"
                style={{ fontSize: 18, color: '#f2e1bc' }}
              >
                ផ្ទាំងគ្រប់គ្រងហាង — {settings.shopName}
              </div>
              <div
                style={{
                  fontSize: 12.5,
                  color: 'rgba(253,249,242,0.78)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  flexWrap: 'wrap',
                }}
              >
                <Cloud size={14} color="#7ce3a9" />
                <span>
                  ភ្ជាប់ Cloud រួចរាល់ ({adminProfile.email}) — រាល់ការ Upload រូប និងកែតម្លៃនឹងបង្ហាញដល់ភ្ញៀវភ្លាមៗ
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn btn-gold btn-sm"
              onClick={onBackToStore}
            >
              <ArrowLeft size={16} />
              <span>មើលទំព័រហាង</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={onLogout}
              style={{
                background: 'rgba(255,255,255,0.1)',
                color: '#fdf9f2',
                borderColor: 'rgba(231, 201, 127, 0.4)',
              }}
            >
              <LogOut size={15} />
              <span>ចាកចេញ</span>
            </button>
          </div>
        </div>
      </header>

      <main className="container" style={{ paddingBottom: 64 }}>
        <div className="admin-stats-grid">
          <div className="admin-stat-card">
            <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
              ម៉ូដធៀបការសរុប
            </div>
            <div
              style={{
                fontSize: 28,
                fontWeight: 700,
                color: 'var(--ink-primary)',
              }}
            >
              {cards.length}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--emerald-700)' }}>
              កំពុងបង្ហាញលើហាង៖ {stats.activeCards} ម៉ូដ
            </div>
          </div>

          <div className="admin-stat-card">
            <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
              ការកុម្ម៉ង់រង់ចាំបញ្ជាក់
            </div>
            <div style={{ fontSize: 28, fontWeight: 700, color: '#b45309' }}>
              {stats.pendingCount}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
              ត្រូវទាក់ទងអតិថិជនបញ្ជាក់
            </div>
          </div>

          <div className="admin-stat-card">
            <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
              ការកុម្ម៉ង់សរុបទាំងអស់
            </div>
            <div
              style={{
                fontSize: 28,
                fontWeight: 700,
                color: 'var(--ink-primary)',
              }}
            >
              {orders.length}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
              រក្សាទុកស្វ័យប្រវត្តិក្នុង Browser
            </div>
          </div>

          <div className="admin-stat-card">
            <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
              ចំណូលប៉ាន់ស្មានសរុប
            </div>
            <div
              style={{
                fontSize: 24,
                fontWeight: 700,
                color: 'var(--burgundy-700)',
              }}
            >
              {formatRiel(stats.totalRevenue)}
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
              ប្រមាណ{' '}
              {formatApproxUSD(stats.totalRevenue, settings.exchangeRate)}
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 20,
          }}
        >
          <div className="admin-tabs" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`admin-tab ${activeTab === 'cards' ? 'active' : ''}`}
              onClick={() => setActiveTab('cards')}
            >
              <LayoutGrid size={16} />
              <span>ម៉ូដធៀបការ តម្លៃ &amp; ប្រូម៉ូសិន ({cards.length})</span>
            </button>
            <button
              type="button"
              className={`admin-tab ${activeTab === 'orders' ? 'active' : ''}`}
              onClick={() => setActiveTab('orders')}
            >
              <ShoppingBag size={16} />
              <span>ការកុម្ម៉ង់អតិថិជន ({orders.length})</span>
            </button>
            <button
              type="button"
              className={`admin-tab ${activeTab === 'analytics' ? 'active' : ''}`}
              onClick={() => setActiveTab('analytics')}
            >
              <BarChart3 size={16} />
              <span>ស្ថិតិអ្នកចូលមើល &amp; ខេត្ត</span>
            </button>
            <button
              type="button"
              className={`admin-tab ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => setActiveTab('settings')}
            >
              <Settings size={16} />
              <span>ព័ត៌មានហាង &amp; បម្រុងទិន្នន័យ</span>
            </button>
            {isSuperAdmin && (
              <button
                type="button"
                className={`admin-tab ${activeTab === 'keys' ? 'active' : ''}`}
                onClick={() => setActiveTab('keys')}
              >
                <KeyRound size={16} />
                <span>Key លក់ Website</span>
              </button>
            )}
          </div>

          {activeTab === 'cards' && (
            <button
              type="button"
              className="btn btn-burgundy"
              onClick={() => {
                setEditingCard(null);
                setIsAddingCard(true);
              }}
            >
              <Plus size={17} />
              <span>បន្ថែមម៉ូដធៀបការថ្មី</span>
            </button>
          )}
        </div>

        {/* TAB 1: CARDS */}
        {activeTab === 'cards' && (
          <div className="pricing-table-wrap">
            {/* Bulk Selection Action Bar */}
            {cards.length > 0 && (
              <div
                className={`admin-bulk-bar ${
                  selectedCardIds.length > 0 ? 'has-selection' : ''
                }`}
              >
                <div className="admin-bulk-info">
                  <CheckSquare
                    size={17}
                    color={
                      selectedCardIds.length > 0
                        ? '#9e2a2b'
                        : 'var(--gold-600)'
                    }
                  />
                  {selectedCardIds.length > 0 ? (
                    <span>
                      បានធីកជ្រើស{' '}
                      <strong style={{ color: '#9e2a2b' }}>
                        {selectedCardIds.length}
                      </strong>{' '}
                      / {cards.length} ម៉ូដ
                    </span>
                  ) : (
                    <span>
                      ធីកប្រអប់ខាងឆ្វេង ដើម្បីជ្រើសលុបម៉ូដច្រើនក្នុងពេលតែមួយ
                    </span>
                  )}
                </div>

                <div className="admin-bulk-actions">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={handleToggleSelectAllCards}
                    disabled={isBulkDeleting}
                  >
                    {allCardsSelected ? 'ដកធីកទាំងអស់' : 'ធីកទាំងអស់'}
                  </button>

                  {selectedCardIds.length > 0 && (
                    <>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setSelectedCardIds([])}
                        disabled={isBulkDeleting}
                      >
                        <X size={15} />
                        <span>បោះបង់</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={handleBulkDeleteCards}
                        disabled={isBulkDeleting}
                      >
                        <Trash2 size={15} />
                        <span>
                          {isBulkDeleting
                            ? 'កំពុងលុប...'
                            : `លុបម៉ូដដែលបានធីក (${selectedCardIds.length})`}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {cards.length === 0 ? (
              <div
                style={{
                  padding: '48px 20px',
                  textAlign: 'center',
                  color: 'var(--ink-secondary)',
                }}
              >
                មិនទាន់មានម៉ូដធៀបទេ។ សូមចុចប៊ូតុង «បន្ថែមម៉ូដធៀបការថ្មី»
                ដើម្បីបង្ហោះរូបម៉ូដហាងរបស់អ្នក!
              </div>
            ) : (
              <div className="pricing-table-scroll">
                <table className="luxury-table">
                  <thead>
                    <tr>
                      <th className="admin-check-cell">
                        <input
                          ref={selectAllCheckboxRef}
                          type="checkbox"
                          className="admin-checkbox"
                          checked={allCardsSelected}
                          onChange={handleToggleSelectAllCards}
                          aria-label="ធីកជ្រើសម៉ូដទាំងអស់"
                          title="ធីកជ្រើសទាំងអស់"
                        />
                      </th>
                      <th>ម៉ូដធៀបការ</th>
                      <th>ប្រភេទតម្លៃ</th>
                      <th>តម្លៃចាប់ពី</th>
                      <th>ប្រូម៉ូសិន</th>
                      <th>ស្ថានភាព</th>
                      <th>គ្រប់គ្រង</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cards.map((card) => {
                      const isSelected = selectedCardIds.includes(card.id);
                      const eventLabel =
                        EVENT_TYPES.find((e) => e.id === card.eventType)
                          ?.label || card.eventType;
                      const catLabel =
                        CATEGORIES.find((c) => c.id === card.category)?.label ||
                        card.category;
                      const rangeLabel =
                        PRICE_RANGES.find((r) => r.id === card.priceRange)
                          ?.shortLabel || card.priceRange;
                      return (
                        <tr
                          key={card.id}
                          className={isSelected ? 'selected-row' : undefined}
                        >
                          <td
                            className="admin-check-cell"
                            onClick={() => handleToggleSelectCard(card.id)}
                          >
                            <input
                              type="checkbox"
                              className="admin-checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelectCard(card.id)}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`ធីកជ្រើស ${card.name}`}
                            />
                          </td>
                          <td>
                            <div className="table-card-cell">
                              <img
                                src={resolveAssetUrl(card.images[0])}
                                alt={card.name}
                                className="table-thumb"
                              />
                              <div>
                                <div style={{ fontWeight: 700 }}>
                                  {card.name}
                                </div>
                                <div
                                  style={{
                                    fontSize: 12,
                                    color: 'var(--gold-600)',
                                  }}
                                >
                                  {card.code} • {eventLabel} ({catLabel})
                                </div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span
                              className="status-pill"
                              style={{
                                background:
                                  card.eventType === 'wedding'
                                    ? '#fdf3dc'
                                    : '#f3eadb',
                                color:
                                  card.eventType === 'wedding'
                                    ? '#8f651d'
                                    : '#5c1a23',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {card.eventType === 'wedding'
                                ? rangeLabel
                                : eventLabel}
                            </span>
                          </td>
                          <td>
                            <strong style={{ color: 'var(--burgundy-700)' }}>
                              {formatRiel(getLowestUnitPrice(card))}
                            </strong>
                            <span
                              style={{
                                fontSize: 12,
                                color: 'var(--ink-muted)',
                              }}
                            >
                              {card.isFlatPackage ? '/កញ្ចប់' : '/សន្លឹក'}
                            </span>
                          </td>
                          <td style={{ fontSize: 12.5 }}>
                            {card.promoRules?.length || 0} កម្រិត
                          </td>
                          <td>
                            <span
                              className="status-pill"
                              style={{
                                background: card.available
                                  ? '#e2f6ea'
                                  : '#f3e8e8',
                                color: card.available ? '#1e6f43' : '#9e2a2b',
                              }}
                            >
                              {card.available ? 'កំពុងបង្ហាញ' : 'បានលាក់'}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => {
                                  setEditingCard(card);
                                  setIsAddingCard(true);
                                }}
                                title="កែសម្រួលម៉ូដ តម្លៃ និងប្រូម៉ូសិន"
                              >
                                <Edit3 size={14} />
                                <span>កែ</span>
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() =>
                                  onToggleCardAvailability(card.id)
                                }
                                title={
                                  card.available
                                    ? 'លាក់ម៉ូដនេះ'
                                    : 'បង្ហាញម៉ូដនេះ'
                                }
                              >
                                {card.available ? (
                                  <EyeOff size={15} />
                                ) : (
                                  <Eye size={15} />
                                )}
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleDuplicateCard(card)}
                                title="ចម្លងម៉ូដនេះ"
                              >
                                <Copy size={15} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `តើអ្នកប្រាកដចង់លុបម៉ូដ "${card.name}" មែនទេ?`
                                    )
                                  ) {
                                    onDeleteCard(card.id);
                                  }
                                }}
                                title="លុបម៉ូដ"
                              >
                                <Trash2 size={15} color="#9e2a2b" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ORDERS */}
        {activeTab === 'orders' && (
          <div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
                marginBottom: 16,
              }}
            >
              {(
                [
                  'all',
                  'pending',
                  'confirmed',
                  'printing',
                  'completed',
                  'cancelled',
                ] as const
              ).map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`qty-pill ${orderStatusFilter === st ? 'active' : ''}`}
                  onClick={() => setOrderStatusFilter(st)}
                >
                  {st === 'all' ? 'ទាំងអស់' : ORDER_STATUS_META[st].label}
                </button>
              ))}
            </div>

            {filteredOrders.length === 0 ? (
              <div
                style={{
                  background: 'var(--bg-paper)',
                  border: '1px dashed var(--border-gold)',
                  borderRadius: 18,
                  padding: '44px 20px',
                  textAlign: 'center',
                  color: 'var(--ink-secondary)',
                }}
              >
                មិនទាន់មានការកុម្ម៉ង់ក្នុងស្ថានភាពនេះទេ។
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 14 }}>
                {filteredOrders.map((order) => {
                  const meta = ORDER_STATUS_META[order.status];
                  return (
                    <div
                      key={order.id}
                      style={{
                        background: 'var(--bg-paper)',
                        border: '1px solid var(--border-gold)',
                        borderRadius: 18,
                        padding: 20,
                        boxShadow: 'var(--shadow-sm)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 12,
                          paddingBottom: 14,
                          borderBottom: '1px solid var(--border-subtle)',
                          marginBottom: 14,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                          }}
                        >
                          <span className="badge-code">{order.orderCode}</span>
                          <span
                            className="status-pill"
                            style={{ background: meta.bg, color: meta.color }}
                          >
                            {meta.label}
                          </span>
                          <span
                            style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}
                          >
                            {new Date(order.createdAt).toLocaleString('km-KH')}
                          </span>
                        </div>

                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <select
                            className="sort-select"
                            value={order.status}
                            onChange={(e) =>
                              onUpdateOrderStatus(
                                order.id,
                                e.target.value as OrderStatus
                              )
                            }
                            aria-label="ផ្លាស់ប្តូរស្ថានភាព"
                          >
                            {(
                              Object.keys(ORDER_STATUS_META) as OrderStatus[]
                            ).map((st) => (
                              <option key={st} value={st}>
                                {ORDER_STATUS_META[st].label}
                              </option>
                            ))}
                          </select>
                          <a
                            href={buildTelegramUrl(
                              settings.telegramUsername,
                              buildOrderTelegramMessage(order, settings)
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-outline btn-sm"
                            title="បើកសារ Telegram"
                          >
                            <Send size={14} />
                          </a>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              if (
                                window.confirm(
                                  'តើអ្នកចង់លុបកំណត់ត្រាកុម្ម៉ង់នេះមែនទេ?'
                                )
                              ) {
                                onDeleteOrder(order.id);
                              }
                            }}
                          >
                            <Trash2 size={15} color="#9e2a2b" />
                          </button>
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns:
                            'repeat(auto-fit, minmax(240px, 1fr))',
                          gap: 16,
                        }}
                      >
                        <div style={{ display: 'flex', gap: 12 }}>
                          <img
                            src={resolveAssetUrl(order.cardImage)}
                            alt={order.cardName}
                            style={{
                              width: 78,
                              height: 62,
                              borderRadius: 10,
                              objectFit: 'cover',
                              border: '1px solid var(--border-gold)',
                              flexShrink: 0,
                            }}
                          />
                          <div>
                            <div style={{ fontWeight: 700 }}>
                              {order.cardName}
                            </div>
                            <div
                              style={{
                                fontSize: 13,
                                color: 'var(--ink-secondary)',
                              }}
                            >
                              កូដ៖ {order.cardCode} • ពណ៌៖ {order.selectedColor}
                            </div>
                            <div style={{ fontSize: 13, fontWeight: 600 }}>
                              {order.isFlatPackage
                                ? '១ កញ្ចប់'
                                : `${order.quantity.toLocaleString()} សន្លឹក × ${formatRiel(order.unitPrice)}`}
                            </div>
                            {order.unlockedPromos?.length > 0 && (
                              <div
                                style={{
                                  fontSize: 12,
                                  color: '#176038',
                                  marginTop: 2,
                                }}
                              >
                                🎁 {order.unlockedPromos.join(' • ')}
                              </div>
                            )}
                            {order.selectedAddons.length > 0 && (
                              <div
                                style={{
                                  fontSize: 12.5,
                                  color: 'var(--gold-600)',
                                }}
                              >
                                បន្ថែម៖{' '}
                                {order.selectedAddons
                                  .map((a) => a.name)
                                  .join(', ')}
                              </div>
                            )}
                          </div>
                        </div>

                        <div style={{ fontSize: 13.5 }}>
                          <div>
                            <strong>អតិថិជន៖</strong> {order.customerName} (
                            {order.customerPhone})
                          </div>
                          {(order.groomName || order.brideName) && (
                            <div>
                              <strong>គូស្វាមីភរិយា៖</strong>{' '}
                              {order.groomName || '—'} &amp;{' '}
                              {order.brideName || '—'}
                            </div>
                          )}
                          {order.hostName && (
                            <div>
                              <strong>ម្ចាស់កម្មវិធី៖</strong> {order.hostName}
                            </div>
                          )}
                          {order.weddingDate && (
                            <div>
                              <strong>ថ្ងៃកម្មវិធី៖</strong> {order.weddingDate}
                            </div>
                          )}
                          {order.deliveryAddress && (
                            <div>
                              <strong>ដឹកជញ្ជូន៖</strong>{' '}
                              {order.deliveryAddress}
                            </div>
                          )}
                          {order.notes && (
                            <div style={{ color: 'var(--ink-secondary)' }}>
                              <strong>កំណត់ចំណាំ៖</strong> {order.notes}
                            </div>
                          )}
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <div
                            style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}
                          >
                            តម្លៃសរុបប៉ាន់ស្មាន
                          </div>
                          <div
                            style={{
                              fontSize: 22,
                              fontWeight: 700,
                              color: 'var(--burgundy-700)',
                            }}
                          >
                            {formatRiel(order.totalPrice)}
                          </div>
                          <div
                            style={{
                              fontSize: 12.5,
                              color: 'var(--ink-secondary)',
                            }}
                          >
                            ប្រមាណ{' '}
                            {formatApproxUSD(
                              order.totalPrice,
                              settings.exchangeRate
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2.5: ANALYTICS & CAMBODIA PROVINCES */}
        {activeTab === 'analytics' && (
          <AdminAnalyticsPanel shopSlug={shopSlug} />
        )}

        {/* TAB 3: SETTINGS */}
        {activeTab === 'settings' && (
          <div style={{ display: 'grid', gap: 20, maxWidth: 820 }}>
            <form
              onSubmit={handleSaveSettings}
              style={{
                background: 'var(--bg-paper)',
                border: '1px solid var(--border-gold)',
                borderRadius: 20,
                padding: 24,
              }}
            >
              <h3 style={{ marginTop: 0, marginBottom: 16 }}>
                ព័ត៌មានហាង Logo និងរូបភាពមុខទំព័រ
              </h3>

              {/* Public Shop Share Link */}
              <div
                style={{
                  background: '#fdf6e7',
                  border: '1px solid var(--border-gold)',
                  borderRadius: 14,
                  padding: '12px 14px',
                  marginBottom: 16,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: 'var(--gold-600)',
                    }}
                  >
                    លីងវេបសាយហាងរបស់អ្នក (សម្រាប់ផ្ញើឲ្យភ្ញៀវមើល)៖
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                    {shopPublicUrl}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-gold btn-sm"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(shopPublicUrl);
                      setCopiedShareLink(true);
                      setTimeout(() => setCopiedShareLink(false), 2000);
                    } catch {
                      window.prompt('សូម Copy លីងហាង៖', shopPublicUrl);
                    }
                  }}
                >
                  {copiedShareLink ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copiedShareLink ? 'បាន Copy!' : 'Copy លីងហាង'}</span>
                </button>
              </div>

              {/* Logo & Hero Banner Uploader */}
              <div className="branding-upload-grid">
                {/* Logo Card */}
                <div
                  className={`branding-upload-card ${
                    draggingAsset === 'logo' ? 'is-dragging' : ''
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDraggingAsset('logo');
                  }}
                  onDragLeave={() => setDraggingAsset(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDraggingAsset(null);
                    const file = e.dataTransfer?.files?.[0];
                    if (file) handleUploadShopAsset(file, 'logo');
                  }}
                >
                  <div className="form-label" style={{ marginBottom: 8 }}>
                    Logo វេបសាយ
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      flexWrap: 'wrap',
                    }}
                  >
                    <img
                      src={resolveAssetUrl(
                        settingsForm.logoUrl || '/images/logo-ratana.png'
                      )}
                      alt="Logo ហាង"
                      className="brand-logo-img"
                      width={74}
                      height={74}
                      style={{ width: 74, height: 74, flexShrink: 0 }}
                    />
                    <div style={{ flex: 1, minWidth: 160 }}>
                      <div
                        style={{
                          fontSize: 12.5,
                          color: 'var(--ink-muted)',
                          marginBottom: 8,
                        }}
                      >
                        ទាញរូប Logo មកទម្លាក់ ឬចុចប៊ូតុងខាងក្រោម (ស្អាតបំផុតរាងការ៉េ)
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        <label
                          className="btn btn-gold btn-sm"
                          style={{
                            cursor:
                              uploadingAsset === 'logo' ? 'wait' : 'pointer',
                          }}
                        >
                          <ImagePlus size={15} />
                          <span>
                            {uploadingAsset === 'logo'
                              ? 'កំពុងផ្ទុក...'
                              : 'ប្តូរ Logo ថ្មី'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingAsset !== null}
                            style={{ display: 'none' }}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleUploadShopAsset(f, 'logo');
                              e.target.value = '';
                            }}
                          />
                        </label>
                        {settingsForm.logoUrl && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => handleResetShopAsset('logo')}
                          >
                            <RotateCcw size={14} />
                            <span>Logo ដើម</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Hero Banner Card */}
                <div
                  className={`branding-upload-card ${
                    draggingAsset === 'hero' ? 'is-dragging' : ''
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDraggingAsset('hero');
                  }}
                  onDragLeave={() => setDraggingAsset(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDraggingAsset(null);
                    const file = e.dataTransfer?.files?.[0];
                    if (file) handleUploadShopAsset(file, 'hero');
                  }}
                >
                  <div className="form-label" style={{ marginBottom: 8 }}>
                    រូបភាព Banner មុខទំព័រ (ផ្ទៃខាងក្រោយធំ)
                  </div>
                  <div className="branding-hero-preview">
                    <img
                      src={resolveAssetUrl(
                        settingsForm.heroImageUrl || '/images/hero-flatlay.jpg'
                      )}
                      alt="រូបភាព Banner មុខទំព័រ"
                    />
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 8,
                      marginTop: 10,
                    }}
                  >
                    <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                      ទាញរូបទម្លាក់ ឬចុចជ្រើសរូបថ្មី
                    </span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <label
                        className="btn btn-gold btn-sm"
                        style={{
                          cursor:
                            uploadingAsset === 'hero' ? 'wait' : 'pointer',
                        }}
                      >
                        <ImagePlus size={15} />
                        <span>
                          {uploadingAsset === 'hero'
                            ? 'កំពុងផ្ទុក...'
                            : 'ប្តូររូប Banner'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingAsset !== null}
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUploadShopAsset(f, 'hero');
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {settingsForm.heroImageUrl && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleResetShopAsset('hero')}
                        >
                          <RotateCcw size={14} />
                          <span>រូបដើម</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {assetError && (
                <div
                  style={{
                    fontSize: 13,
                    color: '#9e2a2b',
                    background: '#fde8e8',
                    padding: '9px 12px',
                    borderRadius: 10,
                    marginBottom: 14,
                  }}
                >
                  {assetError}
                </div>
              )}

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">ឈ្មោះហាង</label>
                  <input
                    type="text"
                    className="form-input"
                    value={settingsForm.shopName}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        shopName: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">ពាក្យស្លោក / ឈ្មោះបន្ទាប់</label>
                  <input
                    type="text"
                    className="form-input"
                    value={settingsForm.shopSubtitle}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        shopSubtitle: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">លេខទូរស័ព្ទហាង</label>
                  <input
                    type="text"
                    className="form-input"
                    value={settingsForm.phone}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        phone: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">
                    Telegram Username (គ្មាន @)
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    value={settingsForm.telegramUsername}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        telegramUsername: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">ម៉ោងធ្វើការ</label>
                  <input
                    type="text"
                    className="form-input"
                    value={settingsForm.workingHours}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        workingHours: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">
                    អត្រាប្តូរប្រាក់ (រៀល / 1 USD)
                  </label>
                  <input
                    type="number"
                    className="form-input"
                    value={settingsForm.exchangeRate}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        exchangeRate: parseInt(e.target.value, 10) || 4000,
                      })
                    }
                  />
                </div>
                <div className="form-group full">
                  <label className="form-label">អាសយដ្ឋានហាង</label>
                  <input
                    type="text"
                    className="form-input"
                    value={settingsForm.address}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        address: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group full">
                  <label className="form-label">
                    លីងផែនទី Google Maps (Link Map ទីតាំងហាង)
                  </label>
                  <input
                    type="url"
                    className="form-input"
                    placeholder="ឧ. https://maps.app.goo.gl/... ឬ https://maps.google.com/..."
                    value={settingsForm.mapUrl || ''}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        mapUrl: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">
                    Facebook / Meta Pixel ID (សម្រាប់ Boost Page ឲ្យចំគោលដៅ)
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="ឧ. 123456789012345 (ទុកទទេបើមិនទាន់មាន)"
                    value={settingsForm.metaPixelId || ''}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        metaPixelId: e.target.value.replace(/[^0-9]/g, ''),
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">
                    Google Analytics 4 ID (ជម្រើសបន្ថែម)
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="ឧ. G-XXXXXXXXXX (ទុកទទេបើមិនទាន់មាន)"
                    value={settingsForm.gaMeasurementId || ''}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        gaMeasurementId: e.target.value.trim(),
                      })
                    }
                  />
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 18,
                  gap: 12,
                }}
              >
                <span style={{ color: 'var(--emerald-700)', fontWeight: 600 }}>
                  {savedNotice}
                </span>
                <button type="submit" className="btn btn-gold">
                  រក្សាទុកព័ត៌មានហាង
                </button>
              </div>
            </form>

            <div
              style={{
                background: 'var(--bg-paper)',
                border: '1px solid var(--border-gold)',
                borderRadius: 20,
                padding: 24,
              }}
            >
              <h3 style={{ marginTop: 0, marginBottom: 8 }}>
                រក្សាទុក និងផ្ទុកទិន្នន័យបម្រុង
              </h3>
              <p
                style={{
                  marginTop: 0,
                  marginBottom: 16,
                  fontSize: 14,
                  color: 'var(--ink-secondary)',
                }}
              >
                ទិន្នន័យម៉ូដធៀបការ តម្លៃ ប្រូម៉ូសិន និងការកុម្ម៉ង់ទាំងអស់ត្រូវបានរក្សាទុកស្វ័យប្រវត្តិក្នុង
                Browser នេះ។
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={handleExportBackup}
                >
                  <Download size={16} />
                  <span>ទាញយក Backup (.json)</span>
                </button>
                <label
                  className="btn btn-outline"
                  style={{ cursor: 'pointer' }}
                >
                  <Upload size={16} />
                  <span>ផ្ទុក Backup ចូលវិញ</span>
                  <input
                    type="file"
                    accept="application/json"
                    onChange={handleImportFile}
                    style={{ display: 'none' }}
                  />
                </label>
                {shopSlug === 'main' && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ color: '#9e2a2b' }}
                    onClick={() => {
                      if (
                        window.confirm(
                          'តើអ្នកប្រាកដចង់កំណត់ទិន្នន័យទាំងអស់ត្រឡប់ទៅគំរូដើមវិញមែនទេ?'
                        )
                      ) {
                        onResetDemo();
                      }
                    }}
                  >
                    <RotateCcw size={15} />
                    <span>កំណត់ត្រឡប់ទៅទិន្នន័យគំរូដើម</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: SUPER ADMIN LICENSE KEYS */}
        {activeTab === 'keys' && isSuperAdmin && (
          <div style={{ display: 'grid', gap: 20 }}>
            <form
              onSubmit={handleCreateKey}
              style={{
                background: 'var(--bg-paper)',
                border: '1px solid var(--border-gold)',
                borderRadius: 20,
                padding: 22,
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <h3 style={{ marginTop: 0, marginBottom: 6 }}>
                🔑 បង្កើត Key Activate សម្រាប់លក់ Website (ប្រើបានរហូត)
              </h3>
              <p
                style={{
                  marginTop: 0,
                  marginBottom: 16,
                  fontSize: 13.5,
                  color: 'var(--ink-secondary)',
                }}
              >
                ហាងនីមួយៗដែលបើកដោយ Key នឹងដាច់ដោយឡែក ១០០% —
                ពេលគេដូរឈ្មោះហាង Logo ឬកែតម្លៃ នឹងមិនឆ្លងមកហាងរបស់បងឡើយ។
              </p>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 12,
                  alignItems: 'center',
                }}
              >
                <input
                  type="text"
                  className="form-input"
                  style={{ flex: '1 1 260px' }}
                  placeholder="កំណត់ចំណាំឈ្មោះអ្នកទិញ / លេខទូរស័ព្ទ (ឧ. ហាងសុខា - 012...)"
                  value={newKeyNote}
                  onChange={(e) => setNewKeyNote(e.target.value)}
                />
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 13.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    className="admin-checkbox"
                    checked={newKeyStarterCards}
                    onChange={(e) => setNewKeyStarterCards(e.target.checked)}
                  />
                  <span>មានម៉ូដធៀបស្រាប់ចូលហាងថ្មី</span>
                </label>
                <button
                  type="submit"
                  className="btn btn-burgundy"
                  disabled={creatingKey}
                >
                  <Plus size={16} />
                  <span>
                    {creatingKey ? 'កំពុងបង្កើត...' : 'បង្កើត Key ថ្មី'}
                  </span>
                </button>
              </div>
            </form>

            <div className="pricing-table-wrap">
              {keysLoading ? (
                <div
                  style={{
                    padding: 36,
                    textAlign: 'center',
                    color: 'var(--ink-muted)',
                  }}
                >
                  កំពុងទាញយកបញ្ជី Key...
                </div>
              ) : licenseKeys.length === 0 ? (
                <div
                  style={{
                    padding: 40,
                    textAlign: 'center',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  មិនទាន់មាន Key ទេ — ចុច «+ បង្កើត Key ថ្មី» ខាងលើដើម្បីចាប់ផ្តើមលក់ Website!
                </div>
              ) : (
                <div className="pricing-table-scroll">
                  <table className="luxury-table">
                    <thead>
                      <tr>
                        <th>លេខ Key Activate</th>
                        <th>កំណត់ចំណាំអ្នកទិញ</th>
                        <th>ម៉ូដធៀបស្រាប់</th>
                        <th>ស្ថានភាព</th>
                        <th>ហាងដែលបានបើក</th>
                        <th>គ្រប់គ្រង</th>
                      </tr>
                    </thead>
                    <tbody>
                      {licenseKeys.map((rec) => {
                        const isRedeemed = Boolean(rec.redeemedShopSlug);
                        const shopUrl = rec.redeemedShopSlug
                          ? `${window.location.origin}/?shop=${rec.redeemedShopSlug}`
                          : '';
                        return (
                          <tr key={rec.keyCode}>
                            <td>
                              <span
                                style={{
                                  fontFamily: 'monospace',
                                  fontWeight: 700,
                                  fontSize: 14,
                                  color: 'var(--navy-900)',
                                  letterSpacing: '0.04em',
                                }}
                              >
                                {rec.keyCode}
                              </span>
                            </td>
                            <td>{rec.note || '—'}</td>
                            <td>
                              <span
                                className="status-pill"
                                style={{
                                  background: rec.includeStarterCards
                                    ? '#fdf3dc'
                                    : '#f3f4f6',
                                  color: rec.includeStarterCards
                                    ? '#8f651d'
                                    : '#4b5563',
                                }}
                              >
                                {rec.includeStarterCards
                                  ? 'មានម៉ូដស្រាប់'
                                  : 'ហាងទទេ'}
                              </span>
                            </td>
                            <td>
                              <span
                                className="status-pill"
                                style={{
                                  background: !rec.isActive
                                    ? '#fde8e8'
                                    : isRedeemed
                                      ? '#e2f6ea'
                                      : '#e3f2fd',
                                  color: !rec.isActive
                                    ? '#9e2a2b'
                                    : isRedeemed
                                      ? '#1e6f43'
                                      : '#1f5f8b',
                                }}
                              >
                                {!rec.isActive
                                  ? 'បានបិទ'
                                  : isRedeemed
                                    ? 'កំពុងប្រើប្រាស់'
                                    : 'មិនទាន់ប្រើ'}
                              </span>
                            </td>
                            <td>
                              {isRedeemed ? (
                                <a
                                  href={shopUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 5,
                                    fontWeight: 600,
                                    color: 'var(--burgundy-700)',
                                  }}
                                >
                                  <span>
                                    {rec.redeemedShopName ||
                                      rec.redeemedShopSlug}
                                  </span>
                                  <ExternalLink size={13} />
                                </a>
                              ) : (
                                <span style={{ color: 'var(--ink-muted)' }}>
                                  រង់ចាំអតិថិជន Activate
                                </span>
                              )}
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: 6 }}>
                                {!isRedeemed && (
                                  <button
                                    type="button"
                                    className="btn btn-gold btn-sm"
                                    onClick={() => handleCopyKeyInvite(rec)}
                                  >
                                    {copiedKeyId === rec.keyCode ? (
                                      <Check size={14} />
                                    ) : (
                                      <Copy size={14} />
                                    )}
                                    <span>
                                      {copiedKeyId === rec.keyCode
                                        ? 'បាន Copy!'
                                        : 'Copy Key + លីង'}
                                    </span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => handleToggleKey(rec)}
                                  title={
                                    rec.isActive
                                      ? 'បិទ Key / ផ្អាកហាងនេះ'
                                      : 'បើកដំណើរការវិញ'
                                  }
                                >
                                  <Power size={14} />
                                  <span>{rec.isActive ? 'បិទ' : 'បើក'}</span>
                                </button>
                                {!isRedeemed && (
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => handleDeleteKey(rec.keyCode)}
                                    title="លុប Key នេះ"
                                  >
                                    <Trash2 size={15} color="#9e2a2b" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {isAddingCard && (
        <AdminCardEditorModal
          initialCard={editingCard}
          existingCards={cards}
          onClose={() => {
            setIsAddingCard(false);
            setEditingCard(null);
          }}
          onSave={(card) => {
            onSaveCard(card);
            setIsAddingCard(false);
            setEditingCard(null);
          }}
        />
      )}
    </div>
  );
};
