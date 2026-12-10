import { WALLET_THEMES, isCardNetwork, isWalletTheme, walletNetwork, walletTheme, type CardNetwork, type MoneyAccount, type WalletTheme } from './money';

// Philippine banks and e-wallets a wallet can be linked to (MoneyAccount.providerId).
// Picking one styles the card with that institution's colours automatically.
//
// Colours are approximate brand colours, drawn as gradients and patterns in CSS.
// No logos are drawn here: put your own logo files in
//   src/renderer/public/assets/wallets/{id}.png
// and they show on the card; without one the card shows a letter in a white circle.

export type ProviderType = 'e-wallet' | 'traditional-bank' | 'digital-bank' | 'rural-thrift';
export type CardPattern = 'circle-motif' | 'waves' | 'diagonal-lines' | 'sparkle' | 'streaks' | 'geometric' | 'letter' | 'none';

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
  /** Other names that mean this provider (lower case), for matching by name. */
  aliases?: string[];
}

/** Wallets not linked to a provider. */
export const CUSTOM_PROVIDER = 'custom';

type Entry = Omit<WalletProvider, 'logo' | 'defaultNetwork'> & { defaultNetwork?: WalletProvider['defaultNetwork'] };
const g = (angle: number, ...colors: string[]) => ({ angle, colors });

const ENTRIES: Entry[] = [
  // ---- E-wallets
  { id: 'gcash', name: 'GCash', shortName: 'GCash', type: 'e-wallet', gradient: g(135, '#007CFF', '#0047B3'), pattern: 'circle-motif', defaultNetwork: 'mastercard' },
  { id: 'maya', name: 'Maya', shortName: 'Maya', type: 'e-wallet', gradient: g(140, '#00B464', '#0A0A0A'), pattern: 'sparkle', defaultNetwork: 'visa', aliases: ['paymaya'] },
  { id: 'shopeepay', name: 'ShopeePay', shortName: 'ShopeePay', type: 'e-wallet', gradient: g(135, '#FF7337', '#EE4D2D'), pattern: 'waves', aliases: ['shopee'] },
  { id: 'grabpay', name: 'GrabPay', shortName: 'GrabPay', type: 'e-wallet', gradient: g(135, '#00B14F', '#00803A'), pattern: 'geometric', aliases: ['grab pay'] },
  { id: 'coinsph', name: 'Coins.ph', shortName: 'Coins', type: 'e-wallet', gradient: g(135, '#0D5BFF', '#002E8A'), pattern: 'geometric', aliases: ['coins'] },
  { id: 'paypal', name: 'PayPal', shortName: 'PayPal', type: 'e-wallet', gradient: g(135, '#009CDE', '#003087'), pattern: 'circle-motif' },
  { id: 'lazada', name: 'Lazada Wallet', shortName: 'Lazada', type: 'e-wallet', gradient: g(135, '#F57224', '#1A0E9C', '#0F0A5E'), pattern: 'waves', aliases: ['lazada'] },
  { id: 'palawanpay', name: 'PalawanPay', shortName: 'PalawanPay', type: 'e-wallet', gradient: g(135, '#1E7A3C', '#0B4A22'), pattern: 'waves', accent: '#F5C400', aliases: ['palawan'] },
  { id: 'tayocash', name: 'TayoCash', shortName: 'TayoCash', type: 'e-wallet', gradient: g(135, '#3FB6E8', '#1565C0'), pattern: 'circle-motif', aliases: ['tayo cash'] },

  // ---- Traditional banks
  { id: 'bdo', name: 'BDO Unibank', shortName: 'BDO', type: 'traditional-bank', gradient: g(125, '#0045C8', '#0033A0', '#001F66'), pattern: 'diagonal-lines', accent: '#FFC72C', defaultNetwork: 'visa', aliases: ['bdo'] },
  { id: 'bpi', name: 'BPI', shortName: 'BPI', type: 'traditional-bank', gradient: g(135, '#C8161C', '#B11116', '#6E0A0D'), pattern: 'diagonal-lines', accent: '#E9C46A', defaultNetwork: 'mastercard', aliases: ['bank of the philippine islands', 'robinsons bank'] },
  { id: 'metrobank', name: 'Metrobank', shortName: 'Metrobank', type: 'traditional-bank', gradient: g(135, '#0055A5', '#003366'), pattern: 'geometric', aliases: ['metro bank'] },
  { id: 'landbank', name: 'Landbank', shortName: 'Landbank', type: 'traditional-bank', gradient: g(135, '#007A33', '#004D20'), pattern: 'waves', accent: '#F5D000', aliases: ['land bank'] },
  { id: 'pnb', name: 'PNB', shortName: 'PNB', type: 'traditional-bank', gradient: g(135, '#123E86', '#0A2F6B', '#061C40'), pattern: 'geometric', accent: '#D7141A', aliases: ['philippine national bank'] },
  { id: 'securitybank', name: 'Security Bank', shortName: 'Security Bank', type: 'traditional-bank', gradient: g(135, '#00A651', '#006B34'), pattern: 'diagonal-lines', aliases: ['securitybank'] },
  { id: 'unionbank', name: 'UnionBank', shortName: 'UnionBank', type: 'traditional-bank', gradient: g(135, '#FF8200', '#C95F00'), pattern: 'geometric', aliases: ['union bank', 'citi'] },
  { id: 'rcbc', name: 'RCBC', shortName: 'RCBC', type: 'traditional-bank', gradient: g(135, '#00A3E0', '#003A8C'), pattern: 'circle-motif' },
  { id: 'chinabank', name: 'China Bank', shortName: 'China Bank', type: 'traditional-bank', gradient: g(135, '#D7141A', '#8C0D10'), pattern: 'diagonal-lines', accent: '#E9C46A', aliases: ['chinabank', 'china banking'] },
  { id: 'eastwest', name: 'EastWest', shortName: 'EastWest', type: 'traditional-bank', gradient: g(135, '#5B2D8E', '#2E1550'), pattern: 'geometric', accent: '#C9A0FF', aliases: ['east west', 'komo'] },
  { id: 'dbp', name: 'DBP', shortName: 'DBP', type: 'traditional-bank', gradient: g(135, '#0065C2', '#00519E', '#00346A'), pattern: 'diagonal-lines', accent: '#FFD100', aliases: ['development bank of the philippines'] },
  { id: 'aub', name: 'AUB', shortName: 'AUB', type: 'traditional-bank', gradient: g(135, '#7A1E2B', '#3F0F16'), pattern: 'geometric', aliases: ['asia united bank'] },
  { id: 'bankcom', name: 'Bank of Commerce', shortName: 'BankCom', type: 'traditional-bank', gradient: g(135, '#1B4F9C', '#0B2B5C'), pattern: 'diagonal-lines', accent: '#E53935', aliases: ['bankcom'] },
  { id: 'pbcom', name: 'PBCOM', shortName: 'PBCOM', type: 'traditional-bank', gradient: g(135, '#0A6EB4', '#063F69'), pattern: 'geometric' },
  { id: 'maybank', name: 'Maybank Philippines', shortName: 'Maybank', type: 'traditional-bank', gradient: g(135, '#FFD64F', '#FFC72C', '#E0A800'), pattern: 'circle-motif', textColor: '#111111', aliases: ['maybank'] },
  { id: 'ctbc', name: 'CTBC Bank Philippines', shortName: 'CTBC', type: 'traditional-bank', gradient: g(135, '#00857C', '#00524C'), pattern: 'geometric', accent: '#E60012', aliases: ['ctbc'] },
  { id: 'hsbc', name: 'HSBC Philippines', shortName: 'HSBC', type: 'traditional-bank', gradient: g(135, '#DB0011', '#8A000B', '#2A2A2A'), pattern: 'geometric', aliases: ['hsbc'] },

  // ---- Digital banks
  { id: 'gotyme', name: 'GoTyme Bank', shortName: 'GoTyme', type: 'digital-bank', gradient: g(135, '#1A1A1A', '#0A0A0A'), pattern: 'streaks', accent: '#00E5D1', defaultNetwork: 'visa', aliases: ['go tyme'] },
  // SeaBank Philippines now goes by MariBank.
  { id: 'maribank', name: 'MariBank', shortName: 'MariBank', type: 'digital-bank', gradient: g(135, '#FF9A3C', '#FF6A13'), pattern: 'waves', defaultNetwork: 'mastercard', aliases: ['mari bank', 'seabank', 'sea bank'] },
  { id: 'mayabank', name: 'Maya Bank', shortName: 'Maya', type: 'digital-bank', gradient: g(140, '#00B464', '#0A0A0A'), pattern: 'sparkle', defaultNetwork: 'visa', aliases: ['maya bank'] },
  { id: 'tonik', name: 'Tonik', shortName: 'Tonik', type: 'digital-bank', gradient: g(135, '#A87BFF', '#6C2BD9'), pattern: 'circle-motif' },
  { id: 'uniondigital', name: 'UnionDigital Bank', shortName: 'UnionDigital', type: 'digital-bank', gradient: g(135, '#FF8200', '#E0611A', '#00A6A6'), pattern: 'waves', aliases: ['union digital'] },
  { id: 'unobank', name: 'UNObank', shortName: 'UNO', type: 'digital-bank', gradient: g(135, '#6A2FA3', '#4B1E78', '#2C1048'), pattern: 'geometric', aliases: ['uno bank', 'uno digital'] },
  { id: 'ofbank', name: 'Overseas Filipino Bank', shortName: 'OFBank', type: 'digital-bank', gradient: g(135, '#0067B1', '#00875A'), pattern: 'waves', aliases: ['ofbank', 'overseas filipino'] },
  { id: 'cimb', name: 'CIMB Bank PH', shortName: 'CIMB', type: 'digital-bank', gradient: g(135, '#EC1C24', '#8C0D10'), pattern: 'diagonal-lines' },

  // ---- Rural / thrift banks
  { id: 'psbank', name: 'PSBank', shortName: 'PSBank', type: 'rural-thrift', gradient: g(135, '#0067B1', '#003D6B'), pattern: 'circle-motif', aliases: ['ps bank', 'philippine savings bank'] }
];

export const WALLET_PROVIDERS: readonly WalletProvider[] = ENTRIES.map((e) => ({
  ...e,
  defaultNetwork: e.defaultNetwork ?? 'none',
  logo: `assets/wallets/${e.id}.png`
}));

export const PROVIDER_TYPES: readonly [ProviderType, string][] = [
  ['e-wallet', 'E-wallets'],
  ['traditional-bank', 'Banks'],
  ['digital-bank', 'Digital banks'],
  ['rural-thrift', 'Rural & thrift banks']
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
    letter: p.shortName.trim()[0]?.toUpperCase()
  };
}

type LookInput = Pick<MoneyAccount, 'id' | 'name' | 'kind'> & Partial<Pick<MoneyAccount, 'theme' | 'color' | 'providerId'>>;

/**
 * The look of a wallet card: a colour the user picked wins; else its provider's look;
 * else (custom wallets) the automatic preset, as before providers existed.
 */
export function accountLook(a: LookInput): CardLook {
  const p = providerById(a.providerId);
  const withLogo = (look: CardLook, q: WalletProvider | undefined): CardLook =>
    q ? { ...look, logo: q.logo, letter: q.shortName.trim()[0]?.toUpperCase() } : look;
  // Older wallets were never linked to a provider: find it from the name ("GCash", "BDO Savings")
  // so they get the real logo too, keeping the colours they already had.
  const named = !a.providerId ? detectProvider(a.name) : undefined;
  if (isWalletTheme(a.theme)) return withLogo(presetLook(a.theme), p ?? named);
  if (p) return providerLook(p);
  return withLogo(presetLook(walletTheme(a)), named);
}

/** The network mark: the one chosen; else the provider's usual one; else by account type. */
export function accountNetwork(a: Pick<MoneyAccount, 'kind'> & Partial<Pick<MoneyAccount, 'network' | 'providerId'>>): CardNetwork {
  if (isCardNetwork(a.network)) return a.network;
  const p = providerById(a.providerId);
  if (p) return p.defaultNetwork;
  return walletNetwork(a);
}
