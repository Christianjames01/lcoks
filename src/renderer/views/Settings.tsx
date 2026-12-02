import {
  Archive,
  Bell,
  CalendarClock,
  ClipboardCheck,
  Eye,
  HardDrive,
  Lock,
  Scale,
  CircleAlert,
  CircleCheck,
  Copy,
  CopyCheck,
  Database,
  EyeOff,
  Download,
  FolderOpen,
  Info,
  KeyRound,
  Layers,
  Paintbrush,
  Pencil,
  Plus,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash,
  Trash2,
  TriangleAlert,
  Upload,
  X,
  Languages,
  Smartphone
} from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { PLAINTEXT_CONFIRM_PHRASE, type ExactAlarmStatus, type NotificationPermission } from '../../shared/api';
import { buildReminders, trackedDates } from '../../shared/expiry';
import { estimateStrength } from '../../shared/strength';
import { MAX_LENGTH, MIN_LENGTH } from '../../shared/generator';
import { ACCENT_COLORS, type AccentColor, type BackupSummary, type CategoryDef, type CategoryIcon as IconName, type DatabaseInfo, type FieldDef, type FieldType, type StorageInfo, type VaultSettings, type VaultSnapshot } from '../../shared/types';
import { ConfirmDialog, Dialog } from '../components/Dialog';
import { CATEGORY_ICONS, CategoryIcon } from '../components/Icon';
import { PasswordInput } from '../components/PasswordInput';
import { useToast } from '../components/Toast';
import { ApiError, api, errorMessage, unwrap } from '../lib/api';
import { daysSince, formatBytes, formatDateTime } from '../lib/format';
import { isIOS, isPhone } from '../lib/platform';
import { QuickUnlockSettings } from './QuickUnlockSettings';
import type { Route } from './VaultApp';

import { LANGUAGES, currentLang, deviceLang, saveChoice, savedChoice, tr, type LangChoice } from '../../shared/i18n';
type Tab = 'security' | 'appearance' | 'language' | 'vault' | 'privacy' | 'reminders' | 'categories' | 'about';

interface Props {
  snap: VaultSnapshot;
  version: string;
  initialTab?: string;
  onChanged: () => Promise<void>;
  onSnapshot: (fn: (s: VaultSnapshot | null) => VaultSnapshot | null) => void;
  onNavigate: (r: Route) => void;
  onImport: () => void;
  onGenerator: () => void;
}

export function SettingsView({ snap, version, initialTab, onChanged, onSnapshot, onNavigate, onImport, onGenerator }: Props) {
  const [tab, setTab] = useState<Tab>((initialTab as Tab) ?? 'security');
  const toast = useToast();

  const update = async (patch: Partial<VaultSettings>) => {
    // Show the change at once; the saved settings replace it when the write completes.
    onSnapshot((s) => (s ? { ...s, settings: { ...s.settings, ...patch } } : s));
    try {
      const settings = await unwrap(api.vault.updateSettings(patch));
      onSnapshot((s) => (s ? { ...s, settings } : s));
    } catch (e) {
      toast(errorMessage(e), 'error');
      await onChanged();
    }
  };

  const tabs: { id: Tab; label: string; icon: ReactNode }[] = [
    { id: 'security', label: tr("Security"), icon: <Shield size={16} strokeWidth={1.75} aria-hidden /> },
    { id: 'appearance', label: tr("Appearance"), icon: <Paintbrush size={16} strokeWidth={1.75} aria-hidden /> },
    { id: 'language', label: tr("Language"), icon: <Languages size={16} strokeWidth={1.75} aria-hidden /> },
    { id: 'vault', label: tr("Vault & Backup"), icon: <Database size={16} strokeWidth={1.75} aria-hidden /> },
    { id: 'privacy', label: tr("Privacy"), icon: <EyeOff size={16} strokeWidth={1.75} aria-hidden /> },
    { id: 'reminders', label: tr("Reminders"), icon: <Bell size={16} strokeWidth={1.75} aria-hidden /> },
    { id: 'categories', label: tr("Categories"), icon: <Layers size={16} strokeWidth={1.75} aria-hidden /> },
    { id: 'about', label: tr("About"), icon: <Info size={16} strokeWidth={1.75} aria-hidden /> }
  ];

  return (
    <div className="page">
      <div className="page-narrow">
        <h1 className="h1 desktop-only" style={{ marginBottom: 24 }}>
          {tr("Settings")}
        </h1>
        <div className="settings-layout">
          <div className="settings-tabs" role="tablist" aria-label={tr("Settings sections")}>
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                className="nav-item"
                aria-current={tab === t.id ? 'page' : undefined}
                onClick={() => setTab(t.id)}
              >
                {t.icon}
                <span className="nav-text">{t.label}</span>
              </button>
            ))}
          </div>
          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
            {tab === 'security' && <SecurityTab settings={snap.settings} update={update} onGenerator={onGenerator} />}
            {tab === 'appearance' && <AppearanceTab settings={snap.settings} update={update} />}
            {tab === 'language' && <LanguageTab />}
            {tab === 'vault' && <VaultTab snap={snap} update={update} onChanged={onChanged} onNavigate={onNavigate} onImport={onImport} />}
            {tab === 'privacy' && <PrivacyTab settings={snap.settings} update={update} />}
            {tab === 'reminders' && <RemindersTab snap={snap} update={update} />}
            {tab === 'categories' && <CategoriesTab snap={snap} onChanged={onChanged} />}
            {tab === 'about' && <AboutTab version={version} />}
          </div>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------- primitives --

function Group({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="setting-group" aria-label={title}>
      <span className="label group-label">
        {icon && <span className="group-icon">{icon}</span>}
        {title}
      </span>
      <div className="card">{children}</div>
    </section>
  );
}

function Setting({ title, desc, children, htmlFor }: { title: string; desc?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="setting">
      <div className="grow">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="title" style={{ display: 'block', cursor: 'pointer' }}>
            {title}
          </label>
        ) : (
          <div className="title">{title}</div>
        )}
        {desc && <div className="desc">{desc}</div>}
      </div>
      {children}
    </div>
  );
}

function Segmented<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([v, l]) => (
        // Option names are English in the code; show them in the app language.
        <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>
          {tr(l)}
        </button>
      ))}
    </div>
  );
}

const ACCENT_NAMES: Record<AccentColor, string> = { mono: 'Monochrome', blue: 'Blue', green: 'Green', purple: 'Purple', orange: 'Orange', pink: 'Pink' };

function AccentPicker({ value, onChange }: { value: AccentColor; onChange: (v: AccentColor) => void }) {
  return (
    <div className="accent-picker" role="radiogroup" aria-label={tr("Accent color")}>
      {ACCENT_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={ACCENT_NAMES[c]}
          title={ACCENT_NAMES[c]}
          className={`accent-swatch sw-${c}`}
          onClick={() => onChange(c)}
          onKeyDown={(e) => {
            const i = ACCENT_COLORS.indexOf(value);
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') onChange(ACCENT_COLORS[(i + 1) % ACCENT_COLORS.length]!);
            else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') onChange(ACCENT_COLORS[(i - 1 + ACCENT_COLORS.length) % ACCENT_COLORS.length]!);
            else return;
            e.preventDefault();
            requestAnimationFrame(() => (document.querySelector('.accent-swatch[aria-checked="true"]') as HTMLElement | null)?.focus());
          }}
          tabIndex={value === c ? 0 : -1}
        />
      ))}
    </div>
  );
}

// --------------------------------------------------------------- security --

function SecurityTab({ settings, update, onGenerator }: { settings: VaultSettings; update: (p: Partial<VaultSettings>) => Promise<void>; onGenerator: () => void }) {
  const [changing, setChanging] = useState(false);
  const [hasRecovery, setHasRecovery] = useState<boolean | null>(null);
  const [recoveryMode, setRecoveryMode] = useState<'setup' | 'disable' | null>(null);
  const refreshRecovery = () => {
    void api.auth.hasRecoveryKey().then((r) => r.ok && setHasRecovery(r.value));
  };
  useEffect(() => {
    refreshRecovery();
  }, []);
  const gen = settings.generator;
  const setGen = (patch: Partial<VaultSettings['generator']>) => {
    const next = { ...gen, ...patch };
    // Keep at least one character set.
    if (!next.upper && !next.lower && !next.digits && !next.symbols) return;
    void update({ generator: next });
  };
  return (
    <>
      <Group title={tr("Master password")} icon={<KeyRound size={15} strokeWidth={1.8} aria-hidden />}>
        <Setting title={tr("Change master password")} desc={tr("Re-encrypts the entire vault with a new key and a new random salt.")}>
          <button type="button" className="btn sm" onClick={() => setChanging(true)}>
            <KeyRound size={14} aria-hidden /> {tr("Change…")}
          </button>
        </Setting>
        <Setting
          title={tr("Recovery key")}
          desc={
            hasRecovery
              ? tr("Enabled. You can reset a forgotten master password from the lock screen without erasing your vault.")
              : tr("Create a 32-character recovery key so you can reset a forgotten password without losing data.")
          }
        >
          <div className="row-flex">
            <button type="button" className="btn sm" onClick={() => setRecoveryMode('setup')}>
              <ShieldCheck size={14} aria-hidden /> {hasRecovery ? tr("New key…") : tr("Create…")}
            </button>
            {hasRecovery && (
              <button type="button" className="btn sm" onClick={() => setRecoveryMode('disable')}>
                {tr("Turn off")}
              </button>
            )}
          </div>
        </Setting>
      </Group>

      <QuickUnlockSettings />

      <Group title={tr("Locking")} icon={<Lock size={15} strokeWidth={1.8} aria-hidden />}>
        <Setting title={tr("Auto-lock")} desc={tr("Lock the vault after a period of inactivity.")}>
          <Segmented
            label={tr("Auto-lock timer")}
            value={settings.autoLockMinutes}
            options={[
              [1, '1m'],
              [5, '5m'],
              [10, '10m'],
              [15, '15m'],
              [30, '30m'],
              [0, 'Never']
            ]}
            onChange={(v) => update({ autoLockMinutes: v })}
          />
        </Setting>
        <Setting
          title={isPhone() ? tr("Lock when you leave the app") : tr("Lock when minimized")}
          desc={
            isPhone()
              ? tr("Switching apps, going home or turning the screen off. Choose a grace period, or lock immediately.")
              : tr("Also applies when hidden to the system tray.")
          }
        >
          <Segmented
            label={tr("Lock after leaving the app")}
            value={settings.backgroundLockMinutes}
            options={[
              [0, 'Immediately'],
              [1, '1m'],
              [5, '5m'],
              [15, '15m'],
              [30, '30m'],
              [-1, 'Never']
            ]}
            onChange={(v) => update({ backgroundLockMinutes: v })}
          />
        </Setting>
        {!isPhone() && (
          <>
            <Setting title={tr("Lock when computer locks or sleeps")} htmlFor="s-sys">
              <input id="s-sys" type="checkbox" className="switch" checked={settings.lockOnSystemLock} onChange={(e) => update({ lockOnSystemLock: e.target.checked })} />
            </Setting>
            <Setting title={tr("Keep running in system tray when closed")} desc={tr("Only while unlocked. Use Quit from the tray menu to exit.")} htmlFor="s-tray">
              <input id="s-tray" type="checkbox" className="switch" checked={settings.closeToTray} onChange={(e) => update({ closeToTray: e.target.checked })} />
            </Setting>
          </>
        )}
      </Group>

      <Group title={tr("Password generator")} icon={<Sparkles size={15} strokeWidth={1.8} aria-hidden />}>
        <Setting title={tr("Default length: {0}", [gen.length])} htmlFor="s-gen-len">
          <input
            id="s-gen-len"
            type="range"
            min={MIN_LENGTH}
            max={Math.min(MAX_LENGTH, 64)}
            value={gen.length}
            onChange={(e) => setGen({ length: Number(e.target.value) })}
            style={{ width: 180 }}
            aria-valuetext={`${gen.length} characters`}
          />
        </Setting>
        {(
          [
            ['upper', tr("Uppercase letters (A–Z)")],
            ['lower', tr("Lowercase letters (a–z)")],
            ['digits', tr("Numbers (0–9)")],
            ['symbols', tr("Symbols (!@#…)")],
            ['avoidAmbiguous', tr("Avoid look-alike characters (O/0, l/1)")]
          ] as const
        ).map(([k, label]) => (
          <Setting key={k} title={label} htmlFor={`s-gen-${k}`}>
            <input id={`s-gen-${k}`} type="checkbox" className="switch" checked={gen[k]} onChange={(e) => setGen({ [k]: e.target.checked })} />
          </Setting>
        ))}
        <Setting title={tr("Open the generator")} desc={tr("Generate a password or passphrase and copy it.")}>
          <button type="button" className="btn sm" onClick={onGenerator}>
            <Sparkles size={14} aria-hidden /> {tr("Generator…")}
          </button>
        </Setting>
      </Group>
      {changing && (
        <ChangePasswordDialog
          onClose={() => {
            setChanging(false);
            refreshRecovery();
          }}
        />
      )}
      {recoveryMode && (
        <RecoveryKeyDialog
          mode={recoveryMode}
          hadKey={!!hasRecovery}
          onClose={() => setRecoveryMode(null)}
          onChanged={() => {
            setRecoveryMode(null);
            refreshRecovery();
          }}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------- privacy --

function PrivacyTab({ settings, update }: { settings: VaultSettings; update: (p: Partial<VaultSettings>) => Promise<void> }) {
  return (
    <>
      <Group title={tr("Clipboard")} icon={<ClipboardCheck size={15} strokeWidth={1.8} aria-hidden />}>
        <Setting title={tr("Clear clipboard after")} desc={tr("Copied values are removed from the clipboard automatically.")} htmlFor="s-clip">
          <select
            id="s-clip"
            className="select"
            style={{ width: 140 }}
            value={settings.clipboardClearSeconds}
            onChange={(e) => update({ clipboardClearSeconds: Number(e.target.value) })}
          >
            {[15, 30, 45, 60, 90].map((s) => (
              <option key={s} value={s}>
                {s} {tr("seconds")}
              </option>
            ))}
          </select>
        </Setting>
      </Group>
      <Group title={tr("Visibility")} icon={<Eye size={15} strokeWidth={1.8} aria-hidden />}>
        <Setting title={tr("Hide revealed values after")} desc={tr("Sensitive fields are always hidden by default.")} htmlFor="s-reveal">
          <select
            id="s-reveal"
            className="select"
            style={{ width: 140 }}
            value={settings.revealTimeoutSeconds}
            onChange={(e) => update({ revealTimeoutSeconds: Number(e.target.value) })}
          >
            {[
              [10, '10 seconds'],
              [30, '30 seconds'],
              [60, '1 minute'],
              [0, 'Manually']
            ].map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Setting>
        <Setting
          title={tr("Hide sensitive previews")}
          desc={tr("Also hide partial values (last 4 digits, masked numbers) and blur attachment thumbnails until tapped.")}
          htmlFor="s-hide"
        >
          <input id="s-hide" type="checkbox" className="switch" checked={settings.hidePreviews} onChange={(e) => update({ hidePreviews: e.target.checked })} />
        </Setting>
        <Setting
          title={tr("Screenshot protection")}
          desc={
            isIOS()
              ? tr("Hides the vault in the app switcher. (iPhone does not let apps block screenshots.)")
              : isPhone()
              ? tr("Blocks screenshots, screen recording and the recent-apps preview while the vault is open. The lock screen is always protected.")
              : tr("Hides the window from screenshots and screen sharing (Windows / macOS).")
          }
          htmlFor="s-shot"
        >
          <input id="s-shot" type="checkbox" className="switch" checked={settings.screenshotProtection} onChange={(e) => update({ screenshotProtection: e.target.checked })} />
        </Setting>
      </Group>
    </>
  );
}

function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const toast = useToast();

  useEffect(() => {
    void api.app.getHint().then((r) => r.ok && r.value && setHint(r.value));
  }, []);

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const errs: Record<string, string> = {};
    if (!current) errs.current = 'Enter your current master password.';
    if ([...next].length < 8) errs.next = 'Use at least 8 characters (16+ recommended).';
    else if (estimateStrength(next).score < 2) errs.next = 'This password is too weak for a master password.';
    else if (next === current) errs.next = 'Choose a different password.';
    if (confirm !== next) errs.confirm = 'Passwords do not match.';
    if (hint && next && hint.toLowerCase().includes(next.toLowerCase())) errs.hint = 'The hint must not contain your master password.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await unwrap(api.auth.changePassword(current, next, hint.trim() || null));
      toast(tr("Master password changed. Vault re-encrypted."));
      onClose();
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
      title={tr("Change master password")}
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
                <span className="spinner" aria-hidden /> {tr("Re-encrypting…")}
              </>
            ) : (
              tr("Change password")
            )}
          </button>
        </>
      }
    >
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="cp-cur">{tr("1. Current master password")}</label>
          <PasswordInput id="cp-cur" value={current} onChange={setCurrent} mono={false} invalid={!!errors.current} autoComplete="current-password" />
          {err('current')}
        </div>
        <div className="field">
          <label htmlFor="cp-new">{tr("2. New master password")}</label>
          <PasswordInput id="cp-new" value={next} onChange={setNext} showStrength showFeedback allowGenerate invalid={!!errors.next} autoComplete="new-password" />
          {err('next')}
        </div>
        <div className="field">
          <label htmlFor="cp-confirm">{tr("3. Confirm new password")}</label>
          <PasswordInput id="cp-confirm" value={confirm} onChange={setConfirm} invalid={!!errors.confirm} autoComplete="new-password" />
          {err('confirm')}
        </div>
        <div className="field">
          <label htmlFor="cp-hint">{tr("Hint (optional, stored unencrypted)")}</label>
          <input id="cp-hint" className="input" value={hint} maxLength={200} onChange={(e) => setHint(e.target.value)} autoComplete="off" />
          {err('hint')}
        </div>
        <p className="help-text" style={{ marginTop: 0 }}>
          {tr("Changing your master password turns off quick unlock and clears any previous recovery key until you create a new one.")}
        </p>
        {errors.form && (
          <div className="notice strong" role="alert">
            <CircleAlert size={16} aria-hidden /> {errors.form}
          </div>
        )}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Dialog>
  );
}

function RecoveryKeyDialog({
  mode,
  hadKey,
  onClose,
  onChanged
}: {
  mode: 'setup' | 'disable';
  hadKey: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [password, setPassword] = useState('');
  const [generated, setGenerated] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!password) {
      setError('Enter your current master password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (mode === 'disable') {
        await unwrap(api.auth.disableRecoveryKey(password));
        setPassword('');
        toast(tr("Recovery key turned off."));
        onChanged();
      } else {
        const rk = await unwrap(api.auth.setupRecoveryKey(password));
        setPassword('');
        setGenerated(rk);
        setBusy(false);
      }
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  const copyKey = async () => {
    if (!generated) return;
    try {
      const { seconds } = await unwrap(api.vault.copyText(generated));
      toast(tr("Copied. Clipboard clears in {0}s.", [seconds]));
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  };

  if (generated) {
    return (
      <Dialog
        title={tr("Save your recovery key")}
        onClose={onChanged}
        footer={
          <button type="button" className="btn primary" onClick={onChanged}>
            {tr("Done")}
          </button>
        }
      >
        <p className="help-text" style={{ marginTop: 0, marginBottom: 14 }}>
          {tr("Save this key somewhere safe outside this vault. It is shown only once and lets you reset a forgotten master password without erasing your data.")}
        </p>
        <div className="notice" style={{ alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <code className="mono selectable" style={{ fontSize: 13.5, wordBreak: 'break-all', color: 'var(--fg)' }}>
            {generated}
          </code>
          <button type="button" className="btn sm" onClick={() => void copyKey()}>
            <Copy size={14} aria-hidden /> {tr("Copy")}
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      title={mode === 'disable' ? tr("Turn off recovery key") : hadKey ? tr("Create new recovery key") : tr("Create recovery key")}
      onClose={onClose}
      busy={busy}
      size="narrow"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            {tr("Cancel")}
          </button>
          <button type="button" className={`btn ${mode === 'disable' ? 'danger' : 'primary'}`} onClick={() => void submit()} disabled={busy}>
            {busy && <span className="spinner" aria-hidden />} {mode === 'disable' ? tr("Turn off") : tr("Continue")}
          </button>
        </>
      }
    >
      <form onSubmit={submit}>
        <p className="help-text" style={{ marginTop: 0, marginBottom: 14 }}>
          {mode === 'disable'
            ? tr("Turning off the recovery key removes the ability to reset a forgotten master password from the lock screen.")
            : hadKey
              ? tr("Creating a new recovery key immediately replaces your previous one.")
              : tr("Enter your master password to create a 32-character recovery key.")}
        </p>
        <div className="field">
          <label htmlFor="rk-master">{tr("Master password")}</label>
          <PasswordInput id="rk-master" value={password} onChange={setPassword} mono={false} autoComplete="current-password" invalid={!!error} />
          {error && (
            <span className="error-text" role="alert">
              <CircleAlert size={14} aria-hidden /> {error}
            </span>
          )}
        </div>
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Dialog>
  );
}

// --------------------------------------------------------------- language --

/** App language for this device. Switching reopens the app so every screen uses it. */
function LanguageTab() {
  const [pick, setPick] = useState<LangChoice | null>(null);
  const chosen = savedChoice();
  const label = (c: LangChoice) => LANGUAGES.find((l) => l.id === c)?.name ?? c;
  return (
    <Group title={tr('Language')} icon={<Languages size={15} strokeWidth={1.8} aria-hidden />}>
      <div className="lang-list" role="radiogroup" aria-label={tr('Language')}>
        {LANGUAGES.map((l) => (
          <button key={l.id} type="button" role="radio" aria-checked={chosen === l.id} className="lang-opt" onClick={() => l.id !== chosen && setPick(l.id)}>
            <span className="lang-tag">{l.tag || <Smartphone size={16} aria-hidden />}</span>
            <span className="grow">
              <span className="lang-name">{l.id === 'auto' ? tr(l.name) : l.name}</span>
              <span className="lang-note">{l.id === 'auto' ? `${tr(l.note)} · ${label(deviceLang())}` : l.note}</span>
            </span>
            <span className="lang-radio" aria-hidden />
          </button>
        ))}
      </div>
      <p className="lang-foot">
        {tr('Saved on this device only: your phone can be in Bisaya while your computer stays in English. Your own notes, names and passwords are never changed.')}
        {(currentLang() === 'hil' || currentLang() === 'ilo') && <> {tr('Hiligaynon and Ilocano are new: tell us if a word sounds wrong.')}</>}
      </p>
      {pick && (
        <ConfirmDialog
          title={tr('Switch to {0}?', [label(pick)])}
          message={tr('VaultLocks will reopen in the new language and ask for your PIN or password.')}
          confirmLabel={tr('Switch')}
          onCancel={() => setPick(null)}
          onConfirm={() => {
            saveChoice(pick);
            window.location.reload();
          }}
        />
      )}
    </Group>
  );
}

// ------------------------------------------------------------- appearance --

function AppearanceTab({ settings, update }: { settings: VaultSettings; update: (p: Partial<VaultSettings>) => Promise<void> }) {
  return (
    <Group title={tr("Appearance")} icon={<Paintbrush size={15} strokeWidth={1.8} aria-hidden />}>
      <Setting title={tr("Theme")} desc={tr("System follows your device's light or dark mode.")}>
        <Segmented
          label={tr("Theme")}
          value={settings.theme}
          options={[
            ['system', tr("System")],
            ['light', tr("Light")],
            ['dark', tr("Dark")]
          ]}
          onChange={(v) => update({ theme: v })}
        />
      </Setting>
      <Setting title={tr("Accent color")} desc={tr("Buttons, highlights and selected items.")}>
        <AccentPicker value={settings.accent} onChange={(v) => update({ accent: v })} />
      </Setting>
      <Setting title={tr("Glass effect")} desc={tr("Translucent, blurred surfaces. Turn off for solid surfaces (also faster on older phones).")} htmlFor="s-glass">
        <input id="s-glass" type="checkbox" className="switch" checked={settings.glass} onChange={(e) => update({ glass: e.target.checked })} />
      </Setting>
      <Setting title={tr("Spacing")}>
        <Segmented
          label={tr("Spacing")}
          value={settings.density}
          options={[
            ['comfortable', tr("Comfortable")],
            ['compact', tr("Compact")]
          ]}
          onChange={(v) => update({ density: v })}
        />
      </Setting>
      {!isPhone() && (
      <Setting title={tr("Sidebar")} desc={tr("Auto collapses the sidebar on smaller windows.")}>
        <Segmented
          label={tr("Sidebar")}
          value={settings.sidebar}
          options={[
            ['auto', tr("Auto")],
            ['expanded', tr("Expanded")],
            ['collapsed', tr("Collapsed")]
          ]}
          onChange={(v) => update({ sidebar: v })}
        />
      </Setting>
      )}
      <Setting title={tr("Sort favorites")}>
        <Segmented
          label={tr("Sort favorites")}
          value={settings.favoriteSort}
          options={[
            ['manual', tr("Manual")],
            ['name', tr("Name")],
            ['updated', tr("Recent")]
          ]}
          onChange={(v) => update({ favoriteSort: v })}
        />
      </Setting>
    </Group>
  );
}

// -------------------------------------------------------------- reminders --

function RemindersTab({ snap, update }: { snap: VaultSnapshot; update: (p: Partial<VaultSettings>) => Promise<void> }) {
  const { settings } = snap;
  const [permission, setPermission] = useState<NotificationPermission | null>(null);
  const [exact, setExact] = useState<ExactAlarmStatus | null>(null);
  const toast = useToast();
  useEffect(() => {
    void api.notifications.status().then(setPermission);
    void api.notifications.exactStatus().then(setExact);
  }, []);
  const upcoming = buildReminders(snap.entries, snap.categories, { daysBefore: settings.reminderDaysBefore }).slice(0, 8);
  const tracked = trackedDates(snap.entries, snap.categories).filter((u) => u.days >= 0).length;

  if (permission === 'unsupported') {
    return (
      <Group title={tr("Reminders")} icon={<Bell size={15} strokeWidth={1.8} aria-hidden />}>
        <div className="card-pad muted">
          {tr("Reminder notifications are available in the phone app. On this computer, upcoming dates are shown on the Dashboard under Security status.")}
        </div>
      </Group>
    );
  }

  return (
    <>
      <Group title={tr("Reminders")} icon={<Bell size={15} strokeWidth={1.8} aria-hidden />}>
        <Setting
          title={tr("Expiry, renewal & payment reminders")}
          desc={tr("Subscriptions, cards, IDs, documents, insurance, licenses — and date fields named “due”, “payment”, “renewal” or “expiry” in your own categories.")}
          htmlFor="s-rem"
        >
          <input id="s-rem" type="checkbox" className="switch" checked={settings.reminders} onChange={(e) => update({ reminders: e.target.checked })} />
        </Setting>
        <Setting title={tr("Remind me")} desc={tr("A reminder at 9:00 AM this many days before, and another on the day itself.")}>
          <Segmented
            label={tr("Days before")}
            value={settings.reminderDaysBefore}
            options={[
              [1, '1 day'],
              [3, '3 days'],
              [7, '1 week'],
              [14, '2 weeks'],
              [30, '1 month']
            ]}
            onChange={(v) => update({ reminderDaysBefore: v })}
          />
        </Setting>
        <Setting
          title={tr("Notification permission")}
          desc={
            permission === 'granted'
              ? tr("Allowed. On the lock screen, reminder text stays hidden until you unlock the phone.")
              : permission === 'denied'
                ? tr("Blocked. Allow notifications for VaultLocks in the phone’s Settings → VaultLocks → Notifications.")
                : tr("VaultLocks needs your permission to show reminders.")
          }
        >
          {permission === 'granted' ? (
            <button
              type="button"
              className="btn sm"
              onClick={async () => {
                try {
                  await unwrap(api.notifications.test());
                  toast(tr("A sample reminder will appear in a few seconds."));
                } catch (e) {
                  toast(errorMessage(e), 'error');
                }
              }}
            >
              {tr("Send test")}
            </button>
          ) : (
            <button type="button" className="btn sm primary" onClick={async () => setPermission(await api.notifications.request())}>
              {tr("Allow")}
            </button>
          )}
        </Setting>
        {exact && exact !== 'unsupported' && (
          <Setting
            title={tr("Exact timing")}
            desc={
              exact === 'granted'
                ? tr("On. Reminders ring at the exact minute, even when the phone is saving battery.")
                : tr("Off. Android may ring reminders a few minutes late to save battery. Allow “Alarms & reminders” for VaultLocks to get exact times.")
            }
          >
            {exact === 'denied' && (
              <button
                type="button"
                className="btn sm primary"
                onClick={async () => {
                  const s = await api.notifications.requestExact();
                  setExact(s);
                  if (s === 'granted') {
                    await update({ reminders: settings.reminders }); // refresh: reminders are rescheduled as exact alarms
                    toast(tr("Reminders now ring at the exact time."));
                  }
                }}
              >
                {tr("Allow")}
              </button>
            )}
          </Setting>
        )}
      </Group>
      <Group icon={<CalendarClock size={15} strokeWidth={1.8} aria-hidden />} title={tr("Next reminders ({0} tracked date{1})", [tracked, tracked === 1 ? '' : 's'])}>
        {!settings.reminders ? (
          <div className="card-pad muted">{tr("Reminders are off.")}</div>
        ) : upcoming.length === 0 ? (
          <div className="card-pad muted">{tr("No upcoming dates. Add an expiry or renewal date to an item to get reminders.")}</div>
        ) : (
          upcoming.map((r) => (
            <div key={r.id} className="setting">
              <div className="grow">
                <div className="title">{r.title}</div>
                <div className="desc">
                  {r.at.toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} · {r.body}
                </div>
              </div>
            </div>
          ))
        )}
      </Group>
    </>
  );
}

// ------------------------------------------------------------ vault/backup --

function VaultTab({
  snap,
  update,
  onChanged,
  onNavigate,
  onImport
}: {
  snap: VaultSnapshot;
  update: (p: Partial<VaultSettings>) => Promise<void>;
  onChanged: () => Promise<void>;
  onNavigate: (r: Route) => void;
  onImport: () => void;
}) {
  const [info, setInfo] = useState<DatabaseInfo | null>(null);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState<null | 'restore' | 'verify'>(null);
  const [plaintext, setPlaintext] = useState(false);
  const toast = useToast();
  const { settings, meta } = snap;

  const loadInfo = async () => {
    const r = await api.vault.databaseInfo();
    if (r.ok) setInfo(r.value);
    const st = await api.attachments.storageInfo();
    if (st.ok) setStorage(st.value);
  };
  useEffect(() => {
    void loadInfo();
  }, [snap]);

  const backup = async () => {
    setBusy(true);
    try {
      const r = await unwrap(api.backup.create());
      if (r) {
        toast(r.verified ? tr("Encrypted backup created and verified.") : tr("Backup created."));
        await onChanged();
      }
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const overdue = settings.backupReminderDays > 0 && daysSince(meta.lastBackupAt) > settings.backupReminderDays;

  return (
    <>
      <div className="notice strong" style={{ marginBottom: 24 }}>
        <TriangleAlert size={16} aria-hidden />
        <span>
          {tr("Your vault is stored locally. Losing both your device and your backup may permanently remove access to your stored information.")}
        </span>
      </div>

      <Group title={tr("Backup")} icon={<Archive size={15} strokeWidth={1.8} aria-hidden />}>
        <Setting
          title={tr("Create encrypted backup")}
          desc={
            <>
              {tr("Last backup:")} {meta.lastBackupAt ? formatDateTime(meta.lastBackupAt) : 'never'}
              {meta.lastBackupAt && (meta.lastBackupVerified ? tr(" · verified") : tr(" · not verified"))}
              {overdue && tr(" · reminder due")}
            </>
          }
        >
          <button type="button" className="btn sm primary" onClick={backup} disabled={busy}>
            {busy ? <span className="spinner" aria-hidden /> : <Download size={14} aria-hidden />} {tr("Back up now")}
          </button>
        </Setting>
        {isPhone() ? (
          <Setting title={tr("Where backups go")} desc={tr("Back up now opens the share sheet: save the encrypted file to Files, a USB drive, or send it to your computer.")}>
            <span />
          </Setting>
        ) : (
        <Setting title={tr("Backup location")} desc={<span className="selectable">{settings.backupDirectory ?? tr("Documents folder (default)")}</span>}>
          <button
            type="button"
            className="btn sm"
            onClick={async () => {
              try {
                const dir = await unwrap(api.backup.chooseDirectory());
                if (dir) await onChanged();
              } catch (e) {
                toast(errorMessage(e), 'error');
              }
            }}
          >
            <FolderOpen size={14} aria-hidden /> {tr("Choose…")}
          </button>
        </Setting>
        )}
        <Setting title={tr("Backup reminder")} htmlFor="s-remind">
          <select
            id="s-remind"
            className="select"
            style={{ width: 150 }}
            value={settings.backupReminderDays}
            onChange={(e) => update({ backupReminderDays: Number(e.target.value) })}
          >
            {[
              [7, 'Every week'],
              [14, 'Every 2 weeks'],
              [30, 'Every month'],
              [90, 'Every 3 months'],
              [0, 'Off']
            ].map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Setting>
        <Setting title={tr("Verify a backup")} desc={tr("Check that a backup file is intact and opens with its password. Nothing is changed.")}>
          <button type="button" className="btn sm" onClick={() => setRestoring('verify')}>
            <CircleCheck size={14} aria-hidden /> {tr("Verify…")}
          </button>
        </Setting>
      </Group>

      <Group title={tr("Clean up")} icon={<Trash2 size={15} strokeWidth={1.8} aria-hidden />}>
        <Setting title={tr("Duplicate detection")} desc={tr("Find items that look like copies, compare them side by side, and merge or keep them. Nothing changes without your OK.")}>
          <button type="button" className="btn sm" onClick={() => onNavigate({ view: 'duplicates' })}>
            <CopyCheck size={14} aria-hidden /> {tr("Review…")}
          </button>
        </Setting>
        <Setting title={tr("Recently Deleted")} desc={tr("{0} item(s) · restorable for 30 days", [snap.trash.length])}>
          <button type="button" className="btn sm" onClick={() => onNavigate({ view: 'trash' })}>
            <Trash2 size={14} aria-hidden /> {tr("Open")}
          </button>
        </Setting>
      </Group>

      <Group title={tr("Import")} icon={<Upload size={15} strokeWidth={1.8} aria-hidden />}>
        <Setting title={tr("Import notes from another app")} desc={tr("Paste many notes at once — each becomes its own encrypted item in the right category.")}>
          <button type="button" className="btn sm" onClick={onImport}>
            <Upload size={14} aria-hidden /> {tr("Import notes…")}
          </button>
        </Setting>
      </Group>

      <Group title={tr("Storage")} icon={<HardDrive size={15} strokeWidth={1.8} aria-hidden />}>
        {storage ? (
          <div className="card-pad">
            <dl className="kv" style={{ padding: 0 }}>
              <dt>{tr("Vault data")}</dt>
              <dd>{formatBytes(storage.vaultBytes)}</dd>
              <dt>{tr("Attachments")}</dt>
              <dd>
                {storage.attachmentCount} {tr("file(s) ·")} {formatBytes(storage.attachmentBytes)}
              </dd>
              <dt>{tr("Free on this device")}</dt>
              <dd>{storage.freeBytes === null ? tr("Unknown") : formatBytes(storage.freeBytes)}</dd>
            </dl>
            {storage.freeBytes !== null && (
              <div
                className="storage-bar"
                role="img"
                aria-label={tr("VaultLocks uses {0} of {1} available", [formatBytes(storage.vaultBytes + storage.attachmentBytes), formatBytes(storage.freeBytes + storage.vaultBytes + storage.attachmentBytes)])}
              >
                <span style={{ width: `${Math.max(1, Math.min(100, ((storage.vaultBytes + storage.attachmentBytes) / Math.max(1, storage.freeBytes + storage.vaultBytes + storage.attachmentBytes)) * 100))}%` }} />
              </div>
            )}
            {storage.freeBytes !== null && storage.freeBytes < 200 * 1024 * 1024 && (
              <div className="notice strong" style={{ marginTop: 12 }}>
                <TriangleAlert size={16} aria-hidden /> {tr("Your device is low on storage. Free up space before adding large attachments.")}
              </div>
            )}
            <p className="help-text" style={{ margin: '10px 0 0' }}>
              {tr("Each attachment can be up to 25 MB; an item can have up to 50.")}
            </p>
          </div>
        ) : (
          <div className="card-pad muted">{tr("Loading…")}</div>
        )}
      </Group>

      <Group title={tr("Restore & import")} icon={<FolderOpen size={15} strokeWidth={1.8} aria-hidden />}>
        <Setting title={tr("Restore or import encrypted backup")} desc={tr("Replace this vault with a backup, or merge items from a backup into it.")}>
          <button type="button" className="btn sm" onClick={() => setRestoring('restore')}>
            <Upload size={14} aria-hidden /> {tr("Restore…")}
          </button>
        </Setting>
        <Setting title={tr("Export plaintext (unsafe)")} desc={tr("Writes every password unencrypted to a file. Requires your master password.")}>
          <button type="button" className="btn sm danger" onClick={() => setPlaintext(true)}>
            <TriangleAlert size={14} aria-hidden /> {tr("Export…")}
          </button>
        </Setting>
      </Group>

      <Group title={tr("Database information")} icon={<Database size={15} strokeWidth={1.8} aria-hidden />}>
        {info ? (
          <dl className="kv">
            <dt>{tr("Location")}</dt>
            <dd>{info.path}</dd>
            <dt>{tr("Size")}</dt>
            <dd>{formatBytes(info.sizeBytes)}</dd>
            <dt>{tr("Items")}</dt>
            <dd>{info.itemCount}</dd>
            <dt>{tr("Attachments")}</dt>
            <dd>
              {info.attachmentCount} · {formatBytes(info.attachmentBytes)} {tr("(encrypted, separate files)")}
            </dd>
            <dt>{tr("Encryption")}</dt>
            <dd>{info.cipher}</dd>
            <dt>{tr("Key derivation")}</dt>
            <dd>{info.kdf}</dd>
            <dt>{tr("Format version")}</dt>
            <dd>{info.formatVersion}</dd>
            <dt>{tr("Created")}</dt>
            <dd>{formatDateTime(info.createdAt)}</dd>
            <dt>{tr("Last modified")}</dt>
            <dd>{formatDateTime(info.modifiedAt)}</dd>
          </dl>
        ) : (
          <div className="card-pad muted">{tr("Loading…")}</div>
        )}
        <div className="setting" style={{ borderTop: '1px solid var(--border)' }}>
          <div className="grow desc">{tr("The vault file contains only encrypted data and the parameters needed to decrypt it.")}</div>
          {!isPhone() && (
            <button type="button" className="btn sm" onClick={() => void api.vault.showVaultFolder()}>
              <FolderOpen size={14} aria-hidden /> {tr("Show in folder")}
            </button>
          )}
        </div>
      </Group>

      {restoring && (
        <RestoreDialog
          verifyOnly={restoring === 'verify'}
          onClose={() => setRestoring(null)}
          onRestored={async () => {
            setRestoring(null);
            await onChanged();
          }}
        />
      )}
      {plaintext && <PlaintextExportDialog onClose={() => setPlaintext(false)} />}
    </>
  );
}

function RestoreDialog({ verifyOnly, onClose, onRestored }: { verifyOnly: boolean; onClose: () => void; onRestored: () => Promise<void> }) {
  const [file, setFile] = useState<{ token: string; fileName: string } | null>(null);
  const [pw, setPw] = useState('');
  const [summary, setSummary] = useState<BackupSummary | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const close = () => {
    if (file) void api.backup.discard(file.token);
    onClose();
  };

  const pick = async () => {
    setError(null);
    setSummary(null);
    try {
      const f = await unwrap(api.backup.pickFile());
      if (f) {
        if (file) void api.backup.discard(file.token);
        setFile(f);
      }
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const open = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!file || !pw) return;
    setBusy(true);
    setError(null);
    try {
      setSummary(await unwrap(api.backup.open(file.token, pw)));
      setPw('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const apply = async () => {
    if (!summary) return;
    try {
      await unwrap(api.backup.apply(summary.token, mode));
      toast(mode === 'replace' ? tr("Vault restored from backup.") : tr("Backup items imported."));
      await onRestored();
    } catch (e) {
      setConfirming(false);
      setError(errorMessage(e));
    }
  };

  return (
    <>
      <Dialog
        title={verifyOnly ? tr("Verify backup") : tr("Restore or import backup")}
        onClose={close}
        busy={busy}
        footer={
          <>
            <button type="button" className="btn" onClick={close} disabled={busy}>
              {summary && verifyOnly ? tr("Done") : tr("Cancel")}
            </button>
            {!summary && (
              <button type="button" className="btn primary" disabled={!file || !pw || busy} onClick={() => void open()}>
                {busy && <span className="spinner" aria-hidden />} {tr("Verify backup")}
              </button>
            )}
            {summary && !verifyOnly && (
              <button type="button" className={`btn ${mode === 'replace' ? 'danger' : 'primary'}`} onClick={() => setConfirming(true)}>
                {mode === 'replace' ? tr("Replace vault…") : tr("Import items…")}
              </button>
            )}
          </>
        }
      >
        {!summary ? (
          <form onSubmit={open}>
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
              <label htmlFor="rb-pw">{tr("Backup password")}</label>
              <PasswordInput id="rb-pw" value={pw} onChange={setPw} mono={false} />
              <span className="help-text">{tr("The master password that was in use when the backup was created.")}</span>
            </div>
          </form>
        ) : (
          <>
            <div className="notice" style={{ marginBottom: 16 }}>
              <CircleCheck size={16} aria-hidden />
              <span>
                <strong style={{ color: 'var(--fg)' }}>{tr("Backup verified.")}</strong> {tr("Encryption and integrity checks passed.")}
              </span>
            </div>
            <dl className="kv card" style={{ marginBottom: 16 }}>
              <dt>{tr("File")}</dt>
              <dd>{summary.fileName}</dd>
              <dt>{tr("Items")}</dt>
              <dd>{summary.itemCount}</dd>
              <dt>{tr("Custom categories")}</dt>
              <dd>{summary.categoryCount}</dd>
              <dt>{tr("Vault created")}</dt>
              <dd>{formatDateTime(summary.createdAt)}</dd>
            </dl>
            {!verifyOnly && (
              <div className="field">
                <span className="label">{tr("How should it be restored?")}</span>
                <div className="stack" role="radiogroup" aria-label={tr("Restore mode")} style={{ gap: 8 }}>
                  {(
                    [
                      ['merge', tr("Import (merge)"), 'Add items from the backup that are not already in this vault.'],
                      ['replace', tr("Replace"), "Use the backup's items instead. Current items move to Recently Deleted for 30 days."]
                    ] as const
                  ).map(([m, t, d]) => (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={mode === m}
                      className="row"
                      style={{ border: `1px solid ${mode === m ? 'var(--fg)' : 'var(--border-strong)'}` }}
                      onClick={() => setMode(m)}
                    >
                      <span aria-hidden className="mono">{mode === m ? '◉' : '○'}</span>
                      <span className="row-main">
                        <strong>{t}</strong>
                        <span className="row-sub" style={{ display: 'block', whiteSpace: 'normal' }}>{d}</span>
                      </span>
                    </button>
                  ))}
                </div>
                <span className="help-text">{tr("Your current master password and settings are kept.")}</span>
              </div>
            )}
          </>
        )}
        {error && (
          <div className="error-text" role="alert" style={{ marginTop: 12 }}>
            <CircleAlert size={14} aria-hidden /> {error}
          </div>
        )}
      </Dialog>
      {confirming && summary && (
        <ConfirmDialog
          title={mode === 'replace' ? tr("Replace vault?") : tr("Import items?")}
          danger={mode === 'replace'}
          confirmLabel={mode === 'replace' ? tr("Replace vault") : tr("Import")}
          message={
            mode === 'replace' ? (
              <>
                {tr("Your vault will contain the")} {summary.itemCount} {tr("item(s) from the backup. Items currently in your vault are moved to Recently Deleted, where you can restore them for 30 days.")}
              </>
            ) : (
              <>{tr("Items from the backup that are not already in your vault will be added.")}</>
            )
          }
          onCancel={() => setConfirming(false)}
          onConfirm={apply}
        />
      )}
    </>
  );
}

function PlaintextExportDialog({ onClose }: { onClose: () => void }) {
  const [pw, setPw] = useState('');
  const [phrase, setPhrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const toast = useToast();

  const submit = async () => {
    setBusy(true);
    setErrors({});
    try {
      const path = await unwrap(api.backup.exportPlaintext(pw, phrase));
      if (path) {
        toast(tr("Plaintext export written. Delete it securely when done."));
        onClose();
      }
    } catch (e) {
      const f = e instanceof ApiError ? e.field : null;
      setErrors({ [f ?? 'form']: errorMessage(e) });
    } finally {
      setBusy(false);
      setPw('');
    }
  };

  return (
    <Dialog
      title={tr("Export plaintext — security warning")}
      onClose={onClose}
      busy={busy}
      role="alertdialog"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy} data-autofocus>
            {tr("Cancel")}
          </button>
          <button type="button" className="btn danger" disabled={!pw || phrase !== PLAINTEXT_CONFIRM_PHRASE || busy} onClick={submit}>
            {busy && <span className="spinner" aria-hidden />} {tr("Export unencrypted file")}
          </button>
        </>
      }
    >
      <div className="notice strong" style={{ marginBottom: 16 }}>
        <TriangleAlert size={16} aria-hidden />
        <span>
          {tr("This creates a file containing")} <strong>{tr("all of your passwords, PINs and notes in readable plain text")}</strong>{tr(". Anyone or any program that can read the file can read your secrets. Prefer the encrypted backup unless you are migrating to another password manager.")}
        </span>
      </div>
      <div className="field">
        <label htmlFor="pt-pw">{tr("Re-enter master password")}</label>
        <PasswordInput id="pt-pw" value={pw} onChange={setPw} mono={false} invalid={!!errors.password} autoComplete="current-password" />
        {errors.password && (
          <span className="error-text" role="alert">
            <CircleAlert size={14} aria-hidden /> {errors.password}
          </span>
        )}
      </div>
      <div className="field">
        <label htmlFor="pt-phrase">
          {tr("Type")} <span className="mono" style={{ color: 'var(--fg)' }}>{PLAINTEXT_CONFIRM_PHRASE}</span> {tr("to confirm")}
        </label>
        <input id="pt-phrase" className="input mono" value={phrase} onChange={(e) => setPhrase(e.target.value)} autoComplete="off" spellCheck={false} />
      </div>
      {errors.form && (
        <div className="error-text" role="alert">
          <CircleAlert size={14} aria-hidden /> {errors.form}
        </div>
      )}
    </Dialog>
  );
}

// ------------------------------------------------------------- categories --

function CategoriesTab({ snap, onChanged }: { snap: VaultSnapshot; onChanged: () => Promise<void> }) {
  const [editing, setEditing] = useState<CategoryDef | 'new' | null>(null);
  const [deleting, setDeleting] = useState<CategoryDef | null>(null);
  const toast = useToast();
  const custom = snap.categories.filter((c) => !c.builtin);
  const builtin = snap.categories.filter((c) => c.builtin);
  const count = (id: string) => snap.entries.filter((e) => e.categoryId === id).length;

  return (
    <>
      <section className="setting-group">
        <div className="row-flex" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <span className="label">{tr("Custom categories")}</span>
          <button type="button" className="btn sm" onClick={() => setEditing('new')}>
            <Plus size={14} aria-hidden /> {tr("New category")}
          </button>
        </div>
        <div className="card">
          {custom.length === 0 && <div className="card-pad muted">{tr("No custom categories yet. Create one with your own fields.")}</div>}
          {custom.map((c) => (
            <div key={c.id} className="setting">
              <span className="row-icon">
                <CategoryIcon icon={c.icon} />
              </span>
              <div className="grow">
                <div className="title">{c.name}</div>
                <div className="desc">
                  {c.fields.length} {tr("field(s) ·")} {count(c.id)} {tr("item(s)")}
                </div>
              </div>
              <button type="button" className="icon-btn" onClick={() => setEditing(c)} aria-label={tr("Edit {0}", [c.name])} title={tr("Edit")}>
                <Pencil size={15} />
              </button>
              <button type="button" className="icon-btn" onClick={() => setDeleting(c)} aria-label={tr("Delete {0}", [c.name])} title={tr("Delete")}>
                <Trash size={15} />
              </button>
            </div>
          ))}
        </div>
      </section>
      <Group title={tr("Built-in categories")} icon={<Layers size={15} strokeWidth={1.8} aria-hidden />}>
        {builtin.map((c) => (
          <div key={c.id} className="setting">
            <span className="row-icon">
              <CategoryIcon icon={c.icon} />
            </span>
            <div className="grow">
              <div className="title">{c.name}</div>
              <div className="desc">{c.fields.map((f) => f.label).join(' · ')}</div>
            </div>
            <span className="dim small">{count(c.id)}</span>
          </div>
        ))}
      </Group>
      {editing && (
        <CategoryEditor
          category={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await onChanged();
            toast(tr("Category saved."));
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={tr("Delete category?")}
          danger
          confirmLabel={tr("Delete category")}
          message={
            <>
              {tr("Delete the category")} <strong style={{ color: 'var(--fg)' }}>{deleting.name}</strong>{tr("? Categories that still contain items cannot be deleted.")}
            </>
          }
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            try {
              await unwrap(api.vault.deleteCategory(deleting.id));
              setDeleting(null);
              await onChanged();
              toast(tr("Category deleted."));
            } catch (e) {
              setDeleting(null);
              toast(errorMessage(e), 'error');
            }
          }}
        />
      )}
    </>
  );
}

const FIELD_TYPE_LABELS: [FieldType, string][] = [
  ['text', tr("Text")],
  ['username', tr("Username")],
  ['email', tr("Email")],
  ['password', tr("Password (secret)")],
  ['pin', tr("PIN (secret)")],
  ['secret', tr("Hidden text (secret)")],
  ['url', tr("Website")],
  ['phone', tr("Phone")],
  ['date', tr("Date")],
  ['textarea', tr("Notes")],
  ['secretTextarea', tr("Secure note (secret)")]
];

function CategoryEditor({ category, onClose, onSaved }: { category: CategoryDef | null; onClose: () => void; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(category?.name ?? '');
  const [icon, setIcon] = useState<IconName>(category?.icon ?? 'folder');
  const [fields, setFields] = useState<FieldDef[]>(
    category?.fields ?? [
      { key: '', label: tr("Username"), type: 'username' },
      { key: '', label: tr("Password"), type: 'password' },
      { key: '', label: tr("Notes"), type: 'textarea' }
    ]
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!name.trim()) return setError(tr("Give the category a name."));
    if (fields.length === 0 || fields.some((f) => !f.label.trim())) return setError(tr("Every field needs a label."));
    setBusy(true);
    setError(null);
    try {
      await unwrap(api.vault.saveCategory({ id: category?.id, name, icon, fields }));
      await onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={category ? tr("Edit category") : tr("New category")}
      onClose={onClose}
      busy={busy}
      size="wide"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            {tr("Cancel")}
          </button>
          <button type="button" className="btn primary" onClick={() => void save()} disabled={busy}>
            {busy && <span className="spinner" aria-hidden />} {tr("Save category")}
          </button>
        </>
      }
    >
      <form onSubmit={save}>
        <div className="field">
          <label htmlFor="cat-name">{tr("Name")}</label>
          <input id="cat-name" className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </div>
        <div className="field">
          <span className="label">{tr("Icon")}</span>
          <div className="row-flex" role="radiogroup" aria-label={tr("Icon")} style={{ flexWrap: 'wrap', gap: 6 }}>
            {(Object.keys(CATEGORY_ICONS) as IconName[]).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={icon === k}
                aria-label={k}
                title={k}
                className="icon-btn"
                style={icon === k ? { background: 'var(--fg)', color: 'var(--bg)' } : { border: '1px solid var(--border)' }}
                onClick={() => setIcon(k)}
              >
                <CategoryIcon icon={k} />
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="label">{tr("Fields")}</span>
          {fields.map((f, i) => (
            <div key={i} className="field-editor-row">
              <input
                className="input"
                aria-label={tr("Field {0} label", [i + 1])}
                value={f.label}
                maxLength={60}
                onChange={(e) => setFields((fs) => fs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                placeholder={tr("Field label")}
              />
              <select
                className="select"
                aria-label={tr("Field {0} type", [i + 1])}
                value={f.type}
                onChange={(e) => setFields((fs) => fs.map((x, j) => (j === i ? { ...x, type: e.target.value as FieldType } : x)))}
              >
                {/* Old photo fields keep their type; new photos are added as attachments. */}
                {(f.type === 'secretImage' ? [...FIELD_TYPE_LABELS, ['secretImage', tr("Photo (old — use attachments)")] as [FieldType, string]] : FIELD_TYPE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="icon-btn"
                aria-label={tr("Remove field {0}", [f.label || i + 1])}
                title={tr("Remove field")}
                onClick={() => setFields((fs) => fs.filter((_, j) => j !== i))}
              >
                <X size={15} />
              </button>
            </div>
          ))}
          <div>
            <button
              type="button"
              className="btn sm"
              disabled={fields.length >= 30}
              onClick={() => setFields((fs) => [...fs, { key: '', label: '', type: 'text' }])}
            >
              <Plus size={14} aria-hidden /> {tr("Add field")}
            </button>
          </div>
          {category && <span className="help-text">{tr("Removing a field permanently deletes its values from items in this category.")}</span>}
        </div>
        {error && (
          <div className="error-text" role="alert">
            <CircleAlert size={14} aria-hidden /> {error}
          </div>
        )}
      </form>
    </Dialog>
  );
}

// ------------------------------------------------------------------ about --

function AboutTab({ version }: { version: string }) {
  return (
    <>
      <Group title={tr("Application")} icon={<Info size={15} strokeWidth={1.8} aria-hidden />}>
        <dl className="kv">
          <dt>{tr("Application")}</dt>
          <dd>{tr("VaultLocks")}</dd>
          <dt>{tr("Version")}</dt>
          <dd>{version}</dd>
          <dt>{tr("Network access")}</dt>
          <dd>{tr("None — all network requests are blocked. No accounts, sync, analytics or telemetry.")}</dd>
        </dl>
      </Group>
      <Group title={tr("Security")} icon={<Shield size={15} strokeWidth={1.8} aria-hidden />}>
        <dl className="kv">
          <dt>{tr("Encryption")}</dt>
          <dd>{tr("AES-256-GCM authenticated encryption with a fresh random 96-bit nonce on every save. Every attachment is encrypted separately with your vault key.")}</dd>
          <dt>{tr("Key derivation")}</dt>
          <dd>{tr("Argon2id (RFC 9106) — 64 MiB memory, 3 passes, 4 lanes, 256-bit random salt.")}</dd>
          <dt>{tr("Integrity")}</dt>
          <dd>{tr("All file metadata is authenticated; any modification is detected and rejected.")}</dd>
          <dt>{tr("Master password")}</dt>
          <dd>{tr("Never stored, logged or displayed. There is no recovery or bypass.")}</dd>
          {!isPhone() && (
            <>
              <dt>{tr("Keyboard shortcuts")}</dt>
              <dd>
                {tr("Ctrl+F or Ctrl+K search · Ctrl+N new item · Ctrl+C copy password · Ctrl+B copy username · Ctrl+L lock · Ctrl+G generator · Ctrl+, settings · Esc close · right-click an item for more")}
              </dd>
            </>
          )}
          {isPhone() && (
            <>
              <dt>{tr("Phone protections")}</dt>
              <dd>
                {tr("Vault and attachments live in app-private storage, excluded from cloud backup. Quick unlock keys are kept in the hardware-backed Android Keystore or iPhone Keychain. Screenshots are blocked on Android (configurable); on iPhone the app is hidden in the app switcher. Copied secrets are marked sensitive and cleared automatically.")}
              </dd>
              <dt>{tr("Gestures")}</dt>
              <dd>{tr("Swipe an item right to copy its password, left for Favorite and Delete. Long-press an item for all actions.")}</dd>
            </>
          )}
        </dl>
      </Group>
      <Group title={tr("Open-source licenses")} icon={<Scale size={15} strokeWidth={1.8} aria-hidden />}>
        <dl className="kv">
          <dt>{tr("Electron / Chromium")}</dt>
          <dd>{tr("MIT / BSD-style (see LICENSES.chromium.html in the install folder)")}</dd>
          <dt>{tr("React")}</dt>
          <dd>{tr("MIT")}</dd>
          <dt>{tr("hash-wasm (Argon2id)")}</dt>
          <dd>{tr("MIT")}</dd>
          <dt>{tr("Capacitor (Android / iPhone)")}</dt>
          <dd>{tr("MIT")}</dd>
          <dt>{tr("Lucide icons")}</dt>
          <dd>{tr("ISC")}</dd>
          <dt>{tr("EFF Large Wordlist")}</dt>
          <dd>{tr("CC BY 3.0 US — Electronic Frontier Foundation")}</dd>
        </dl>
      </Group>
    </>
  );
}
