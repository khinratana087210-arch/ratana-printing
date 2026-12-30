import React from 'react';
import { Eye, Heart, Send, ShoppingBag, Trash2, X } from 'lucide-react';
import { ShopSettings, WeddingCard } from '../types/wedding';
import {
  buildTelegramUrl,
  formatRiel,
  getLowestUnitPrice,
  resolveAssetUrl,
} from '../utils/storage';

interface FavoritesDrawerProps {
  isOpen: boolean;
  favoriteCards: WeddingCard[];
  settings: ShopSettings;
  onClose: () => void;
  onRemoveFavorite: (cardId: string) => void;
  onClearFavorites: () => void;
  onSelectCard: (card: WeddingCard) => void;
  onOrderCard: (card: WeddingCard) => void;
}

export const FavoritesDrawer: React.FC<FavoritesDrawerProps> = ({
  isOpen,
  favoriteCards,
  settings,
  onClose,
  onRemoveFavorite,
  onClearFavorites,
  onSelectCard,
  onOrderCard,
}) => {
  if (!isOpen) return null;

  const shareText = [
    `សួស្តី ${settings.shopName}! នេះជាបញ្ជីម៉ូដធៀបការដែលខ្ញុំពេញចិត្ត៖`,
    ...favoriteCards.map(
      (c, i) =>
        `${i + 1}. ${c.name} (${c.code}) — ចាប់ពី ${formatRiel(getLowestUnitPrice(c))}${c.isFlatPackage ? '/កញ្ចប់' : '/សន្លឹក'}`
    ),
    'សូមជួយប្រឹក្សា និងបង្ហាញប្រូម៉ូសិនបន្ថែមផង!',
  ].join('\n');

  const telegramShareUrl = buildTelegramUrl(settings.telegramUsername, shareText);

  return (
    <div
      className="drawer-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="drawer-panel" role="dialog" aria-label="ម៉ូដពេញចិត្ត">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Heart size={20} color="#7a2631" fill="#7a2631" />
            <div>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                ម៉ូដពេញចិត្តរបស់អ្នក
              </h2>
              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                រក្សាទុក {favoriteCards.length} ម៉ូដ ដើម្បីប្រៀបធៀប និងកុម្ម៉ង់
              </div>
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="បិទ"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {favoriteCards.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '56px 16px' }}>
              <div
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: '50%',
                  background: 'rgba(122, 38, 49, 0.08)',
                  color: '#7a2631',
                  display: 'grid',
                  placeItems: 'center',
                  margin: '0 auto 14px',
                }}
              >
                <Heart size={26} />
              </div>
              <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>
                មិនទាន់មានម៉ូដពេញចិត្តនៅឡើយទេ
              </div>
              <p style={{ color: 'var(--ink-secondary)', fontSize: 14, margin: 0 }}>
                ចុចលើរូបបេះដូងនៅលើម៉ូដធៀបការណាមួយ ដើម្បីរក្សាទុកមើលប្រៀបធៀបជាមួយគ្រួសារ ឬកុម្ម៉ង់នៅពេលក្រោយ។
              </p>
            </div>
          ) : (
            favoriteCards.map((card) => (
              <div key={card.id} className="fav-item">
                <img
                  src={resolveAssetUrl(card.images[0])}
                  alt={card.name}
                  className="fav-item-img"
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 6,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: 'var(--gold-600)',
                      }}
                    >
                      {card.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveFavorite(card.id)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--ink-muted)',
                        padding: 2,
                      }}
                      title="ដកចេញ"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: 14.5,
                      lineHeight: 1.45,
                      marginBottom: 4,
                    }}
                  >
                    {card.name}
                  </div>
                  <div
                    style={{
                      fontSize: 13.5,
                      color: 'var(--burgundy-700)',
                      fontWeight: 700,
                      marginBottom: 8,
                    }}
                  >
                    ចាប់ពី {formatRiel(getLowestUnitPrice(card))}
                    <span style={{ fontWeight: 400, color: 'var(--ink-muted)' }}>
                      {card.isFlatPackage ? ' / កញ្ចប់' : ' / សន្លឹក'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ padding: '5px 10px', fontSize: 12.5 }}
                      onClick={() => {
                        onClose();
                        onSelectCard(card);
                      }}
                    >
                      <Eye size={13} />
                      <span>មើលប្រូម៉ូសិន</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-gold btn-sm"
                      style={{ padding: '5px 10px', fontSize: 12.5 }}
                      onClick={() => {
                        onClose();
                        onOrderCard(card);
                      }}
                    >
                      <ShoppingBag size={13} />
                      <span>កុម្ម៉ង់</span>
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {favoriteCards.length > 0 && (
          <div className="drawer-footer">
            <a
              href={telegramShareUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-burgundy"
              style={{ width: '100%' }}
            >
              <Send size={16} />
              <span>ផ្ញើបញ្ជីម៉ូដពេញចិត្តទៅ Telegram ហាង</span>
            </a>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onClearFavorites}
              style={{ width: '100%', color: 'var(--ink-muted)' }}
            >
              សម្អាតបញ្ជីពេញចិត្តទាំងអស់
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
