import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Gift,
  ImagePlus,
  Pipette,
  Plus,
  Star,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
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
  existingCards?: WeddingCard[];
  onClose: () => void;
  onSave: (card: WeddingCard) => void;
}

interface UnifiedTierPromoRow {
  id: string;
  minQty: number;
  maxQty: number | null;
  label: string;
  unitPrice: string;
  promoDetail: string;
}

const LAST_PRICING_TEMPLATE_KEY = 'ratana_last_pricing_template_v1';

const TAGLINE_OPTIONS = [
  'កាតុង ៣ បត់',
  'កាតុង ២ បត់',
  'សាច់ល្អ អូសស្បៃ',
  'សាច់ធម្មតា ព្រីនម៉ាស៊ីន',
];

interface SavedPricingTemplate {
  eventType: Exclude<EventTypeId, 'all'>;
  category?: Exclude<CategoryId, 'all'>;
  priceRange: Exclude<PriceRangeId, 'all'>;
  isFlatPackage: boolean;
  tagline?: string;
  description?: string;
  leadTime?: string;
  colors?: ColorOption[];
  promotionDescription: string;
  rows: UnifiedTierPromoRow[];
}

interface StoredTemplateMap {
  latest?: SavedPricingTemplate;
}

function readStoredTemplates(): StoredTemplateMap {
  try {
    const raw = localStorage.getItem(LAST_PRICING_TEMPLATE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as StoredTemplateMap;
  } catch {
    return {};
  }
}

function saveStoredTemplate(template: SavedPricingTemplate): void {
  try {
    const next: StoredTemplateMap = {
      latest: template,
    };
    localStorage.setItem(LAST_PRICING_TEMPLATE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

function cloneRowsFresh(rows: UnifiedTierPromoRow[]): UnifiedTierPromoRow[] {
  const stamp = Date.now();
  return rows.map((r, i) => ({
    ...r,
    id: `tp-${stamp}-${i}`,
  }));
}

function getCardRecencyScore(card: WeddingCard): number {
  const match = /^card-(\d{10,})$/.exec(card.id);
  if (match) return Number(match[1]);
  const parsed = Date.parse(card.createdAt || '');
  return Number.isFinite(parsed) ? parsed : 0;
}

function findMostRecentCard(existingCards: WeddingCard[]): WeddingCard | null {
  const candidates = existingCards.filter(
    (c) => c.pricingTiers && c.pricingTiers.length > 0
  );
  if (candidates.length === 0) return null;

  const sorted = [...candidates].sort(
    (a, b) => getCardRecencyScore(b) - getCardRecencyScore(a)
  );
  return sorted[0];
}

function extractCodeFromFilename(filename: string): string {
  const base = filename.replace(/^.*[\\/]/, '');
  return base.replace(/\.[^.]+$/, '').trim();
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function guessKhmerColorName(r: number, g: number, b: number): string {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = ((max + min) / 2) * 100;
  const d = max - min;
  const s = d === 0 ? 0 : (d / (1 - Math.abs(2 * (l / 100) - 1))) * 100;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }

  if (l >= 93) return 'ស';
  if (l <= 14) return 'ខ្មៅ';
  if (s <= 12) {
    if (l >= 74) return 'ស-គុជ';
    if (l >= 42) return 'ប្រផេះ';
    return 'ប្រផេះចាស់';
  }

  if (h < 15 || h >= 345) {
    if (l < 35) return 'ក្រហមក្រមៅ';
    if (l > 72) return 'ផ្កាឈូកស្រាល';
    return 'ក្រហម';
  }
  if (h < 38) {
    if (l > 76) return 'ក្រែម';
    if (l < 38) return 'ត្នោត';
    return 'ទឹកក្រូច';
  }
  if (h < 62) {
    if (l > 76) return 'ក្រែម-មាស';
    if (s > 36) return 'មាស';
    return 'លឿងស្រាល';
  }
  if (h < 165) {
    if (l < 35) return 'បៃតងចាស់';
    if (l > 72) return 'បៃតងខ្ចី';
    return 'បៃតង';
  }
  if (h < 200) return 'ខៀវ-បៃតង';
  if (h < 250) {
    if (l < 35) return 'ខៀវទឹកប៊ិច';
    if (l > 72) return 'ផ្ទៃមេឃ';
    return 'ខៀវ';
  }
  if (h < 295) return l > 72 ? 'ស្វាយស្រាល' : 'ស្វាយ';
  return l < 40 ? 'ក្រហមស្វាយ' : 'ផ្កាឈូក';
}

function formatRangeLabel(minQty: number, maxQty: number | null): string {
  const minText = minQty.toLocaleString('en-US');
  if (maxQty === null || maxQty <= 0) {
    return `យកចាប់ពី ${minText} សន្លឹកឡើងទៅ`;
  }
  const maxText = maxQty.toLocaleString('en-US');
  return `យកចាប់ពី ${minText} – ${maxText} សន្លឹក`;
}

function inferPriceRangeFromRows(
  rows: UnifiedTierPromoRow[],
  isFlat: boolean
): Exclude<PriceRangeId, 'all'> | null {
  if (isFlat) return 'digital';
  const pricedRows = rows
    .map((r) => ({
      minQty: r.minQty || 0,
      price: parseInt(r.unitPrice, 10),
    }))
    .filter((r) => Number.isFinite(r.price) && r.price >= 100);

  if (pricedRows.length === 0) return null;

  // Use the starting tier (lowest minQty, e.g. 100-300) as the reference price
  pricedRows.sort((a, b) => a.minQty - b.minQty);
  const refPrice = pricedRows[0].price;

  if (refPrice <= 1000) return '800-1000';
  if (refPrice <= 2000) return '1000-2000';
  return '2000-4000';
}

const DEFAULT_UNIFIED_ROWS: UnifiedTierPromoRow[] = [
  {
    id: 'tp-100-300',
    minQty: 100,
    maxQty: 300,
    label: 'យកចាប់ពី 100 – 300 សន្លឹក',
    unitPrice: '',
    promoDetail: '',
  },
  {
    id: 'tp-300-500',
    minQty: 300,
    maxQty: 500,
    label: 'យកចាប់ពី 300 – 500 សន្លឹក',
    unitPrice: '',
    promoDetail: '',
  },
  {
    id: 'tp-500-1000',
    minQty: 500,
    maxQty: 1000,
    label: 'យកចាប់ពី 500 – 1,000 សន្លឹក',
    unitPrice: '',
    promoDetail: '',
  },
];

function buildInitialUnifiedRows(
  initialCard: WeddingCard | null
): UnifiedTierPromoRow[] {
  if (!initialCard || !initialCard.pricingTiers.length) {
    return DEFAULT_UNIFIED_ROWS.map((r) => ({ ...r }));
  }

  const usedPromoIds = new Set<string>();
  const rows: UnifiedTierPromoRow[] = initialCard.pricingTiers.map((tier) => {
    const matchedPromo = initialCard.promoRules?.find(
      (p) => p.minQty === tier.minQty && !usedPromoIds.has(p.id)
    );
    if (matchedPromo) {
      usedPromoIds.add(matchedPromo.id);
    }
    return {
      id: tier.id,
      minQty: tier.minQty,
      maxQty: tier.maxQty,
      label:
        tier.label ||
        formatRangeLabel(tier.minQty, tier.maxQty),
      unitPrice: tier.unitPrice > 0 ? String(tier.unitPrice) : '',
      promoDetail: matchedPromo?.detail || '',
    };
  });

  // Preserve any extra promo rules whose minQty wasn't in pricingTiers
  for (const rule of initialCard.promoRules || []) {
    if (!usedPromoIds.has(rule.id)) {
      rows.push({
        id: rule.id,
        minQty: rule.minQty,
        maxQty: null,
        label: rule.title || formatRangeLabel(rule.minQty, null),
        unitPrice: '',
        promoDetail: rule.detail,
      });
    }
  }

  return rows;
}

export const AdminCardEditorModal: React.FC<AdminCardEditorModalProps> = ({
  initialCard,
  existingCards = [],
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(initialCard);

  // Resolve initial pricing/promo template for new cards from last saved settings or recent cloud card
  const initialTemplate = useRef<{
    template: SavedPricingTemplate | null;
    fromPrevious: boolean;
  }>({ template: null, fromPrevious: false });

  if (!isEditing && !initialTemplate.current.template && !initialTemplate.current.fromPrevious) {
    const stored = readStoredTemplates();
    if (stored.latest && stored.latest.rows.length > 0) {
      initialTemplate.current = {
        template: stored.latest,
        fromPrevious: true,
      };
    } else {
      const recentCard = findMostRecentCard(existingCards);
      if (recentCard) {
        initialTemplate.current = {
          template: {
            eventType: recentCard.eventType,
            category: recentCard.category,
            priceRange: recentCard.priceRange,
            isFlatPackage: Boolean(recentCard.isFlatPackage),
            tagline: recentCard.tagline || '',
            description: recentCard.description || '',
            leadTime: recentCard.leadTime || '៥ – ៧ ថ្ងៃធ្វើការ',
            colors: recentCard.colors,
            promotionDescription: recentCard.promotionDescription || '',
            rows: buildInitialUnifiedRows(recentCard),
          },
          fromPrevious: true,
        };
      }
    }
  }

  const prevTpl = initialTemplate.current.template;

  const [code, setCode] = useState(initialCard?.code || '');
  const [name, setName] = useState(initialCard?.name || initialCard?.code || '');
  const [nameEditedManually, setNameEditedManually] = useState(
    Boolean(
      initialCard &&
        initialCard.name.trim() !== '' &&
        initialCard.name.trim() !== initialCard.code.trim()
    )
  );
  const [eventType, setEventType] = useState<Exclude<EventTypeId, 'all'>>(
    initialCard?.eventType || prevTpl?.eventType || 'wedding'
  );
  const [category, setCategory] = useState<Exclude<CategoryId, 'all'>>(
    initialCard?.category || prevTpl?.category || 'khmer'
  );
  const [priceRange, setPriceRange] = useState<Exclude<PriceRangeId, 'all'>>(
    initialCard?.priceRange || prevTpl?.priceRange || '800-1000'
  );
  const [tagline, setTagline] = useState(
    initialCard ? initialCard.tagline || '' : prevTpl?.tagline || ''
  );
  const [description, setDescription] = useState(
    initialCard ? initialCard.description || '' : prevTpl?.description || ''
  );
  const [promotionDescription, setPromotionDescription] = useState(
    initialCard
      ? initialCard.promotionDescription || ''
      : prevTpl?.promotionDescription || ''
  );
  const [unifiedRows, setUnifiedRows] = useState<UnifiedTierPromoRow[]>(() => {
    if (initialCard) return buildInitialUnifiedRows(initialCard);
    if (prevTpl && prevTpl.rows.length > 0) return cloneRowsFresh(prevTpl.rows);
    return DEFAULT_UNIFIED_ROWS.map((r) => ({ ...r }));
  });
  const [autoFilledNotice, setAutoFilledNotice] = useState(
    !isEditing && initialTemplate.current.fromPrevious
  );
  const [formError, setFormError] = useState('');
  const [images, setImages] = useState<string[]>(
    initialCard?.images?.length
      ? initialCard.images
      : ['/images/card-khmer-royal.jpg']
  );
  const [newImageUrl, setNewImageUrl] = useState('');
  const [paperType, setPaperType] = useState(
    initialCard?.paperType || 'ក្រដាសកប្បាសនាំចូល ៣៥០ ក្រាម'
  );
  const [dimensions, setDimensions] = useState(
    initialCard?.dimensions || '១៣ × ១៨.៥ សង់ទីម៉ែត្រ'
  );
  const [leadTime, setLeadTime] = useState(
    initialCard?.leadTime || prevTpl?.leadTime || '៥ – ៧ ថ្ងៃធ្វើការ'
  );
  const [minOrderQty, setMinOrderQty] = useState(initialCard?.minOrderQty || 100);
  const [isFlatPackage, setIsFlatPackage] = useState(
    initialCard
      ? Boolean(initialCard.isFlatPackage)
      : Boolean(prevTpl?.isFlatPackage)
  );
  const [featured, setFeatured] = useState(Boolean(initialCard?.featured));
  const [available, setAvailable] = useState(
    initialCard ? initialCard.available : true
  );
  const [includesText, setIncludesText] = useState(
    initialCard?.includes.join('\n') ||
      'សម្បកធៀបការប្រណិត\nសន្លឹកធៀបខាងក្នុង\nស្រោមសំបុត្រគុជ\nរចនាអក្សរ និងដាក់ QR ផែនទីឥតគិតថ្លៃ'
  );
  const [colors, setColors] = useState<ColorOption[]>(() => {
    if (initialCard) return initialCard.colors;
    if (prevTpl && Array.isArray(prevTpl.colors)) {
      return prevTpl.colors.map((c) => ({ ...c }));
    }
    return [
      { name: 'ក្រែម-មាស', hex: '#EADCC5' },
      { name: 'ក្រហមក្រមៅ-មាស', hex: '#5C1D24' },
    ];
  });
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const dragDepthRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Interactive photo color picker state
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [colorPickerImgIdx, setColorPickerImgIdx] = useState(0);
  const [colorPickerTargetIdx, setColorPickerTargetIdx] = useState<
    number | null
  >(null);
  const [hoverColor, setHoverColor] = useState<{
    hex: string;
    name: string;
  } | null>(null);
  const [colorPickerError, setColorPickerError] = useState('');
  const colorCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!colorPickerOpen) return;
    const imgUrl = resolveAssetUrl(
      images[colorPickerImgIdx] || images[0] || ''
    );
    if (!imgUrl) return;
    setColorPickerError('');
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = colorCanvasRef.current;
      if (!canvas) return;
      const maxW = 680;
      const maxH = 440;
      const scale = Math.min(maxW / img.width, maxH / img.height, 1);
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.onerror = () => {
      setColorPickerError(
        'មិនអាចអានរូបភាពនេះបានទេ សូមសាកជ្រើសរូបផ្សេង ឬប្រើឧបករណ៍ជ្រើសពណ៌ធម្មតា។'
      );
    };
    img.src = imgUrl;
  }, [colorPickerOpen, colorPickerImgIdx, images]);

  const sampleCanvasColor = (
    e: React.MouseEvent<HTMLCanvasElement>
  ): { hex: string; name: string } | null => {
    const canvas = colorCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width);
    const y = Math.floor(
      ((e.clientY - rect.top) / rect.height) * canvas.height
    );
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    try {
      const pixel = ctx.getImageData(
        Math.max(0, Math.min(canvas.width - 1, x)),
        Math.max(0, Math.min(canvas.height - 1, y)),
        1,
        1
      ).data;
      return {
        hex: rgbToHex(pixel[0], pixel[1], pixel[2]),
        name: guessKhmerColorName(pixel[0], pixel[1], pixel[2]),
      };
    } catch {
      setColorPickerError(
        'រូបភាពពីលីងខាងក្រៅនេះមិនអនុញ្ញាតឲ្យចម្លងពណ៌ទេ (រូបដែល Upload ឡើង Cloud អាចចម្លងបានធម្មតា)។'
      );
      return null;
    }
  };

  const handleCanvasPickColor = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const sampled = sampleCanvasColor(e);
    if (!sampled) return;
    if (colorPickerTargetIdx !== null) {
      setColors((prev) =>
        prev.map((c, i) =>
          i === colorPickerTargetIdx
            ? { name: sampled.name, hex: sampled.hex }
            : c
        )
      );
      setColorPickerOpen(false);
      setColorPickerTargetIdx(null);
    } else {
      setColors((prev) => [...prev, { name: sampled.name, hex: sampled.hex }]);
    }
  };

  const uploadImageFiles = async (rawFiles: File[]) => {
    if (rawFiles.length === 0 || uploading) return;

    const imageFiles = rawFiles.filter(
      (f) =>
        f.type.startsWith('image/') ||
        /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(f.name)
    );

    if (imageFiles.length === 0) {
      setUploadError('សូមជ្រើស ឬទម្លាក់តែឯកសាររូបភាព (JPG, PNG, WEBP) ប៉ុណ្ណោះ។');
      return;
    }

    // Auto-fill card code (and card name) from the first uploaded image's filename without extension
    const extractedCode = extractCodeFromFilename(imageFiles[0].name);
    if (extractedCode && !code.trim()) {
      setCode(extractedCode);
      if (!nameEditedManually) {
        setName(extractedCode);
      }
    }

    setUploading(true);
    setUploadError('');

    const uploadedUrls: string[] = [];
    try {
      for (let i = 0; i < imageFiles.length; i++) {
        setUploadProgress(
          `កំពុងផ្ទុករូប ${i + 1} / ${imageFiles.length} ឡើង Cloud...`
        );
        const publicUrl = await uploadCardPhotoToCloud(imageFiles[i]);
        uploadedUrls.push(publicUrl);
      }
      setImages((prev) => {
        // If only the default starter placeholder is present on a brand-new card, replace it
        if (
          !isEditing &&
          prev.length === 1 &&
          prev[0] === '/images/card-khmer-royal.jpg'
        ) {
          return uploadedUrls;
        }
        return [...prev, ...uploadedUrls];
      });
    } catch (err) {
      console.error(err);
      if (uploadedUrls.length > 0) {
        setImages((prev) => [...prev, ...uploadedUrls]);
      }
      setUploadError(
        'មានរូបភាពខ្លះមិនអាចផ្ទុកឡើង Cloud បានទេ សូមសាកម្តងទៀត (រូបនីមួយៗត្រូវតិចជាង 5MB)។'
      );
    } finally {
      setUploading(false);
      setUploadProgress('');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    await uploadImageFiles(Array.from(fileList));
    e.target.value = '';
  };

  const hasDraggedFiles = (e: React.DragEvent) =>
    Array.from(e.dataTransfer?.types || []).includes('Files');

  const handleDragEnter = (e: React.DragEvent) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDraggingFiles) setIsDraggingFiles(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFiles(false);
    }
  };

  const handleDropFiles = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDraggingFiles(false);
    const dropped = Array.from(e.dataTransfer?.files || []);
    if (dropped.length > 0) {
      await uploadImageFiles(dropped);
    }
  };

  const handleModalPaste = async (e: React.ClipboardEvent) => {
    const pastedFiles = Array.from(e.clipboardData?.files || []).filter((f) =>
      f.type.startsWith('image/')
    );
    if (pastedFiles.length > 0) {
      e.preventDefault();
      await uploadImageFiles(pastedFiles);
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = newImageUrl.trim();
    if (!trimmed) return;
    setImages((prev) => [...prev, trimmed]);
    setNewImageUrl('');
  };

  const handleRemoveImage = (idx: number) => {
    setImages((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleSetCoverImage = (idx: number) => {
    if (idx === 0) return;
    setImages((prev) => {
      const target = prev[idx];
      return [target, ...prev.filter((_, i) => i !== idx)];
    });
  };

  const handleMoveImage = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    setImages((prev) => {
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[idx];
      copy[idx] = copy[targetIdx];
      copy[targetIdx] = temp;
      return copy;
    });
  };

  const updateUnifiedRow = (
    idx: number,
    patch: Partial<UnifiedTierPromoRow>
  ) => {
    setFormError('');
    let nextRows = unifiedRows.map((row, i) => {
      if (i !== idx) return row;
      const next = { ...row, ...patch };
      if (!isFlatPackage && ('minQty' in patch || 'maxQty' in patch)) {
        next.label = formatRangeLabel(next.minQty, next.maxQty);
      }
      return next;
    });

    // When Row 1 unitPrice is changed (e.g. 3000), auto-set Row 2 (-50 => 2950) and Row 3 (-100 from Row 2 => 2850)
    if (!isFlatPackage && idx === 0 && 'unitPrice' in patch) {
      const p1 = parseInt(patch.unitPrice || '', 10);
      if (Number.isFinite(p1) && p1 >= 150) {
        nextRows = nextRows.map((row, i) => {
          if (i === 1) {
            return { ...row, unitPrice: String(Math.max(0, p1 - 50)) };
          }
          if (i === 2) {
            return { ...row, unitPrice: String(Math.max(0, p1 - 150)) };
          }
          return row;
        });
      }
    }

    setUnifiedRows(nextRows);

    if ('unitPrice' in patch || 'minQty' in patch) {
      const autoRange = inferPriceRangeFromRows(nextRows, isFlatPackage);
      if (autoRange) {
        setPriceRange(autoRange);
      }
    }
  };

  const addUnifiedRow = () => {
    setUnifiedRows((prev) => {
      const last = prev[prev.length - 1];
      const nextMin = isFlatPackage
        ? 1
        : last?.maxQty
          ? last.maxQty
          : (last?.minQty || 500) + 500;
      return [
        ...prev,
        {
          id: `tp-${Date.now()}`,
          minQty: nextMin,
          maxQty: isFlatPackage ? 1 : null,
          label: isFlatPackage
            ? 'កញ្ចប់ថ្មី'
            : formatRangeLabel(nextMin, null),
          unitPrice: '',
          promoDetail: '',
        },
      ];
    });
  };

  const removeUnifiedRow = (idx: number) => {
    if (unifiedRows.length <= 1) return;
    const nextRows = unifiedRows.filter((_, i) => i !== idx);
    setUnifiedRows(nextRows);
    const autoRange = inferPriceRangeFromRows(nextRows, isFlatPackage);
    if (autoRange) {
      setPriceRange(autoRange);
    }
  };

  const updateColor = (idx: number, patch: Partial<ColorOption>) => {
    setColors((prev) =>
      prev.map((c, i) => (i === idx ? { ...c, ...patch } : c))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalCode = code.trim();
    const finalName = name.trim() || finalCode;
    if (!finalCode) return;

    const builtTiers: PriceTier[] = unifiedRows
      .map((row) => {
        const parsedPrice = parseInt(row.unitPrice, 10);
        if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) return null;
        return {
          id: row.id,
          minQty: isFlatPackage ? 1 : Math.max(1, row.minQty || 1),
          maxQty: isFlatPackage ? 1 : row.maxQty,
          unitPrice: parsedPrice,
          label: isFlatPackage
            ? row.label.trim() || 'កញ្ចប់ធៀបឌីជីថល'
            : formatRangeLabel(Math.max(1, row.minQty || 1), row.maxQty),
        };
      })
      .filter((t): t is PriceTier => t !== null);

    if (builtTiers.length === 0) {
      setFormError(
        'សូមបញ្ចូលតម្លៃ (ជារៀល ៛) យ៉ាងហោចណាស់ ១ កម្រិត មុនពេលរក្សាទុក!'
      );
      return;
    }

    const builtPromos: PromoRule[] = unifiedRows
      .filter((row) => row.promoDetail.trim().length > 0)
      .map((row) => ({
        id: `promo-${row.id}`,
        minQty: isFlatPackage ? 1 : Math.max(1, row.minQty || 1),
        title: isFlatPackage
          ? row.label.trim() || 'ប្រូម៉ូសិនពិសេស'
          : formatRangeLabel(Math.max(1, row.minQty || 1), row.maxQty),
        detail: row.promoDetail.trim(),
      }));

    const cleanIncludes = includesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const card: WeddingCard = {
      id: initialCard?.id || `card-${Date.now()}`,
      code: finalCode,
      name: finalName,
      eventType,
      category,
      priceRange: isFlatPackage ? 'digital' : priceRange,
      badge: undefined,
      tagline: tagline.trim() || 'ម៉ូដធៀបការប្រណិត គុណភាពខ្ពស់',
      description:
        description.trim() ||
        'ធៀបការរចនាយ៉ាងប្រណិត ស័ក្តិសមសម្រាប់ថ្ងៃសិរីមង្គលរបស់លោកអ្នក។',
      promotionDescription: promotionDescription.trim(),
      promoRules: builtPromos,
      images: images.length ? images : ['/images/card-khmer-royal.jpg'],
      paperType: paperType.trim(),
      dimensions: dimensions.trim(),
      leadTime: leadTime.trim(),
      minOrderQty: isFlatPackage
        ? 1
        : Math.max(1, Math.min(...builtTiers.map((t) => t.minQty), minOrderQty)),
      isFlatPackage,
      includes: cleanIncludes.length
        ? cleanIncludes
        : ['សន្លឹកធៀបការ និងស្រោមសំបុត្រ'],
      pricingTiers: builtTiers,
      colors: colors.filter((c) => c.name.trim()),
      featured,
      available,
      createdAt:
        initialCard?.createdAt || new Date().toISOString().slice(0, 10),
    };

    // Always remember this card as the very latest card settings for the next upload
    const rowsToRemember = unifiedRows.filter(
      (r) =>
        (parseInt(r.unitPrice, 10) || 0) > 0 || r.promoDetail.trim().length > 0
    );
    if (rowsToRemember.length > 0) {
      saveStoredTemplate({
        eventType,
        category,
        priceRange: isFlatPackage ? 'digital' : priceRange,
        isFlatPackage,
        tagline: tagline.trim(),
        description: description.trim(),
        leadTime: leadTime.trim(),
        colors: colors.filter((c) => c.name.trim()),
        promotionDescription: promotionDescription.trim(),
        rows: rowsToRemember,
      });
    }

    onSave(card);
  };

  return (
    <div
      className="modal-backdrop"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => e.preventDefault()}
      onPaste={handleModalPaste}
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
          {/* Multi-Image Drag & Drop Upload & Gallery Manager */}
          <div
            className={`admin-multi-image-box ${isDraggingFiles ? 'is-dragging' : ''}`}
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDropFiles}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 10,
                marginBottom: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>
                  រូបភាពម៉ូដធៀប ({images.length} រូប)
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  ទាញរូបមកទម្លាក់ ឬចុចជ្រើសម្តងច្រើនរូប — រូបទី ១ នឹងបង្ហាញជារូបមុខ
                </div>
              </div>

              <button
                type="button"
                className="btn btn-gold btn-sm"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus size={16} />
                <span>
                  {uploading
                    ? uploadProgress || 'កំពុងផ្ទុករូបឡើង Cloud...'
                    : '+ ជ្រើសរូបពីទូរស័ព្ទ / កុំព្យូទ័រ'}
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                disabled={uploading}
                onChange={handleImageUpload}
                style={{ display: 'none' }}
              />
            </div>

            <div
              role="button"
              tabIndex={0}
              className={`admin-dropzone ${isDraggingFiles ? 'active' : ''} ${uploading ? 'uploading' : ''}`}
              onClick={() => !uploading && fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
            >
              <div className="admin-dropzone-icon">
                <UploadCloud size={26} />
              </div>
              <div className="admin-dropzone-title">
                {uploading
                  ? uploadProgress || 'កំពុងផ្ទុករូបឡើង Cloud...'
                  : isDraggingFiles
                    ? 'ទម្លាក់រូបភាពនៅទីនេះដើម្បីបង្ហោះភ្លាមៗ!'
                    : 'ទាញរូបភាពមកទម្លាក់នៅទីនេះ (Drag & Drop)'}
              </div>
              <div className="admin-dropzone-sub">
                {uploading
                  ? 'សូមរង់ចាំបន្តិច រូបភាពកំពុងត្រូវបានរក្សាទុកលើ Cloud ដោយស្វ័យប្រវត្តិ'
                  : 'អាចទាញទម្លាក់ម្តងច្រើនរូប ចុចជ្រើសពីកុំព្យូទ័រ ឬចុច Ctrl+V ដើម្បី Paste រូបភាព'}
              </div>
            </div>

            {uploadError && (
              <div
                style={{
                  fontSize: 12.5,
                  color: '#9e2a2b',
                  background: '#fde8e8',
                  padding: '8px 12px',
                  borderRadius: 10,
                  marginBottom: 12,
                }}
              >
                {uploadError}
              </div>
            )}

            <div className="admin-gallery-grid">
              {images.map((img, idx) => (
                <div
                  key={`${img}-${idx}`}
                  className={`admin-gallery-item ${idx === 0 ? 'is-cover' : ''}`}
                >
                  <div className="admin-gallery-thumb-wrap">
                    <img src={resolveAssetUrl(img)} alt={`រូបទី ${idx + 1}`} />
                    {idx === 0 ? (
                      <span className="admin-cover-badge">រូបមុខ</span>
                    ) : (
                      <span className="admin-idx-badge">#{idx + 1}</span>
                    )}
                    {images.length > 1 && (
                      <button
                        type="button"
                        className="admin-img-del-btn"
                        onClick={() => handleRemoveImage(idx)}
                        title="លុបរូបនេះ"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  <div className="admin-gallery-controls">
                    <button
                      type="button"
                      className="admin-mini-btn"
                      disabled={idx === 0}
                      onClick={() => handleMoveImage(idx, -1)}
                      title="រំកិលទៅឆ្វេង"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    {idx > 0 ? (
                      <button
                        type="button"
                        className="admin-mini-btn admin-mini-cover"
                        onClick={() => handleSetCoverImage(idx)}
                        title="ដាក់ជារូបមុខ"
                      >
                        <Star size={12} />
                        <span>រូបមុខ</span>
                      </button>
                    ) : (
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: 'var(--gold-600)',
                        }}
                      >
                        រូបធំមុខគេ
                      </span>
                    )}
                    <button
                      type="button"
                      className="admin-mini-btn"
                      disabled={idx === images.length - 1}
                      onClick={() => handleMoveImage(idx, 1)}
                      title="រំកិលទៅស្តាំ"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                display: 'flex',
                gap: 8,
                marginTop: 12,
                paddingTop: 12,
                borderTop: '1px dashed var(--border-gold)',
              }}
            >
              <input
                type="text"
                className="form-input"
                placeholder="ឬបញ្ចូលលីង URL រូបភាពបន្ថែម (ឧ. https://...)"
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleAddImageUrl}
              >
                <Plus size={14} />
                <span>បន្ថែម</span>
              </button>
            </div>
          </div>

          {/* Basic Info */}
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">
                លេខកូដម៉ូដ *{' '}
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: '#176038',
                  }}
                >
                  (យកតាមឈ្មោះរូប Auto)
                </span>
              </label>
              <input
                type="text"
                required
                className="form-input"
                placeholder="ទម្លាក់រូបនឹងលោតឈ្មោះរូបមក Auto ឬវាយផ្ទាល់..."
                value={code}
                onChange={(e) => {
                  const nextCode = e.target.value;
                  setCode(nextCode);
                  if (!nameEditedManually) {
                    setName(nextCode);
                  }
                }}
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
                  <label className="form-label">
                    ប្រភេទតម្លៃធៀបការ *{' '}
                    <span
                      style={{
                        fontSize: 11.5,
                        fontWeight: 600,
                        color: '#176038',
                      }}
                    >
                      (លោត Auto តាមតម្លៃ)
                    </span>
                  </label>
                  <select
                    className="form-select"
                    value={priceRange}
                    onChange={(e) =>
                      setPriceRange(
                        e.target.value as Exclude<PriceRangeId, 'all'>
                      )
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

            <div className="form-group full">
              <label className="form-label">
                ឈ្មោះម៉ូដធៀបការ (ដូចលេខកូដម៉ូដដោយស្វ័យប្រវត្តិ — អាចកែបាន)
              </label>
              <input
                type="text"
                className="form-input"
                placeholder="នឹងបំពេញដូចលេខកូដម៉ូដដោយស្វ័យប្រវត្តិ"
                value={name}
                onChange={(e) => {
                  const nextName = e.target.value;
                  setName(nextName);
                  setNameEditedManually(
                    nextName.trim() !== '' && nextName !== code
                  );
                }}
              />
            </div>

            {/* OPTIONAL GENERAL PROMOTION NOTE */}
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
                  កំណត់ចំណាំប្រូម៉ូសិនទូទៅ (ជម្រើសបន្ថែម — អាចទុកទទេបាន)
                </span>
              </label>
              <textarea
                className="form-textarea"
                style={{ minHeight: 74 }}
                value={promotionDescription}
                onChange={(e) => setPromotionDescription(e.target.value)}
                placeholder="ឧ. រាល់ការកុម្ម៉ង់មានសេវារចនាអក្សរ និងដាក់ QR ផែនទីឥតគិតថ្លៃ... (ឬអាចដាក់លម្អិតក្នុងកម្រិតតម្លៃខាងក្រោម)"
              />
            </div>

            <div className="form-group full">
              <label className="form-label">
                សេចក្តីសង្ខេបខ្លីក្រោមឈ្មោះម៉ូដ (ជ្រើសជម្រើសខាងក្រោម ឬវាយបន្ថែម)
              </label>
              <div className="admin-tagline-chips">
                {TAGLINE_OPTIONS.map((opt) => {
                  const isSelected = tagline.trim() === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={`admin-tagline-chip ${isSelected ? 'active' : ''}`}
                      onClick={() => setTagline(opt)}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                className="form-input"
                placeholder="ជ្រើសជម្រើសខាងលើ ឬវាយសេចក្តីសង្ខេបខ្លីផ្ទាល់ខ្លួន..."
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
                onChange={(e) => {
                  const nextFlat = e.target.checked;
                  setIsFlatPackage(nextFlat);
                  const autoRange = inferPriceRangeFromRows(
                    unifiedRows,
                    nextFlat
                  );
                  if (autoRange) setPriceRange(autoRange);
                }}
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

          {/* Unified Price & Promotion Tiers Editor */}
          <div style={{ marginBottom: 22 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                marginBottom: 10,
              }}
            >
              <div>
                <div className="form-label">
                  កម្រិតតម្លៃ និងប្រូម៉ូសិនថែមជូនតាមចំនួនសន្លឹក (លោតបង្ហាញស្វ័យប្រវត្តិពេលគណនា) *
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  {autoFilledNotice ? (
                    <span style={{ color: '#176038', fontWeight: 600 }}>
                      ✓ យកតាមតម្លៃ និង Description របស់ធៀបចុងក្រោយគេដោយស្វ័យប្រវត្តិ (អាចកែបានតាមចិត្ត)
                    </span>
                  ) : (
                    'បញ្ចូលតម្លៃ (ជារៀល ៛) និង Description ប្រូម៉ូសិនសម្រាប់កម្រិតនីមួយៗ (100–300, 300–500, 500–1,000)'
                  )}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {!isEditing && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setUnifiedRows(DEFAULT_UNIFIED_ROWS.map((r) => ({ ...r })));
                      setAutoFilledNotice(false);
                    }}
                  >
                    <span>សម្អាតតម្លៃ</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={addUnifiedRow}
                >
                  <Plus size={14} />
                  <span>បន្ថែមកម្រិត</span>
                </button>
              </div>
            </div>

            {formError && (
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#9e2a2b',
                  background: '#fde8e8',
                  border: '1px solid rgba(158, 42, 43, 0.3)',
                  padding: '9px 13px',
                  borderRadius: 10,
                  marginBottom: 10,
                }}
              >
                {formError}
              </div>
            )}

            <div style={{ display: 'grid', gap: 10 }}>
              {unifiedRows.map((row, idx) => (
                <div
                  key={row.id}
                  className={`admin-unified-row ${isFlatPackage ? 'flat' : ''}`}
                >
                  {isFlatPackage ? (
                    <div className="admin-unified-field">
                      <span className="admin-field-mini-label">ឈ្មោះកញ្ចប់</span>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="ឧ. កញ្ចប់ធៀបឌីជីថល HD"
                        value={row.label}
                        onChange={(e) =>
                          updateUnifiedRow(idx, { label: e.target.value })
                        }
                      />
                    </div>
                  ) : (
                    <>
                      <div className="admin-unified-field">
                        <span className="admin-field-mini-label">
                          យកចាប់ពី (សន្លឹក)
                        </span>
                        <input
                          type="number"
                          min={1}
                          className="form-input"
                          placeholder="100"
                          value={row.minQty || ''}
                          onChange={(e) =>
                            updateUnifiedRow(idx, {
                              minQty: parseInt(e.target.value, 10) || 0,
                            })
                          }
                        />
                      </div>
                      <div className="admin-unified-field">
                        <span className="admin-field-mini-label">
                          ដល់ (សន្លឹក)
                        </span>
                        <input
                          type="number"
                          min={1}
                          className="form-input"
                          placeholder="ទទេ = ឡើងទៅ"
                          value={row.maxQty ?? ''}
                          onChange={(e) =>
                            updateUnifiedRow(idx, {
                              maxQty:
                                e.target.value === ''
                                  ? null
                                  : parseInt(e.target.value, 10) || null,
                            })
                          }
                        />
                      </div>
                    </>
                  )}

                  <div className="admin-unified-field">
                    <span className="admin-field-mini-label">
                      {isFlatPackage ? 'តម្លៃកញ្ចប់ (៛) *' : 'តម្លៃ / សន្លឹក (៛) *'}
                    </span>
                    <input
                      type="number"
                      step="50"
                      min="0"
                      className="form-input"
                      placeholder="បញ្ចូលតម្លៃ (៛)"
                      value={row.unitPrice}
                      onChange={(e) =>
                        updateUnifiedRow(idx, { unitPrice: e.target.value })
                      }
                    />
                  </div>

                  <div className="admin-unified-field">
                    <span className="admin-field-mini-label">
                      Description ប្រូម៉ូសិន (អ្វីខ្លះដែលថែមជូន)
                    </span>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="ឧ. ថែមធៀបឌីជីថល ឬបញ្ចុះតម្លៃ... (ទុកទទេបាន)"
                      value={row.promoDetail}
                      onChange={(e) =>
                        updateUnifiedRow(idx, { promoDetail: e.target.value })
                      }
                    />
                  </div>

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm admin-unified-del"
                    onClick={() => removeUnifiedRow(idx)}
                    disabled={unifiedRows.length <= 1}
                    title="លុបកម្រិតនេះ"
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
                flexWrap: 'wrap',
                gap: 8,
                marginBottom: 10,
              }}
            >
              <div className="form-label">
                ជម្រើសពណ៌របស់ធៀបការ (អាចថែម ឬលុបចេញអស់បាន)
              </div>
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                {colors.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ color: '#9e2a2b' }}
                    onClick={() => setColors([])}
                  >
                    <Trash2 size={14} />
                    <span>លុបពណ៌ទាំងអស់</span>
                  </button>
                )}
                {images.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-gold btn-sm"
                    onClick={() => {
                      setColorPickerTargetIdx(null);
                      setColorPickerImgIdx(0);
                      setHoverColor(null);
                      setColorPickerOpen(true);
                    }}
                  >
                    <Pipette size={14} />
                    <span>ចម្លងពណ៌ពីរូបធៀប</span>
                  </button>
                )}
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
            </div>
            {colors.length === 0 ? (
              <div
                style={{
                  fontSize: 13,
                  color: 'var(--ink-muted)',
                  background: 'var(--bg-ivory)',
                  border: '1px dashed var(--border-gold)',
                  borderRadius: 12,
                  padding: '10px 14px',
                }}
              >
                មិនមានជម្រើសពណ៌ (ភ្ញៀវមើលពណ៌តាមរូបគំរូផ្ទាល់) — ចុច «+ បន្ថែមពណ៌» បើម៉ូដនេះមានច្រើនពណ៌។
              </div>
            ) : (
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
                      onChange={(e) =>
                        updateColor(idx, { hex: e.target.value })
                      }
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
                      placeholder="ឈ្មោះពណ៌..."
                      value={col.name}
                      onChange={(e) =>
                        updateColor(idx, { name: e.target.value })
                      }
                    />
                    {images.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setColorPickerTargetIdx(idx);
                          setColorPickerImgIdx(0);
                          setHoverColor(null);
                          setColorPickerOpen(true);
                        }}
                        title="ចម្លងពណ៌ពីរូបធៀប"
                        aria-label="ចម្លងពណ៌ពីរូបធៀប"
                        style={{
                          border: 'none',
                          background: 'rgba(184, 135, 43, 0.14)',
                          borderRadius: '50%',
                          width: 24,
                          height: 24,
                          display: 'grid',
                          placeItems: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        <Pipette size={13} color="#8f651d" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setColors((prev) => prev.filter((_, i) => i !== idx))
                      }
                      title="លុបពណ៌នេះ"
                      aria-label="លុបពណ៌នេះ"
                      style={{
                        border: 'none',
                        background: 'rgba(158, 42, 43, 0.1)',
                        borderRadius: '50%',
                        width: 24,
                        height: 24,
                        display: 'grid',
                        placeItems: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <X size={14} color="#9e2a2b" />
                    </button>
                  </div>
                ))}
              </div>
            )}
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

      {colorPickerOpen && (
        <div
          className="color-picker-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="ចម្លងពណ៌ពីរូបធៀប"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setColorPickerOpen(false);
              setColorPickerTargetIdx(null);
            }
          }}
        >
          <div className="color-picker-dialog">
            <div className="color-picker-header">
              <div>
                <div style={{ fontWeight: 700, fontSize: 16 }}>
                  🎨 ចុចលើរូបធៀបដើម្បីចម្លងពណ៌
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  {colorPickerTargetIdx !== null
                    ? 'ចុចលើចំណុចពណ៌ណាមួយលើរូប ដើម្បីផ្លាស់ប្តូរពណ៌នេះ'
                    : 'អាចចុចច្រើនចំណុចលើរូប ដើម្បីបន្ថែមច្រើនពណ៌ រួចចុច «រួចរាល់»'}
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => {
                  setColorPickerOpen(false);
                  setColorPickerTargetIdx(null);
                }}
                aria-label="បិទ"
              >
                <X size={18} />
              </button>
            </div>

            {images.length > 1 && (
              <div className="color-picker-thumbs">
                {images.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    className={`detail-thumb-btn ${
                      idx === colorPickerImgIdx ? 'active' : ''
                    }`}
                    onClick={() => setColorPickerImgIdx(idx)}
                  >
                    <img src={resolveAssetUrl(img)} alt={`រូបទី ${idx + 1}`} />
                  </button>
                ))}
              </div>
            )}

            {colorPickerError && (
              <div
                style={{
                  fontSize: 12.5,
                  color: '#9e2a2b',
                  background: '#fde8e8',
                  padding: '8px 12px',
                  borderRadius: 10,
                  marginBottom: 10,
                }}
              >
                {colorPickerError}
              </div>
            )}

            <div className="color-picker-canvas-wrap">
              <canvas
                ref={colorCanvasRef}
                className="color-picker-canvas"
                onMouseMove={(e) => {
                  const s = sampleCanvasColor(e);
                  if (s) setHoverColor(s);
                }}
                onMouseLeave={() => setHoverColor(null)}
                onClick={handleCanvasPickColor}
              />
            </div>

            <div className="color-picker-footer">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span
                  className="color-picker-preview-dot"
                  style={{
                    backgroundColor: hoverColor?.hex || '#EADCC5',
                  }}
                />
                <div style={{ fontSize: 13 }}>
                  {hoverColor ? (
                    <>
                      <strong>{hoverColor.name}</strong>{' '}
                      <span style={{ color: 'var(--ink-muted)' }}>
                        ({hoverColor.hex})
                      </span>
                    </>
                  ) : (
                    <span style={{ color: 'var(--ink-muted)' }}>
                      រំកិលលើរូបហើយចុចដើម្បីចម្លងពណ៌ (មាន {colors.length} ពណ៌)
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-gold btn-sm"
                onClick={() => {
                  setColorPickerOpen(false);
                  setColorPickerTargetIdx(null);
                }}
              >
                រួចរាល់
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
