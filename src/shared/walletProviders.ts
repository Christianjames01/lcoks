import { WALLET_THEMES, isCardNetwork, isWalletTheme, walletNetwork, walletTheme, type CardNetwork, type MoneyAccount, type WalletTheme } from './money';

// Philippine banks and e-wallets a wallet can be linked to (MoneyAccount.providerId).
// Picking one styles the card with that institution's colours automatically.
//
// Colours follow each brand's own card, drawn as gradients and patterns in CSS.
// Logos are the providers' official app icons, stored offline in
//   src/renderer/public/assets/wallets/{id}.png
// Without a file the card shows the first letter instead.
// A directory only: nothing here connects to a bank.

export type ProviderType = 'e-wallet' | 'traditional-bank' | 'digital-bank' | 'other';
export type CardPattern = 'ring' | 'circle-motif' | 'waves' | 'diagonal-lines' | 'sparkle' | 'streaks' | 'geometric' | 'letter' | 'none';

export interface WalletProvider {
  id: string;
  name: string;
  shortName: string;
  type: ProviderType;
  /** 2–3 colours and the gradient angle in degrees. */
  gradient: { colors: string[]; angle: number };
  pattern: CardPattern;
  /** Colour of the pattern lines / streaks (default: white). */
  accent?: string;
  /** Text colour on the card (default white). */
  textColor?: string;
  defaultNetwork: 'visa' | 'mastercard' | 'none';
  /** Logo file, relative to the app (see the note at the top). */
  logo: string;
  /** The logo is not a full square icon: draw it smaller on white. */
  pad?: boolean;
  /** Other names that mean this provider (lower case), for matching by name. */
  aliases?: string[];
}

/** Wallets not linked to a provider. */
export const CUSTOM_PROVIDER = 'custom';

type Entry = Omit<WalletProvider, 'logo' | 'defaultNetwork'> & { defaultNetwork?: WalletProvider['defaultNetwork'] };
const g = (angle: number, ...colors: string[]) => ({ angle, colors });

const ENTRIES: Entry[] = [
  // ---- E-wallets
  { id: 'gcash', name: 'GCash', shortName: 'GCash', type: 'e-wallet', gradient: g(135, '#0A6CFF', '#005CE6', '#0040B0'), pattern: 'circle-motif', defaultNetwork: 'mastercard', aliases: ['gcard'] },
  { id: 'maya', name: 'Maya', shortName: 'Maya', type: 'e-wallet', gradient: g(150, '#111111', '#000000'), pattern: 'circle-motif', accent: '#3BE8A0', defaultNetwork: 'visa', aliases: ['paymaya'] },
  { id: 'grabpay', name: 'GrabPay', shortName: 'GrabPay', type: 'e-wallet', gradient: g(135, '#00B14F', '#008C3E', '#006B2F'), pattern: 'geometric', defaultNetwork: 'mastercard', aliases: ['grab pay', 'grab'] },
  { id: 'shopeepay', name: 'ShopeePay', shortName: 'ShopeePay', type: 'e-wallet', gradient: g(135, '#FF7337', '#EE4D2D', '#D73211'), pattern: 'waves', aliases: ['shopee'] },
  { id: 'coinsph', name: 'Coins.ph', shortName: 'Coins', type: 'e-wallet', gradient: g(135, '#2B6BFF', '#0052FF', '#002E8A'), pattern: 'geometric', aliases: ['coins'] },
  { id: 'palawanpay', name: 'PalawanPay', shortName: 'PalawanPay', type: 'e-wallet', gradient: g(135, '#13934A', '#00843D', '#005A2B'), pattern: 'waves', accent: '#FFD200', aliases: ['palawan pay'] },
  { id: 'diskartech', name: 'DiskarTech', shortName: 'DiskarTech', type: 'e-wallet', gradient: g(135, '#16B6D4', '#0094B8', '#006A8A'), pattern: 'circle-motif', accent: '#FFC20E', aliases: ['diskar tech', 'rcbc diskartech'] },
  { id: 'qrph', name: 'QR Ph', shortName: 'QR Ph', type: 'e-wallet', gradient: g(135, '#1546B8', '#0038A8', '#001E5E'), pattern: 'geometric', accent: '#CE1126', aliases: ['qrph', 'qr ph'], pad: true },
  { id: 'paypal', name: 'PayPal', shortName: 'PayPal', type: 'e-wallet', gradient: g(135, '#009CDE', '#003087'), pattern: 'circle-motif' },
  { id: 'lazada', name: 'Lazada Wallet', shortName: 'Lazada', type: 'e-wallet', gradient: g(135, '#F57224', '#1A0E9C', '#0F0A5E'), pattern: 'waves', aliases: ['lazada'] },
  { id: 'tayocash', name: 'TayoCash', shortName: 'TayoCash', type: 'e-wallet', gradient: g(135, '#5A3FD8', '#3B23A8'), pattern: 'circle-motif', accent: '#FFB400', aliases: ['tayo cash'] },

  // ---- Traditional banks
  { id: 'bdo', name: 'BDO Unibank', shortName: 'BDO', type: 'traditional-bank', gradient: g(125, '#0045C8', '#0033A0', '#001F66'), pattern: 'diagonal-lines', accent: '#FFC72C', defaultNetwork: 'visa', aliases: ['bdo'] },
  { id: 'bpi', name: 'BPI', shortName: 'BPI', type: 'traditional-bank', gradient: g(135, '#E0262D', '#B11116', '#6E0A0D'), pattern: 'diagonal-lines', accent: '#E9C46A', defaultNetwork: 'mastercard', aliases: ['bank of the philippine islands', 'robinsons bank'] },
  { id: 'metrobank', name: 'Metrobank', shortName: 'Metrobank', type: 'traditional-bank', gradient: g(135, '#2F5FD0', '#1D3F9E', '#0F2466'), pattern: 'geometric', defaultNetwork: 'mastercard', aliases: ['metro bank', 'metropolitan bank'] },
  { id: 'pnb', name: 'Philippine National Bank', shortName: 'PNB', type: 'traditional-bank', gradient: g(135, '#123E86', '#0A2F6B', '#061C40'), pattern: 'geometric', accent: '#D7141A', defaultNetwork: 'mastercard', aliases: ['pnb'] },
  { id: 'landbank', name: 'LANDBANK', shortName: 'LANDBANK', type: 'traditional-bank', gradient: g(135, '#3FAE2A', '#007A33', '#004D20'), pattern: 'waves', accent: '#F5D000', aliases: ['land bank', 'land bank of the philippines'] },
  { id: 'dbp', name: 'Development Bank of the Philippines', shortName: 'DBP', type: 'traditional-bank', gradient: g(135, '#0065C2', '#00519E', '#00346A'), pattern: 'diagonal-lines', accent: '#FFD100', aliases: ['dbp'] },
  { id: 'chinabank', name: 'Chinabank', shortName: 'Chinabank', type: 'traditional-bank', gradient: g(135, '#F0262B', '#D7141A', '#8C0D10'), pattern: 'diagonal-lines', accent: '#E9C46A', aliases: ['china bank', 'china banking', 'cbc'] },
  { id: 'rcbc', name: 'RCBC', shortName: 'RCBC', type: 'traditional-bank', gradient: g(135, '#1FB5EA', '#0086C9', '#003A8C'), pattern: 'circle-motif', aliases: ['rizal commercial'] },
  { id: 'securitybank', name: 'Security Bank', shortName: 'Security Bank', type: 'traditional-bank', gradient: g(135, '#2A4A5E', '#1F3B4D', '#0E1E29'), pattern: 'diagonal-lines', accent: '#7CC242', aliases: ['securitybank'] },
  { id: 'unionbank', name: 'UnionBank', shortName: 'UnionBank', type: 'traditional-bank', gradient: g(135, '#FF8A1F', '#F26F00', '#C95F00'), pattern: 'geometric', aliases: ['union bank', 'citi'] },
  { id: 'eastwest', name: 'EastWest Bank', shortName: 'EastWest', type: 'traditional-bank', gradient: g(135, '#9B3BAE', '#6A2588', '#3B1257'), pattern: 'geometric', accent: '#F2C14E', aliases: ['east west', 'eastwest', 'komo'] },
  { id: 'psbank', name: 'PSBank', shortName: 'PSBank', type: 'traditional-bank', gradient: g(135, '#EE1C3B', '#D2002A', '#8E001C'), pattern: 'circle-motif', aliases: ['ps bank', 'philippine savings bank'] },
  { id: 'aub', name: 'Asia United Bank', shortName: 'AUB', type: 'traditional-bank', gradient: g(135, '#D6242D', '#B0101E', '#6E0A12'), pattern: 'geometric', accent: '#E8B44C', aliases: ['aub'] },
  { id: 'bankcom', name: 'Bank of Commerce', shortName: 'BankCom', type: 'traditional-bank', gradient: g(135, '#1C3277', '#0B1F5C', '#06123A'), pattern: 'diagonal-lines', accent: '#F6C700', aliases: ['bankcom'] },
  { id: 'pbcom', name: 'Philippine Bank of Communications', shortName: 'PBCOM', type: 'traditional-bank', gradient: g(135, '#E8212B', '#C30A14', '#7E0710'), pattern: 'geometric', aliases: ['pbcom'] },
  { id: 'sterling', name: 'Sterling Bank of Asia', shortName: 'Sterling', type: 'traditional-bank', gradient: g(135, '#2A86D1', '#1C6BB0', '#0B3D6B'), pattern: 'waves', aliases: ['sterling bank', 'sterling plus'] },
  { id: 'maybank', name: 'Maybank Philippines', shortName: 'Maybank', type: 'traditional-bank', gradient: g(135, '#FFD64F', '#FFC72C', '#E0A800'), pattern: 'circle-motif', textColor: '#111111', aliases: ['maybank'] },
  { id: 'ctbc', name: 'CTBC Bank Philippines', shortName: 'CTBC', type: 'traditional-bank', gradient: g(135, '#00857C', '#00524C'), pattern: 'geometric', accent: '#E60012', aliases: ['ctbc'] },
  { id: 'hsbc', name: 'HSBC Philippines', shortName: 'HSBC', type: 'traditional-bank', gradient: g(135, '#DB0011', '#8A000B', '#2A2A2A'), pattern: 'geometric', aliases: ['hsbc'] },

  // ---- Digital banks
  { id: 'gotyme', name: 'GoTyme Bank', shortName: 'GoTyme', type: 'digital-bank', gradient: g(135, '#3BEFF2', '#14D6E0', '#00AFC0'), pattern: 'streaks', textColor: '#0A0A0A', accent: '#0A0A0A', defaultNetwork: 'visa', aliases: ['go tyme'] },
  { id: 'mayabank', name: 'Maya Bank', shortName: 'Maya', type: 'digital-bank', gradient: g(150, '#111111', '#000000'), pattern: 'circle-motif', accent: '#3BE8A0', defaultNetwork: 'visa', aliases: ['maya bank', 'maya savings'] },
  { id: 'cimb', name: 'CIMB Bank Philippines', shortName: 'CIMB', type: 'digital-bank', gradient: g(135, '#FAFAFA', '#EDEDED'), pattern: 'none', textColor: '#111111', accent: '#EC1C24', defaultNetwork: 'mastercard', aliases: ['cimb'] },
  { id: 'maribank', name: 'MariBank (SeaBank)', shortName: 'MariBank', type: 'digital-bank', gradient: g(135, '#FF8A33', '#F26B0F', '#D45400'), pattern: 'waves', accent: '#7CC3FF', defaultNetwork: 'mastercard', aliases: ['mari bank', 'seabank', 'sea bank'] },
  { id: 'tonik', name: 'Tonik Digital Bank', shortName: 'Tonik', type: 'digital-bank', gradient: g(135, '#8D79FF', '#6C55F0', '#4B2FD9'), pattern: 'circle-motif', aliases: ['tonik'] },
  { id: 'unobank', name: 'UNO Digital Bank', shortName: 'UNO', type: 'digital-bank', gradient: g(135, '#3A2580', '#1C1450', '#0B0B2B'), pattern: 'geometric', accent: '#FF7A3D', aliases: ['uno bank', 'uno digital', 'unobank'] },
  { id: 'uniondigital', name: 'UnionDigital Bank', shortName: 'UnionDigital', type: 'digital-bank', gradient: g(135, '#7A5CC8', '#4E3693', '#2A1C5A'), pattern: 'waves', accent: '#FF8200', aliases: ['union digital', 'ud bank'] },
  { id: 'ownbank', name: 'OwnBank', shortName: 'OwnBank', type: 'digital-bank', gradient: g(135, '#262626', '#111111', '#000000'), pattern: 'streaks', accent: '#22C55E', aliases: ['own bank'] },
  { id: 'ofbank', name: 'Overseas Filipino Bank', shortName: 'OFBank', type: 'digital-bank', gradient: g(135, '#0067B1', '#00875A'), pattern: 'waves', accent: '#F5C400', aliases: ['ofbank', 'overseas filipino'] },

  // ---- Other financial providers
  { id: 'cebuana', name: 'Cebuana Lhuillier', shortName: 'Cebuana', type: 'other', gradient: g(135, '#1A5E8F', '#0E4A7B', '#062B4A'), pattern: 'circle-motif', accent: '#F5B400', aliases: ['cebuana', 'ecebuana'] },
  { id: 'mlhuillier', name: 'M Lhuillier', shortName: 'M Lhuillier', type: 'other', gradient: g(135, '#F02A31', '#D3141B', '#8E0E12'), pattern: 'diagonal-lines', accent: '#FFD700', aliases: ['mlhuillier', 'ml wallet', 'mcash'] },
  { id: 'palawanpawnshop', name: 'Palawan Pawnshop', shortName: 'Palawan', type: 'other', gradient: g(135, '#FFE04D', '#FFD200', '#F2B300'), pattern: 'waves', textColor: '#111111', accent: '#00843D', aliases: ['palawan express', 'palawan pawnshop', 'pera padala'], pad: true },
  { id: 'cardbank', name: 'CARD Bank', shortName: 'CARD Bank', type: 'other', gradient: g(135, '#2A37D6', '#1E2BC8', '#0F1677'), pattern: 'streaks', accent: '#FFD200', aliases: ['card bank', 'konek2card', 'card mri'] }
];

export const WALLET_PROVIDERS: readonly WalletProvider[] = ENTRIES.map((e) => ({
  ...e,
  defaultNetwork: e.defaultNetwork ?? 'none',
  logo: `assets/wallets/${e.id}.png`
}));

export const PROVIDER_TYPES: readonly [ProviderType, string][] = [
  ['e-wallet', 'E-wallets'],
  ['traditional-bank', 'Traditional banks'],
  ['digital-bank', 'Digital banks'],
  ['other', 'Other financial providers']
];

const BY_ID = new Map(WALLET_PROVIDERS.map((p) => [p.id, p]));
export const providerById = (id: string | undefined): WalletProvider | undefined => (id ? BY_ID.get(id) : undefined);
export const isProviderId = (v: unknown): v is string => typeof v === 'string' && (v === CUSTOM_PROVIDER || BY_ID.has(v));

/** The account type a provider's wallet usually is. */
export const providerKind = (p: WalletProvider): MoneyAccount['kind'] => (p.type === 'e-wallet' ? 'ewallet' : 'bank');

const keyOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
/** Longest names first, so "Maya Bank" wins over "Maya". */
const NAME_KEYS = WALLET_PROVIDERS.flatMap((p) => [p.name, p.shortName, p.id, ...(p.aliases ?? [])].map((n) => ({ key: keyOf(n), p })))
  .filter((x) => x.key.length >= 3)
  .sort((a, b) => b.key.length - a.key.length);

/** The provider named in some text ("BDO Savings", "My GCash"), if any. */
export function detectProvider(text: string): WalletProvider | undefined {
  const k = keyOf(text);
  if (!k) return undefined;
  const words = new Set(text.toLowerCase().split(/[^a-z0-9.]+/).map(keyOf));
  // Short names (BDO, UNO…) must be a whole word; longer ones may sit inside ("MyGCash").
  return NAME_KEYS.find((x) => (x.key.length < 4 ? words.has(x.key) : k.includes(x.key)))?.p;
}

// ------------------------------------------------------------- card look --

/** Everything the card needs to draw its face. */
export interface CardLook {
  background: string;
  pattern: CardPattern;
  /** Pattern colour. */
  accent: string;
  /** Text colour. */
  text: string;
  /** Darkest colour: the letter in the logo circle. */
  ink: string;
  /** Logo file to try (providers only). */
  logo?: string;
  /** Letter shown when there is no logo. */
  letter?: string;
  /** Logo is not a full square icon. */
  pad?: boolean;
  /** Provider whose drawn card face (CardArt) this look uses. */
  art?: string;
}

const PRESET_PATTERN: Record<WalletTheme, { pattern: CardPattern; accent?: string }> = {
  blue: { pattern: 'circle-motif' },
  red: { pattern: 'diagonal-lines', accent: '#F0C86E' },
  magenta: { pattern: 'sparkle' },
  orange: { pattern: 'waves' },
  black: { pattern: 'streaks' },
  green: { pattern: 'circle-motif' },
  purple: { pattern: 'letter' }
};

/** Look of one of the preset colour themes (Blue, Red…). */
export function presetLook(id: WalletTheme): CardLook {
  const t = WALLET_THEMES.find((x) => x.id === id)!;
  const p = PRESET_PATTERN[id];
  return { background: `linear-gradient(135deg, ${t.from}, ${t.to})`, pattern: p.pattern, accent: p.accent ?? '#ffffff', text: '#ffffff', ink: t.to };
}

/** Look of a provider's card. */
export function providerLook(p: WalletProvider): CardLook {
  const c = p.gradient.colors;
  const n = c.length;
  const stops = c.map((col, i) => `${col} ${Math.round((i / Math.max(1, n - 1)) * 100)}%`).join(', ');
  return {
    background: `linear-gradient(${p.gradient.angle}deg, ${stops})`,
    pattern: p.pattern,
    accent: p.accent ?? '#ffffff',
    text: p.textColor ?? '#ffffff',
    ink: p.textColor && p.textColor !== '#ffffff' ? p.textColor : c[n - 1]!,
    logo: p.logo,
    letter: p.shortName.trim()[0]?.toUpperCase(),
    pad: p.pad,
    art: p.id
  };
}

/** Cash on hand: a black card with a soft mint ring and a ₱ app icon. */
const PESO_ICON =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#fff"/><path d="M25 53V13h10.5a10.5 10.5 0 0 1 0 21H25" fill="none" stroke="#000" stroke-width="7.5" stroke-linejoin="round"/><path d="M15 21.5h35M15 28.5h35" stroke="#000" stroke-width="3.6"/></svg>'
  );
export const CASH_LOOK: CardLook = {
  background: 'linear-gradient(150deg, #1d1d1f, #000000)',
  pattern: 'ring',
  accent: '#34D399',
  text: '#ffffff',
  ink: '#000000',
  logo: PESO_ICON,
  letter: '₱'
};

type LookInput = Pick<MoneyAccount, 'id' | 'name' | 'kind'> & Partial<Pick<MoneyAccount, 'theme' | 'color' | 'providerId'>>;

/**
 * The look of a wallet card: a colour the user picked wins; else its provider's look;
 * else (custom wallets) the automatic preset, as before providers existed.
 */
export function accountLook(a: LookInput): CardLook {
  const p = providerById(a.providerId);
  const withLogo = (look: CardLook, q: WalletProvider | undefined): CardLook =>
    q ? { ...look, logo: q.logo, letter: q.shortName.trim()[0]?.toUpperCase(), pad: q.pad } : look;
    // Older wallets were never linked to a provider: find it from the name ("GCash", "BDO Savings")
  // so they get the bank's real card look and logo.
  const named = !a.providerId ? detectProvider(a.name) : undefined;
  // Cash keeps the cash look unless a colour was picked for it (the saved automatic one does not count).
  if (a.kind === 'cash' && !p && !named && (!isWalletTheme(a.theme) || a.theme === walletTheme({ ...a, theme: undefined }))) return CASH_LOOK;
  if (isWalletTheme(a.theme) && !named) return withLogo(presetLook(a.theme), p);
  if (p ?? named) return providerLook((p ?? named)!);
  return withLogo(presetLook(walletTheme(a)), named);
}

/** The network mark: the one chosen; else the provider's usual one; else by account type. */
export function accountNetwork(a: Pick<MoneyAccount, 'kind'> & Partial<Pick<MoneyAccount, 'network' | 'providerId'>>): CardNetwork {
  if (isCardNetwork(a.network)) return a.network;
  const p = providerById(a.providerId);
  if (p) return p.defaultNetwork;
  return walletNetwork(a);
}
