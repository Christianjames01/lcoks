import { ArrowLeft, CircleAlert, Copy, FolderOpen, Info, KeyRound, Lock, LockOpen, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { QuickUnlockStatus } from '../../shared/api';
import { estimateStrength } from '../../shared/strength';
import { Dialog } from '../components/Dialog';
import { PasswordInput } from '../components/PasswordInput';
import { useToast } from '../components/Toast';
import { ApiError, api, errorMessage, unwrap } from '../lib/api';
import { QuickAddLocked } from './QuickAddLocked';
import { QuickUnlockPanel } from './QuickUnlockPanel';

import { tr } from '../../shared/i18n';
function Logo() {
  return (
    <div className="auth-logo" aria-hidden>
      <span className="auth-halo" />
      <span className="auth-ring" />
      {/* The open lock replaces the closed one while the vault unlocks (see App). */}
      <Lock className="lk-closed" size={28} strokeWidth={1.6} />
      <LockOpen className="lk-open" size={28} strokeWidth={1.6} />
    </div>
  );
}

/** Soft moving grey light behind the glass (purely decorative). */
function Aura() {
  return (
    <div className="auth-aura" aria-hidden>
      <i />
      <i />
      <i />
    </div>
  );
}

/** Big clock and date, like a phone lock screen. */
function LockClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 10_000);
    return () => clearInterval(t);
  }, []);
  const parts = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).formatToParts(now);
  const time = parts
    .filter((p) => p.type !== 'dayPeriod')
    .map((p) => p.value)
    .join('')
    .trim();
  const period = parts.find((p) => p.type === 'dayPeriod')?.value;
  return (
    <div className="lock-clock" aria-hidden>
      <div className="lock-date">{now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
      <div className="lock-time">
        {time}
        {period && <span className="lock-period">{period}</span>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ welcome --

export function Welcome({ onCreate, onRestored }: { onCreate: () => void; onRestored: () => void }) {
  const [restoring, setRestoring] = useState(false);
  return (
    <main className="auth">
      <Aura />
      <div className="auth-card">
        <Logo />
        <h1 className="auth-title">{tr("Welcome to VaultLocks")}</h1>
        <p className="auth-sub">
          {tr("A private password manager that")}
          <br />
          {tr("stores your data locally.")}
        </p>
        <button type="button" className="btn primary wide block" onClick={onCreate} autoFocus>
          {tr("Create new vault")}
        </button>
        <button type="button" className="btn block" style={{ marginTop: 10 }} onClick={() => setRestoring(true)}>
          <FolderOpen size={15} aria-hidden /> {tr("Restore from encrypted backup")}
        </button>
        <div className="auth-note">
          {tr("Works fully offline. No account, no cloud, no tracking.")}
          <br />
          {tr("Everything is encrypted with Argon2id + AES-256-GCM.")}
        </div>
      </div>
      {restoring && <RestoreLockedDialog vaultExists={false} onClose={() => setRestoring(false)} onRestored={onRestored} />}
    </main>
  );
}

// -------------------------------------------------------------------- setup --

export function Setup({ onBack, onCreated }: { onBack: () => void; onCreated: () => void }) {
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [hint, setHint] = useState('');
  const [ack, setAck] = useState(false);
  const [createRecovery, setCreateRecovery] = useState(true);
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);
  const [savedAck, setSavedAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const toast = useToast();

  const strength = estimateStrength(pw);
  // Clear a field's error as soon as the user edits it.
  const edit = (key: string, set: (v: string) => void) => (v: string) => {
    set(v);
    if (errors[key] || errors.form) setErrors(({ [key]: _drop, form: _f, ...rest }) => rest);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if ([...pw].length < 8) errs.password = 'Use at least 8 characters (16+ recommended).';
    else if (strength.score < 2) errs.password = 'This password is too weak for a master password. Make it longer or less predictable.';
    if (confirm !== pw) errs.confirm = 'Passwords do not match.';
    if (hint && pw && hint.toLowerCase().includes(pw.toLowerCase())) errs.hint = 'The hint must not contain your master password.';
    if (!ack) errs.ack = 'Please confirm you understand you need your password or recovery key to unlock.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await unwrap(api.auth.create(pw, hint.trim() || null));
      let rk: string | null = null;
      if (createRecovery) {
        try {
          rk = await unwrap(api.auth.setupRecoveryKey(pw));
        } catch (err) {
          toast(errorMessage(err), 'error');
        }
      }
      setPw('');
      setConfirm('');
      if (rk) {
        setRecoveryKey(rk);
        setBusy(false);
        return;
      }
      onCreated();
    } catch (err) {
      const field = err instanceof ApiError ? err.field : null;
      setErrors({ [field ?? 'form']: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const copyRecovery = async () => {
    if (!recoveryKey) return;
    try {
      const { seconds } = await unwrap(api.vault.copyText(recoveryKey));
      toast(tr("Copied. Clipboard clears in {0}s.", [seconds]));
    } catch {
      try {
        await navigator.clipboard.writeText(recoveryKey);
        toast(tr("Copied recovery key."));
      } catch {
        toast(tr("Could not copy automatically. Select and copy it manually."), 'error');
      }
    }
  };

  if (recoveryKey) {
    return (
      <main className="auth">
        <Aura />
        <div className="auth-card wide">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <ShieldCheck size={22} aria-hidden />
            <h1 className="auth-title" style={{ textAlign: 'left', margin: 0 }}>
              {tr("Save your recovery key")}
            </h1>
          </div>
          <p className="muted" style={{ margin: '0 0 18px' }}>
            {tr("If you ever forget your master password, this recovery key lets you reset it without erasing your data. Save it somewhere safe outside this vault — it is shown only once.")}
          </p>
          <div className="notice" style={{ alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
            <code className="mono selectable" style={{ fontSize: 14, wordBreak: 'break-all', color: 'var(--fg)' }}>
              {recoveryKey}
            </code>
            <button type="button" className="btn sm" onClick={() => void copyRecovery()}>
              <Copy size={14} aria-hidden /> {tr("Copy")}
            </button>
          </div>
          <label className="checkbox" style={{ margin: '6px 0 18px' }}>
            <input type="checkbox" checked={savedAck} onChange={(e) => setSavedAck(e.target.checked)} />
            <span>{tr("I have saved my recovery key in a safe place.")}</span>
          </label>
          <button
            type="button"
            className="btn primary wide block"
            disabled={!savedAck}
            onClick={() => {
              setRecoveryKey(null);
              onCreated();
            }}
          >
            {tr("Continue to vault")}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="auth">
      <Aura />
      <form className="auth-card wide" onSubmit={submit} noValidate>
        <button type="button" className="btn ghost sm" style={{ alignSelf: 'flex-start', marginBottom: 12 }} onClick={onBack} disabled={busy}>
          <ArrowLeft size={14} aria-hidden /> {tr("Back")}
        </button>
        <h1 className="auth-title" style={{ textAlign: 'left' }}>
          {tr("Create a master password")}
        </h1>
        <p className="muted" style={{ margin: '0 0 24px' }}>
          {tr("This password encrypts your vault. It is never stored and cannot be recovered.")}
        </p>

        <div className="field">
          <label htmlFor="setup-pw">{tr("Master password")}</label>
          <PasswordInput
            id="setup-pw"
            value={pw}
            onChange={edit('password', setPw)}
            autoFocus
            showStrength
            showFeedback
            allowGenerate
            invalid={!!errors.password}
            describedBy={errors.password ? 'setup-pw-err' : undefined}
            autoComplete="new-password"
          />
          {errors.password && (
            <span id="setup-pw-err" className="error-text" role="alert">
              <CircleAlert size={14} aria-hidden /> {errors.password}
            </span>
          )}
        </div>

        <div className="field">
          <label htmlFor="setup-confirm">{tr("Confirm password")}</label>
          <PasswordInput
            id="setup-confirm"
            value={confirm}
            onChange={edit('confirm', setConfirm)}
            invalid={!!errors.confirm}
            describedBy={errors.confirm ? 'setup-confirm-err' : undefined}
            autoComplete="new-password"
          />
          {errors.confirm && (
            <span id="setup-confirm-err" className="error-text" role="alert">
              <CircleAlert size={14} aria-hidden /> {errors.confirm}
            </span>
          )}
        </div>

        <div className="field">
          <label htmlFor="setup-hint">{tr("Password hint (optional)")}</label>
          <input
            id="setup-hint"
            className="input"
            value={hint}
            maxLength={200}
            onChange={(e) => edit('hint', setHint)(e.target.value)}
            aria-invalid={!!errors.hint || undefined}
            aria-describedby="setup-hint-help"
            autoComplete="off"
          />
          <span id="setup-hint-help" className="help-text">
            {tr("The hint is stored")} <strong>{tr("unencrypted")}</strong> {tr("and shown on the unlock screen. Never put your password, or part of it, in the hint.")}
          </span>
          {errors.hint && (
            <span className="error-text" role="alert">
              <CircleAlert size={14} aria-hidden /> {errors.hint}
            </span>
          )}
        </div>

        <label className="checkbox" style={{ margin: '6px 0 8px' }}>
          <input type="checkbox" checked={createRecovery} onChange={(e) => setCreateRecovery(e.target.checked)} />
          <span>{tr("Create a recovery key so I can reset a forgotten password without losing my data.")}</span>
        </label>

        <label className="checkbox" style={{ margin: '6px 0 6px' }}>
          <input type="checkbox" checked={ack} onChange={(e) => { setAck(e.target.checked); edit('ack', () => undefined)(''); }} aria-invalid={!!errors.ack || undefined} />
          <span>{tr("I understand that losing both my master password and recovery key will make my vault permanently inaccessible.")}</span>
        </label>
        {errors.ack && (
          <span className="error-text" role="alert" style={{ marginBottom: 6 }}>
            <CircleAlert size={14} aria-hidden /> {errors.ack}
          </span>
        )}
        {errors.form && (
          <div className="notice strong" role="alert" style={{ marginTop: 10 }}>
            <CircleAlert size={16} aria-hidden /> {errors.form}
          </div>
        )}

        <button type="submit" className="btn primary wide block" style={{ marginTop: 22 }} disabled={busy}>
          {busy ? (
            <>
              <span className="spinner" aria-hidden /> {tr("Deriving encryption key…")}
            </>
          ) : (
            tr("Create vault")
          )}
        </button>
      </form>
    </main>
  );
}

// ------------------------------------------------------------------- unlock --

export function Unlock({ hasHint, hasRecoveryKey, onUnlocked }: { hasHint: boolean; hasRecoveryKey: boolean; onUnlocked: () => void }) {
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [showForgot, setShowForgot] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  // Face / fingerprint / device passcode / PIN (Android) — shown instead of the password field when enabled.
  const [quick, setQuick] = useState<QuickUnlockStatus | null>(null);
  const [usePassword, setUsePassword] = useState(false);
  const loadQuick = useCallback(async () => {
    try {
      const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000));
      setQuick(await Promise.race([api.quick.status(), timeout]));
    } catch {
      setQuick({ supported: false, biometricAvailable: false, deviceCredentialAvailable: false, biometric: false, deviceCredential: false, pin: false, pinAttemptsLeft: 0 });
    }
  }, []);
  useEffect(() => {
    void loadQuick();
  }, [loadQuick]);
  const showQuick = !usePassword && !!quick && (quick.biometric || quick.pin);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!pw || busy || wait > 0) return;
    setBusy(true);
    setError(null);
    const r = await api.auth.unlock(pw);
    if (r.ok) {
      setPw('');
      onUnlocked();
      return;
    }
    setBusy(false);
    setPw('');
    setError(r.message);
    if (r.code === 'THROTTLED') {
      const m = /(\d+)/.exec(r.message);
      setWait(m ? Number(m[1]) : 5);
    }
  };

  return (
    <main className="auth auth-lock">
      <Aura />
      <LockClock />
      <form className="auth-card lock-card" onSubmit={submit}>
        <Logo />
        <h1 className="auth-title">{tr("VaultLocks")}</h1>
        <p className="auth-sub">
          <span className="status-pill locked" role="status">
            <Lock size={11} strokeWidth={2.2} aria-hidden /> {tr("Locked")}
          </span>
          {tr("Your data stays on this device.")}
        </p>

        {quick === null ? (
          <div className="row-flex" style={{ justifyContent: 'center' }}>
            <span className="spinner" aria-label={tr("Loading")} />
          </div>
        ) : showQuick ? (
          <QuickUnlockPanel status={quick} onUnlocked={onUnlocked} onUsePassword={() => setUsePassword(true)} onStatusChanged={loadQuick} />
        ) : (
        <>
        <label htmlFor="unlock-pw" className="sr-only">
          {tr("Master password")}
        </label>
        <PasswordInput
          id="unlock-pw"
          value={pw}
          onChange={setPw}
          placeholder={tr("Master password")}
          autoFocus
          mono={false}
          invalid={!!error}
          describedBy={error ? 'unlock-err' : undefined}
          autoComplete="current-password"
        />
        {error && (
          <div id="unlock-err" className="error-text" role="alert" style={{ marginTop: 10, alignItems: 'flex-start' }}>
            <CircleAlert size={14} aria-hidden style={{ marginTop: 3, flex: 'none' }} />
            <span>{wait > 0 ? tr("Too many attempts. Try again in {0} seconds.", [wait]) : error}</span>
          </div>
        )}

        <button type="submit" className="btn primary wide block" style={{ marginTop: 16 }} disabled={busy || !pw || wait > 0}>
          {busy ? (
            <>
              <span className="spinner" aria-hidden /> {tr("Unlocking…")}
            </>
          ) : (
            tr("Unlock")
          )}
        </button>
        </>
        )}

        <div className="lock-links">
          {hasHint && (
            <button
              type="button"
              className="lock-link"
              onClick={async () => {
                const r = await api.app.getHint();
                setHint(r.ok ? (r.value ?? tr("(no hint)")) : '(unavailable)');
              }}
            >
              {tr("Show hint")}
            </button>
          )}
          <button type="button" className="lock-link" onClick={() => setShowForgot((v) => !v)} aria-expanded={showForgot}>
            {tr("Forgot password?")}
          </button>
          <button type="button" className="lock-link" onClick={() => setRestoring(true)}>
            {tr("Restore backup")}
          </button>
        </div>

        {hint && (
          <div className="notice" style={{ marginTop: 16 }} role="status">
            <Info size={15} aria-hidden />
            <span>
              <strong style={{ color: 'var(--fg)' }}>{tr("Hint:")}</strong> <span className="selectable">{hint}</span>
            </span>
          </div>
        )}

        {showForgot && (
          <div className="auth-note" role="note">
            {hasRecoveryKey ? (
              <>
                <p style={{ margin: '0 0 12px' }}>
                  {tr("Use your 32-character recovery key to set a new master password without erasing any data inside your vault.")}
                </p>
                <button type="button" className="btn block" onClick={() => setResetting(true)}>
                  <KeyRound size={15} aria-hidden /> {tr("Reset password with recovery key")}
                </button>
              </>
            ) : (
              tr("No recovery key was created for this vault. Your master password is never stored anywhere, so nobody — including the developers — can unlock this vault without it or an encrypted backup.")
            )}
          </div>
        )}
      </form>
      <QuickAddLocked />
      {resetting && <ResetPasswordDialog onClose={() => setResetting(false)} onReset={onUnlocked} />}
      {restoring && <RestoreLockedDialog vaultExists onClose={() => setRestoring(false)} onRestored={onUnlocked} />}
    </main>
  );
}

// -------------------------------------------------- reset with recovery key --

function ResetPasswordDialog({ onClose, onReset }: { onClose: () => void; onReset: () => void }) {
  const [recoveryKey, setRecoveryKey] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const edit = (key: string, set: (v: string) => void) => (v: string) => {
    set(v);
    if (errors[key] || errors.form) setErrors(({ [key]: _drop, form: _f, ...rest }) => rest);
  };

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const errs: Record<string, string> = {};
    const cleanRk = recoveryKey.replace(/[\s-]+/g, '').toUpperCase();
    if (!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{32}$/.test(cleanRk)) {
      errs.recoveryKey = 'Enter your full 32-character recovery key.';
    }
    if ([...next].length < 8) errs.next = 'Use at least 8 characters (16+ recommended).';
    else if (estimateStrength(next).score < 2) errs.next = 'This password is too weak for a master password.';
    if (confirm !== next) errs.confirm = 'Passwords do not match.';
    if (hint && next && hint.toLowerCase().includes(next.toLowerCase())) errs.hint = 'The hint must not contain your master password.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await unwrap(api.auth.resetPasswordWithRecovery(recoveryKey, next, hint.trim() || null));
      setRecoveryKey('');
      setNext('');
      setConfirm('');
      onReset();
    } catch (err) {
      const f = err instanceof ApiError ? err.field : null;
      setErrors({ [f ?? 'form']: errorMessage(err) });
      setBusy(false);
    }
  };

  const err = (k: string) =>
    errors[k] && (
      <span className="error-text" role="alert">
        <CircleAlert size={14} aria-hidden /> {errors[k]}
      </span>
    );

  return (
    <Dialog
      title={tr("Reset master password")}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            {tr("Cancel")}
          </button>
          <button type="button" className="btn primary" onClick={() => void submit()} disabled={busy}>
            {busy ? (
              <>
                <span className="spinner" aria-hidden /> {tr("Resetting…")}
              </>
            ) : (
              tr("Reset password & unlock")
            )}
          </button>
        </>
      }
    >
      <form onSubmit={submit} noValidate>
        <p className="help-text" style={{ marginTop: 0, marginBottom: 14 }}>
          {tr("Enter your recovery key and choose a new master password. All of your items, expenses, calendar events, tasks, and attachments will be preserved.")}
        </p>
        <div className="field">
          <label htmlFor="reset-rk">{tr("Recovery key")}</label>
          <input
            id="reset-rk"
            className="input mono"
            value={recoveryKey}
            onChange={(e) => edit('recoveryKey', setRecoveryKey)(e.target.value)}
            placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
            autoFocus
            autoComplete="off"
            spellCheck={false}
            aria-invalid={!!errors.recoveryKey || undefined}
          />
          {err('recoveryKey')}
        </div>
        <div className="field">
          <label htmlFor="reset-next">{tr("New master password")}</label>
          <PasswordInput
            id="reset-next"
            value={next}
            onChange={edit('next', setNext)}
            showStrength
            showFeedback
            allowGenerate
            invalid={!!errors.next}
            autoComplete="new-password"
          />
          {err('next')}
        </div>
        <div className="field">
          <label htmlFor="reset-confirm">{tr("Confirm new password")}</label>
          <PasswordInput
            id="reset-confirm"
            value={confirm}
            onChange={edit('confirm', setConfirm)}
            invalid={!!errors.confirm}
            autoComplete="new-password"
          />
          {err('confirm')}
        </div>
        <div className="field">
          <label htmlFor="reset-hint">{tr("Password hint (optional)")}</label>
          <input
            id="reset-hint"
            className="input"
            value={hint}
            maxLength={200}
            onChange={(e) => edit('hint', setHint)(e.target.value)}
            autoComplete="off"
          />
          {err('hint')}
        </div>
        {errors.form && (
          <div className="error-text" role="alert" style={{ marginTop: 8 }}>
            <CircleAlert size={14} aria-hidden /> {errors.form}
          </div>
        )}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Dialog>
  );
}

// ------------------------------------------------------- restore (locked) --

export function RestoreLockedDialog({ vaultExists, onClose, onRestored }: { vaultExists: boolean; onClose: () => void; onRestored: () => void }) {
  const [file, setFile] = useState<{ token: string; fileName: string } | null>(null);
  const [pw, setPw] = useState('');
  const [confirmReplace, setConfirmReplace] = useState(!vaultExists);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (file) void api.backup.discard(file.token);
    onClose();
  };

  const pick = async () => {
    setError(null);
    try {
      const f = await unwrap(api.backup.pickFile());
      if (f) setFile(f);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const restore = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!file || !pw || !confirmReplace) return;
    setBusy(true);
    setError(null);
    try {
      await unwrap(api.backup.restoreWhileLocked(file.token, pw));
      setPw('');
      onRestored();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={tr("Restore encrypted backup")}
      onClose={close}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn" onClick={close} disabled={busy}>
            {tr("Cancel")}
          </button>
          <button type="button" className="btn primary" disabled={!file || !pw || !confirmReplace || busy} onClick={() => void restore()}>
            {busy && <span className="spinner" aria-hidden />} {tr("Verify & restore")}
          </button>
        </>
      }
    >
      <form onSubmit={restore}>
        <div className="field">
          <span className="label">{tr("Backup file")}</span>
          <div className="row-flex">
            <button type="button" className="btn" onClick={pick} disabled={busy}>
              <FolderOpen size={15} aria-hidden /> {tr("Choose file…")}
            </button>
            <span className="muted small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {file ? file.fileName : tr("No file selected")}
            </span>
          </div>
        </div>
        <div className="field">
          <label htmlFor="restore-pw">{tr("Backup password")}</label>
          <PasswordInput id="restore-pw" value={pw} onChange={setPw} mono={false} />
          <span className="help-text">{tr("The master password that was in use when the backup was created. It becomes your master password.")}</span>
        </div>
        {vaultExists && (
          <>
            <div className="notice strong" style={{ marginBottom: 12 }}>
              <TriangleAlert size={16} aria-hidden />
              <span>{tr("The vault currently on this device will be replaced by the backup. This cannot be undone.")}</span>
            </div>
            <label className="checkbox">
              <input type="checkbox" checked={confirmReplace} onChange={(e) => setConfirmReplace(e.target.checked)} />
              <span>{tr("Replace the existing vault on this device")}</span>
            </label>
          </>
        )}
        {error && (
          <div className="error-text" role="alert" style={{ marginTop: 12 }}>
            <CircleAlert size={14} aria-hidden /> {error}
          </div>
        )}
      </form>
    </Dialog>
  );
}
