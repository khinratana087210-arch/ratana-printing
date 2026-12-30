import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Gift,
  Send,
  ShoppingBag,
  X,
} from 'lucide-react';
import { AVAILABLE_ADDONS } from '../data/initialData';
import { CustomerOrder, ShopSettings, WeddingCard } from '../types/wedding';
import {
  buildOrderTelegramMessage,
  buildTelegramUrl,
  calculateOrderEstimate,
  formatApproxUSD,
  formatRiel,
  generateOrderCode,
} from '../utils/storage';
import { OrderPrefill } from './CardDetailModal';

interface OrderModalProps {
  cards: WeddingCard[];
  settings: ShopSettings;
  existingOrdersCount: number;
  prefill: OrderPrefill | null;
  onClose: () => void;
  onSubmitOrder: (order: CustomerOrder) => void;
}

export const OrderModal: React.FC<OrderModalProps> = ({
  cards,
  settings,
  existingOrdersCount,
  prefill,
  onClose,
  onSubmitOrder,
}) => {
  const availableCards = cards.filter((c) => c.available);
  const defaultCard = prefill?.card || availableCards[0];

  const [selectedCardId, setSelectedCardId] = useState(defaultCard?.id || '');
  const selectedCard = useMemo(
    () =>
      availableCards.find((c) => c.id === selectedCardId) || availableCards[0],
    [availableCards, selectedCardId]
  );

  const [selectedColor, setSelectedColor] = useState(
    prefill?.selectedColor || selectedCard?.colors[0]?.name || 'តាមគំរូដើម'
  );
  const [quantity, setQuantity] = useState(
    prefill?.quantity ||
      (selectedCard?.isFlatPackage
        ? 1
        : Math.max(selectedCard?.minOrderQty || 100, 300))
  );
  const [selectedTierId, setSelectedTierId] = useState(
    prefill?.selectedTierId || selectedCard?.pricingTiers[0]?.id || ''
  );

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [contactChannel, setContactChannel] = useState('Telegram');
  const [groomName, setGroomName] = useState('');
  const [brideName, setBrideName] = useState('');
  const [hostName, setHostName] = useState('');
  const [weddingDate, setWeddingDate] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedOrder, setSubmittedOrder] = useState<CustomerOrder | null>(
    null
  );
  const [copied, setCopied] = useState(false);

  const handleCardChange = (newId: string) => {
    setSelectedCardId(newId);
    const nextCard = availableCards.find((c) => c.id === newId);
    if (nextCard) {
      setSelectedColor(nextCard.colors[0]?.name || 'តាមគំរូដើម');
      setQuantity(
        nextCard.isFlatPackage ? 1 : Math.max(nextCard.minOrderQty, 300)
      );
      setSelectedTierId(nextCard.pricingTiers[0]?.id || '');
    }
  };

  const estimate = useMemo(() => {
    if (!selectedCard) return null;
    return calculateOrderEstimate(
      selectedCard,
      quantity,
      [],
      AVAILABLE_ADDONS,
      selectedTierId
    );
  }, [selectedCard, quantity, selectedTierId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCard || !estimate) return;
    if (!customerName.trim() || !customerPhone.trim()) {
      setErrorMsg('សូមបំពេញឈ្មោះ និងលេខទូរស័ព្ទទំនាក់ទំនងជាមុនសិន។');
      return;
    }

    setErrorMsg('');
    const highestPromo =
      estimate.unlockedPromos.length > 0
        ? [
            `${estimate.unlockedPromos[estimate.unlockedPromos.length - 1].title}៖ ${estimate.unlockedPromos[estimate.unlockedPromos.length - 1].detail}`,
          ]
        : [];

    const newOrder: CustomerOrder = {
      id: `ord-${Date.now()}`,
      orderCode: generateOrderCode(existingOrdersCount),
      createdAt: new Date().toISOString(),
      status: 'pending',
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      contactChannel: contactChannel.trim(),
      eventType: selectedCard.eventType,
      groomName: selectedCard.eventType === 'wedding' ? groomName.trim() : '',
      brideName: selectedCard.eventType === 'wedding' ? brideName.trim() : '',
      hostName: selectedCard.eventType !== 'wedding' ? hostName.trim() : '',
      weddingDate,
      deliveryAddress: deliveryAddress.trim(),
      notes: notes.trim(),
      cardId: selectedCard.id,
      cardCode: selectedCard.code,
      cardName: selectedCard.name,
      cardImage: selectedCard.images[0],
      isFlatPackage: selectedCard.isFlatPackage,
      selectedColor,
      quantity: estimate.quantity,
      unitPrice: estimate.unitPrice,
      baseTotal: estimate.baseTotal,
      selectedAddons: estimate.selectedAddons,
      addonsTotal: estimate.addonsTotal,
      totalPrice: estimate.totalPrice,
      unlockedPromos: highestPromo,
    };

    onSubmitOrder(newOrder);
    setSubmittedOrder(newOrder);
  };

  const handleCopyReceipt = async () => {
    if (!submittedOrder) return;
    const msg = buildOrderTelegramMessage(submittedOrder, settings);
    try {
      await navigator.clipboard.writeText(msg);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored
    }
  };

  if (!selectedCard || !estimate) return null;

  const activePromo =
    estimate.unlockedPromos.length > 0
      ? estimate.unlockedPromos[estimate.unlockedPromos.length - 1]
      : null;

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel modal-panel-md" role="dialog" aria-modal="true">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShoppingBag size={20} color="#8f651d" />
            <div>
              <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
                {submittedOrder
                  ? 'ទទួលបានការកុម្ម៉ង់ដោយជោគជ័យ!'
                  : 'ទម្រង់កុម្ម៉ង់ធៀបការ'}
              </h2>
              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                {submittedOrder
                  ? 'ការកុម្ម៉ង់របស់អ្នកត្រូវបានរក្សាទុកក្នុងប្រព័ន្ធរួចរាល់'
                  : 'បំពេញព័ត៌មានខាងក្រោម ដើម្បីទទួលការប្រឹក្សា និងប្រូម៉ូសិនពិសេស'}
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

        {submittedOrder ? (
          <div style={{ padding: 26 }}>
            <div style={{ textAlign: 'center', marginBottom: 22 }}>
              <CheckCircle2
                size={56}
                color="#1e6f43"
                style={{ margin: '0 auto 10px' }}
              />
              <div
                style={{
                  display: 'inline-block',
                  padding: '5px 16px',
                  borderRadius: 999,
                  background: '#e2f6ea',
                  color: '#1e6f43',
                  fontWeight: 700,
                  fontSize: 14,
                  marginBottom: 8,
                }}
              >
                លេខកូដកុម្ម៉ង់៖ {submittedOrder.orderCode}
              </div>
              <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
                សូមអរគុណ <strong>{submittedOrder.customerName}</strong>! ក្រុមការងារ{' '}
                <strong>{settings.shopName}</strong> នឹងទាក់ទងទៅកាន់លេខ{' '}
                <strong>{submittedOrder.customerPhone}</strong> ក្នុងពេលឆាប់ៗនេះ។
              </p>
            </div>

            <div
              style={{
                background: 'var(--bg-ivory)',
                border: '1px solid var(--border-gold)',
                borderRadius: 16,
                padding: 18,
                marginBottom: 20,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  gap: 14,
                  alignItems: 'center',
                  marginBottom: 14,
                }}
              >
                <img
                  src={submittedOrder.cardImage}
                  alt={submittedOrder.cardName}
                  style={{
                    width: 72,
                    height: 58,
                    borderRadius: 10,
                    objectFit: 'cover',
                    border: '1px solid var(--border-gold)',
                  }}
                />
                <div>
                  <div
                    style={{
                      fontSize: 12,
                      color: 'var(--gold-600)',
                      fontWeight: 700,
                    }}
                  >
                    {submittedOrder.cardCode}
                  </div>
                  <div style={{ fontWeight: 700 }}>
                    {submittedOrder.cardName}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                    ពណ៌៖ {submittedOrder.selectedColor} •{' '}
                    {submittedOrder.isFlatPackage
                      ? '១ កញ្ចប់'
                      : `${submittedOrder.quantity.toLocaleString()} សន្លឹក (${formatRiel(submittedOrder.unitPrice)}/សន្លឹក)`}
                  </div>
                </div>
              </div>

              {submittedOrder.unlockedPromos?.length > 0 && (
                <div
                  style={{
                    padding: '9px 12px',
                    borderRadius: 10,
                    background: '#eaf8f0',
                    border: '1px solid #4aa873',
                    color: '#176038',
                    fontSize: 13,
                    marginBottom: 10,
                  }}
                >
                  🎁 <strong>ប្រូម៉ូសិនដែលទទួលបាន៖</strong>{' '}
                  {submittedOrder.unlockedPromos.join(' • ')}
                </div>
              )}

              {submittedOrder.selectedAddons.length > 0 && (
                <div
                  style={{
                    fontSize: 13,
                    color: 'var(--ink-secondary)',
                    marginBottom: 10,
                  }}
                >
                  សេវាកម្មបន្ថែម៖{' '}
                  {submittedOrder.selectedAddons.map((a) => a.name).join(' • ')}
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  paddingTop: 12,
                  borderTop: '1px dashed var(--border-gold)',
                }}
              >
                <span style={{ fontWeight: 600 }}>តម្លៃសរុបប៉ាន់ស្មាន៖</span>
                <div style={{ textAlign: 'right' }}>
                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 700,
                      color: 'var(--burgundy-700)',
                    }}
                  >
                    {formatRiel(submittedOrder.totalPrice)}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    ប្រមាណ{' '}
                    {formatApproxUSD(
                      submittedOrder.totalPrice,
                      settings.exchangeRate
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <a
                href={buildTelegramUrl(
                  settings.telegramUsername,
                  buildOrderTelegramMessage(submittedOrder, settings)
                )}
                target="_blank"
                rel="noreferrer"
                className="btn btn-gold"
                style={{ flex: '1 1 220px' }}
              >
                <Send size={16} />
                <span>ផ្ញើបញ្ជាក់បន្ថែមតាម Telegram</span>
              </a>
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleCopyReceipt}
              >
                <Copy size={15} />
                <span>{copied ? 'បានចម្លងរួច!' : 'ចម្លងព័ត៌មាន'}</span>
              </button>
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                បិទផ្ទាំង
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ padding: 24 }}>
            <div
              style={{
                background: 'var(--bg-ivory)',
                border: '1px solid var(--border-gold)',
                borderRadius: 16,
                padding: 16,
                marginBottom: 18,
              }}
            >
              <div className="form-grid">
                <div className="form-group full">
                  <label className="form-label">ម៉ូដធៀបការដែលជ្រើសរើស</label>
                  <select
                    className="form-select"
                    value={selectedCard.id}
                    onChange={(e) => handleCardChange(e.target.value)}
                  >
                    {availableCards.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">ជម្រើសពណ៌</label>
                  <select
                    className="form-select"
                    value={selectedColor}
                    onChange={(e) => setSelectedColor(e.target.value)}
                  >
                    {selectedCard.colors.map((col) => (
                      <option key={col.name} value={col.name}>
                        {col.name}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedCard.isFlatPackage ? (
                  <div className="form-group">
                    <label className="form-label">ជ្រើសរើសកញ្ចប់</label>
                    <select
                      className="form-select"
                      value={estimate.activeTier?.id || ''}
                      onChange={(e) => setSelectedTierId(e.target.value)}
                    >
                      {selectedCard.pricingTiers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label} ({formatRiel(t.unitPrice)})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="form-group">
                    <label className="form-label">
                      ចំនួនសន្លឹក (អប្បបរមា {selectedCard.minOrderQty})
                    </label>
                    <input
                      type="number"
                      min={selectedCard.minOrderQty}
                      step={50}
                      className="form-input"
                      value={quantity}
                      onChange={(e) =>
                        setQuantity(
                          parseInt(e.target.value, 10) ||
                            selectedCard.minOrderQty
                        )
                      }
                    />
                  </div>
                )}
              </div>

              {activePromo && (
                <div
                  style={{
                    marginTop: 12,
                    padding: '9px 12px',
                    borderRadius: 12,
                    background: '#eaf8f0',
                    border: '1px solid #4aa873',
                    color: '#176038',
                    fontSize: 13,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                  }}
                >
                  <Gift size={16} style={{ marginTop: 2, flexShrink: 0 }} />
                  <span>
                    <strong>ប្រូម៉ូសិនដែលអ្នកទទួលបាន ({activePromo.title})៖</strong>{' '}
                    {activePromo.detail}
                  </span>
                </div>
              )}

              <div
                style={{
                  marginTop: 14,
                  paddingTop: 12,
                  borderTop: '1px dashed var(--border-gold)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                  {selectedCard.isFlatPackage
                    ? 'តម្លៃកញ្ចប់'
                    : `តម្លៃរាយ៖ ${formatRiel(estimate.unitPrice)} / សន្លឹក`}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: 13, marginRight: 8 }}>
                    សរុបប៉ាន់ស្មាន៖
                  </span>
                  <strong style={{ fontSize: 20, color: 'var(--burgundy-700)' }}>
                    {formatRiel(estimate.totalPrice)}
                  </strong>
                  <span
                    style={{
                      fontSize: 12,
                      color: 'var(--ink-muted)',
                      marginLeft: 8,
                    }}
                  >
                    (ប្រមាណ{' '}
                    {formatApproxUSD(
                      estimate.totalPrice,
                      settings.exchangeRate
                    )}
                    )
                  </span>
                </div>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">ឈ្មោះអ្នកកុម្ម៉ង់ *</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  placeholder="ឧ. សុខ ចាន់ដារ៉ា"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">លេខទូរស័ព្ទទំនាក់ទំនង *</label>
                <input
                  type="tel"
                  required
                  className="form-input"
                  placeholder="ឧ. 012 345 678"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                />
              </div>

              {selectedCard.eventType === 'wedding' ? (
                <>
                  <div className="form-group">
                    <label className="form-label">ឈ្មោះកូនកំលោះ (បើមាន)</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="ឧ. ហេង វិសាល"
                      value={groomName}
                      onChange={(e) => setGroomName(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">ឈ្មោះកូនក្រមុំ (បើមាន)</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="ឧ. កែវ ម៉ាលីស"
                      value={brideName}
                      onChange={(e) => setBrideName(e.target.value)}
                    />
                  </div>
                </>
              ) : (
                <div className="form-group full">
                  <label className="form-label">
                    {selectedCard.eventType === 'ceremony'
                      ? 'ឈ្មោះម្ចាស់ដើមបុណ្យ / កម្មវិធីបុណ្យ'
                      : selectedCard.eventType === 'housewarming'
                        ? 'ឈ្មោះម្ចាស់គេហដ្ឋានថ្មី'
                        : 'ឈ្មោះម្ចាស់ខួបកំណើត'}
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder={
                      selectedCard.eventType === 'ceremony'
                        ? 'ឧ. បុណ្យកឋិនទាន ឬ គ្រួសារ...'
                        : selectedCard.eventType === 'housewarming'
                          ? 'ឧ. គ្រួសារ ហេង វិសាល & កែវ ម៉ាលីស'
                          : 'ឧ. ខួបកំណើតគម្រប់ ១ ឆ្នាំ កូនប្រុស...'
                    }
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                  />
                </div>
              )}

              <div className="form-group">
                <label className="form-label">
                  {selectedCard.eventType === 'wedding'
                    ? 'ថ្ងៃរៀបមង្គលការ'
                    : 'ថ្ងៃប្រារព្ធកម្មវិធី'}
                </label>
                <input
                  type="date"
                  className="form-input"
                  value={weddingDate}
                  onChange={(e) => setWeddingDate(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">បណ្តាញទំនាក់ទំនងងាយស្រួល</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Telegram ឬ Facebook របស់អ្នក"
                  value={contactChannel}
                  onChange={(e) => setContactChannel(e.target.value)}
                />
              </div>

              <div className="form-group full">
                <label className="form-label">
                  ទីតាំងដឹកជញ្ជូន (ខេត្ត / រាជធានី)
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="ឧ. ខណ្ឌសែនសុខ រាជធានីភ្នំពេញ"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                />
              </div>

              <div className="form-group full">
                <label className="form-label">កំណត់ចំណាំ ឬសំណើពិសេស</label>
                <textarea
                  className="form-textarea"
                  placeholder="ឧ. ចង់ដាក់អក្សរខ្មែរ-អង់គ្លេស, ចង់មើលគំរូមុនបោះពុម្ព..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            {errorMsg && (
              <div
                style={{
                  marginTop: 12,
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: '#fde8e8',
                  color: '#9e2a2b',
                  fontSize: 13.5,
                }}
              >
                {errorMsg}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 10,
                marginTop: 20,
              }}
            >
              <button
                type="button"
                className="btn btn-outline"
                onClick={onClose}
              >
                បោះបង់
              </button>
              <button type="submit" className="btn btn-burgundy btn-lg">
                <ShoppingBag size={17} />
                <span>បញ្ជាក់ផ្ញើការកុម្ម៉ង់</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
