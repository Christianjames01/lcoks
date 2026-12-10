import { Plus, Search, X } from 'lucide-react';
import { useState } from 'react';
import { PROVIDER_TYPES, WALLET_PROVIDERS, providerKind, type WalletProvider } from '../../shared/walletProviders';
import { WalletCard } from './WalletCard';

import { tr } from '../../shared/i18n';

const matches = (p: WalletProvider, q: string) =>
  [p.name, p.shortName, p.id, ...(p.aliases ?? [])].some((n) => n.toLowerCase().includes(q));

/**
 * Pick the bank or e-wallet for a wallet: searchable, grouped by type, each shown as a
 * small card in its own colours. "Custom / Other" keeps a wallet of your own.
 */
export function WalletProviderPicker({ value, currency, onPick }: { value?: string; currency: string; onPick: (p: WalletProvider | null, customName?: string) => void }) {
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const shown = WALLET_PROVIDERS.filter((p) => !query || matches(p, query));

  return (
    <div className="provider-picker">
      <div className="wallet-search">
        <Search size={15} aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Search GCash, BDO, MariBank…")} aria-label={tr("Search banks and e-wallets")} autoComplete="off" data-autofocus />
        {q && (
          <button type="button" className="icon-btn" onClick={() => setQ('')} aria-label={tr("Clear search")}>
            <X size={14} />
          </button>
        )}
      </div>

      {PROVIDER_TYPES.map(([type, label]) => {
        const group = shown.filter((p) => p.type === type);
        if (!group.length) return null;
        return (
          <section key={type} className="provider-group" aria-label={tr(label)}>
            <div className="wg-head">
              <span>{tr(label)}</span>
            </div>
            <div className="provider-grid" role="radiogroup" aria-label={tr(label)}>
              {group.map((p) => (
                <WalletCard
                  key={p.id}
                  account={{ id: `provider-${p.id}`, name: p.shortName, kind: providerKind(p), providerId: p.id }}
                  balance={0}
                  currency={currency}
                  checked={value === p.id}
                  label={p.name}
                  onOpen={() => onPick(p)}
                />
              ))}
            </div>
          </section>
        );
      })}

      <section className="provider-group" aria-label={tr("Custom / Other")}>
        <div className="wg-head">
          <span>{tr("Custom / Other")}</span>
        </div>
        <div className="provider-grid">
          <button type="button" className="wcard-add" aria-pressed={!value} onClick={() => onPick(null, q.trim())}>
            <Plus size={18} aria-hidden />
            <span>{query ? tr("Use “{0}”", [q.trim()]) : tr("Custom wallet")}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
