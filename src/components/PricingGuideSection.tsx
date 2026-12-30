import React from 'react';
import { Eye } from 'lucide-react';
import { EVENT_TYPES, PRICE_RANGES } from '../data/initialData';
import { WeddingCard } from '../types/wedding';
import { formatRiel, resolveAssetUrl } from '../utils/storage';
import { KhmerDivider } from './KhmerOrnament';

interface PricingGuideSectionProps {
  cards: WeddingCard[];
  onSelectCard: (card: WeddingCard) => void;
}

export const PricingGuideSection: React.FC<PricingGuideSectionProps> = ({
  cards,
  onSelectCard,
}) => {
  const printedCards = cards.filter((c) => c.available && !c.isFlatPackage);

  const findPriceAt = (card: WeddingCard, qty: number): string => {
    const tier = card.pricingTiers.find(
      (t) => qty >= t.minQty && (t.maxQty === null || qty <= t.maxQty)
    );
    return tier ? formatRiel(tier.unitPrice) : '—';
  };

  const getRangeLabel = (rangeId: string) =>
    PRICE_RANGES.find((r) => r.id === rangeId)?.shortLabel || rangeId;

  const getEventLabel = (evId: string) =>
    EVENT_TYPES.find((e) => e.id === evId)?.label || evId;

  return (
    <section id="pricing-guide" className="section pricing-guide-section">
      <div className="container">
        <div className="section-header">
          <div className="section-eyebrow">ប្រៀបធៀបតម្លៃ និងប្រូម៉ូសិន</div>
          <h2 className="section-title font-moul">
            តារាងតម្លៃសង្ខេបតាមចំនួនសន្លឹក
          </h2>
          <KhmerDivider />
          <p className="section-subtitle">
            កុម្ម៉ង់កាន់តែច្រើន តម្លៃរាយកាន់តែពិសេស និងទទួលបានប្រូម៉ូសិនថែមជូនកាន់តែច្រើន
          </p>
        </div>

        <div className="pricing-table-wrap">
          <div className="mobile-scroll-hint">
            ← អូសឆ្វេង ឬស្តាំ ដើម្បីមើលតារាងតម្លៃពេញលេញ →
          </div>
          <div className="pricing-table-scroll">
            <table className="luxury-table">
              <thead>
                <tr>
                  <th>ម៉ូដធៀបការ</th>
                  <th>ប្រភេទតម្លៃ</th>
                  <th>១០០ – ២៩៩ សន្លឹក</th>
                  <th>៣០០ – ៤៩៩ សន្លឹក</th>
                  <th>៥០០ – ៩៩៩ សន្លឹក</th>
                  <th>១,០០០+ សន្លឹក</th>
                  <th>លម្អិត</th>
                </tr>
              </thead>
              <tbody>
                {printedCards.map((card) => (
                  <tr key={card.id}>
                    <td>
                      <div className="table-card-cell">
                        <img
                          src={resolveAssetUrl(card.images[0])}
                          alt={card.name}
                          className="table-thumb"
                        />
                        <div>
                          <div style={{ fontWeight: 600 }}>{card.name}</div>
                          <div style={{ fontSize: 12, color: 'var(--gold-600)' }}>
                            {card.code} • {getEventLabel(card.eventType)}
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
                          ? getRangeLabel(card.priceRange)
                          : getEventLabel(card.eventType)}
                      </span>
                    </td>
                    <td>{findPriceAt(card, Math.max(100, card.minOrderQty))}</td>
                    <td>{findPriceAt(card, 300)}</td>
                    <td>
                      <strong style={{ color: 'var(--burgundy-700)' }}>
                        {findPriceAt(card, 500)}
                      </strong>
                    </td>
                    <td>
                      <strong style={{ color: 'var(--emerald-700)' }}>
                        {findPriceAt(card, 1000)}
                      </strong>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => onSelectCard(card)}
                      >
                        <Eye size={14} />
                        <span>ប្រូម៉ូសិន</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div id="how-to-order">
          <div className="section-header" style={{ marginBottom: 28 }}>
            <div className="section-eyebrow">ងាយស្រួល លឿន និងច្បាស់លាស់</div>
            <h2 className="section-title font-moul">
              ៤ ជំហានក្នុងការកុម្ម៉ង់ធៀប
            </h2>
            <KhmerDivider />
          </div>

          <div className="steps-grid">
            <div className="step-card">
              <div className="step-number">១</div>
              <h3 className="step-title">ជ្រើសប្រភេទតម្លៃ &amp; ម៉ូដ</h3>
              <p className="step-desc">
                ជ្រើសម៉ូដតាមតម្លៃ 800៛–1,000៛, 1,000៛–2,000៛ ឬ 2,000៛–4,000៛
                រួចមើលប្រូម៉ូសិនថែមជូនតាមចំនួនសន្លឹក។
              </p>
            </div>
            <div className="step-card">
              <div className="step-number">២</div>
              <h3 className="step-title">រើសពណ៌ ចំនួន &amp; ផ្ញើទៅ Telegram</h3>
              <p className="step-desc">
                ជ្រើសរើសពណ៌ និងចំនួនសន្លឹកដែលត្រូវការ រួចចុចកុម្ម៉ង់ដើម្បីផ្ញើព័ត៌មានចូល Telegram ហាងភ្លាមៗ។
              </p>
            </div>
            <div className="step-card">
              <div className="step-number">៣</div>
              <h3 className="step-title">ពិនិត្យគំរូអក្សរមុនបោះពុម្ព</h3>
              <p className="step-desc">
                ក្រុមការងារយើងខ្ញុំនឹងរចនាគំរូអក្សរ និងផែនទីផ្ញើជូនអ្នកពិនិត្យ
                និងកែសម្រួលរហូតដល់ពេញចិត្ត។
              </p>
            </div>
            <div className="step-card">
              <div className="step-number">៤</div>
              <h3 className="step-title">បោះពុម្ព និងដឹកជញ្ជូនដល់ដៃ</h3>
              <p className="step-desc">
                បោះពុម្ពដោយម៉ាស៊ីនទំនើប រួចរាល់ក្នុង ៤–៧ ថ្ងៃ
                ហើយដឹកជញ្ជូនយ៉ាងសុវត្ថិភាពទូទាំងប្រទេស។
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
