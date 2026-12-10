import { Archive, CalendarClock, ChevronRight, CopyCheck, History, Lock, Plus, Repeat, Search, Settings as SettingsIcon, ShieldAlert, ShieldCheck, Trash2, TriangleAlert, Upload, Wallet } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { subtitleFor } from '../../shared/categories';
import { upcomingDates } from '../../shared/expiry';
import { balances, dayKey, formatMoney, monthOf, totals } from '../../shared/money';
import { accountMoves } from '../../shared/plans';
import { securityReport } from '../../shared/security';
import type { EntryView, VaultSnapshot } from '../../shared/types';
import { QuickActionCard, RecentItemCard, StorageUsageCard } from '../components/DashboardCards';
import { WalletCard } from '../components/WalletCard';
import { ScoreRing } from './SecurityView';
import { isCardCategory } from '../lib/cardSpec';
import { EmptyState } from '../components/EmptyState';
import { CategoryIcon } from '../components/Icon';
import { api } from '../lib/api';
import { daysSince, greeting, relativeTime } from '../lib/format';
import { useRecentlyUsed } from '../lib/recent';
import type { Route } from './VaultApp';

import { tr } from '../../shared/i18n';
interface Props {
  snap: VaultSnapshot;
  mobile: boolean;
  onOpen: (id: string, row?: Element | null) => void;
  onNavigate: (r: Route) => void;
  onNew: (categoryId?: string) => void;
  onSearch: () => void;
  onImport: () => void;
  onLock: () => void;
}

const QUICK_ADD: [string, string][] = [
  ['personal', tr("Password")],
  ['banking', tr("Bank account")],
  ['cards', tr("Card")],
  ['wallets', tr("E-wallet")],
  ['ids', tr("ID")],
  ['documents', tr("Document")],
  ['notes', tr("Secure note")]
];

/** How many category cards the overview shows before "View all". */
const CATEGORY_CARDS = 8;


/** iPhone system colours for the category tiles, by category icon. */
const TILE_COLORS: Record<string, string> = {
  bank: '#0a84ff', card: '#30d158', wallet: '#ff9f0a', mail: '#5e5ce6', globe: '#bf5af2', key: '#8e8e93',
  gamepad: '#ff375f', id: '#64d2ff', health: '#ff453a', calendar: '#ff9f0a', gift: '#ff2d55', ticket: '#e5b300',
  wifi: '#0a84ff', user: '#30b0c7', folder: '#ac8e68', note: '#e5b300'
};
const tileColor = (icon: string | undefined) => (icon && TILE_COLORS[icon]) || '#636366';

/** Same switch as the eye on the Expenses page: hide amounts everywhere. */
function amountsHidden(): boolean {
  try {
    return localStorage.getItem('vaultlocks.expenses.hideAmounts') === '1';
  } catch {
    return false;
  }
}

export function Dashboard({ snap, mobile, onOpen, onNavigate, onNew, onSearch, onImport, onLock }: Props) {
  const used = useRecentlyUsed();
  const [dupCount, setDupCount] = useState<number | null>(null);
  // "View all" shows the whole list right here; "Show less" folds it back.
  const [expanded, setExpanded] = useState<{ cats?: boolean; used?: boolean; updated?: boolean }>({});
  const toggle = (k: 'cats' | 'used' | 'updated') => setExpanded((x) => ({ ...x, [k]: !x[k] }));
  const { settings, meta, stats } = snap;

  // Duplicate check only reads the vault; nothing is changed.
  useEffect(() => {
    let cancelled = false;
    void api.vault.findDuplicates().then((r) => !cancelled && setDupCount(r.ok ? r.value.length : null));
    return () => {
      cancelled = true;
    };
  }, [snap]);

  const recent = useMemo(() => [...snap.entries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [snap.entries]);
  const recentlyUsed = useMemo(
    () =>
      snap.entries
        .filter((e) => used[e.id])
        .sort((a, b) => used[b.id]! - used[a.id]!),
    [snap.entries, used]
  );
  const report = useMemo(() => securityReport(snap.entries, meta, settings.backupReminderDays), [snap.entries, meta, settings.backupReminderDays]);
  const favorites = useMemo(() => snap.entries.filter((e) => e.favorite).sort((a, b) => a.favoriteOrder - b.favoriteOrder).slice(0, 4), [snap.entries]);
  const upcoming = useMemo(() => upcomingDates(snap.entries, undefined, 30, snap.categories).slice(0, 5), [snap.entries, snap.categories]);

  // Categories that hold items, fullest first (ties keep the vault's own order).
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of snap.entries) counts.set(e.categoryId, (counts.get(e.categoryId) ?? 0) + 1);
    return snap.categories
      .map((c, i) => ({ c, i, n: counts.get(c.id) ?? 0 }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n || a.i - b.i);
  }, [snap.entries, snap.categories]);

  const month = useMemo(() => {
    const m = monthOf(dayKey(new Date()));
    return totals(snap.transactions.filter((t) => monthOf(t.date) === m));
  }, [snap.transactions]);

  const accountBalances = useMemo(() => balances(snap.accounts, snap.transactions, accountMoves(snap)), [snap]);
  const cardCount = useMemo(() => snap.entries.filter((e) => isCardCategory(e.categoryId)).length, [snap.entries]);
  const hideAmounts = amountsHidden();
  const backupAge = daysSince(meta.lastBackupAt);
  const backupDue = settings.backupReminderDays > 0 && stats.total > 0 && backupAge > settings.backupReminderDays;
  const lockText =
    settings.backgroundLockMinutes === 0
      ? tr('Locks as soon as you leave the app')
      : settings.autoLockMinutes === 0
        ? tr('Auto-lock is off')
        : tr('Auto-locks after {0} min of inactivity', [settings.autoLockMinutes]);

  /** when: what the time in the subtitle means (last update, or last use on this device). */
  const row = (e: EntryView, when: 'updated' | 'used' = 'updated') => {
    const cat = snap.categories.find((c) => c.id === e.categoryId);
    const time = when === 'used' && used[e.id] ? `used ${relativeTime(new Date(used[e.id]!).toISOString())}` : relativeTime(e.updatedAt);
    // A note's body is a secret: the list never shows any of it.
    const lead = e.categoryId === 'notes' ? 'Encrypted note' : subtitleFor(cat, e.fields) || cat?.name;
    return <RecentItemCard key={e.id} entry={e} category={cat} subtitle={`${lead} · ${time}`} swipe={mobile} onOpen={onOpen} />;
  };

  const sectionHead = (label: string, onAll?: () => void, open?: boolean, total?: number) => (
    <div className="section-title">
      <span className="label">{label}</span>
      {onAll && (
        <button type="button" className="linkish" onClick={onAll} aria-expanded={open}>
          {open ? tr("Show less") : total ? tr("View all ({0})", [total]) : tr("View all")}
        </button>
      )}
    </div>
  );

  // Things to fix, as tiles. Each says what is wrong in words, not only colour.
  const weak = report.issues.find((i) => i.id === 'weak');
  const reused = report.issues.find((i) => i.id === 'reused');
  const old = report.issues.find((i) => i.id === 'old');
  const tiles: { key: string; level: 'bad' | 'warn'; icon: React.ReactNode; big: string; small: string; onClick: () => void }[] = [];
  const sec = () => onNavigate({ view: 'security' });
  if (weak) tiles.push({ key: 'weak', level: 'bad', icon: <ShieldAlert size={16} />, big: tr("{0} weak", [weak.items.length]), small: tr("passwords"), onClick: sec });
  if (reused) tiles.push({ key: 'reused', level: 'bad', icon: <Repeat size={16} />, big: tr("{0} reused", [reused.items.length]), small: tr("passwords"), onClick: sec });
  if (old) tiles.push({ key: 'old', level: 'warn', icon: <History size={16} />, big: tr("{0} old", [old.items.length]), small: tr("passwords"), onClick: sec });
  if (stats.total > 0 && (!meta.lastBackupAt || backupDue))
    tiles.push({ key: 'backup', level: meta.lastBackupAt ? 'warn' : 'bad', icon: <Archive size={16} />, big: meta.lastBackupAt ? tr("Backup") : tr("No backup"), small: meta.lastBackupAt ? tr("out of date") : tr("yet"), onClick: () => onNavigate({ view: 'settings', tab: 'vault' }) });
  if (dupCount) tiles.push({ key: 'dups', level: 'warn', icon: <CopyCheck size={16} />, big: tr("{0} duplicate", [dupCount]), small: dupCount === 1 ? tr("group") : tr("groups"), onClick: () => onNavigate({ view: 'duplicates' }) });
  if (upcoming.some((u) => u.days <= 30))
    tiles.push({ key: 'expiry', level: upcoming.some((u) => u.days <= 7) ? 'bad' : 'warn', icon: <CalendarClock size={16} />, big: tr("{0} expiring", [upcoming.length]), small: upcoming[0]!.entry.title, onClick: () => onOpen(upcoming[0]!.entry.id) });
  const RECENT = 6;
  const USED = 5;

  return (
    <div className="page dashboard">
      <div className="page-narrow">
        {!mobile && (
          <header className="dash-head">
            <img className="dash-logo" src="./icon.png" alt="" width={40} height={40} />
            <div className="grow">
              <div className="dash-greeting">{greeting()}</div>
              <h1 className="dash-title">{tr("VaultLocks")}</h1>
            </div>
            <button type="button" className="icon-btn" onClick={() => onNavigate({ view: 'settings' })} aria-label={tr("Settings")} title={tr("Settings")}>
              <SettingsIcon size={18} />
            </button>
          </header>
        )}

        {mobile && (
          <button type="button" className="search-trigger dash-search-top" onClick={onSearch} aria-label={tr("Search vault")}>
            <Search size={16} aria-hidden />
            <span>{tr("Search passwords, cards, notes…")}</span>
          </button>
        )}

        <section className="vx-hero" aria-label={tr("Vault status")}>
          <div className="vx-hero-top">
            <span>{greeting()}</span>
            <span className="vx-pill">
              <ShieldCheck size={13} aria-hidden /> {tr("Unlocked")}
            </span>
          </div>
          <div className="vx-hero-main">
            <div className="grow">
              <div className="vx-hero-big">
                {stats.total} {stats.total === 1 ? tr("item") : tr("items")}
              </div>
              <div className="vx-hero-sub">{tr("Encrypted on this device · {0}", [lockText.toLowerCase()])}</div>
            </div>
            {report.score !== null && <ScoreRing report={report} size={64} onClick={() => onNavigate({ view: 'security' })} />}
          </div>
          <div className="vx-hero-row">
            <button type="button" className="vx-stat" onClick={() => onNavigate({ view: 'items', filter: 'favorites' })}>
              <b>{stats.favorites}</b> {tr("favorites")}
            </button>
            <button type="button" className="vx-stat" onClick={() => onNavigate({ view: 'items', filter: 'all' })}>
              <b>{cardCount}</b> {tr("cards")}
            </button>
            <button type="button" className="vx-stat" onClick={() => onNavigate({ view: 'items', filter: 'all' })}>
              <b>{stats.attachments}</b> {tr("files")}
            </button>
            <button type="button" className="vx-lock" onClick={onLock}>
              <Lock size={13} aria-hidden /> {tr("Lock")}
            </button>
          </div>
        </section>

        {snap.accounts.length > 0 && (
          <>
            <div className="section-title">
              <span className="label">{tr("My cards")}</span>
              <button type="button" className="linkish" onClick={() => onNavigate({ view: 'money' })}>
                {snap.transactions.length ? tr("Spent {0} this month", [hideAmounts ? '•••' : formatMoney(month.expense, settings.currency)]) : tr("Expenses")}
              </button>
            </div>
            <div className="vx-cards" role="list" aria-label={tr("My cards")}>
              {snap.accounts.map((a) => (
                <div key={a.id} className="vx-card" role="listitem">
                  <WalletCard account={a} balance={accountBalances.get(a.id) ?? 0} currency={settings.currency} hidden={hideAmounts} onOpen={() => onNavigate({ view: 'money' })} label={tr("{0}. Open in Expenses.", [a.name])} />
                </div>
              ))}
            </div>
          </>
        )}

        {!mobile && (
          <div className="dash-top">
            <StorageUsageCard refreshKey={snap} onOpen={() => onNavigate({ view: 'settings', tab: 'vault' })} />
          </div>
        )}

        {!mobile && (
          <>
            {sectionHead(tr("Quick actions"))}
            <div className="qa-grid" role="group" aria-label={tr("Quick actions")}>
              {QUICK_ADD.filter(([id]) => snap.categories.some((c) => c.id === id)).map(([id, label]) => (
                <QuickActionCard key={id} icon={<CategoryIcon icon={snap.categories.find((c) => c.id === id)?.icon} size={20} />} label={label} onClick={() => onNew(id)} />
              ))}
              <QuickActionCard icon={<Wallet size={20} strokeWidth={1.75} />} label={tr("Expense")} onClick={() => onNavigate({ view: 'money' })} />
              <QuickActionCard icon={<Upload size={20} strokeWidth={1.75} />} label={tr("Import notes")} onClick={onImport} />
            </div>
          </>
        )}

        {stats.total === 0 ? (
          <EmptyState
            card
            art="vault"
            title={tr("Your vault is empty")}
            text={tr("Add passwords, bank accounts, cards, IDs, documents and secure notes. Everything is encrypted on this device.")}
            action={
              <>
                <button type="button" className="btn primary" onClick={() => onNew()}>
                  <Plus size={15} aria-hidden /> {tr("Add your first item")}
                </button>
                <button type="button" className="btn" onClick={onImport}>
                  <Upload size={15} aria-hidden /> {tr("Import notes")}
                </button>
              </>
            }
          />
        ) : (
          <>
            {sectionHead(tr("Categories"), categories.length > CATEGORY_CARDS ? () => toggle('cats') : undefined, expanded.cats, categories.length)}
            <div className="vx-cats">
              {(expanded.cats ? categories : categories.slice(0, CATEGORY_CARDS)).map(({ c, n }) => (
                <button key={c.id} type="button" className="vx-cat" onClick={() => onNavigate({ view: 'items', filter: `cat:${c.id}` })}>
                  <span className="vx-tile" style={{ background: tileColor(c.icon) }} aria-hidden>
                    <CategoryIcon icon={c.icon} size={20} />
                  </span>
                  <b>{c.name}</b>
                  <small>{n}</small>
                </button>
              ))}
            </div>

            <div className="section-title">
              <span className="label">{tr("Needs attention")}</span>
              {tiles.length > 0 && <span className="dim small">{tiles.length}</span>}
            </div>
            {tiles.length ? (
              <div className="vx-warns">
                {tiles.map((t) => (
                  <button key={t.key} type="button" className={`vx-warn ${t.level}`} onClick={t.onClick}>
                    {t.icon}
                    <b>{t.big}</b>
                    <small>{t.small}</small>
                  </button>
                ))}
              </div>
            ) : (
              <button type="button" className="vx-allgood" onClick={() => onNavigate({ view: 'security' })}>
                <ShieldCheck size={18} aria-hidden />
                <span className="grow">
                  <b>{tr("All good")}</b>
                  <small>{tr("No weak, reused or old passwords, and your backup is up to date")}</small>
                </span>
                <ChevronRight size={16} className="dim" aria-hidden />
              </button>
            )}
            {snap.trash.length > 0 && (
              <button type="button" className="vx-trash" onClick={() => onNavigate({ view: 'trash' })}>
                <Trash2 size={15} aria-hidden /> {tr("{0} in Recently Deleted", [snap.trash.length])}
                <ChevronRight size={15} className="dim" aria-hidden />
              </button>
            )}
          </>
        )}

        {favorites.length > 0 && (
          <>
            {sectionHead(tr("Favorites"), () => onNavigate({ view: 'items', filter: 'favorites' }))}
            <ul className="list card recent-list">{favorites.map((e) => row(e))}</ul>
          </>
        )}

        {recentlyUsed.length > 0 && (
          <>
            {sectionHead(tr("Recently used"), recentlyUsed.length > USED ? () => toggle('used') : undefined, expanded.used, recentlyUsed.length)}
            <ul className="list card recent-list">{(expanded.used ? recentlyUsed : recentlyUsed.slice(0, USED)).map((e) => row(e, 'used'))}</ul>
          </>
        )}

        {recent.length > 0 && (
          <>
            {sectionHead(tr("Recently updated"), recent.length > RECENT ? () => toggle('updated') : undefined, expanded.updated, recent.length)}
            <ul className="list card recent-list">{(expanded.updated ? recent : recent.slice(0, RECENT)).map((e) => row(e))}</ul>
            <button type="button" className="btn block dash-all-items" onClick={() => onNavigate({ view: 'items', filter: 'all' })}>
              {tr("See all")} {stats.total} {tr("items")}
            </button>
          </>
        )}

        {backupDue && (
          <div className="banner strong" role="status" style={{ marginTop: 20 }}>
            <TriangleAlert size={18} aria-hidden />
            <div className="grow">
              <div style={{ fontWeight: 600 }}>{meta.lastBackupAt ? tr("Time for a new backup") : tr("You have no backup yet")}</div>
              <div className="small muted">{tr("Your vault is stored only on this device. Keep an encrypted backup somewhere safe.")}</div>
            </div>
            <button type="button" className="btn sm" onClick={() => onNavigate({ view: 'settings', tab: 'vault' })}>
              {tr("Back up now")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
