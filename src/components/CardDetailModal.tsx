import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Gift,
  Heart,
  Images,
  Maximize2,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AVAILABLE_ADDONS,
  CATEGORIES,
  EVENT_TYPES,
  PRICE_RANGES,
} from '../data/initialData';
import { ShopSettings, WeddingCard } from '../types/wedding';
import {
  buildTelegramUrl,
  calculateOrderEstimate,
  formatApproxUSD,
  formatRiel,
  resolveAssetUrl,
} from '../utils/storage';

export interface OrderPrefill {
  card: WeddingCard;
  selectedColor: string;
  quantity: number;
  selectedAddonIds: string[];
  selectedTierId?: string;
}

interface CardDetailModalProps {
  card: WeddingCard;
  settings: ShopSettings;
  isFavorite: boolean;
  onToggleFavorite: (cardId: string) => void;
  onClose: () => void;
  onTelegramOrderSent: (card: WeddingCard, qty: number, color: string, total: number, unitPrice: number, unlockedPromos: string[]) => void;
}

const QTY_PRESETS = [100, 300, 500, 800, 1000, 1500];

function normalizeNumericInput(raw: string): string {
  // Convert Khmer digits (០-៩) to ASCII digits (0-9) and keep digits only
  const khmerDigits = '០១២៣៤៥៦៧៨៩';
  let mapped = '';
  for (const ch of raw) {
    const khIdx = khmerDigits.indexOf(ch);
    if (khIdx >= 0) mapped += String(khIdx);
    else if (ch >= '0' && ch <= '9') mapped += ch;
  }
  return mapped;
}

export const CardDetailModal: React.FC<CardDetailModalProps> = ({
  card,
  settings,
  isFavorite,
  onToggleFavorite,
  onClose,
  onTelegramOrderSent,
}) => {
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const backdropMouseDownRef = useRef(false);

  const totalImages = card.images.length;
  const goPrevImage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedImageIdx((prev) => (prev - 1 + totalImages) % totalImages);
  };
  const goNextImage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedImageIdx((prev) => (prev + 1) % totalImages);
  };

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (totalImages > 1 && e.key === 'ArrowLeft') {
        setSelectedImageIdx((prev) => (prev - 1 + totalImages) % totalImages);
      }
      if (totalImages > 1 && e.key === 'ArrowRight') {
        setSelectedImageIdx((prev) => (prev + 1) % totalImages);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen, totalImages]);
  const [selectedColor, setSelectedColor] = useState(
    card.colors[0]?.name || 'ពណ៌តាមគំរូដើម'
  );
  const initialQty = card.isFlatPackage ? 1 : Math.max(card.minOrderQty, 300);
  const [quantity, setQuantity] = useState(initialQty);
  const [qtyInput, setQtyInput] = useState(String(initialQty));
  const [selectedTierId, setSelectedTierId] = useState<string>(
    card.pricingTiers[0]?.id || ''
  );

  const applyQuantity = (nextQty: number) => {
    setQuantity(nextQty);
    setQtyInput(String(nextQty));
  };

  const estimate = useMemo(
    () =>
      calculateOrderEstimate(
        card,
        quantity,
        [],
        AVAILABLE_ADDONS,
        selectedTierId
      ),
    [card, quantity, selectedTierId]
  );

  const eventTypeLabel =
    EVENT_TYPES.find((e) => e.id === card.eventType)?.label || card.eventType;

  const categoryLabel =
    CATEGORIES.find((c) => c.id === card.category)?.label || card.category;

  const priceRangeLabel =
    PRICE_RANGES.find((r) => r.id === card.priceRange)?.shortLabel ||
    card.priceRange;

  const telegramOrderUrl = useMemo(() => {
    const unlocked = estimate.unlockedPromos[estimate.unlockedPromos.length - 1];
    const text = [
      `✨ ការកុម្ម៉ង់ធៀប — ${settings.shopName}`,
      `━━━━━━━━━━━━━━━━━━`,
      `• ប្រភេទ៖ ${eventTypeLabel}`,
      `• ម៉ូដធៀប៖ ${card.name} (${card.code})`,
      card.colors.length > 0 ? `• ពណ៌ដែលជ្រើស៖ ${selectedColor}` : '',
      card.isFlatPackage
        ? `• កញ្ចប់៖ ${estimate.activeTier?.label || ''} (${formatRiel(estimate.unitPrice)})`
        : `• ចំនួន៖ ${estimate.quantity.toLocaleString()} សន្លឹក (${formatRiel(estimate.unitPrice)} / សន្លឹក)`,
      unlocked ? `• ប្រូម៉ូសិន៖ ${unlocked.title} — ${unlocked.detail}` : '',
      `• តម្លៃសរុបប៉ាន់ស្មាន៖ ${formatRiel(estimate.totalPrice)} (ប្រមាណ ${formatApproxUSD(estimate.totalPrice, settings.exchangeRate)})`,
      `━━━━━━━━━━━━━━━━━━`,
      `សូមជួយបញ្ជាក់ការកុម្ម៉ង់ផងបង!`,
    ]
      .filter(Boolean)
      .join('\n');
    return buildTelegramUrl(settings.telegramUsername, text);
  }, [card, eventTypeLabel, selectedColor, estimate, settings]);

  const highestUnlockedPromo =
    estimate.unlockedPromos.length > 0
      ? estimate.unlockedPromos[estimate.unlockedPromos.length - 1]
      : null;

  return (
    <>
      <div
        className="modal-backdrop"
        onMouseDown={(e) => {
          backdropMouseDownRef.current = e.target === e.currentTarget;
        }}
        onClick={(e) => {
          if (backdropMouseDownRef.current && e.target === e.currentTarget) {
            onClose();
          }
          backdropMouseDownRef.current = false;
        }}
      >
        <div className="modal-panel" role="dialog" aria-modal="true">
          <div className="modal-header">
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                  marginBottom: 2,
                }}
              >
                <span className="badge-code">{card.code}</span>
                {card.eventType === 'wedding' && (
                  <span className="badge-promo">{priceRangeLabel}</span>
                )}
                <span
                  style={{
                    fontSize: 12.5,
                    color: 'var(--burgundy-700)',
                    fontWeight: 700,
                  }}
                >
                  {eventTypeLabel}
                </span>
                {card.eventType === 'wedding' && (
                  <span
                    style={{
                      fontSize: 12.5,
                      color: 'var(--gold-600)',
                      fontWeight: 600,
                    }}
                  >
                    • {categoryLabel}
                  </span>
                )}
              </div>
              <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
                {card.name}
              </h2>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                className="icon-pill-btn"
                onClick={() => onToggleFavorite(card.id)}
              >
                <Heart
                  size={16}
                  color="#7a2631"
                  fill={isFavorite ? '#7a2631' : 'none'}
                />
                <span className="hide-sm">
                  {isFavorite ? 'បានរក្សាទុក' : 'រក្សាទុកពេញចិត្ត'}
                </span>
              </button>
              <button
                type="button"
                className="modal-close-btn"
                onClick={onClose}
                aria-label="បិទផ្ទាំង"
              >
                <X size={19} />
              </button>
            </div>
          </div>

          <div className="detail-grid">
            {/* Left column: Photo, Description, Promo Description & Specs */}
            <div>
              <div
                className="detail-photo-wrap"
                onClick={() => setLightboxOpen(true)}
              >
                <img
                  key={selectedImageIdx}
                  className="detail-photo-img"
                  src={resolveAssetUrl(
                    card.images[selectedImageIdx] || card.images[0]
                  )}
                  alt={`${card.name} — រូបទី ${selectedImageIdx + 1}`}
                />

                {totalImages > 1 && (
                  <>
                    <button
                      type="button"
                      className="gallery-arrow-btn gallery-arrow-left"
                      onClick={goPrevImage}
                      aria-label="រូបមុន"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <button
                      type="button"
                      className="gallery-arrow-btn gallery-arrow-right"
                      onClick={goNextImage}
                      aria-label="រូបបន្ទាប់"
                    >
                      <ChevronRight size={20} />
                    </button>
                    <span className="gallery-counter-pill">
                      <Images size={13} />
                      <span>
                        {selectedImageIdx + 1} / {totalImages}
                      </span>
                    </span>
                  </>
                )}

                <span className="zoom-hint">
                  <Maximize2 size={13} />
                  <span>ចុចមើលរូបភាពធំ</span>
                </span>
              </div>

              {totalImages > 1 && (
                <div className="detail-thumbs-strip">
                  {card.images.map((img, idx) => (
                    <button
                      key={`${img}-${idx}`}
                      type="button"
                      onClick={() => setSelectedImageIdx(idx)}
                      className={`detail-thumb-btn ${
                        idx === selectedImageIdx ? 'active' : ''
                      }`}
                    >
                      <img
                        src={resolveAssetUrl(img)}
                        alt={`រូបទី ${idx + 1}`}
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* DEDICATED PROMOTION & PRICING DESCRIPTION BOX */}
              {(card.promotionDescription?.trim() ||
                (card.promoRules?.length || 0) > 0) && (
                <div className="promo-box">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      marginBottom: 8,
                      color: 'var(--burgundy-700)',
                      fontWeight: 700,
                      fontSize: 15,
                    }}
                  >
                    <Gift size={18} />
                    <span>ការពិពណ៌នាតម្លៃ និងប្រូម៉ូសិនពិសេស</span>
                  </div>

                  {card.promotionDescription?.trim() && (
                    <p
                      style={{
                        margin: '0 0 12px',
                        fontSize: 13.8,
                        lineHeight: 1.85,
                        color: 'var(--ink-primary)',
                      }}
                    >
                      {card.promotionDescription}
                    </p>
                  )}

                  {card.promoRules?.length > 0 && (
                    <div style={{ display: 'grid', gap: 8 }}>
                      {card.promoRules.map((rule) => {
                        const isUnlocked = estimate.quantity >= rule.minQty;
                        return (
                          <div
                            key={rule.id}
                            className={`promo-milestone ${isUnlocked ? 'unlocked' : ''}`}
                            onClick={() => {
                              if (!card.isFlatPackage) {
                                applyQuantity(rule.minQty);
                              }
                            }}
                            style={{
                              cursor: card.isFlatPackage
                                ? 'default'
                                : 'pointer',
                            }}
                          >
                            <Sparkles
                              size={16}
                              color={isUnlocked ? '#1e6f43' : '#b58632'}
                              style={{ marginTop: 3, flexShrink: 0 }}
                            />
                            <div style={{ flex: 1 }}>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  flexWrap: 'wrap',
                                  gap: 6,
                                  marginBottom: 2,
                                }}
                              >
                                <strong style={{ fontSize: 13.5 }}>
                                  {rule.title}
                                </strong>
                                <span
                                  className="promo-milestone-badge"
                                  style={{
                                    background: isUnlocked
                                      ? '#d1f2df'
                                      : '#f3eadb',
                                    color: isUnlocked ? '#176038' : '#8f651d',
                                  }}
                                >
                                  {isUnlocked
                                    ? '✓ ទទួលបានប្រូម៉ូសិននេះ'
                                    : 'ចុចជ្រើសចំនួននេះ'}
                                </span>
                              </div>
                              <div style={{ color: 'var(--ink-secondary)' }}>
                                {rule.detail}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <p
                style={{
                  marginTop: 16,
                  marginBottom: 14,
                  color: 'var(--ink-secondary)',
                  fontSize: 14,
                  lineHeight: 1.85,
                }}
              >
                <strong style={{ color: 'var(--ink-primary)' }}>
                  ព័ត៌មានលម្អិតអំពីម៉ូដ៖{' '}
                </strong>
                {card.description}
              </p>

              <div className="spec-grid">
                <div className="spec-box">
                  <div className="spec-label">រយៈពេលផលិត</div>
                  <div className="spec-val">{card.leadTime}</div>
                </div>
                <div className="spec-box">
                  <div className="spec-label">កុម្ម៉ង់អប្បបរមា</div>
                  <div className="spec-val">
                    {card.isFlatPackage
                      ? '១ កញ្ចប់'
                      : `${card.minOrderQty.toLocaleString()} សន្លឹក`}
                  </div>
                </div>
              </div>
            </div>

            {/* Right column: Pricing Tiers & Live Calculator */}
            <div>
              {/* Color Selection */}
              {card.colors.length > 0 && (
                <div style={{ marginBottom: 18 }}>
                  <div className="form-label" style={{ marginBottom: 8 }}>
                    ជ្រើសរើសពណ៌៖{' '}
                    <span style={{ color: 'var(--gold-600)' }}>
                      {selectedColor}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {card.colors.map((c) => {
                      const active = selectedColor === c.name;
                      return (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() => setSelectedColor(c.name)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '6px 13px',
                            borderRadius: 999,
                            border: active
                              ? '1.5px solid var(--gold-500)'
                              : '1px solid var(--border-subtle)',
                            background: active
                              ? 'rgba(242, 225, 188, 0.35)'
                              : 'var(--bg-ivory)',
                            fontSize: 13,
                            fontWeight: active ? 600 : 500,
                          }}
                        >
                          <span
                            className="color-dot"
                            style={{ backgroundColor: c.hex }}
                          />
                          <span>{c.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Pricing Tiers */}
              <div>
                <div className="form-label">
                  {card.isFlatPackage
                    ? 'ជ្រើសរើសកញ្ចប់ធៀបឌីជីថល៖'
                    : 'តារាងតម្លៃតាមចំនួនសន្លឹក (គិតជារៀល ៛)៖'}
                </div>
                <div className="tier-list">
                  {card.pricingTiers.map((tier) => {
                    const isActive = estimate.activeTier?.id === tier.id;
                    return (
                      <div
                        key={tier.id}
                        className={`tier-row clickable ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          if (card.isFlatPackage) {
                            setSelectedTierId(tier.id);
                          } else {
                            applyQuantity(tier.minQty);
                          }
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <span
                            style={{
                              width: 16,
                              height: 16,
                              borderRadius: '50%',
                              border: isActive
                                ? '5px solid var(--gold-500)'
                                : '1.5px solid var(--ink-muted)',
                              display: 'inline-block',
                            }}
                          />
                          <span style={{ fontWeight: isActive ? 700 : 500 }}>
                            {tier.label}
                          </span>
                        </div>
                        <strong
                          style={{
                            color: isActive
                              ? 'var(--burgundy-700)'
                              : 'var(--ink-primary)',
                            fontSize: 15.5,
                          }}
                        >
                          {formatRiel(tier.unitPrice)}
                          <span style={{ fontSize: 12, fontWeight: 400 }}>
                            {card.isFlatPackage ? '' : ' / សន្លឹក'}
                          </span>
                        </strong>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quantity input for printed cards */}
              {!card.isFlatPackage && (
                <div style={{ marginBottom: 16 }}>
                  <div className="form-label" style={{ marginBottom: 8 }}>
                    គណនាតម្លៃតាមចំនួនសន្លឹកជាក់ស្តែង៖
                  </div>
                  <div className="qty-presets">
                    {QTY_PRESETS.filter((q) => q >= card.minOrderQty).map(
                      (preset) => (
                        <button
                          key={preset}
                          type="button"
                          className={`qty-pill ${quantity === preset ? 'active' : ''}`}
                          onClick={() => applyQuantity(preset)}
                        >
                          {preset.toLocaleString()} សន្លឹក
                        </button>
                      )
                    )}
                  </div>
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: 10 }}
                  >
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      className="form-input"
                      placeholder={`វាយចំនួន (ឧ. ${Math.max(card.minOrderQty, 300)})`}
                      value={qtyInput}
                      onChange={(e) => {
                        const clean = normalizeNumericInput(e.target.value);
                        setQtyInput(clean);
                        if (clean !== '') {
                          const parsed = parseInt(clean, 10);
                          if (Number.isFinite(parsed) && parsed > 0) {
                            setQuantity(parsed);
                          }
                        }
                      }}
                      onBlur={() => {
                        const parsed = parseInt(qtyInput, 10);
                        if (
                          qtyInput.trim() === '' ||
                          !Number.isFinite(parsed) ||
                          parsed < card.minOrderQty
                        ) {
                          applyQuantity(card.minOrderQty);
                        } else {
                          applyQuantity(parsed);
                        }
                      }}
                    />
                    <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                      សន្លឹក (អប្បបរមា {card.minOrderQty})
                    </span>
                  </div>
                  {qtyInput !== '' &&
                    parseInt(qtyInput, 10) < card.minOrderQty && (
                      <div
                        style={{
                          marginTop: 6,
                          fontSize: 12,
                          color: '#9e2a2b',
                          fontWeight: 500,
                        }}
                      >
                        * ចំនួនកុម្ម៉ង់អប្បបរមាគឺ {card.minOrderQty} សន្លឹក
                      </div>
                    )}

                  {/* Next Promo Nudge */}
                  {estimate.nextPromo && (
                    <div
                      style={{
                        marginTop: 8,
                        padding: '8px 12px',
                        borderRadius: 10,
                        background: '#fdf6e7',
                        border: '1px solid var(--border-gold)',
                        fontSize: 12.5,
                        color: 'var(--gold-600)',
                      }}
                    >
                      💡 បន្ថែម{' '}
                      <strong>
                        {(
                          estimate.nextPromo.minQty - estimate.quantity
                        ).toLocaleString()}{' '}
                        សន្លឹក
                      </strong>{' '}
                      ទៀត ដើម្បីទទួលបានប្រូម៉ូសិន៖{' '}
                      <strong>{estimate.nextPromo.detail}</strong>
                    </div>
                  )}
                </div>
              )}

              {/* Live Price Breakdown */}
              <div className="summary-card">
                <div className="summary-row">
                  <span>
                    {card.isFlatPackage
                      ? 'តម្លៃកញ្ចប់ដែលបានជ្រើស'
                      : `ថ្លៃធៀប (${estimate.quantity.toLocaleString()} × ${formatRiel(estimate.unitPrice)})`}
                  </span>
                  <strong>{formatRiel(estimate.baseTotal)}</strong>
                </div>
                {highestUnlockedPromo && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: 'rgba(227, 196, 129, 0.16)',
                      border: '1px solid rgba(227, 196, 129, 0.35)',
                      fontSize: 12.5,
                      color: '#f2e1bc',
                    }}
                  >
                    🎁 <strong>ប្រូម៉ូសិនដែលទទួលបាន៖</strong>{' '}
                    {highestUnlockedPromo.detail}
                  </div>
                )}
                <div className="summary-total-row">
                  <span style={{ fontWeight: 600, fontSize: 15 }}>
                    តម្លៃសរុបប៉ាន់ស្មាន
                  </span>
                  <div>
                    <div
                      key={estimate.totalPrice}
                      className="summary-total-usd price-pop"
                    >
                      {formatRiel(estimate.totalPrice)}
                    </div>
                    <div className="summary-total-khr">
                      ប្រមាណ{' '}
                      {formatApproxUSD(
                        estimate.totalPrice,
                        settings.exchangeRate
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 14 }}>
                <a
                  href={telegramOrderUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-gold btn-lg"
                  style={{ width: '100%' }}
                  onClick={() =>
                    onTelegramOrderSent(
                      card,
                      estimate.quantity,
                      selectedColor,
                      estimate.totalPrice,
                      estimate.unitPrice,
                      highestUnlockedPromo
                        ? [`${highestUnlockedPromo.title}៖ ${highestUnlockedPromo.detail}`]
                        : []
                    )
                  }
                >
                  <Send size={18} />
                  <span>កុម្ម៉ង់ផ្ទាល់តាម Telegram</span>
                </a>
                <div
                  style={{
                    textAlign: 'center',
                    fontSize: 12,
                    color: 'var(--ink-muted)',
                    marginTop: 6,
                  }}
                >
                  ចុចភ្លាម នឹងផ្ញើព័ត៌មានម៉ូដ ពណ៌ ចំនួន និងតម្លៃទៅកាន់ Telegram របស់ហាងដោយស្វ័យប្រវត្តិ
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {lightboxOpen && (
        <div
          className="lightbox-backdrop"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-label="មើលរូបភាពធំ"
        >
          <button
            type="button"
            className="lightbox-close-btn"
            onClick={() => setLightboxOpen(false)}
            aria-label="បិទរូបភាពធំ"
          >
            <X size={22} />
          </button>

          {totalImages > 1 && (
            <>
              <button
                type="button"
                className="gallery-arrow-btn gallery-arrow-left lightbox-arrow"
                onClick={goPrevImage}
                aria-label="រូបមុន"
              >
                <ChevronLeft size={24} />
              </button>
              <button
                type="button"
                className="gallery-arrow-btn gallery-arrow-right lightbox-arrow"
                onClick={goNextImage}
                aria-label="រូបបន្ទាប់"
              >
                <ChevronRight size={24} />
              </button>
              <div className="lightbox-counter">
                រូបទី {selectedImageIdx + 1} / {totalImages}
              </div>
            </>
          )}

          <img
            src={resolveAssetUrl(card.images[selectedImageIdx] || card.images[0])}
            alt={card.name}
            className="lightbox-img"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
};
