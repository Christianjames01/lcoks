import { CircleAlert, Delete, Fingerprint } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { QuickUnlockStatus } from '../../shared/api';
import { api } from '../lib/api';

import { tr } from '../../shared/i18n';
/**
 * Fingerprint / PIN unlock shown on the lock screen when enabled (Android).
 *
 * The app locks itself (and reloads this screen) while it is in the background,
 * where Android refuses to show the fingerprint prompt. So the prompt is only
 * opened once the screen is actually visible, and the PIN box never waits on it.
 */
export function QuickUnlockPanel({
  status,
  onUnlocked,
  onUsePassword,
  onStatusChanged
}: {
  status: QuickUnlockStatus;
  onUnlocked: () => void;
  onUsePassword: () => void;
  onStatusChanged: () => void;
}) {
  const [pin, setPin] = useState('');
  const [bioBusy, setBioBusy] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prompted = useRef(false);
  const bioPending = useRef(false);

  const fingerprint = useCallback(async (mode: 'biometric' | 'credential' = 'biometric') => {
    if (bioPending.current) return;
    bioPending.current = true;
    setBioBusy(true);
    setError(null);
    const r = await api.quick.unlockBiometric(mode);
    bioPending.current = false;
    setBioBusy(false);
    if (r.ok) return onUnlocked();
    if (r.code === 'NOT_VISIBLE') {
      prompted.current = false; // try again when the app comes back to the front
      return;
    }
    if (r.code !== 'CANCELED') setError(r.message);
    if (r.code === 'INVALIDATED' || r.code === 'QUICK_STALE') onStatusChanged();
  }, [onUnlocked, onStatusChanged]);

  // Open the fingerprint prompt once, as soon as the lock screen is visible.
  useEffect(() => {
    const maybePrompt = () => {
      if (document.visibilityState !== 'visible') return;
      if (status.biometric && !prompted.current) {
        prompted.current = true;
        // Small delay lets Android finish bringing the app to the foreground.
        setTimeout(() => void fingerprint(), 300);
      }
    };
    maybePrompt();
    document.addEventListener('visibilitychange', maybePrompt);
    return () => document.removeEventListener('visibilitychange', maybePrompt);
  }, [status.biometric, status.pin, fingerprint]);

  const submitPin = async (value: string) => {
    setPinBusy(true);
    setError(null);
    const r = await api.quick.unlockPin(value);
    if (r.ok) return onUnlocked();
    setPinBusy(false);
    setPin('');
    setError(r.message);
    if (r.code !== 'WRONG_PIN') onStatusChanged();
  };

  // PIN: typed with the on-screen keypad, or a hardware keyboard.
  const press = (d: string) => {
    if (pinBusy || pin.length >= 4) return;
    setError(null);
    const v = pin + d;
    setPin(v);
    if (v.length === 4) void submitPin(v);
  };
  useEffect(() => {
    if (!status.pin) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest('input, textarea')) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') setPin((p) => p.slice(0, -1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const KEYS: [string, string][] = [
    ['1', ''], ['2', 'ABC'], ['3', 'DEF'],
    ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'],
    ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ']
  ];

  return (
    <div className="ios-quick">
      {status.pin && (
        <div className="ios-pin" role="group" aria-label={tr("Enter your PIN")}>
          <div className="ios-pin-label">{tr("Enter PIN")}</div>
          <div key={error ?? 'ok'} className={`ios-pin-dots ${error ? 'err' : ''}`} aria-live="polite" aria-label={tr("{0} of 4 digits", [pin.length])}>
            {[0, 1, 2, 3].map((i) => (
              <i key={i} className={i < pin.length ? 'on' : ''} />
            ))}
          </div>
          <div className="ios-keypad">
            {KEYS.map(([d, l]) => (
              <button key={d} type="button" className="ios-key" onClick={() => press(d)} disabled={pinBusy} aria-label={d}>
                <b>{d}</b>
                <span>{l || '\u00a0'}</span>
              </button>
            ))}
            {status.biometric ? (
              <button type="button" className="ios-key ghost" onClick={() => void fingerprint('biometric')} disabled={bioBusy} aria-label={tr("Use fingerprint")}>
                <Fingerprint size={28} aria-hidden />
              </button>
            ) : (
              <span />
            )}
            <button type="button" className="ios-key" onClick={() => press('0')} disabled={pinBusy} aria-label="0">
              <b>0</b>
            </button>
            <button type="button" className="ios-key ghost" onClick={() => setPin((p) => p.slice(0, -1))} disabled={pinBusy || !pin} aria-label={tr("Delete")}>
              <Delete size={26} aria-hidden />
            </button>
          </div>
        </div>
      )}
      {pinBusy && (
        <div className="row-flex muted small" style={{ justifyContent: 'center' }}>
          <span className="spinner" aria-hidden /> {tr("Unlocking…")}
        </div>
      )}
      {error && (
        <div id="quick-err" className="ios-err center" role="alert">
          <CircleAlert size={15} aria-hidden /> <span>{error}</span>
        </div>
      )}
      {status.biometric && !status.pin && (
        <button type="button" className="ios-btn" onClick={() => void fingerprint('biometric')} disabled={bioBusy}>
          <Fingerprint size={21} aria-hidden /> {bioBusy ? tr("Waiting…") : tr("Unlock with Fingerprint")}
        </button>
      )}
      {status.biometric && status.deviceCredential && (
        <button type="button" className="ios-btn plain" onClick={() => void fingerprint('credential')} disabled={bioBusy}>
          {tr("Use Device Passcode")}
        </button>
      )}
      <button type="button" className="ios-btn plain" onClick={onUsePassword}>
        {tr("Use Master Password")}
      </button>
    </div>
  );
}
