import { MoreHorizontal } from 'lucide-react';
import { useId, useState } from 'react';
import type { MoneyAccount } from '../../shared/money';
import { accountLook, accountNetwork, type CardLook } from '../../shared/walletProviders';
import { ActionSheet, type ActionItem } from './HoldActions';
import { CardArt, hasCardArt } from './CardArt';

import { tr } from '../../shared/i18n';

type CardAccount = Pick<MoneyAccount, 'id' | 'name' | 'kind'> & Partial<Pick<MoneyAccount, 'color' | 'theme' | 'network' | 'last4' | 'picture' | 'providerId'>>;

/** Logo files that are not there (so the letter shows without asking again). */
const missingLogos = new Set<string>();

/** The provider's logo file in a white circle; the letter when there is no file. */
export function CardLogo({ look, letter }: { look: CardLook; letter: string }) {
  const [, setFailed] = useState(0);
  const src = look.logo && !missingLogos.has(look.logo) ? look.logo : undefined;
  return (
    <span className="wcard-logo" data-pad={look.pad && src ? '' : undefined} aria-hidden>
      {src ? (
        <img
          src={src}
          alt=""
          draggable={false}
          onError={() => {
            missingLogos.add(src);
            setFailed((n) => n + 1);
          }}
        />
      ) : (
        (look.letter ?? letter)
      )}
    </span>
  );
}

/** Inline style for a card face drawn with a look. */
export function lookStyle(look: CardLook): React.CSSProperties {
  return { background: look.background, color: look.text, ['--wc-accent' as string]: look.accent, ['--wc-ink' as string]: look.ink };
}

/** The look's pattern (circles, waves, lines…), drawn in CSS. */
export function CardDeco({ look, letter }: { look: CardLook; letter: string }) {
  // A bank or e-wallet with a card face drawn after its real card.
  if (hasCardArt(look.art)) return <CardArt id={look.art} />;
  return <span className="wcard-deco" data-pattern={look.pattern} data-letter={look.letter ?? letter} aria-hidden />;
}

const ZERO_DECIMALS = new Set(['JPY', 'KRW', 'VND', 'IDR']);

/** Card amount: always with its decimals, e.g. ₱8,400.00. */
function cardAmount(minor: number, currency: string): string {
  const digits = ZERO_DECIMALS.has(currency) ? 0 : 2;
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(minor / 100);
  } catch {
    return `${currency} ${(minor / 100).toFixed(digits)}`;
  }
}

/** "₱•••••" while balances are hidden. */
export function hiddenAmount(currency: string): string {
  try {
    const sym = new Intl.NumberFormat(undefined, { style: 'currency', currency }).formatToParts(0).find((p) => p.type === 'currency')?.value;
    return `${sym ?? currency}•••••`;
  } catch {
    return `${currency} •••••`;
  }
}

/** Gold EMV chip with a metallic gradient. */
export function Chip() {
  const id = useId();
  return (
    <svg className="wcard-chip" viewBox="0 0 40 30" aria-hidden>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e3a1" />
          <stop offset="0.35" stopColor="#d9b456" />
          <stop offset="0.6" stopColor="#f3d98a" />
          <stop offset="1" stopColor="#b8892e" />
        </linearGradient>
      </defs>
      <rect x="0.5" y="0.5" width="39" height="29" rx="6" fill={`url(#${id}g)`} stroke="#9c7426" strokeOpacity="0.55" />
      <g fill="none" stroke="#8a6420" strokeOpacity="0.6" strokeWidth="1">
        <path d="M0.5 10.5h11M0.5 19.5h11M28.5 10.5h11M28.5 19.5h11" />
        <rect x="11.5" y="6.5" width="17" height="17" rx="3.5" />
        <path d="M20 0.5v6M20 23.5v6" />
      </g>
    </svg>
  );
}

/** Mastercard-style circles, or the network name in bold italic (VISA, AMEX…). */
export function NetworkMark({ network }: { network: string }) {
  if (network !== 'mastercard') return <span className="wcard-visa">{network === 'visa' ? 'VISA' : network.toUpperCase()}</span>;
  return (
    <svg className="wcard-mc" viewBox="0 0 38 24" aria-hidden>
      <circle cx="12" cy="12" r="11" fill="#eb001b" />
      <circle cx="26" cy="12" r="11" fill="#f79e1b" />
      <path d="M19 3.5a11 11 0 0 1 0 17a11 11 0 0 1 0-17z" fill="#ff5f00" />
    </svg>
  );
}

/**
 * One wallet / account as a credit-card-shaped card. Used everywhere a wallet is shown
 * (Wallets grid, account page, add/edit preview, account pickers), so they all match.
 * Sizes scale with the card's width, so it works from a small picker to a full page.
 *
 * Display only: the balance, what a tap does and the menu items come from the caller.
 */
export function WalletCard({
  account,
  balance,
  currency,
  hidden = false,
  onOpen,
  label,
  menu,
  checked,
  className
}: {
  account: CardAccount;
  /** Current balance in minor units (negative = owed). */
  balance: number;
  currency: string;
  /** Hide the amount ("₱•••••"). */
  hidden?: boolean;
  /** Tap on the card. */
  onOpen?: () => void;
  /** Accessible name of the card button. */
  label?: string;
  /** The ⋯ button opens these actions (same as press-and-hold). */
  menu?: { title: string; items: ActionItem[] };
  /** Picker mode: the card is a radio button, checked or not. */
  checked?: boolean;
  className?: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const look = accountLook(account);
  const network = accountNetwork(account);
  const credit = account.kind === 'credit';
  const amount = hidden ? hiddenAmount(currency) : cardAmount(credit ? Math.abs(balance) : balance, currency);
  const letter = (account.name.trim()[0] ?? '?').toUpperCase();
  const radio = checked !== undefined;
  const art = !account.picture && hasCardArt(look.art);

  return (
    <div
      className={`wcard ${account.picture ? 'has-photo' : art ? 'has-art' : ''} ${radio && checked ? 'checked' : ''} ${className ?? ''}`}
      data-ink={look.text === '#ffffff' ? undefined : 'dark'}
      style={lookStyle(look)}
    >
      {account.picture ? <img className="wcard-photo" src={account.picture} alt="" draggable={false} /> : <CardDeco look={look} letter={letter} />}
      <div className="wcard-face">
        <div className="wcard-top">
          <CardLogo look={look} letter={letter} />
          <span className="wcard-name">{account.name}</span>
        </div>
        <div className="wcard-mid">
          <Chip />
          {account.last4 && <span className="wcard-num">•••• {account.last4}</span>}
        </div>
        <div className="wcard-bottom">
          <div className="wcard-bal">
            <span className="wcard-label">{art ? account.name : credit ? tr("Balance owed") : account.kind === 'cash' ? tr("On hand") : tr("Balance")}</span>
            <span className={`wcard-amount ${hidden ? 'is-hidden' : ''} ${amount.length > 11 ? 'xlong' : amount.length > 8 ? 'long' : ''}`} title={amount}>
              {amount}
            </span>
          </div>
          {network !== 'none' ? <NetworkMark network={network} /> : account.kind === 'cash' && <span className="wcard-cur">{currency}</span>}
        </div>
      </div>
      {onOpen && (
        <button
          type="button"
          className="wcard-hit"
          onClick={onOpen}
          aria-label={label ?? account.name}
          {...(radio ? { role: 'radio', 'aria-checked': checked } : {})}
        />
      )}
      {menu && (
        <button
          type="button"
          className="wcard-more"
          aria-label={tr("More for {0}", [account.name])}
          aria-haspopup="menu"
          // Not a press-and-hold on the card, and not a tap on it.
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen(true);
          }}
        >
          <MoreHorizontal size={16} strokeWidth={2.4} aria-hidden />
        </button>
      )}
      {menu && menuOpen && <ActionSheet title={menu.title} items={menu.items} onClose={() => setMenuOpen(false)} />}
    </div>
  );
}
