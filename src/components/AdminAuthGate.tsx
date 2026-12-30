import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import {
  checkHasRegisteredAdmin,
  getCurrentAdminProfile,
  supabase,
} from '../lib/supabase';
import { AdminProfile } from '../types/wedding';
import { resolveAssetUrl } from '../utils/storage';

interface AdminAuthGateProps {
  shopName: string;
  logoUrl?: string;
  onBackToStore: () => void;
  onOpenActivate: () => void;
  onAuthenticated: (profile: AdminProfile) => void;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  shopName,
  logoUrl,
  onBackToStore,
  onOpenActivate,
  onAuthenticated,
}) => {
  const [checking, setChecking] = useState(true);
  const [hasAdmin, setHasAdmin] = useState(true);
  const [mode, setMode] = useState<'login' | 'setup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [notAdminEmail, setNotAdminEmail] = useState('');

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [adminExists, sessionRes] = await Promise.all([
          checkHasRegisteredAdmin(),
          supabase.auth.getSession(),
        ]);
        if (!active) return;

        setHasAdmin(adminExists);
        setMode(adminExists ? 'login' : 'setup');

        const session = sessionRes.data.session;
        if (session?.user) {
          const profile = await getCurrentAdminProfile(session.user.id);
          if (!active) return;
          if (profile) {
            onAuthenticated(profile);
            return;
          } else {
            setNotAdminEmail(session.user.email || '');
          }
        }
      } finally {
        if (active) setChecking(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [onAuthenticated]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMsg('សូមបំពេញ Email និងពាក្យសម្ងាត់ជាមុនសិន។');
      return;
    }

    if (mode === 'setup') {
      if (password.length < 6) {
        setErrorMsg('ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៦ តួអក្សរ។');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នាទេ សូមពិនិត្យម្តងទៀត។');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'setup') {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
        });
        if (error) {
          setErrorMsg(`មិនអាចបង្កើតគណនីបានទេ៖ ${error.message}`);
          return;
        }
        if (data.session && data.user) {
          const profile = await getCurrentAdminProfile(data.user.id);
          if (profile) {
            onAuthenticated(profile);
            return;
          }
        }
        setHasAdmin(true);
        setMode('login');
        setInfoMsg(
          'បានបង្កើតគណនីម្ចាស់ហាងដំបូងរួចរាល់! ប្រសិនបើប្រព័ន្ធផ្ញើសារទៅ Gmail/Email របស់បង សូមចុចលីងបញ្ជាក់ រួចត្រឡប់មកចូលប្រព័ន្ធខាងក្រោម។'
        );
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          setErrorMsg('Email ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវទេ (ឬមិនទាន់ចុចបញ្ជាក់ក្នុង Email)។');
          return;
        }
        if (data.user) {
          const profile = await getCurrentAdminProfile(data.user.id);
          if (profile) {
            onAuthenticated(profile);
          } else {
            await supabase.auth.signOut();
            setErrorMsg('គណនីនេះមិនមានសិទ្ធិគ្រប់គ្រងហាងទេ។');
          }
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div
        className="admin-shell"
        style={{ display: 'grid', placeItems: 'center', padding: 24 }}
      >
        <div style={{ textAlign: 'center', color: 'var(--ink-secondary)' }}>
          កំពុងពិនិត្យសិទ្ធិចូលប្រព័ន្ធគ្រប់គ្រង...
        </div>
      </div>
    );
  }

  return (
    <div
      className="admin-shell"
      style={{
        display: 'grid',
        placeItems: 'center',
        padding: 20,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 460,
          background: 'var(--bg-paper)',
          border: '1px solid var(--border-gold)',
          borderRadius: 24,
          padding: 28,
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <img
            src={resolveAssetUrl(logoUrl || '/images/logo-ratana.png')}
            alt={shopName}
            className="footer-logo-img"
            width={72}
            height={72}
            style={{ margin: '0 auto 12px' }}
          />
          <h1
            className="font-moul"
            style={{ fontSize: 20, margin: '0 0 6px', color: 'var(--ink-primary)' }}
          >
            {mode === 'setup'
              ? 'បង្កើតគណនីម្ចាស់ហាងដំបូង'
              : `ចូលផ្ទាំងគ្រប់គ្រង — ${shopName}`}
          </h1>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            {mode === 'setup'
              ? 'បង្កើត Email និងពាក្យសម្ងាត់សម្រាប់តែបងផ្ទាល់ ដើម្បី Upload រូបធៀប និងកែតម្លៃលើ Cloud (Supabase)'
              : 'សូមបញ្ចូល Email និងពាក្យសម្ងាត់ម្ចាស់ហាង ដើម្បីគ្រប់គ្រងម៉ូដធៀប និងតម្លៃ'}
          </p>
        </div>

        {notAdminEmail && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 12,
              background: '#fde8e8',
              color: '#9e2a2b',
              fontSize: 13.5,
              marginBottom: 14,
            }}
          >
            គណនី <strong>{notAdminEmail}</strong> មិនមានសិទ្ធិគ្រប់គ្រងទេ។
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ marginTop: 8, width: '100%' }}
              onClick={async () => {
                await supabase.auth.signOut();
                setNotAdminEmail('');
              }}
            >
              ចាកចេញ ហើយចូលដោយគណនីម្ចាស់ហាង
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">Email ម្ចាស់ហាង</label>
            <input
              type="email"
              required
              className="form-input"
              placeholder="ឧ. ratana.printing@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">ពាក្យសម្ងាត់</label>
            <input
              type="password"
              required
              minLength={6}
              className="form-input"
              placeholder="យ៉ាងតិច ៦ តួអក្សរ"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {mode === 'setup' && (
            <div className="form-group">
              <label className="form-label">បញ្ជាក់ពាក្យសម្ងាត់ម្តងទៀត</label>
              <input
                type="password"
                required
                minLength={6}
                className="form-input"
                placeholder="វាយពាក្យសម្ងាត់ដូចខាងលើ"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          )}

          {errorMsg && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: '#fde8e8',
                color: '#9e2a2b',
                fontSize: 13.5,
              }}
            >
              {errorMsg}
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
            {mode === 'setup' ? <UserPlus size={18} /> : <LogIn size={18} />}
            <span>
              {submitting
                ? 'កំពុងដំណើរការ...'
                : mode === 'setup'
                  ? 'បង្កើតគណនីម្ចាស់ហាង'
                  : 'ចូលផ្ទាំងគ្រប់គ្រង'}
            </span>
          </button>
        </form>

        <div
          style={{
            marginTop: 16,
            paddingTop: 14,
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              fontSize: 12,
              color: 'var(--ink-muted)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            {mode === 'setup' ? <ShieldCheck size={14} /> : <Lock size={14} />}
            <span>ការពារដោយ Supabase Auth</span>
          </span>

          {!hasAdmin && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() =>
                setMode((m) => (m === 'setup' ? 'login' : 'setup'))
              }
            >
              <KeyRound size={14} />
              <span>{mode === 'setup' ? 'មានគណនីហើយ?' : 'បង្កើតគណនីដំបូង'}</span>
            </button>
          )}
        </div>

        <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
          <button
            type="button"
            className="btn btn-gold btn-sm"
            onClick={onOpenActivate}
            style={{ width: '100%' }}
          >
            <KeyRound size={15} />
            <span>មាន Key Activate? ចុះឈ្មោះបើកហាងថ្មី</span>
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={onBackToStore}
            style={{ width: '100%' }}
          >
            <ArrowLeft size={15} />
            <span>ត្រឡប់ទៅទំព័រហាង</span>
          </button>
        </div>
      </div>
    </div>
  );
};
