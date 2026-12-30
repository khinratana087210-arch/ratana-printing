import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
} from 'lucide-react';
import {
  activateShopWithKey,
  checkLicenseKeyValid,
  supabase,
} from '../lib/supabase';
import { AdminProfile } from '../types/wedding';
import { resolveAssetUrl } from '../utils/storage';

interface ShopActivatePageProps {
  initialKey?: string;
  onBackToStore: () => void;
  onActivated: (profile: AdminProfile, openSettings?: boolean) => void;
}

const PENDING_ACTIVATION_KEY = 'ratana_pending_activation_v1';

function sanitizeSlugInput(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 40);
}

function mapActivateError(msg: string): string {
  if (msg.includes('SHOP_NAME_REQUIRED')) {
    return 'សូមបំពេញ «ឈ្មោះហាង» ជាដាច់ខាត (យ៉ាងតិច ២ តួអក្សរ)។';
  }
  if (msg.includes('INVALID_SHOP_SLUG')) {
    return 'ឈ្មោះលីងហាងត្រូវជាអក្សរអង់គ្លេសតូច ឬលេខ (យ៉ាងតិច ២ តួអក្សរ និងមិនអាចដាក់ main)។';
  }
  if (msg.includes('SHOP_SLUG_TAKEN')) {
    return 'ឈ្មោះលីងហាងនេះមានអ្នកប្រើរួចហើយ សូមប្តូរឈ្មោះលីងផ្សេង (ឧ. បន្ថែមលេខខាងចុង)។';
  }
  if (msg.includes('USER_ALREADY_OWNS_SHOP')) {
    return 'Email នេះមានហាងរួចហើយ សូមប្រើ Email ថ្មី ឬចូលផ្ទាំងគ្រប់គ្រងហាងរបស់អ្នក។';
  }
  if (msg.includes('KEY_NOT_FOUND')) {
    return 'លេខ Key Activate មិនត្រឹមត្រូវទេ សូមពិនិត្យម្តងទៀត។';
  }
  if (msg.includes('KEY_DISABLED')) {
    return 'Key Activate នេះត្រូវបានបិទបណ្តោះអាសន្ន សូមទាក់ទងអ្នកលក់។';
  }
  if (msg.includes('KEY_ALREADY_USED')) {
    return 'Key Activate នេះត្រូវបានប្រើប្រាស់រួចហើយ។';
  }
  return `មានបញ្ហា៖ ${msg}`;
}

export const ShopActivatePage: React.FC<ShopActivatePageProps> = ({
  initialKey = '',
  onBackToStore,
  onActivated,
}) => {
  const [keyCode, setKeyCode] = useState(initialKey.toUpperCase());
  const [keyStatus, setKeyStatus] = useState<
    'idle' | 'checking' | 'valid' | 'invalid'
  >('idle');
  const [keyIncludeCards, setKeyIncludeCards] = useState(true);
  const [keyError, setKeyError] = useState('');

  const [shopName, setShopName] = useState('');
  const [shopSlug, setShopSlug] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const [activatedResult, setActivatedResult] = useState<{
    shopSlug: string;
    shopName: string;
    copiedCardsCount: number;
    email: string;
    userId: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState('');

  const verifyKey = async (codeToCheck: string) => {
    const clean = codeToCheck.trim().toUpperCase();
    if (!clean) {
      setKeyStatus('invalid');
      setKeyError('សូមបញ្ចូលលេខ Key Activate ជាមុនសិន។');
      return;
    }
    setKeyStatus('checking');
    setKeyError('');
    try {
      const res = await checkLicenseKeyValid(clean);
      if (res.valid) {
        setKeyStatus('valid');
        setKeyIncludeCards(Boolean(res.includeStarterCards));
      } else {
        setKeyStatus('invalid');
        if (res.reason === 'already_used') {
          setKeyError('Key នេះត្រូវបានប្រើប្រាស់រួចហើយ។');
        } else if (res.reason === 'disabled') {
          setKeyError('Key នេះត្រូវបានបិទបណ្តោះអាសន្ន។');
        } else {
          setKeyError('រកមិនឃើញលេខ Key នេះទេ សូមពិនិត្យអក្សរ និងសញ្ញា (-) ម្តងទៀត។');
        }
      }
    } catch {
      setKeyStatus('invalid');
      setKeyError('មិនអាចពិនិត្យ Key បានទេ សូមពិនិត្យអ៊ីនធឺណិតរួចសាកម្តងទៀត។');
    }
  };

  useEffect(() => {
    // Restore pending activation if user came back after email confirmation
    try {
      const saved = localStorage.getItem(PENDING_ACTIVATION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          keyCode: string;
          shopName: string;
          shopSlug: string;
          email: string;
        };
        if (parsed.keyCode && !initialKey) {
          setKeyCode(parsed.keyCode);
          setShopName(parsed.shopName || '');
          setShopSlug(parsed.shopSlug || '');
          setEmail(parsed.email || '');
        }
      }
    } catch {
      // Ignore storage errors
    }

    if (initialKey.trim()) {
      verifyKey(initialKey);
    }
  }, [initialKey]);

  const handleActivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setInfoMsg('');

    const cleanKey = keyCode.trim().toUpperCase();
    const cleanName = shopName.trim();
    const cleanSlug = sanitizeSlugInput(shopSlug).replace(/-+$/, '');
    const cleanEmail = email.trim();

    if (!cleanKey) {
      setFormError('សូមបញ្ចូល Key Activate ជាមុនសិន។');
      return;
    }
    if (cleanName.length < 2) {
      setFormError('សូមដាក់ «ឈ្មោះហាង» ជាដាច់ខាត (យ៉ាងតិច ២ តួអក្សរ)។');
      return;
    }
    if (cleanSlug.length < 2 || cleanSlug === 'main') {
      setFormError(
        'សូមដាក់ «ឈ្មោះលីងហាង» ជាអក្សរអង់គ្លេសតូច ឬលេខ (ឧ. sokha-printing)។'
      );
      return;
    }
    if (!cleanEmail || password.length < 6) {
      setFormError('សូមបំពេញ Email និងពាក្យសម្ងាត់យ៉ាងតិច ៦ តួអក្សរ។');
      return;
    }

    setSubmitting(true);
    try {
      // Ensure clean session for the new buyer account
      let activeUser = (await supabase.auth.getSession()).data.session?.user;
      if (
        !activeUser ||
        activeUser.email?.toLowerCase() !== cleanEmail.toLowerCase()
      ) {
        if (activeUser) {
          await supabase.auth.signOut();
        }
        // Try sign up first
        const signUpRes = await supabase.auth.signUp({
          email: cleanEmail,
          password,
        });

        if (signUpRes.error) {
          // If already registered (e.g. returning after email confirm), sign in
          if (/already registered|already exists/i.test(signUpRes.error.message)) {
            const signInRes = await supabase.auth.signInWithPassword({
              email: cleanEmail,
              password,
            });
            if (signInRes.error) {
              setFormError(
                'Email នេះធ្លាប់ចុះឈ្មោះហើយ ប៉ុន្តែពាក្យសម្ងាត់មិនត្រឹមត្រូវ ឬមិនទាន់ចុចបញ្ជាក់ក្នុង Email។'
              );
              return;
            }
            activeUser = signInRes.data.user || undefined;
          } else {
            setFormError(`មិនអាចបង្កើតគណនីបានទេ៖ ${signUpRes.error.message}`);
            return;
          }
        } else if (signUpRes.data.session && signUpRes.data.user) {
          activeUser = signUpRes.data.user;
        } else {
          // Email confirmation is enabled on Supabase Auth
          localStorage.setItem(
            PENDING_ACTIVATION_KEY,
            JSON.stringify({
              keyCode: cleanKey,
              shopName: cleanName,
              shopSlug: cleanSlug,
              email: cleanEmail,
            })
          );
          setInfoMsg(
            'ប្រព័ន្ធបានផ្ញើលីងបញ្ជាក់ទៅ Email របស់អ្នក! សូមចុចបញ្ជាក់ក្នុង Email រួចត្រឡប់មកចុចប៊ូតុង «បើកហាងឥឡូវនេះ» ម្តងទៀតដើម្បីបញ្ចប់។'
          );
          return;
        }
      }

      if (!activeUser) {
        setFormError('មិនអាចចូលគណនីបានទេ សូមសាកម្តងទៀត។');
        return;
      }

      const res = await activateShopWithKey(cleanKey, cleanName, cleanSlug);
      localStorage.removeItem(PENDING_ACTIVATION_KEY);

      setActivatedResult({
        shopSlug: res.shopSlug,
        shopName: res.shopName,
        copiedCardsCount: res.copiedCardsCount,
        email: activeUser.email || cleanEmail,
        userId: activeUser.id,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setFormError(mapActivateError(msg));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(label);
      setTimeout(() => setCopiedField(''), 2200);
    } catch {
      window.prompt('សូម Copy លីងខាងក្រោម៖', text);
    }
  };

  const origin = window.location.origin;

  if (activatedResult) {
    const storeUrl = `${origin}/?shop=${activatedResult.shopSlug}`;
    const adminUrl = `${origin}/?shop=${activatedResult.shopSlug}&admin=1`;

    return (
      <div
        className="admin-shell"
        style={{ display: 'grid', placeItems: 'center', padding: 20 }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: 560,
            background: 'var(--bg-paper)',
            border: '1px solid var(--border-gold)',
            borderRadius: 24,
            padding: 28,
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                background: '#e2f6ea',
                color: '#1e6f43',
                display: 'grid',
                placeItems: 'center',
                margin: '0 auto 12px',
              }}
            >
              <CheckCircle2 size={36} />
            </div>
            <h1
              className="font-moul"
              style={{
                fontSize: 20,
                margin: '0 0 8px',
                color: 'var(--ink-primary)',
              }}
            >
              បើកហាង «{activatedResult.shopName}» ជោគជ័យ!
            </h1>
            <p
              style={{
                margin: 0,
                fontSize: 14,
                color: 'var(--ink-secondary)',
              }}
            >
              គណនីរបស់អ្នកប្រើបានរហូត និងដាច់ដោយឡែក ១០០%
              {activatedResult.copiedCardsCount > 0
                ? ` — បានដាក់ម៉ូដធៀបស្រាប់ចំនួន ${activatedResult.copiedCardsCount} ម៉ូដជូនរួចរាល់!`
                : ' — រួចរាល់សម្រាប់បង្ហោះម៉ូដធៀបផ្ទាល់ខ្លួន!'}
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gap: 12,
              background: 'var(--bg-ivory)',
              border: '1px solid var(--border-gold)',
              borderRadius: 16,
              padding: 16,
              marginBottom: 20,
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: 'var(--gold-600)',
                  marginBottom: 4,
                }}
              >
                ១. លីងវេបសាយសម្រាប់ផ្ញើឲ្យភ្ញៀវមើល និងកុម្ម៉ង់៖
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="text"
                  readOnly
                  className="form-input"
                  value={storeUrl}
                  style={{ fontSize: 13 }}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => handleCopyText('store', storeUrl)}
                >
                  {copiedField === 'store' ? (
                    <Check size={15} color="#1e6f43" />
                  ) : (
                    <Copy size={15} />
                  )}
                  <span>{copiedField === 'store' ? 'បាន Copy' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div>
              <div
                style={{
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: 'var(--burgundy-700)',
                  marginBottom: 4,
                }}
              >
                ២. លីងផ្ទាំងគ្រប់គ្រងសម្រាប់ម្ចាស់ហាង (សូមរក្សាទុកជាសម្ងាត់)៖
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="text"
                  readOnly
                  className="form-input"
                  value={adminUrl}
                  style={{ fontSize: 13 }}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => handleCopyText('admin', adminUrl)}
                >
                  {copiedField === 'admin' ? (
                    <Check size={15} color="#1e6f43" />
                  ) : (
                    <Copy size={15} />
                  )}
                  <span>{copiedField === 'admin' ? 'បាន Copy' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-gold btn-lg"
            style={{ width: '100%' }}
            onClick={() => {
              window.history.replaceState(
                {},
                '',
                `/?shop=${activatedResult.shopSlug}&admin=1`
              );
              onActivated(
                {
                  userId: activatedResult.userId,
                  email: activatedResult.email,
                  role: 'shop_owner',
                  shopSlug: activatedResult.shopSlug,
                },
                true
              );
            }}
          >
            <Settings size={18} />
            <span>ចូលផ្ទាំងគ្រប់គ្រងដើម្បីដាក់ Logo, Telegram &amp; ទីតាំងហាង</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="admin-shell"
      style={{ display: 'grid', placeItems: 'center', padding: 20 }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 520,
          background: 'var(--bg-paper)',
          border: '1px solid var(--border-gold)',
          borderRadius: 24,
          padding: 28,
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <img
            src={resolveAssetUrl('/images/logo-ratana.png')}
            alt="Activate Website"
            className="footer-logo-img"
            width={68}
            height={68}
            style={{ margin: '0 auto 12px' }}
          />
          <h1
            className="font-moul"
            style={{
              fontSize: 20,
              margin: '0 0 6px',
              color: 'var(--ink-primary)',
            }}
          >
            បើកដំណើរការ Website ដោយ Key Activate
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: 13.5,
              color: 'var(--ink-secondary)',
            }}
          >
            បញ្ចូល Key Activate និងដាក់ឈ្មោះហាងរបស់អ្នក ដើម្បីទទួលបាន Website
            ផ្ទាល់ខ្លួនដាច់ដោយឡែក ១០០% (ប្រើបានរហូត)
          </p>
        </div>

        {/* Step 1: Verify Key */}
        <div
          style={{
            background: 'var(--bg-ivory)',
            border: '1px solid var(--border-gold)',
            borderRadius: 16,
            padding: 14,
            marginBottom: 18,
          }}
        >
          <label className="form-label" style={{ display: 'block', marginBottom: 6 }}>
            ជំហានទី ១៖ បញ្ចូលលេខ Key Activate *
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              className="form-input"
              placeholder="ឧ. RP-8K9M-2X4P"
              value={keyCode}
              onChange={(e) => {
                setKeyCode(e.target.value.toUpperCase());
                setKeyStatus('idle');
                setKeyError('');
              }}
              style={{
                fontFamily: 'monospace',
                fontWeight: 700,
                letterSpacing: '0.06em',
              }}
            />
            <button
              type="button"
              className="btn btn-gold btn-sm"
              disabled={keyStatus === 'checking'}
              onClick={() => verifyKey(keyCode)}
              style={{ whiteSpace: 'nowrap' }}
            >
              <KeyRound size={15} />
              <span>
                {keyStatus === 'checking' ? 'កំពុងពិនិត្យ...' : 'ពិនិត្យ Key'}
              </span>
            </button>
          </div>

          {keyStatus === 'valid' && (
            <div
              style={{
                marginTop: 8,
                fontSize: 13,
                fontWeight: 600,
                color: '#176038',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <ShieldCheck size={16} />
              <span>
                Key ត្រឹមត្រូវ (ប្រើបានរហូត)
                {keyIncludeCards ? ' • មានម៉ូដធៀបស្រាប់!' : ' • ហាងថ្មីទទេ'}
              </span>
            </div>
          )}

          {keyStatus === 'invalid' && keyError && (
            <div
              style={{
                marginTop: 8,
                fontSize: 13,
                color: '#9e2a2b',
              }}
            >
              {keyError}
            </div>
          )}
        </div>

        {/* Step 2: Mandatory Shop Name + Account */}
        <form onSubmit={handleActivateSubmit} style={{ display: 'grid', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">
              ជំហានទី ២៖ ឈ្មោះហាងរបស់អ្នក (ត្រូវដាក់ជាដាច់ខាត) *
            </label>
            <input
              type="text"
              required
              className="form-input"
              placeholder="ឧ. សុខា បោះពុម្ព ឬ មង្គល បោះពុម្ពធៀបការ"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">
              ឈ្មោះលីងហាងផ្ទាល់ខ្លួន (អក្សរអង់គ្លេសតូច ឬលេខ) *
            </label>
            <input
              type="text"
              required
              className="form-input"
              placeholder="ឧ. sokha-printing ឬ mongkol88"
              value={shopSlug}
              onChange={(e) => setShopSlug(sanitizeSlugInput(e.target.value))}
            />
            <div style={{ fontSize: 12, color: 'var(--gold-600)' }}>
              លីងហាងរបស់អ្នក៖{' '}
              <strong>
                {origin}/?shop={shopSlug || 'your-shop'}
              </strong>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Email ម្ចាស់ហាង (សម្រាប់ចូលគ្រប់គ្រង) *</label>
            <input
              type="email"
              required
              className="form-input"
              placeholder="ឧ. sokha.printing@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">ពាក្យសម្ងាត់ (យ៉ាងតិច ៦ តួអក្សរ) *</label>
            <input
              type="password"
              required
              minLength={6}
              className="form-input"
              placeholder="បង្កើតពាក្យសម្ងាត់សម្ងាត់របស់អ្នក"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {formError && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: '#fde8e8',
                color: '#9e2a2b',
                fontSize: 13.5,
              }}
            >
              {formError}
            </div>
          )}

          {infoMsg && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: '#e2f6ea',
                color: '#1e6f43',
                fontSize: 13.5,
              }}
            >
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-burgundy btn-lg"
            disabled={submitting}
            style={{ width: '100%' }}
          >
            <Store size={18} />
            <span>
              {submitting
                ? 'កំពុងបង្កើតហាងផ្ទាល់ខ្លួនរបស់អ្នក...'
                : 'បើកហាងឥឡូវនេះ (Activate Key)'}
            </span>
          </button>
        </form>

        <div
          style={{
            marginTop: 14,
            fontSize: 12.5,
            color: 'var(--ink-muted)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            justifyContent: 'center',
          }}
        >
          <Sparkles size={14} color="#b8872b" />
          <span>
            បន្ទាប់ពីបើកហាងរួច អាចដាក់ Logo, រូប Banner, ទីតាំង និងកែតម្លៃបានតាមចិត្ត!
          </span>
        </div>

        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={onBackToStore}
          style={{ width: '100%', marginTop: 14 }}
        >
          <ArrowLeft size={15} />
          <span>ត្រឡប់ទៅទំព័រដើម</span>
        </button>
      </div>
    </div>
  );
};
