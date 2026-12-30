import React from 'react';
import { Award, Calculator, Gift, Palette, Sparkles, Tag, Truck } from 'lucide-react';
import { EventTypeId, PriceRangeId, ShopSettings } from '../types/wedding';
import { resolveAssetUrl } from '../utils/storage';
import { KhmerCornerKbach } from './KhmerOrnament';

interface HeroSectionProps {
  settings: ShopSettings;
  totalCardsCount: number;
  onExploreRange: (range: PriceRangeId) => void;
  onExploreEventType: (eventType: EventTypeId) => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  settings,
  totalCardsCount,
  onExploreRange,
  onExploreEventType,
}) => {
  return (
    <section id="top" className="hero">
      <div className="container">
        <div className="hero-frame">
          <img
            src={resolveAssetUrl(
              settings.heroImageUrl || '/images/hero-flatlay.jpg'
            )}
            alt={settings.shopName}
            className="hero-bg-img"
          />
          <div className="hero-overlay" />
          <KhmerCornerKbach position="tl" size={136} />
          <KhmerCornerKbach position="tr" size={136} />
          <KhmerCornerKbach position="bl" size={136} />
          <KhmerCornerKbach position="br" size={136} />

          <div className="hero-content">
            <div className="hero-eyebrow">
              <Sparkles size={15} />
              <span>
                {settings.shopName} • គុណភាព ប្រណិតភាព និងភាពថ្លៃថ្នូរ
              </span>
            </div>

            <h1 className="hero-title font-moul">
              ធៀបប្រណិតបែបខ្មែរ <br />
              <span className="hero-title-accent">សម្រាប់ថ្ងៃសិរីមង្គល</span>
            </h1>

            <p className="hero-desc">
              មានទទួលរចនា និងបោះពុម្ពធៀបការ ធៀបបុណ្យ ធៀបឡើងគេហដ្ឋានថ្មី និងធៀបខួបកំណើត
              ប្រកបដោយក្បាច់រចនាថ្លៃថ្នូរ តម្លៃច្បាស់លាស់ 600៛–4,000៛ ព្រមទាំងប្រូម៉ូសិនថែមជូនពិសេសតាមចំនួនសន្លឹក។
            </p>

            <div className="hero-cta">
              <button
                type="button"
                className="btn btn-burgundy btn-lg"
                onClick={() => onExploreEventType('wedding')}
              >
                មើលម៉ូដធៀបការទាំងអស់
              </button>
            </div>

            {/* Quick Price Range Jump Pills */}
            <div style={{ marginBottom: 22 }}>
              <div
                style={{
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: 'var(--gold-600)',
                  marginBottom: 8,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Tag size={13} />
                <span>ជ្រើសរើសរហ័សម៉ូដធៀបការតាមប្រភេទតម្លៃ៖</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => onExploreRange('800-1000')}
                >
                  600៛ – 1,000៛
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => onExploreRange('1000-2000')}
                >
                  1,000៛ – 2,000៛
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => onExploreRange('2000-4000')}
                >
                  2,000៛ – 4,000៛
                </button>
              </div>
            </div>

            <div className="hero-highlights">
              <div>
                <div className="hero-stat-num">{totalCardsCount}+ ម៉ូដ</div>
                <div className="hero-stat-label">ធៀបការ បុណ្យ ផ្ទះថ្មី និងខួបកំណើត</div>
              </div>
              <div>
                <div className="hero-stat-num">600៛ – 4,000៛</div>
                <div className="hero-stat-label">ច្រើនកម្រិតតម្លៃសមរម្យតាមជម្រើស</div>
              </div>
              <div>
                <div
                  className="hero-stat-num"
                  style={{ display: 'flex', alignItems: 'center', gap: 5 }}
                >
                  <Gift size={18} />
                  <span>ប្រូម៉ូសិនពិសេស</span>
                </div>
                <div className="hero-stat-label">
                  កុម្ម៉ង់ច្រើន បញ្ចុះតម្លៃ និងថែមជូនច្រើន
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="trust-strip">
          <div className="trust-item">
            <span className="trust-icon">
              <Award size={20} />
            </span>
            <div>
              <div className="trust-title">ក្រដាសនាំចូលគុណភាពខ្ពស់</div>
              <div className="trust-sub">ក្រដាសកប្បាស វេលវេត និងផុសមាសសុទ្ធ</div>
            </div>
          </div>

          <div className="trust-item">
            <span className="trust-icon">
              <Palette size={20} />
            </span>
            <div>
              <div className="trust-title">រចនាអក្សរ &amp; QR ឥតគិតថ្លៃ</div>
              <div className="trust-sub">មើលគំរូ និងកែសម្រួលរហូតដល់ពេញចិត្ត</div>
            </div>
          </div>

          <div className="trust-item">
            <span className="trust-icon">
              <Calculator size={20} />
            </span>
            <div>
              <div className="trust-title">តម្លៃ &amp; ប្រូម៉ូសិនច្បាស់លាស់</div>
              <div className="trust-sub">គណនាតម្លៃ និងមើលប្រូម៉ូសិនភ្លាមៗ</div>
            </div>
          </div>

          <div className="trust-item">
            <span className="trust-icon">
              <Truck size={20} />
            </span>
            <div>
              <div className="trust-title">ដឹកជញ្ជូនទូទាំង ២៥ ខេត្ត-ក្រុង</div>
              <div className="trust-sub">វេចខ្ចប់មានសុវត្ថិភាព និងរហ័សទាន់ចិត្ត</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
