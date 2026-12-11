import { Check, ChevronRight, Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { MoneyAccount } from '../../shared/money';
import type { EntryView } from '../../shared/types';
import { PROVIDER_TYPES, WALLET_PROVIDERS, accountLook, type ProviderType, type WalletProvider } from '../../shared/walletProviders';
import { brandOf, expensesAccountFor, WALLET_LOOK_CATEGORIES } from '../lib/cardSpec';
import { CardLogo, NetworkMark } from './WalletCard';

import { tr } from '../../shared/i18n';

const matches = (p: WalletProvider, q: string) =>
  [p.name, p.shortName, p.id, ...(p.aliases ?? [])].some((n) => n.toLowerCase().includes(q));

const SHORT_TYPE: Record<ProviderType, string> = {
  'e-wallet': 'E-wallets',
  'traditional-bank': 'Banks',
  'digital-bank': 'Digital banks',
  other: 'Others'
};

const KIND_NAME: Record<MoneyAccount['kind'], string> = { cash: 'Cash', ewallet: 'E-wallet', bank: 'Bank', credit: 'Credit card', other: 'Other' };

/** The provider's official app icon, iPhone style; its first letter while there is no file. */
export function ProviderIcon({ p, size = 56 }: { p: WalletProvider; size?: number }) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      className="pv-icon"
      data-pad={p.pad && !failed ? '' : undefined}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.225), background: failed ? p.gradient.colors[0] : undefined }}
      aria-hidden
    >
      {failed ? (
        <span className="pv-letter" style={{ color: p.textColor ?? '#fff', fontSize: Math.round(size * 0.42) }}>
          {p.shortName.trim()[0]?.toUpperCase()}
        </span>
      ) : (
        <img src={p.logo} alt="" draggable={false} onError={() => setFailed(true)} />
      )}
    </span>
  );
}

interface LinkedItem {
  id: string;
  title: string;
  sub: string;
  network?: string;
}

/** Vault bank / card / e-wallet items that belong to each account (same matching as the vault's "Linked" tag). */
function linkedItems(accounts: readonly MoneyAccount[], entries: readonly EntryView[]): Map<string, LinkedItem[]> {
  const out = new Map<string, LinkedItem[]>();
  if (!accounts.length) return out;
  for (const e of entries) {
    if (!WALLET_LOOK_CATEGORIES.has(e.categoryId)) continue;
    const a = expensesAccountFor(e, accounts);
    if (!a) continue;
    const num = e.secrets.cardNumber ?? e.secrets.accountNumber;
    const mobile = e.fields.mobileNumber?.replace(/\D/g, '');
    const parts = [e.fields.cardType, num?.preview ?? (mobile ? `•••• ${mobile.slice(-4)}` : undefined), e.fields.expiry ? tr("exp {0}", [e.fields.expiry]) : undefined];
    const list = out.get(a.id) ?? [];
    list.push({ id: e.id, title: e.title || brandOf(e) || '', sub: parts.filter(Boolean).join(' · '), network: e.secrets.cardNumber?.network });
    out.set(a.id, list);
  }
  return out;
}

/**
 * Pick the bank or e-wallet for a wallet: a directory of Philippine banks and e-wallets with
 * their official app icons, searchable and grouped by type. Above it, the accounts you already
 * have with the cards saved for them. "Custom" keeps a wallet of your own.
 *
 * A directory only: nothing here signs in to a bank or asks for PINs or OTPs.
 */
export function WalletProviderPicker({
  value,
  onPick,
  accounts = [],
  balances,
  entries = [],
  money,
  onOpenAccount
}: {
  value?: string;
  onPick: (p: WalletProvider | null, customName?: string) => void;
  /** Accounts you already have: shown on top with their cards. */
  accounts?: readonly MoneyAccount[];
  balances?: Map<string, number>;
  /** Vault items, to list the cards saved for each account. */
  entries?: readonly EntryView[];
  /** Amount text (respects "hide amounts"). */
  money?: (minor: number) => string;
  /** Tap on one of your accounts. */
  onOpenAccount?: (a: MoneyAccount) => void;
}) {
  const [q, setQ] = useState('');
  const [type, setType] = useState<ProviderType | 'all'>('all');
  const query = q.trim().toLowerCase();
  const shown = WALLET_PROVIDERS.filter((p) => (query ? matches(p, query) : type === 'all' || p.type === type));
  const linked = useMemo(() => linkedItems(accounts, entries), [accounts, entries]);
  const mine = accounts.filter((a) => !query || a.name.toLowerCase().includes(query));

  return (
    <div className="provider-picker">
      <div className="wallet-search pv-search">
        <Search size={15} aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr("Search {0} banks & e-wallets", [String(WALLET_PROVIDERS.length)])}
          aria-label={tr("Search banks and e-wallets")}
          autoComplete="off"
          data-autofocus
        />
        {q && (
          <button type="button" className="icon-btn" onClick={() => setQ('')} aria-label={tr("Clear search")}>
            <X size={14} />
          </button>
        )}
      </div>

      {!query && (
        <div className="vx-chips pv-chips" role="group" aria-label={tr("Show")}>
          {(['all', ...PROVIDER_TYPES.map(([t]) => t)] as (ProviderType | 'all')[]).map((t) => (
            <button key={t} type="button" className="vx-chip" aria-pressed={type === t} onClick={() => setType(t)}>
              {t === 'all' ? tr("All") : tr(SHORT_TYPE[t])}
            </button>
          ))}
        </div>
      )}

      {mine.length > 0 && (query || type === 'all') && (
        <section className="provider-group" aria-label={tr("Your accounts")}>
          <div className="pv-head">
            <span>{tr("Your accounts")}</span>
            <span>{mine.length}</span>
          </div>
          <ul className="pv-mine">
            {mine.map((a) => {
              const look = accountLook(a);
              const cards = linked.get(a.id) ?? [];
              const bal = balances?.get(a.id) ?? 0;
              return (
                <li key={a.id}>
                  <button type="button" className="pv-acc" onClick={() => onOpenAccount?.(a)} disabled={!onOpenAccount}>
                    <span className="pv-acc-logo" style={{ background: look.background }}>
                      <CardLogo look={look} letter={(a.name.trim()[0] ?? '?').toUpperCase()} />
                    </span>
                    <span className="pv-acc-main">
                      <b>{a.name}</b>
                      <span>
                        {tr(KIND_NAME[a.kind])}
                        {cards.length ? ` · ${cards.length === 1 ? tr("1 card") : tr("{0} cards", [String(cards.length)])}` : ''}
                      </span>
                    </span>
                    {money && <span className="pv-acc-bal">{money(a.kind === 'credit' ? Math.abs(bal) : bal)}</span>}
                    {onOpenAccount && <ChevronRight size={16} className="pv-chev" aria-hidden />}
                  </button>
                  {cards.length > 0 && (
                    <ul className="pv-cards">
                      {cards.map((c) => (
                        <li key={c.id}>
                          <span className="pv-mini" style={{ background: look.background }} aria-hidden />
                          <span className="pv-acc-main">
                            <b>{c.title}</b>
                            {c.sub && <span>{c.sub}</span>}
                          </span>
                          {c.network && c.network !== 'none' && <NetworkMark network={c.network} />}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {query
        ? shown.length > 0 && (
            <section className="provider-group" aria-label={tr("Banks and e-wallets")}>
              <div className="pv-head">
                <span>{tr("Banks and e-wallets")}</span>
                <span>{shown.length}</span>
              </div>
              <ul className="pv-rows" role="radiogroup" aria-label={tr("Banks and e-wallets")}>
                {shown.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="pv-row" role="radio" aria-checked={value === p.id} onClick={() => onPick(p)}>
                      <ProviderIcon p={p} size={40} />
                      <span className="pv-acc-main">
                        <b>{p.name}</b>
                        <span>{tr(PROVIDER_TYPES.find(([t]) => t === p.type)?.[1] ?? '')}</span>
                      </span>
                      {value === p.id ? <Check size={18} aria-hidden /> : <ChevronRight size={16} className="pv-chev" aria-hidden />}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
        : PROVIDER_TYPES.map(([t, label]) => {
            const group = shown.filter((p) => p.type === t);
            if (!group.length) return null;
            return (
              <section key={t} className="provider-group" aria-label={tr(label)}>
                <div className="pv-head">
                  <span>{tr(label)}</span>
                  <span>{group.length}</span>
                </div>
                <div className="pv-grid" role="radiogroup" aria-label={tr(label)}>
                  {group.map((p) => (
                    <button key={p.id} type="button" className="pv-app" role="radio" aria-checked={value === p.id} onClick={() => onPick(p)} title={p.name}>
                      <span className="pv-app-icon">
                        <ProviderIcon p={p} />
                        {value === p.id && (
                          <span className="pv-check" aria-hidden>
                            <Check size={12} strokeWidth={3} />
                          </span>
                        )}
                      </span>
                      <span className="pv-app-name">{p.shortName}</span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}

      <section className="provider-group" aria-label={tr("Not listed?")}>
        <div className="pv-head">
          <span>{tr("Not listed?")}</span>
        </div>
        <button type="button" className="pv-custom" aria-pressed={!value} onClick={() => onPick(null, q.trim())}>
          <span className="pv-plus">
            <Plus size={20} aria-hidden />
          </span>
          <span className="pv-acc-main">
            <b>{query ? tr("Add “{0}” as a custom provider", [q.trim()]) : tr("Add a custom provider")}</b>
            <span>{tr("Your own name, colour and photo")}</span>
          </span>
        </button>
      </section>

      <p className="pv-note">{tr("A directory of logos only. VaultLocks never signs in to your bank and never asks for PINs, OTPs or passwords.")}</p>
    </div>
  );
}
