import React, { useMemo, useRef, useState } from 'react';
import {
  Eye,
  Gift,
  Heart,
  Images,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Tag,
} from 'lucide-react';
import { EVENT_TYPES, PRICE_RANGES } from '../data/initialData';
import { EventTypeId, PriceRangeId, WeddingCard } from '../types/wedding';
import {
  formatRiel,
  getHighestUnitPrice,
  getLowestUnitPrice,
  resolveAssetUrl,
} from '../utils/storage';
import { KhmerDivider } from './KhmerOrnament';

interface CatalogSectionProps {
  cards: WeddingCard[];
  favorites: string[];
  activeEventType: EventTypeId;
  activePriceRange: PriceRangeId;
  onChangeEventType: (eventType: EventTypeId) => void;
  onChangePriceRange: (range: PriceRangeId) => void;
  onToggleFavorite: (cardId: string) => void;
  onSelectCard: (card: WeddingCard) => void;
  onOrderCard: (card: WeddingCard) => void;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'newest';

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  cards,
  favorites,
  activeEventType,
  activePriceRange,
  onChangeEventType,
  onChangePriceRange,
  onToggleFavorite,
  onSelectCard,
  onOrderCard,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const cardsGridRef = useRef<HTMLDivElement | null>(null);

  const scrollToCardsIfNeeded = () => {
    window.setTimeout(() => {
      const el = cardsGridRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      // Gently scroll into view if the cards grid is mostly below the screen (especially on smartphones)
      if (rect.top > window.innerHeight * 0.65) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 80);
  };

  const visibleCards = useMemo(() => {
    return cards.filter((c) => c.available);
  }, [cards]);

  const eventTypeCounts = useMemo(() => {
    const counts: Record<EventTypeId, number> = {
      all: visibleCards.length,
      wedding: 0,
      ceremony: 0,
      housewarming: 0,
      birthday: 0,
    };
    visibleCards.forEach((c) => {
      counts[c.eventType] = (counts[c.eventType] || 0) + 1;
    });
    return counts;
  }, [visibleCards]);

  const cardsByEvent = useMemo(() => {
    if (activeEventType === 'all') return visibleCards;
    return visibleCards.filter((c) => c.eventType === activeEventType);
  }, [visibleCards, activeEventType]);

  const priceRangeCounts = useMemo(() => {
    const counts: Record<PriceRangeId, number> = {
      all: cardsByEvent.length,
      '800-1000': 0,
      '1000-2000': 0,
      '2000-4000': 0,
      digital: 0,
    };
    cardsByEvent.forEach((c) => {
      counts[c.priceRange] = (counts[c.priceRange] || 0) + 1;
    });
    return counts;
  }, [cardsByEvent]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const isWeddingMode = activeEventType === 'wedding';
    const list = cardsByEvent.filter((card) => {
      if (
        isWeddingMode &&
        activePriceRange !== 'all' &&
        card.priceRange !== activePriceRange
      ) {
        return false;
      }
      if (onlyFavorites && !favorites.includes(card.id)) return false;
      if (q) {
        const hay =
          `${card.code} ${card.name} ${card.tagline} ${card.paperType} ${card.promotionDescription}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') {
        return getLowestUnitPrice(a) - getLowestUnitPrice(b);
      }
      if (sortBy === 'price-desc') {
        return getLowestUnitPrice(b) - getLowestUnitPrice(a);
      }
      if (sortBy === 'newest') {
        return b.createdAt.localeCompare(a.createdAt);
      }
      return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    });
  }, [
    cardsByEvent,
    activeEventType,
    activePriceRange,
    onlyFavorites,
    favorites,
    searchQuery,
    sortBy,
  ]);

  const getEventTypeLabel = (ev: string) =>
    EVENT_TYPES.find((e) => e.id === ev)?.label || ev;

  const getPriceRangeShort = (range: string) =>
    PRICE_RANGES.find((r) => r.id === range)?.shortLabel || range;

  const isWeddingSelected = activeEventType === 'wedding';

  return (
    <section id="catalog" className="section">
      <div className="container">
        <div className="section-header">
          <div className="section-eyebrow">បណ្តុំម៉ូដធៀបប្រណិតគ្រប់កម្មវិធី</div>
          <h2 className="section-title font-moul">ម៉ូដធៀប និងតម្លៃ</h2>
          <KhmerDivider />
          <p className="section-subtitle">
            ជ្រើសរើសប្រភេទធៀប (<strong>ធៀបការ, ធៀបបុណ្យ, ឡើងគេហដ្ឋានថ្មី, ខួបកំណើត</strong>)
            និងកម្រិតតម្លៃ <strong>600៛–1,000៛</strong>,{' '}
            <strong>1,000៛–2,000៛</strong> ឬ <strong>2,000៛–4,000៛</strong>
          </p>
        </div>

        <div className="catalog-controls">
          {/* STEP 1: EVENT TYPE SELECTOR */}
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                fontWeight: 700,
                fontSize: 15,
                marginBottom: 10,
                color: 'var(--ink-primary)',
              }}
            >
              <Sparkles size={16} color="#7a2631" />
              <span>ជ្រើសរើសប្រភេទធៀបតាមកម្មវិធី</span>
            </div>

            <div
              className="event-type-grid"
              role="tablist"
              aria-label="ប្រភេទធៀបតាមកម្មវិធី"
            >
              {EVENT_TYPES.map((ev) => {
                const isActive = activeEventType === ev.id;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`event-type-card ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      onChangeEventType(ev.id);
                      onChangePriceRange('all');
                      if (ev.id !== 'wedding') {
                        scrollToCardsIfNeeded();
                      }
                    }}
                  >
                    <div>
                      <div className="event-type-title">{ev.label}</div>
                      <div className="event-type-sub">{ev.subtitle}</div>
                    </div>
                    <span
                      className="category-count"
                      style={
                        isActive
                          ? {
                              background: 'rgba(242,225,188,0.22)',
                              color: '#f2e1bc',
                            }
                          : undefined
                      }
                    >
                      {eventTypeCounts[ev.id] || 0}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* STEP 2: PRICE RANGE SELECTOR (ONLY FOR ធៀបការ) */}
          {isWeddingSelected && (
            <div className="price-range-bar">
              <div className="price-range-header">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontWeight: 700,
                    fontSize: 15,
                  }}
                >
                  <Tag size={17} color="#8f651d" />
                  <span>ជម្រើសម៉ូដធៀបការតាមប្រភេទតម្លៃ</span>
                </div>
                {activePriceRange !== 'all' && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onChangePriceRange('all')}
                    style={{ color: 'var(--gold-600)' }}
                  >
                    បង្ហាញគ្រប់តម្លៃវិញ
                  </button>
                )}
              </div>

              <div
                className="price-range-grid"
                role="tablist"
                aria-label="ប្រភេទតម្លៃធៀបការ"
              >
                {PRICE_RANGES.map((range) => {
                  const isActive = activePriceRange === range.id;
                  return (
                    <button
                      key={range.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`price-range-pill ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        onChangePriceRange(range.id);
                        scrollToCardsIfNeeded();
                      }}
                    >
                      <div className="price-range-pill-title">
                        <span>{range.shortLabel}</span>
                        <span
                          className="category-count"
                          style={
                            isActive
                              ? {
                                  background: 'rgba(242,225,188,0.22)',
                                  color: '#f2e1bc',
                                }
                              : undefined
                          }
                        >
                          {priceRangeCounts[range.id] || 0}
                        </span>
                      </div>
                      <div className="price-range-pill-sub">{range.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* SEARCH & SORT */}
          <div className="toolbar-row">
            <div className="search-box">
              <Search size={17} className="search-box-icon" />
              <input
                type="text"
                className="search-input"
                placeholder="ស្វែងរកតាមលេខកូដ (ឧ. SM-102, SM-601) ឈ្មោះម៉ូដ ឬប្រូម៉ូសិន..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="toolbar-right">
              <button
                type="button"
                className={`fav-filter-btn ${onlyFavorites ? 'active' : ''}`}
                onClick={() => setOnlyFavorites((prev) => !prev)}
              >
                <Heart
                  size={15}
                  fill={onlyFavorites ? '#5c1a23' : 'none'}
                  color={onlyFavorites ? '#5c1a23' : 'currentColor'}
                />
                <span>តែម៉ូដពេញចិត្ត ({favorites.length})</span>
              </button>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <SlidersHorizontal size={15} color="#8a786a" />
                <select
                  className="sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="តម្រៀបតាម"
                >
                  <option value="featured">តម្រៀប៖ ពេញនិយម</option>
                  <option value="price-asc">តម្លៃ៖ ទាប ទៅ ខ្ពស់</option>
                  <option value="price-desc">តម្លៃ៖ ខ្ពស់ ទៅ ទាប</option>
                  <option value="newest">ម៉ូដថ្មីបំផុត</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {filteredCards.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '56px 24px',
              background: 'var(--bg-paper)',
              borderRadius: 20,
              border: '1px dashed var(--border-gold)',
            }}
          >
            <p style={{ fontSize: 17, fontWeight: 600, margin: '0 0 8px' }}>
              មិនទាន់មានម៉ូដធៀបក្នុងជម្រើសតម្លៃនេះទេ
            </p>
            <p style={{ color: 'var(--ink-secondary)', margin: '0 0 18px' }}>
              សូមជ្រើសប្រភេទតម្លៃផ្សេង ឬបង្ហាញម៉ូដទាំងអស់វិញ (បងអាចបន្ថែមម៉ូដថ្មីក្នុងផ្ទាំង Admin បាន)
            </p>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                onChangePriceRange('all');
                setSearchQuery('');
                setOnlyFavorites(false);
              }}
            >
              បង្ហាញគ្រប់តម្លៃក្នុងប្រភេទនេះវិញ
            </button>
          </div>
        ) : (
          <div
            ref={cardsGridRef}
            key={`${activeEventType}-${activePriceRange}-${sortBy}-${onlyFavorites}`}
            className="cards-grid"
          >
            {filteredCards.map((card, idx) => {
              const isSaved = favorites.includes(card.id);
              const lowestPrice = getLowestUnitPrice(card);
              const highestPrice = getHighestUnitPrice(card);
              const topPromo = card.promoRules?.[0];

              return (
                <article
                  key={card.id}
                  className="wedding-card card-animate-in"
                  style={{ animationDelay: `${Math.min(idx, 8) * 45}ms` }}
                >
                  <div className="card-media" onClick={() => onSelectCard(card)}>
                    <img
                      src={resolveAssetUrl(card.images[0])}
                      alt={card.name}
                      loading="lazy"
                    />
                    <div className="card-hover-cta">
                      <Eye size={14} />
                      <span>ចុចមើលប្រូម៉ូសិន &amp; តម្លៃ</span>
                    </div>
                    <div className="card-top-badges">
                      <span className="badge-code">{card.code}</span>
                      <span className="badge-promo">
                        {card.eventType === 'wedding'
                          ? getPriceRangeShort(card.priceRange)
                          : getEventTypeLabel(card.eventType)}
                      </span>
                    </div>
                    {card.images.length > 1 && (
                      <span className="card-photo-count-badge">
                        <Images size={13} />
                        <span>{card.images.length} រូប</span>
                      </span>
                    )}
                    <button
                      type="button"
                      className={`fav-heart-btn ${isSaved ? 'saved' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(card.id);
                      }}
                      aria-label={
                        isSaved ? 'ដកចេញពីម៉ូដពេញចិត្ត' : 'រក្សាទុកក្នុងម៉ូដពេញចិត្ត'
                      }
                      title={
                        isSaved ? 'ដកចេញពីម៉ូដពេញចិត្ត' : 'រក្សាទុកក្នុងម៉ូដពេញចិត្ត'
                      }
                    >
                      <Heart size={18} fill={isSaved ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  <div className="card-body">
                    <div className="card-meta-row">
                      <span className="card-category-label">
                        {getEventTypeLabel(card.eventType)}
                        {card.badge ? ` • ${card.badge}` : ''}
                      </span>
                      <div className="color-dots" title="ជម្រើសពណ៌">
                        {card.colors.map((col) => (
                          <span
                            key={col.name}
                            className="color-dot"
                            style={{ backgroundColor: col.hex }}
                            title={col.name}
                          />
                        ))}
                      </div>
                    </div>

                    <h3 className="card-title" onClick={() => onSelectCard(card)}>
                      {card.name}
                    </h3>
                    <p className="card-tagline">{card.tagline}</p>

                    {(topPromo || card.promotionDescription) && (
                      <div
                        className="card-promo-strip"
                        onClick={() => onSelectCard(card)}
                        style={{ cursor: 'pointer' }}
                      >
                        <Gift
                          size={14}
                          color="#7a2631"
                          style={{ marginTop: 2, flexShrink: 0 }}
                        />
                        <span className="card-promo-text">
                          <strong style={{ color: 'var(--burgundy-700)' }}>
                            ប្រូម៉ូសិន៖{' '}
                          </strong>
                          {topPromo
                            ? `${topPromo.title} — ${topPromo.detail}`
                            : card.promotionDescription.slice(0, 88) + '...'}
                        </span>
                      </div>
                    )}

                    <div
                      className="card-pricing-box"
                      onClick={() => onSelectCard(card)}
                      style={{ cursor: 'pointer' }}
                    >
                      <div>
                        <span className="price-start-label">
                          {card.isFlatPackage ? 'តម្លៃកញ្ចប់ចាប់ពី' : 'តម្លៃតាមចំនួន'}
                        </span>
                        <span className="price-main">
                          {formatRiel(lowestPrice)}
                          {!card.isFlatPackage && highestPrice > lowestPrice
                            ? ` – ${formatRiel(highestPrice)}`
                            : ''}
                        </span>
                        <span className="price-unit">
                          {card.isFlatPackage ? ' / កញ្ចប់' : ' / សន្លឹក'}
                        </span>
                      </div>
                    </div>

                    <div className="card-actions">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => onSelectCard(card)}
                      >
                        <Eye size={14} />
                        <span className="hide-mobile-text">
                          មើលប្រូម៉ូសិន &amp; តម្លៃ
                        </span>
                        <span className="show-mobile-text">មើល</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-gold btn-sm"
                        onClick={() => onOrderCard(card)}
                      >
                        <ShoppingBag size={14} />
                        <span>កុម្ម៉ង់</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
