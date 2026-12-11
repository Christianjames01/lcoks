import { useState } from 'react';
import { BRAND_GLYPHS } from '../../shared/brandGlyphs';
import { siteBadge } from '../../shared/sites';
import { detectProvider } from '../../shared/walletProviders';
import type { CategoryDef, EntryView } from '../../shared/types';
import { brandOf, isCardCategory } from '../lib/cardSpec';
import { BankIcon } from './BankIcon';
import { CategoryIcon } from './Icon';

/** Categories whose items are logins to a site or app: they get a letter avatar in the site's colour. */
const LOGIN_CATEGORIES = new Set(['social', 'email', 'software', 'games', 'personal', 'others']);

function websiteOf(entry: EntryView, category: CategoryDef | undefined): string | undefined {
  const urlField = category?.fields.find((f) => f.type === 'url' && entry.fields[f.key]);
  if (urlField) return entry.fields[urlField.key];
  const email = entry.fields.email ?? category?.fields.filter((f) => f.type === 'email').map((f) => entry.fields[f.key]).find(Boolean);
  const domain = email?.split('@')[1];
  return domain || undefined;
}

/**
 * The icon in front of an item: bank badge (cards, banks, IDs…), site avatar
 * (logins) or the category icon. `data-vt` lets the row morph into the detail header.
 */
/** Banks and e-wallets the app knows: their real app icon (falls back to the bank badge). */
function ProviderLogo({ logo, fallback, size, radius, pad }: { logo: string; fallback: React.ReactNode; size: number; radius: number; pad?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback}</>;
  return (
    <span className="entry-logo" data-pad={pad ? '' : undefined} style={{ width: size, height: size, borderRadius: radius }}>
      <img src={logo} alt="" draggable={false} onError={() => setFailed(true)} />
    </span>
  );
}

export function EntryIcon({ entry, category, size = 34 }: { entry: EntryView; category: CategoryDef | undefined; size?: number }) {
  // iPhone app-icon corners.
  const radius = Math.round(size * 0.26);
  if (isCardCategory(entry.categoryId)) {
    const brand = brandOf(entry);
    const badge = <BankIcon bankName={brand} title={entry.title} size={size} radius={radius} />;
    const p = ['banking', 'cards', 'wallets'].includes(entry.categoryId) ? detectProvider(`${brand ?? ''} ${entry.title}`) : undefined;
    return (
      <span className="entry-icon" data-vt="icon">
        {p ? <ProviderLogo logo={p.logo} fallback={badge} size={size} radius={radius} pad={p.pad} /> : badge}
      </span>
    );
  }
  const login = LOGIN_CATEGORIES.has(entry.categoryId) || (!category?.builtin && category?.fields.some((f) => f.type === 'url'));
  const badge = login
    ? siteBadge(websiteOf(entry, category), [entry.fields.platform, entry.fields.service, entry.fields.provider, entry.title])
    : null;
  const glyph = badge?.brand ? BRAND_GLYPHS[badge.brand] : undefined;
  if (badge && glyph) {
    return (
      <span className="entry-icon" data-vt="icon" aria-hidden>
        <span className="site-badge brand" style={{ width: size, height: size, borderRadius: radius, background: badge.background }}>
          <svg viewBox="0 0 24 24" width={Math.round(size * 0.56)} height={Math.round(size * 0.56)} fill={badge.color}>
            <path d={glyph} />
          </svg>
        </span>
      </span>
    );
  }
  if (badge) {
    const len = badge.text.length;
    return (
      <span className="entry-icon" data-vt="icon" aria-hidden>
        <span
          className="site-badge"
          style={{
            width: size,
            height: size,
            borderRadius: radius,
            background: badge.background,
            color: badge.color,
            fontSize: Math.round(size * (len <= 1 ? 0.5 : len === 2 ? 0.38 : 0.3))
          }}
        >
          {badge.text}
        </span>
      </span>
    );
  }
  return (
    <span className="entry-icon row-icon" data-vt="icon" style={size !== 34 ? { width: size, height: size } : undefined}>
      <CategoryIcon icon={category?.icon} size={size >= 44 ? 22 : undefined} />
    </span>
  );
}
