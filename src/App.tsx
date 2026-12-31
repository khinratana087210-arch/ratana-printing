import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { AdminAuthGate } from './components/AdminAuthGate';
import { AdminDashboard, AdminTab } from './components/AdminDashboard';
import { CardDetailModal } from './components/CardDetailModal';
import { CatalogSection } from './components/CatalogSection';
import { FavoritesDrawer } from './components/FavoritesDrawer';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { Navbar } from './components/Navbar';
import { PricingGuideSection } from './components/PricingGuideSection';
import { ShopActivatePage } from './components/ShopActivatePage';
import {
  INITIAL_CARDS,
  INITIAL_SHOP_SETTINGS,
} from './data/initialData';
import {
  deleteCloudCard,
  deleteCloudCardsBulk,
  deleteCloudOrder,
  fetchCloudCards,
  fetchCloudOrders,
  fetchCloudSettings,
  insertCloudOrder,
  recordCloudVisit,
  supabase,
  toggleCloudCardAvailability,
  updateCloudOrderStatus,
  updateCloudSettings,
  upsertCloudCard,
} from './lib/supabase';
import {
  AdminProfile,
  CustomerOrder,
  EventTypeId,
  OrderStatus,
  PriceRangeId,
  ShopSettings,
  WeddingCard,
} from './types/wedding';
import {
  loadFromStorage,
  resolveAssetUrl,
  saveToStorage,
  STORAGE_KEYS,
} from './utils/storage';
import {
  detectDeviceType,
  detectTrafficSource,
  fetchVisitorGeo,
  getOrCreateVisitorId,
  initTrackingPixels,
  trackPixelCardView,
  trackPixelTelegramOrder,
} from './utils/analytics';

export function App() {
  const initialParams = useMemo(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      const rawShop = (p.get('shop') || 'main')
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '');
      return {
        shopSlug: rawShop || 'main',
        activate: p.get('activate') === '1',
        activateKey: p.get('key') || '',
        admin: p.get('admin') === '1',
      };
    } catch {
      return { shopSlug: 'main', activate: false, activateKey: '', admin: false };
    }
  }, []);

  const [shopSlug, setShopSlug] = useState<string>(initialParams.shopSlug);
  const [shopNotFound, setShopNotFound] = useState(false);
  const [cards, setCards] = useState<WeddingCard[]>(() =>
    initialParams.shopSlug === 'main' ? INITIAL_CARDS : []
  );
  const [favorites, setFavorites] = useState<string[]>(() =>
    loadFromStorage(
      `${STORAGE_KEYS.FAVORITES}_${initialParams.shopSlug}`,
      initialParams.shopSlug === 'main' ? ['card-2', 'card-1'] : []
    )
  );
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [settings, setSettings] = useState<ShopSettings>(INITIAL_SHOP_SETTINGS);

  const [viewMode, setViewMode] = useState<'store' | 'admin' | 'activate'>(() => {
    if (initialParams.activate) return 'activate';
    if (initialParams.admin) return 'admin';
    return 'store';
  });
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>('cards');
  const [activeEventType, setActiveEventType] = useState<EventTypeId>('wedding');
  const [activePriceRange, setActivePriceRange] = useState<PriceRangeId>('all');
  const [selectedCard, setSelectedCard] = useState<WeddingCard | null>(null);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? '' : curr));
    }, 2800);
  }, []);

  // Load live catalog & settings from Supabase Cloud for the active shopSlug
  const loadPublicCloudData = useCallback(async (targetSlug: string) => {
    try {
      const [cloudCards, cloudSettings] = await Promise.all([
        fetchCloudCards(targetSlug),
        fetchCloudSettings(targetSlug),
      ]);
      if (!cloudSettings && targetSlug !== 'main') {
        setShopNotFound(true);
        setCards([]);
        return;
      }
      setShopNotFound(false);
      setCards(cloudCards);
      if (cloudSettings) {
        setSettings(cloudSettings);
      }
    } catch (err) {
      console.error('Error loading Supabase data:', err);
    }
  }, []);

  useEffect(() => {
    loadPublicCloudData(shopSlug);
  }, [loadPublicCloudData, shopSlug]);

  // When admin logs in, fetch full cards (including hidden) + customer orders for their shop
  const loadAdminCloudData = useCallback(async (targetSlug: string) => {
    try {
      const [cloudCards, cloudOrders, cloudSettings] = await Promise.all([
        fetchCloudCards(targetSlug),
        fetchCloudOrders(targetSlug),
        fetchCloudSettings(targetSlug),
      ]);
      setShopNotFound(false);
      setCards(cloudCards);
      setOrders(cloudOrders);
      if (cloudSettings) setSettings(cloudSettings);
    } catch (err) {
      console.error('Error loading admin cloud data:', err);
    }
  }, []);

  useEffect(() => {
    if (viewMode === 'admin' && adminProfile) {
      loadAdminCloudData(shopSlug);
    }
  }, [viewMode, adminProfile, shopSlug, loadAdminCloudData]);

  useEffect(() => {
    saveToStorage(`${STORAGE_KEYS.FAVORITES}_${shopSlug}`, favorites);
  }, [favorites, shopSlug]);

  // Keep browser tab title & favicon synced with shop settings
  useEffect(() => {
    if (settings.shopName) {
      document.title = settings.shopSubtitle
        ? `${settings.shopName} — ${settings.shopSubtitle}`
        : settings.shopName;
    }
    const logoHref = resolveAssetUrl(
      settings.logoUrl || '/images/logo-ratana.png'
    );
    const iconLink = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
    if (iconLink && logoHref) {
      iconLink.href = logoHref;
    }
  }, [settings.shopName, settings.shopSubtitle, settings.logoUrl]);

  // Initialize Meta Pixel (Facebook) & Google Analytics 4 on storefront
  useEffect(() => {
    if (viewMode !== 'store' || shopNotFound) return;
    initTrackingPixels(settings.metaPixelId, settings.gaMeasurementId);
  }, [viewMode, shopNotFound, settings.metaPixelId, settings.gaMeasurementId]);

  // Record 1 privacy-safe storefront visit per session with Cambodia province via /api/geo
  useEffect(() => {
    if (viewMode !== 'store' || shopNotFound) return;
    const sessionKey = `rp_pv_logged_${shopSlug}`;
    try {
      if (sessionStorage.getItem(sessionKey)) return;
      sessionStorage.setItem(sessionKey, '1');
    } catch {
      // continue if sessionStorage unavailable
    }

    let active = true;
    (async () => {
      try {
        const geo = await fetchVisitorGeo();
        if (!active) return;
        await recordCloudVisit({
          shopSlug,
          visitorId: getOrCreateVisitorId(),
          eventType: 'page_view',
          country: geo.country,
          province: geo.province,
          city: geo.city,
          deviceType: detectDeviceType(),
          source: detectTrafficSource(),
        });
      } catch {
        // Non-blocking analytics
      }
    })();

    return () => {
      active = false;
    };
  }, [viewMode, shopNotFound, shopSlug]);

  const handleOpenCardDetail = useCallback(
    (card: WeddingCard) => {
      setSelectedCard(card);
      trackPixelCardView(card);
      (async () => {
        try {
          const geo = await fetchVisitorGeo();
          await recordCloudVisit({
            shopSlug,
            visitorId: getOrCreateVisitorId(),
            eventType: 'card_view',
            cardCode: card.code,
            cardName: card.name,
            country: geo.country,
            province: geo.province,
            city: geo.city,
            deviceType: detectDeviceType(),
            source: detectTrafficSource(),
          });
        } catch {
          // Non-blocking
        }
      })();
    },
    [shopSlug]
  );

  const handleToggleFavorite = (cardId: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(cardId);
      const next = exists ? prev.filter((id) => id !== cardId) : [...prev, cardId];
      showToast(
        exists ? 'បានដកចេញពីម៉ូដពេញចិត្ត' : 'បានរក្សាទុកក្នុងម៉ូដពេញចិត្តរួចរាល់!'
      );
      return next;
    });
  };

  const availableCards = useMemo(
    () => cards.filter((c) => c.available),
    [cards]
  );

  const favoriteCards = useMemo(
    () => availableCards.filter((c) => favorites.includes(c.id)),
    [availableCards, favorites]
  );

  const handleExploreRange = (range: PriceRangeId) => {
    setActiveEventType('wedding');
    setActivePriceRange(range);
    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleExploreEventType = (eventType: EventTypeId) => {
    setActiveEventType(eventType);
    setActivePriceRange('all');
    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleOpenOrderForCard = (card: WeddingCard) => {
    handleOpenCardDetail(card);
  };

  const handleTelegramOrderSent = async (
    card: WeddingCard,
    qty: number,
    color: string,
    total: number,
    unitPrice: number,
    unlockedPromos: string[]
  ) => {
    showToast('កំពុងបើក Telegram ដើម្បីផ្ញើការកុម្ម៉ង់ទៅហាង...');
    trackPixelTelegramOrder(card, total, qty);
    (async () => {
      try {
        const geo = await fetchVisitorGeo();
        await recordCloudVisit({
          shopSlug,
          visitorId: getOrCreateVisitorId(),
          eventType: 'telegram_click',
          cardCode: card.code,
          cardName: card.name,
          country: geo.country,
          province: geo.province,
          city: geo.city,
          deviceType: detectDeviceType(),
          source: detectTrafficSource(),
        });
      } catch {
        // Non-blocking
      }
    })();
    const newOrder: CustomerOrder = {
      id: `ord-${Date.now()}`,
      orderCode: `RP-${String(Date.now()).slice(-5)}`,
      createdAt: new Date().toISOString(),
      status: 'pending',
      customerName: 'អតិថិជនតាម Telegram',
      customerPhone: 'តាម Telegram',
      contactChannel: 'Telegram',
      eventType: card.eventType,
      groomName: '',
      brideName: '',
      weddingDate: '',
      deliveryAddress: '',
      notes: 'អតិថិជនបានចុចផ្ញើការកុម្ម៉ង់ផ្ទាល់ទៅ Telegram',
      cardId: card.id,
      cardCode: card.code,
      cardName: card.name,
      cardImage: card.images[0],
      isFlatPackage: card.isFlatPackage,
      selectedColor: color,
      quantity: qty,
      unitPrice,
      baseTotal: total,
      selectedAddons: [],
      addonsTotal: 0,
      totalPrice: total,
      unlockedPromos,
    };
    try {
      await insertCloudOrder(newOrder, shopSlug);
    } catch {
      // Non-blocking: Telegram link already opened for customer
    }
  };

  // ---- Admin Cloud Handlers ----
  const handleSaveCard = async (saved: WeddingCard) => {
    try {
      const persisted = await upsertCloudCard(saved, shopSlug);
      setCards((prev) => {
        const exists = prev.some((c) => c.id === persisted.id);
        return exists
          ? prev.map((c) => (c.id === persisted.id ? persisted : c))
          : [persisted, ...prev];
      });
      showToast(`បានរក្សាទុកម៉ូដ ${persisted.code} លើ Cloud រួចរាល់!`);
    } catch (err) {
      console.error(err);
      showToast('មិនអាចរក្សាទុកម៉ូដបានទេ (សូមពិនិត្យលេខកូដកុំឲ្យជាន់គ្នា)');
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    try {
      await deleteCloudCard(cardId);
      setCards((prev) => prev.filter((c) => c.id !== cardId));
      setFavorites((prev) => prev.filter((id) => id !== cardId));
      showToast('បានលុបម៉ូដធៀបចេញពី Cloud រួចរាល់');
    } catch (err) {
      console.error(err);
      showToast('មិនអាចលុបម៉ូដបានទេ');
    }
  };

  const handleDeleteCardsBulk = async (cardIds: string[]): Promise<boolean> => {
    if (cardIds.length === 0) return true;
    try {
      await deleteCloudCardsBulk(cardIds);
      const deletedSet = new Set(cardIds);
      setCards((prev) => prev.filter((c) => !deletedSet.has(c.id)));
      setFavorites((prev) => prev.filter((id) => !deletedSet.has(id)));
      showToast(`បានលុបម៉ូដធៀបចំនួន ${cardIds.length} ចេញពី Cloud រួចរាល់!`);
      return true;
    } catch (err) {
      console.error(err);
      showToast('មិនអាចលុបម៉ូដដែលបានជ្រើសបានទេ');
      return false;
    }
  };

  const handleToggleCardAvailability = async (cardId: string) => {
    const target = cards.find((c) => c.id === cardId);
    if (!target) return;
    const nextAvail = !target.available;
    try {
      await toggleCloudCardAvailability(cardId, nextAvail);
      setCards((prev) =>
        prev.map((c) => (c.id === cardId ? { ...c, available: nextAvail } : c))
      );
      showToast(nextAvail ? 'បានបង្ហាញម៉ូដលើទំព័រហាង' : 'បានលាក់ម៉ូដបណ្តោះអាសន្ន');
    } catch (err) {
      console.error(err);
      showToast('មិនអាចផ្លាស់ប្តូរស្ថានភាពបានទេ');
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      await updateCloudOrderStatus(orderId, status);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status } : o))
      );
      showToast('បានធ្វើបច្ចុប្បន្នភាពស្ថានភាពកុម្ម៉ង់');
    } catch (err) {
      console.error(err);
      showToast('មិនអាចកែស្ថានភាពបានទេ');
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      await deleteCloudOrder(orderId);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      showToast('បានលុបកំណត់ត្រាកុម្ម៉ង់');
    } catch (err) {
      console.error(err);
      showToast('មិនអាចលុបកំណត់ត្រាបានទេ');
    }
  };

  const handleUpdateSettings = async (next: ShopSettings) => {
    try {
      const saved = await updateCloudSettings(next, shopSlug);
      setSettings(saved);
      showToast('បានរក្សាទុកព័ត៌មានហាងលើ Cloud រួចរាល់!');
    } catch (err) {
      console.error(err);
      showToast('មិនអាចរក្សាទុកព័ត៌មានហាងបានទេ');
    }
  };

  const handleImportBackup = async (data: {
    cards: WeddingCard[];
    orders: CustomerOrder[];
    settings: ShopSettings;
  }) => {
    try {
      for (const card of data.cards) {
        await upsertCloudCard(card, shopSlug);
      }
      await updateCloudSettings(data.settings, shopSlug);
      await loadAdminCloudData(shopSlug);
      showToast('បានផ្ទុកទិន្នន័យ Backup ចូល Cloud ដោយជោគជ័យ!');
    } catch (err) {
      console.error(err);
      showToast('មានបញ្ហាក្នុងការផ្ទុក Backup');
    }
  };

  const handleResetDemo = async () => {
    try {
      for (const card of INITIAL_CARDS) {
        await upsertCloudCard(card, shopSlug);
      }
      await updateCloudSettings(INITIAL_SHOP_SETTINGS, shopSlug);
      await loadAdminCloudData(shopSlug);
      showToast('បានផ្ទុកទិន្នន័យគំរូដើមចូល Cloud វិញរួចរាល់');
    } catch (err) {
      console.error(err);
      showToast('មានបញ្ហាក្នុងការកំណត់ឡើងវិញ');
    }
  };

  const handleExitAdminToStore = () => {
    setViewMode('store');
    const cleanUrl = shopSlug === 'main' ? window.location.pathname : `/?shop=${shopSlug}`;
    window.history.replaceState({}, '', cleanUrl);
    loadPublicCloudData(shopSlug);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogoutAdmin = async () => {
    await supabase.auth.signOut();
    setAdminProfile(null);
    showToast('បានចាកចេញពីផ្ទាំងគ្រប់គ្រងរួចរាល់');
  };

  const handleAdminAuthenticated = (
    profile: AdminProfile,
    openSettingsTab = false
  ) => {
    // Shop owners are strictly routed to their own shop_slug
    const targetSlug =
      profile.role === 'super_admin' ? shopSlug : profile.shopSlug;
    setShopSlug(targetSlug);
    setAdminProfile(profile);
    setAdminInitialTab(openSettingsTab ? 'settings' : 'cards');
    setViewMode('admin');
    const nextUrl =
      targetSlug === 'main'
        ? '/?admin=1'
        : `/?shop=${targetSlug}&admin=1`;
    window.history.replaceState({}, '', nextUrl);
  };

  if (viewMode === 'activate') {
    return (
      <>
        <ShopActivatePage
          initialKey={initialParams.activateKey}
          onBackToStore={handleExitAdminToStore}
          onActivated={(profile, openSettings) =>
            handleAdminAuthenticated(profile, Boolean(openSettings))
          }
        />
        {toastMsg && (
          <div className="toast" role="status">
            <Sparkles size={15} color="#e3c481" />
            <span>{toastMsg}</span>
          </div>
        )}
      </>
    );
  }

  if (viewMode === 'admin') {
    if (!adminProfile) {
      return (
        <>
          <AdminAuthGate
            shopName={settings.shopName}
            logoUrl={settings.logoUrl}
            onBackToStore={handleExitAdminToStore}
            onOpenActivate={() => {
              setViewMode('activate');
              window.history.replaceState({}, '', '/?activate=1');
            }}
            onAuthenticated={(profile) => handleAdminAuthenticated(profile)}
          />
          {toastMsg && (
            <div className="toast" role="status">
              <Sparkles size={15} color="#e3c481" />
              <span>{toastMsg}</span>
            </div>
          )}
        </>
      );
    }

    return (
      <>
        <AdminDashboard
          cards={cards}
          orders={orders}
          settings={settings}
          adminProfile={adminProfile}
          shopSlug={shopSlug}
          initialTab={adminInitialTab}
          onBackToStore={handleExitAdminToStore}
          onLogout={handleLogoutAdmin}
          onSaveCard={handleSaveCard}
          onDeleteCard={handleDeleteCard}
          onDeleteCardsBulk={handleDeleteCardsBulk}
          onToggleCardAvailability={handleToggleCardAvailability}
          onUpdateOrderStatus={handleUpdateOrderStatus}
          onDeleteOrder={handleDeleteOrder}
          onUpdateSettings={handleUpdateSettings}
          onImportBackup={handleImportBackup}
          onResetDemo={handleResetDemo}
        />
        {toastMsg && (
          <div className="toast" role="status">
            <Sparkles size={15} color="#e3c481" />
            <span>{toastMsg}</span>
          </div>
        )}
      </>
    );
  }

  if (shopNotFound) {
    return (
      <div
        className="admin-shell"
        style={{ display: 'grid', placeItems: 'center', padding: 24 }}
      >
        <div
          style={{
            maxWidth: 460,
            background: 'var(--bg-paper)',
            border: '1px solid var(--border-gold)',
            borderRadius: 22,
            padding: 28,
            textAlign: 'center',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <h2 className="font-moul" style={{ marginTop: 0, fontSize: 20 }}>
            រកមិនឃើញហាងនេះទេ
          </h2>
          <p style={{ color: 'var(--ink-secondary)', fontSize: 14 }}>
            លីងហាងនេះមិនត្រឹមត្រូវ ឬត្រូវបានផ្អាកបណ្តោះអាសន្ន។
          </p>
          <button
            type="button"
            className="btn btn-gold"
            onClick={() => {
              setShopSlug('main');
              setShopNotFound(false);
              window.history.replaceState({}, '', '/');
            }}
          >
            ត្រឡប់ទៅទំព័រដើម
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Navbar
        settings={settings}
        favoritesCount={favoriteCards.length}
        onOpenFavorites={() => setFavoritesOpen(true)}
      />

      <main>
        <HeroSection
          settings={settings}
          totalCardsCount={availableCards.length}
          onExploreRange={handleExploreRange}
          onExploreEventType={handleExploreEventType}
        />

        <CatalogSection
          cards={cards}
          favorites={favorites}
          activeEventType={activeEventType}
          activePriceRange={activePriceRange}
          onChangeEventType={(ev) => setActiveEventType(ev)}
          onChangePriceRange={(range) => setActivePriceRange(range)}
          onToggleFavorite={handleToggleFavorite}
          onSelectCard={handleOpenCardDetail}
          onOrderCard={handleOpenOrderForCard}
        />

        <PricingGuideSection
          cards={cards}
          onSelectCard={handleOpenCardDetail}
        />
      </main>

      <Footer settings={settings} />

      {selectedCard && (
        <CardDetailModal
          card={selectedCard}
          settings={settings}
          isFavorite={favorites.includes(selectedCard.id)}
          onToggleFavorite={handleToggleFavorite}
          onClose={() => setSelectedCard(null)}
          onTelegramOrderSent={handleTelegramOrderSent}
        />
      )}

      <FavoritesDrawer
        isOpen={favoritesOpen}
        favoriteCards={favoriteCards}
        settings={settings}
        onClose={() => setFavoritesOpen(false)}
        onRemoveFavorite={handleToggleFavorite}
        onClearFavorites={() => {
          setFavorites([]);
          showToast('បានសម្អាតបញ្ជីម៉ូដពេញចិត្ត');
        }}
        onSelectCard={handleOpenCardDetail}
        onOrderCard={handleOpenOrderForCard}
      />

      {toastMsg && (
        <div className="toast" role="status">
          <Sparkles size={15} color="#e3c481" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}

export default App;
