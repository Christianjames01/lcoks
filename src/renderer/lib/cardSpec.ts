import { builtInTheme, cardTheme, isDefaultCardTheme, linkedLookFor, type CardTheme } from '../../shared/cards';
import type { EntryView } from '../../shared/types';
import { formatDate } from './format';
import { parseAmountText } from '../../shared/giftcards';
import { brandColor, formatMoney, isCardNetwork, isWalletTheme, walletTheme, type CardNetwork as WalletNetwork } from '../../shared/money';
import { accountLook, accountNetwork, detectProvider, presetLook, providerById, providerLook, type CardLook } from '../../shared/walletProviders';
import type { MoneyAccount } from '../../shared/money';

import { tr } from '../../shared/i18n';
/** Categories that get a 3D card on their detail screen and a coloured badge icon. */
export const CARD_CATEGORIES = new Set(['banking', 'cards', 'wallets', 'ids', 'insurance', 'subscriptions', 'loyalty', 'giftcards']);
export const isCardCategory = (categoryId: string) => CARD_CATEGORIES.has(categoryId);

/** The field that names the brand/agency for an item, used to pick colours. */
export function brandOf(e: Pick<EntryView, 'categoryId' | 'fields'>): string | undefined {
  const f = e.fields;
  switch (e.categoryId) {
    case 'wallets':
    case 'insurance':
      return f.provider;
    case 'ids':
      return f.idType;
    case 'subscriptions':
      return f.service;
    case 'loyalty':
    case 'giftcards':
      return f.brand;
    default:
      return f.bankName;
  }
}

/** Vault items drawn in the Wallet card design (same themes as the Expenses cards). */
export const WALLET_LOOK_CATEGORIES = new Set(['banking', 'cards', 'wallets']);

/**
 * Wallet-card look for a vault item: the look of the Expenses account with the same
 * name; else the bank / e-wallet from the catalog; else the bank's colour or one picked
 * from the item id (stable).
 */
export function entryWalletLook(e: Pick<EntryView, 'id' | 'categoryId' | 'fields' | 'title'>): { look: CardLook; network?: WalletNetwork } {
  const brand = brandOf(e);
  const link = linkedLookFor(brand, e.title);
  const name = `${brand ?? ''} ${e.title}`.trim();
  const net = (n: WalletNetwork) => (n === 'none' ? undefined : n);
  if (link && (isWalletTheme(link.theme) || link.providerId)) {
    const acc = { id: e.id, name, kind: 'bank' as const, theme: isWalletTheme(link.theme) ? link.theme : undefined, providerId: link.providerId, network: isCardNetwork(link.network) ? link.network : undefined };
    return { look: accountLook(acc), network: net(accountNetwork(acc)) };
  }
  const p = detectProvider(name);
  if (p) return { look: providerLook(p), network: net(isCardNetwork(link?.network) ? link.network : p.defaultNetwork) };
  const base = builtInTheme(brand, e.title);
  // Brand colour from the vault's own list, when the Expenses list doesn't know the name.
  const hex = !brandColor(name) && !isDefaultCardTheme(base) ? /#[0-9a-f]{6}/i.exec(base.background)?.[0] : undefined;
  return {
    look: presetLook(walletTheme({ id: e.id, name, kind: 'bank', color: link?.color ?? hex })),
    network: isCardNetwork(link?.network) ? net(link.network) : undefined
  };
}

export interface CardSpec {
  theme: CardTheme;
  kind: 'bank' | 'wallet' | 'id' | 'insurance' | 'subscription';
  /** Small text, top-right (card type, ID type, plan…). */
  topRight: string;
  /** Secret field shown masked on the card with Show/Copy buttons. */
  numberKey?: string;
  /** Non-secret main line when there is no secret number. */
  mainText?: string;
  mainCaption?: string;
  holderCaption: string;
  holder: string;
  extraCaption?: string;
  extra?: string;
  /** Right-bottom badge, e.g. blood type. (Card networks come from the secret meta.) */
  badge?: string;
  /** ID cards only: labelled fields shown in the ID-card layout. */
  idFields?: { caption: string; value: string }[];
  /** Secret on the back of the card (CVV). */
  backKey?: string;
}

function maskPhone(p: string | undefined): string | undefined {
  if (!p) return undefined;
  const d = p.replace(/\D/g, '');
  if (d.length < 7) return p;
  return `${d.slice(0, 4)} ••• ${d.slice(-4)}`;
}

export function cardSpec(e: EntryView, currency = 'PHP'): CardSpec | null {
  const f = e.fields;
  const theme = cardTheme(brandOf(e), e.title);
  switch (e.categoryId) {
    case 'banking':
      if (!e.secrets.accountNumber?.set && !f.bankName) return null;
      return { theme, kind: 'bank', topRight: '', numberKey: 'accountNumber', holderCaption: 'Account name', holder: f.accountName ?? '' };
    case 'cards':
      return {
        theme,
        kind: 'bank',
        topRight: f.cardType ?? '',
        numberKey: 'cardNumber',
        holderCaption: 'Cardholder',
        holder: f.cardholder ?? '',
        extraCaption: f.expiry ? 'Valid thru' : undefined,
        extra: f.expiry,
        backKey: e.secrets.cvv?.set ? 'cvv' : undefined
      };
    case 'wallets':
      return {
        theme,
        kind: 'wallet',
        topRight: 'E-Wallet',
        mainText: maskPhone(f.mobileNumber) ?? '•••• ••• ••••',
        holderCaption: 'Account name',
        holder: f.accountName ?? ''
      };
    case 'ids':
      return {
        theme,
        kind: 'id',
        topRight: f.idType && f.idType !== theme.label ? f.idType : '',
        numberKey: 'idNumber',
        holderCaption: 'Name',
        holder: f.fullName ?? '',
        extraCaption: f.expiryDate ? 'Valid until' : undefined,
        extra: f.expiryDate ? formatDate(f.expiryDate) : undefined,
        idFields: [
          { caption: tr("Issued"), value: f.issueDate ? formatDate(f.issueDate) : '—' },
          { caption: tr("Valid until"), value: f.expiryDate ? formatDate(f.expiryDate) : '—' },
          ...(f.issuedBy ? [{ caption: tr("Issued by"), value: f.issuedBy }] : [])
        ]
      };
    case 'insurance':
      return {
        theme,
        kind: 'insurance',
        topRight: f.policyType ?? '',
        numberKey: 'memberNumber',
        holderCaption: 'Member',
        holder: f.insured ?? '',
        extraCaption: f.expiryDate ? 'Valid until' : undefined,
        extra: f.expiryDate ? formatDate(f.expiryDate) : undefined,
        badge: f.bloodType ? `Blood ${f.bloodType}` : undefined
      };
    case 'subscriptions':
      return {
        theme,
        kind: 'subscription',
        topRight: f.billingCycle ?? '',
        mainText: f.plan || 'Subscription',
        holderCaption: 'Price',
        holder: f.price ? `${f.price}${f.billingCycle ? ' / ' + f.billingCycle.toLowerCase().replace('monthly', 'month').replace('yearly', 'year') : ''}` : '',
        extraCaption: f.renewalDate ? 'Renews' : undefined,
        extra: f.renewalDate ? formatDate(f.renewalDate) : undefined
      };
    case 'giftcards': {
      const bal = parseAmountText(f.balance);
      const start = parseAmountText(f.initialValue);
      return {
        theme,
        kind: 'bank',
        topRight: 'Gift card',
        numberKey: 'cardNumber',
        holderCaption: 'Balance',
        holder: bal === null ? '' : `${formatMoney(bal, currency)}${start ? ` / ${formatMoney(start, currency)}` : ''}`,
        extraCaption: f.expiryDate ? 'Valid until' : undefined,
        extra: f.expiryDate ? formatDate(f.expiryDate) : undefined
      };
    }
    case 'loyalty':
      return {
        theme,
        kind: 'bank',
        topRight: 'Rewards',
        numberKey: 'cardNumber',
        holderCaption: 'Member',
        holder: f.memberName ?? '',
        extraCaption: f.points ? 'Points' : f.expiryDate ? 'Valid until' : undefined,
        extra: f.points || (f.expiryDate ? formatDate(f.expiryDate) : undefined)
      };
    default:
      return null;
  }
}

const nameKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * The Expenses account a vault bank / card / e-wallet item stands for: same bank or
 * e-wallet from the catalog, else the same name (or one name inside the other).
 */
export function expensesAccountFor(e: Pick<EntryView, 'categoryId' | 'fields' | 'title'>, accounts: readonly MoneyAccount[]): MoneyAccount | undefined {
  if (!WALLET_LOOK_CATEGORIES.has(e.categoryId) || accounts.length === 0) return undefined;
  const brand = brandOf(e);
  const names = [e.title, brand].filter((x): x is string => !!x).map(nameKey).filter((k) => k.length >= 2);
  const exact = accounts.find((a) => names.includes(nameKey(a.name)));
  if (exact) return exact;
  const p = detectProvider(`${brand ?? ''} ${e.title}`);
  if (p) {
    const same = accounts.filter((a) => (providerById(a.providerId) ?? (!a.providerId ? detectProvider(a.name) : undefined))?.id === p.id);
    if (same.length === 1) return same[0];
  }
  return accounts.find((a) => {
    const k = nameKey(a.name);
    return k.length >= 3 && names.some((n) => n.length >= 3 && (k.includes(n) || n.includes(k)));
  });
}
