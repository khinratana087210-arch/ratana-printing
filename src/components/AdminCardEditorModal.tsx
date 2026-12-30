import React, { useState } from 'react';
import { Gift, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { CATEGORIES, EVENT_TYPES, PRICE_RANGES } from '../data/initialData';
import {
  CategoryId,
  ColorOption,
  EventTypeId,
  PriceRangeId,
  PriceTier,
  PromoRule,
  WeddingCard,
} from '../types/wedding';
import { uploadCardPhotoToCloud } from '../lib/supabase';
import { resolveAssetUrl } from '../utils/storage';

interface AdminCardEditorModalProps {
  initialCard: WeddingCard | null;
  onClose: () => void;
  onSave: (card: WeddingCard) => void;
}

const DEFAULT_TIERS: PriceTier[] = [
  { id: 't1', minQty: 100, maxQty: 299, unitPrice: 1000, label: '១០០ – ២៩៩ សន្លឹក' },
  { id: 't2', minQty: 300, maxQty: 499, unitPrice: 900, label: '៣០០ – ៤៩៩ សន្លឹក' },
  { id: 't3', minQty: 500, maxQty: 999, unitPrice: 850, label: '៥០០ – ៩៩៩ សន្លឹក' },
  { id: 't4', minQty: 1000, maxQty: null, unitPrice: 800, label: '១,០០០ សន្លឹកឡើងទៅ' },
];

const DEFAULT_PROMOS: PromoRule[] = [
  {
    id: 'p1',
    minQty: 300,
    title: 'យកចាប់ពី ៣០០ សន្លឹក',
    detail: 'ថែមធៀបឌីជីថលរូបភាព HD ១ ឈុត និងរចនា QR ផែនទីឥតគិតថ្លៃ',
  },
  {
    id: 'p2',
    minQty: 500,
    title: 'យកចាប់ពី ៥០០ សន្លឹក',
    detail: 'បញ្ចុះតម្លៃពិសេស + ថែមធៀប ១៥ សន្លឹក + ដឹកជញ្ជូនឥតគិតថ្លៃភ្នំពេញ',
  },
  {
    id: 'p3',
    minQty: 1000,
    title: 'យកចាប់ពី ១,០០០ សន្លឹក',
    detail: 'តម្លៃពិសេសបំផុត + ថែមធៀប ៣០ សន្លឹក + សៀវភៅចងដៃ ១ ក្បាល',
  },
];

export const AdminCardEditorModal: React.FC<AdminCardEditorModalProps> = ({
  initialCard,
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(initialCard);

  const [code, setCode] = useState(
    initialCard?.code || `SM-${Math.floor(500 + Math.random() * 400)}`
  );
  const [name, setName] = useState(initialCard?.name || '');
  const [eventType, setEventType] = useState<Exclude<EventTypeId, 'all'>>(
    initialCard?.eventType || 'wedding'
  );
  const [category, setCategory] = useState<Exclude<CategoryId, 'all'>>(
    initialCard?.category || 'khmer'
  );
  const [priceRange, setPriceRange] = useState<Exclude<PriceRangeId, 'all'>>(
    initialCard?.priceRange || '800-1000'
  );
  const [badge, setBadge] = useState(initialCard?.badge || '');
  const [tagline, setTagline] = useState(initialCard?.tagline || '');
  const [description, setDescription] = useState(initialCard?.description || '');
  const [promotionDescription, setPromotionDescription] = useState(
    initialCard?.promotionDescription ||
      'យក ១០០–២៩៩ សន្លឹក តម្លៃ 1,000៛/សន្លឹក | យក ៣០០–៤៩៩ សន្លឹក តម្លៃ 900៛/សន្លឹក (ថែមធៀបឌីជីថល) | យក ៥០០ សន្លឹកឡើងទៅ តម្លៃ 850៛/សន្លឹក (ថែមធៀប ១៥ សន្លឹក + ដឹកជញ្ជូនឥតគិតថ្លៃ) | យក ១,០០០ សន្លឹកឡើងទៅ តម្លៃ 800៛/សន្លឹក (ថែមធៀប ៣០ សន្លឹក + សៀវភៅចងដៃ)។'
  );
  const [promoRules, setPromoRules] = useState<PromoRule[]>(
    initialCard?.promoRules?.length ? initialCard.promoRules : DEFAULT_PROMOS
  );
  const [imageUrl, setImageUrl] = useState(
    initialCard?.images[0] || '/images/card-khmer-royal.jpg'
  );
  const [paperType, setPaperType] = useState(
    initialCard?.paperType || 'ក្រដាសកប្បាសនាំចូល ៣៥០ ក្រាម'
  );
  const [dimensions, setDimensions] = useState(
    initialCard?.dimensions || '១៣ × ១៨.៥ សង់ទីម៉ែត្រ'
  );
  const [leadTime, setLeadTime] = useState(
    initialCard?.leadTime || '៥ – ៧ ថ្ងៃធ្វើការ'
  );
  const [minOrderQty, setMinOrderQty] = useState(initialCard?.minOrderQty || 100);
  const [isFlatPackage, setIsFlatPackage] = useState(
    Boolean(initialCard?.isFlatPackage)
  );
  const [featured, setFeatured] = useState(Boolean(initialCard?.featured));
  const [available, setAvailable] = useState(
    initialCard ? initialCard.available : true
  );
  const [includesText, setIncludesText] = useState(
    initialCard?.includes.join('\n') ||
      'សម្បកធៀបការប្រណិត\nសន្លឹកធៀបខាងក្នុង\nស្រោមសំបុត្រគុជ\nរចនាអក្សរ និងដាក់ QR ផែនទីឥតគិតថ្លៃ'
  );
  const [colors, setColors] = useState<ColorOption[]>(
    initialCard?.colors || [
      { name: 'ក្រែម-មាស', hex: '#EADCC5' },
      { name: 'ក្រហមក្រមៅ-មាស', hex: '#5C1D24' },
    ]
  );
  const [tiers, setTiers] = useState<PriceTier[]>(
    initialCard?.pricingTiers.length ? initialCard.pricingTiers : DEFAULT_TIERS
  );
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const publicUrl = await uploadCardPhotoToCloud(file);
      setImageUrl(publicUrl);
    } catch (err) {
      console.error(err);
      setUploadError(
        'មិនអាចផ្ទុករូបភាពឡើង Cloud បានទេ សូមសាកម្តងទៀត (រូបត្រូវតិចជាង 5MB)។'
      );
    } finally {
      setUploading(false);
    }
  };

  const updateTier = (idx: number, patch: Partial<PriceTier>) => {
    setTiers((prev) =>
      prev.map((tier, i) => (i === idx ? { ...tier, ...patch } : tier))
    );
  };

  const addTier = () => {
    setTiers((prev) => [
      ...prev,
      {
        id: `t-${Date.now()}`,
        minQty: isFlatPackage ? 1 : 500,
        maxQty: isFlatPackage ? 1 : null,
        unitPrice: isFlatPackage ? 150000 : 1000,
        label: isFlatPackage ? 'កញ្ចប់ថ្មី' : '៥០០ សន្លឹកឡើងទៅ',
      },
    ]);
  };

  const removeTier = (idx: number) => {
    if (tiers.length <= 1) return;
    setTiers((prev) => prev.filter((_, i) => i !== idx));
  };

  const updatePromo = (idx: number, patch: Partial<PromoRule>) => {
    setPromoRules((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, ...patch } : p))
    );
  };

  const addPromo = () => {
    setPromoRules((prev) => [
      ...prev,
      {
        id: `p-${Date.now()}`,
        minQty: 500,
        title: 'យកចាប់ពី ៥០០ សន្លឹក',
        detail: 'បញ្ចុះតម្លៃពិសេស + ថែមជូនពិសេស',
      },
    ]);
  };

  const removePromo = (idx: number) => {
    setPromoRules((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateColor = (idx: number, patch: Partial<ColorOption>) => {
    setColors((prev) =>
      prev.map((c, i) => (i === idx ? { ...c, ...patch } : c))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) return;

    const cleanIncludes = includesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const card: WeddingCard = {
      id: initialCard?.id || `card-${Date.now()}`,
      code: code.trim(),
      name: name.trim(),
      eventType,
      category,
      priceRange: isFlatPackage ? 'digital' : priceRange,
      badge: badge.trim() || undefined,
      tagline: tagline.trim() || 'ម៉ូដធៀបការប្រណិត គុណភាពខ្ពស់',
      description:
        description.trim() ||
        'ធៀបការរចនាយ៉ាងប្រណិត ស័ក្តិសមសម្រាប់ថ្ងៃសិរីមង្គលរបស់លោកអ្នក។',
      promotionDescription:
        promotionDescription.trim() ||
        'កុម្ម៉ង់កាន់តែច្រើន តម្លៃកាន់តែពិសេស និងមានប្រូម៉ូសិនថែមជូន។',
      promoRules: promoRules.filter((p) => p.title.trim() || p.detail.trim()),
      images: [imageUrl.trim() || '/images/card-khmer-royal.jpg'],
      paperType: paperType.trim(),
      dimensions: dimensions.trim(),
      leadTime: leadTime.trim(),
      minOrderQty: isFlatPackage ? 1 : Math.max(1, minOrderQty),
      isFlatPackage,
      includes: cleanIncludes.length
        ? cleanIncludes
        : ['សន្លឹកធៀបការ និងស្រោមសំបុត្រ'],
      pricingTiers: tiers,
      colors: colors.filter((c) => c.name.trim()),
      featured,
      available,
      createdAt:
        initialCard?.createdAt || new Date().toISOString().slice(0, 10),
    };

    onSave(card);
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel" role="dialog" aria-modal="true">
        <div className="modal-header">
          <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
            {isEditing
              ? `កែសម្រួលម៉ូដធៀបការ (${initialCard?.code})`
              : 'បន្ថែមម៉ូដធៀបការថ្មី'}
          </h2>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="បិទ"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: 24 }}>
          {/* Image Upload & Preview */}
          <div className="admin-image-editor">
            <img
              src={resolveAssetUrl(imageUrl)}
              alt="រូបភាពម៉ូដ"
              style={{
                width: '100%',
                aspectRatio: '4 / 3',
                objectFit: 'cover',
                borderRadius: 12,
                border: '1px solid var(--border-gold)',
              }}
            />
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ fontWeight: 700 }}>រូបភាពម៉ូដធៀបការ</div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 10,
                  alignItems: 'center',
                }}
              >
                <label
                  className="btn btn-gold btn-sm"
                  style={{ cursor: 'pointer' }}
                >
                  <ImagePlus size={15} />
                  <span>
                    {uploading
                      ? 'កំពុងផ្ទុករូបឡើង Cloud...'
                      : 'បង្ហោះរូបធៀបពីទូរស័ព្ទ / កុំព្យូទ័រ'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    style={{ display: 'none' }}
                  />
                </label>
                <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  រូបនឹងត្រូវរក្សាទុកលើ Cloud ដោយស្វ័យប្រវត្តិ
                </span>
              </div>
              {uploadError && (
                <div style={{ fontSize: 12.5, color: '#9e2a2b' }}>
                  {uploadError}
                </div>
              )}
              <input
                type="text"
                className="form-input"
                placeholder="/images/card-khmer-royal.jpg ឬ https://..."
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              />
            </div>
          </div>

          {/* Basic Info */}
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">លេខកូដម៉ូដ *</label>
              <input
                type="text"
                required
                className="form-input"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">ប្រភេទធៀបតាមកម្មវិធី *</label>
              <select
                className="form-select"
                value={eventType}
                onChange={(e) =>
                  setEventType(e.target.value as Exclude<EventTypeId, 'all'>)
                }
              >
                {EVENT_TYPES.filter((e) => e.id !== 'all').map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.label} ({ev.subtitle})
                  </option>
                ))}
              </select>
            </div>

            {eventType === 'wedding' && (
              <>
                <div className="form-group">
                  <label className="form-label">ប្រភេទតម្លៃធៀបការ *</label>
                  <select
                    className="form-select"
                    value={priceRange}
                    onChange={(e) =>
                      setPriceRange(e.target.value as Exclude<PriceRangeId, 'all'>)
                    }
                  >
                    {PRICE_RANGES.filter((r) => r.id !== 'all').map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">ស្ទាយ៍ធៀបការ *</label>
                  <select
                    className="form-select"
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as Exclude<CategoryId, 'all'>)
                    }
                  >
                    {CATEGORIES.filter((c) => c.id !== 'all').map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div className="form-group">
              <label className="form-label">ស្លាកពិសេសលើរូបភាព</label>
              <input
                type="text"
                className="form-input"
                placeholder="ឧ. ពេញនិយម, ម៉ូដថ្មី, ប្រណិតពិសេស"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
              />
            </div>

            <div className="form-group full">
              <label className="form-label">ឈ្មោះម៉ូដធៀបការ *</label>
              <input
                type="text"
                required
                className="form-input"
                placeholder="ឧ. ធៀបការរាជវង្ស វេលវេតក្រហមផុសមាស"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            {/* DEDICATED PROMOTION DESCRIPTION */}
            <div className="form-group full">
              <label
                className="form-label"
                style={{
                  color: 'var(--burgundy-700)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Gift size={15} />
                <span>
                  ការពិពណ៌នាប្រូម៉ូសិន និងលក្ខខណ្ឌតម្លៃ (យកប៉ុន្មានធៀប មានប្រូម៉ូសិន និងតម្លៃយ៉ាងម៉េចខ្លះ) *
                </span>
              </label>
              <textarea
                className="form-textarea"
                style={{ minHeight: 96 }}
                value={promotionDescription}
                onChange={(e) => setPromotionDescription(e.target.value)}
                placeholder="ឧ. យក ១០០–២៩៩ សន្លឹក តម្លៃ 1,000៛ | យក ៣០០ សន្លឹក តម្លៃ 900៛ (ថែមធៀបឌីជីថល) | យក ៥០០ សន្លឹក តម្លៃ 850៛ (ថែមធៀប ១៥ សន្លឹក)..."
              />
            </div>

            <div className="form-group full">
              <label className="form-label">សេចក្តីសង្ខេបខ្លីក្រោមឈ្មោះម៉ូដ</label>
              <input
                type="text"
                className="form-input"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
              />
            </div>

            <div className="form-group full">
              <label className="form-label">ការពិពណ៌នាលម្អិតអំពីម៉ូដ</label>
              <textarea
                className="form-textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">រយៈពេលផលិត</label>
              <input
                type="text"
                className="form-input"
                value={leadTime}
                onChange={(e) => setLeadTime(e.target.value)}
              />
            </div>
          </div>

          {/* Options row */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 18,
              alignItems: 'center',
              margin: '18px 0',
              padding: '12px 16px',
              borderRadius: 14,
              background: 'var(--bg-ivory)',
            }}
          >
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={available}
                onChange={(e) => setAvailable(e.target.checked)}
              />
              <span>បង្ហាញលើទំព័រហាង</span>
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
              />
              <span>ដាក់ជាម៉ូដលេចធ្លោ</span>
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={isFlatPackage}
                onChange={(e) => setIsFlatPackage(e.target.checked)}
              />
              <span>គិតតម្លៃជាកញ្ចប់ (ធៀបឌីជីថល)</span>
            </label>
            {!isFlatPackage && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <span>កុម្ម៉ង់អប្បបរមា៖</span>
                <input
                  type="number"
                  min={10}
                  className="form-input"
                  style={{ width: 92, padding: '6px 10px' }}
                  value={minOrderQty}
                  onChange={(e) =>
                    setMinOrderQty(parseInt(e.target.value, 10) || 100)
                  }
                />
                <span>សន្លឹក</span>
              </label>
            )}
          </div>

          {/* Pricing Tiers Editor (KHR) */}
          <div style={{ marginBottom: 20 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10,
              }}
            >
              <div className="form-label">
                តារាងតម្លៃតាមកម្រិតចំនួន (គិតជារៀល ៛) *
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={addTier}
              >
                <Plus size={14} />
                <span>បន្ថែមកម្រិតតម្លៃ</span>
              </button>
            </div>

            <div style={{ display: 'grid', gap: 8 }}>
              {tiers.map((tier, idx) => (
                <div
                  key={tier.id}
                  className={`admin-tier-row ${isFlatPackage ? 'flat' : ''}`}
                >
                  <input
                    type="text"
                    className="form-input"
                    placeholder="ឈ្មោះកម្រិត (ឧ. ១០០ – ២៩៩ សន្លឹក)"
                    value={tier.label}
                    onChange={(e) => updateTier(idx, { label: e.target.value })}
                  />
                  {!isFlatPackage && (
                    <>
                      <input
                        type="number"
                        className="form-input"
                        placeholder="ចាប់ពី"
                        value={tier.minQty}
                        onChange={(e) =>
                          updateTier(idx, {
                            minQty: parseInt(e.target.value, 10) || 0,
                          })
                        }
                        title="ចំនួនអប្បបរមា"
                      />
                      <input
                        type="number"
                        className="form-input"
                        placeholder="ដល់ (ទទេ=∞)"
                        value={tier.maxQty ?? ''}
                        onChange={(e) =>
                          updateTier(idx, {
                            maxQty:
                              e.target.value === ''
                                ? null
                                : parseInt(e.target.value, 10) || null,
                          })
                        }
                        title="ចំនួនអតិបរមា"
                      />
                    </>
                  )}
                  <input
                    type="number"
                    step="50"
                    min="0"
                    className="form-input"
                    placeholder="តម្លៃ (៛)"
                    value={tier.unitPrice}
                    onChange={(e) =>
                      updateTier(idx, {
                        unitPrice: parseInt(e.target.value, 10) || 0,
                      })
                    }
                    title="តម្លៃជារៀល (៛)"
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => removeTier(idx)}
                    disabled={tiers.length <= 1}
                    title="លុបកម្រិតនេះ"
                  >
                    <Trash2 size={15} color="#9e2a2b" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Promo Milestones Editor */}
          <div style={{ marginBottom: 20 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10,
              }}
            >
              <div className="form-label">
                កម្រិតប្រូម៉ូសិនថែមជូនតាមចំនួនសន្លឹក (លោតបង្ហាញស្វ័យប្រវត្តិពេលគណនា)
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={addPromo}
              >
                <Plus size={14} />
                <span>បន្ថែមប្រូម៉ូសិន</span>
              </button>
            </div>

            <div style={{ display: 'grid', gap: 8 }}>
              {promoRules.map((rule, idx) => (
                <div key={rule.id} className="admin-promo-row">
                  <input
                    type="number"
                    min={1}
                    className="form-input"
                    placeholder="ចាប់ពី (សន្លឹក)"
                    value={rule.minQty}
                    onChange={(e) =>
                      updatePromo(idx, {
                        minQty: parseInt(e.target.value, 10) || 1,
                      })
                    }
                    title="ចំនួនធៀបអប្បបរមាដើម្បីបានប្រូម៉ូសិន"
                  />
                  <input
                    type="text"
                    className="form-input"
                    placeholder="ចំណងជើង (ឧ. យកចាប់ពី ៣០០ សន្លឹក)"
                    value={rule.title}
                    onChange={(e) =>
                      updatePromo(idx, { title: e.target.value })
                    }
                  />
                  <input
                    type="text"
                    className="form-input"
                    placeholder="អ្វីដែលថែមជូន ឬបញ្ចុះតម្លៃ..."
                    value={rule.detail}
                    onChange={(e) =>
                      updatePromo(idx, { detail: e.target.value })
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => removePromo(idx)}
                    title="លុបប្រូម៉ូសិននេះ"
                  >
                    <Trash2 size={15} color="#9e2a2b" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Colors Editor */}
          <div style={{ marginBottom: 22 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10,
              }}
            >
              <div className="form-label">ជម្រើសពណ៌របស់ធៀបការ</div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() =>
                  setColors((prev) => [
                    ...prev,
                    { name: 'ពណ៌ថ្មី', hex: '#C69749' },
                  ])
                }
              >
                <Plus size={14} />
                <span>បន្ថែមពណ៌</span>
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {colors.map((col, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 10px',
                    borderRadius: 12,
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-ivory)',
                  }}
                >
                  <input
                    type="color"
                    value={col.hex}
                    onChange={(e) => updateColor(idx, { hex: e.target.value })}
                    style={{
                      width: 26,
                      height: 26,
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                    }}
                  />
                  <input
                    type="text"
                    className="form-input"
                    style={{ width: 135, padding: '5px 8px' }}
                    value={col.name}
                    onChange={(e) => updateColor(idx, { name: e.target.value })}
                  />
                  {colors.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setColors((prev) => prev.filter((_, i) => i !== idx))
                      }
                      style={{
                        border: 'none',
                        background: 'transparent',
                        padding: 2,
                      }}
                    >
                      <X size={14} color="#9e2a2b" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={onClose}
            >
              បោះបង់
            </button>
            <button type="submit" className="btn btn-gold btn-lg">
              {isEditing ? 'រក្សាទុកការកែប្រែ' : 'បន្ថែមម៉ូដធៀបការនេះ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
