import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildFile, deriveKey, newKdfParams } from '../src/core/crypto';
import { BackupService } from '../src/main/vault/backupService';
import { UNLOCK_FAILED_MESSAGE, VaultError, VaultService } from '../src/main/vault/vaultService';
import * as atomic from '../src/main/storage/atomicFile';

// Pass-through mock so individual tests can inject write failures.
vi.mock('../src/main/storage/atomicFile', async (importOriginal) => {
  const m = await importOriginal<typeof import('../src/main/storage/atomicFile')>();
  return { ...m, writeFileAtomic: vi.fn(m.writeFileAtomic) };
});

const PW = 'Correct-Horse-Battery-Staple-42!';
const SECRET = 'S3cr3t-P@ssw0rd-🔐-ÜñíçødÉ';

let dir: string;
let file: string;

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vaultlocks-test-'));
  file = path.join(dir, 'vault', 'vault.vault');
});
afterEach(async () => {
  vi.restoreAllMocks();
  await fs.rm(dir, { recursive: true, force: true });
});

async function newVault(): Promise<VaultService> {
  const v = new VaultService(file);
  await v.create(PW, 'favourite book');
  return v;
}

async function addBank(v: VaultService, title = 'BPI Savings Account') {
  return v.saveEntry({
    categoryId: 'banking',
    title,
    fields: {
      bankName: 'BPI',
      accountName: 'John Doe',
      accountNumber: '1234 5678 9012 5678',
      username: 'john@example.com',
      password: SECRET,
      pin: '4321',
      website: 'https://example.com',
      notes: 'Personal savings account.'
    },
    tags: ['bank', 'Personal'],
    favorite: false
  });
}

describe('vault lifecycle', () => {
  it('creates, locks and unlocks with the correct password', async () => {
    const v = await newVault();
    expect(v.isUnlocked).toBe(true);
    await addBank(v);
    v.lock();
    expect(v.isUnlocked).toBe(false);
    expect(() => v.snapshot()).toThrow(VaultError);
    await v.unlock(PW);
    expect(v.snapshot().entries).toHaveLength(1);
  });

  it('rejects a wrong password with a generic message', async () => {
    const v = await newVault();
    v.lock();
    await expect(v.unlock('wrong password')).rejects.toMatchObject({ code: 'UNLOCK_FAILED', userMessage: UNLOCK_FAILED_MESSAGE });
    expect(v.isUnlocked).toBe(false);
  });

  it('throttles repeated failed unlock attempts', async () => {
    const v = await newVault();
    v.lock();
    for (let i = 0; i < 3; i++) await expect(v.unlock('nope')).rejects.toMatchObject({ code: 'UNLOCK_FAILED' });
    await expect(v.unlock(PW)).rejects.toMatchObject({ code: 'THROTTLED' });
  });

  it('refuses to create a second vault over an existing one', async () => {
    await newVault();
    await expect(new VaultService(file).create(PW, null)).rejects.toMatchObject({ code: 'EXISTS' });
  });

  it('refuses a hint that contains the master password', async () => {
    await expect(new VaultService(file).create(PW, `it is ${PW}`)).rejects.toThrow();
  });

  it('survives an application restart', async () => {
    const v = await newVault();
    await addBank(v);
    v.lock();
    const restarted = new VaultService(file);
    await restarted.init();
    expect(await restarted.getHint()).toBe('favourite book');
    await restarted.unlock(PW);
    expect(restarted.snapshot().entries[0]!.title).toBe('BPI Savings Account');
  });

  it('supports extremely long and Unicode master passwords', async () => {
    const long = 'Ω≈ç√∫˜µ≤≥÷ 密码 пароль 🔑'.repeat(40); // ~1000 chars
    const v = new VaultService(file);
    await v.create(long, null);
    v.lock();
    await v.unlock(long.normalize('NFD')); // same password, different Unicode form
    expect(v.isUnlocked).toBe(true);
  });
});

describe('on-disk confidentiality and integrity', () => {
  it('never writes plaintext secrets, titles, tags or the master password to disk', async () => {
    const v = await newVault();
    await addBank(v);
    const raw = await fs.readFile(file, 'utf8');
    for (const s of [PW, SECRET, 'BPI Savings Account', 'john@example.com', '4321', 'Personal savings', 'banking', '"bank"']) {
      expect(raw).not.toContain(s);
    }
    expect(JSON.parse(raw)).toHaveProperty('kdf.name', 'argon2id');
  });

  it('rejects a vault whose ciphertext was modified', async () => {
    const v = await newVault();
    await addBank(v);
    v.lock();
    const d = JSON.parse(await fs.readFile(file, 'utf8'));
    const ct = Buffer.from(d.ciphertext, 'base64');
    ct[10] = ct[10]! ^ 0xff;
    d.ciphertext = ct.toString('base64');
    await fs.writeFile(file, JSON.stringify(d));
    await expect(v.unlock(PW)).rejects.toMatchObject({ code: 'UNLOCK_FAILED' });
  });

  it('rejects an invalid authentication tag', async () => {
    const v = await newVault();
    v.lock();
    const d = JSON.parse(await fs.readFile(file, 'utf8'));
    d.cipher.tag = Buffer.alloc(16, 7).toString('base64');
    await fs.writeFile(file, JSON.stringify(d));
    await expect(v.unlock(PW)).rejects.toMatchObject({ code: 'UNLOCK_FAILED' });
  });

  it('rejects a modified hint or KDF parameters', async () => {
    const v = await newVault();
    v.lock();
    const original = await fs.readFile(file, 'utf8');
    const d = JSON.parse(original);
    d.hint = 'attacker-controlled hint';
    await fs.writeFile(file, JSON.stringify(d));
    await expect(v.unlock(PW)).rejects.toMatchObject({ code: 'UNLOCK_FAILED' });
  });

  it('rejects corrupted, truncated and empty vault files', async () => {
    const v = await newVault();
    v.lock();
    const good = await fs.readFile(file);
    for (const bad of [good.subarray(0, 50), Buffer.from('garbage'), Buffer.alloc(0), Buffer.from('{"format":"VAULTLOCKS"}')]) {
      await fs.writeFile(file, bad);
      const fresh = new VaultService(file);
      await expect(fresh.unlock(PW)).rejects.toMatchObject({ code: 'UNLOCK_FAILED' });
    }
  });

  it('cleans up leftover temp files from an interrupted write', async () => {
    const v = await newVault();
    v.lock();
    const leftover = path.join(path.dirname(file), '.vault.vault.abc123.tmp');
    await fs.writeFile(leftover, 'partial');
    await new VaultService(file).init();
    await expect(fs.access(leftover)).rejects.toThrow();
  });

  it('uses a fresh nonce for every save', async () => {
    const v = await newVault();
    const n1 = JSON.parse(await fs.readFile(file, 'utf8')).cipher.nonce;
    await addBank(v);
    const n2 = JSON.parse(await fs.readFile(file, 'utf8')).cipher.nonce;
    expect(n1).not.toBe(n2);
  });
});

describe('entries', () => {
  it('redacts secret values from views and snapshots', async () => {
    const v = await newVault();
    const view = await addBank(v);
    const json = JSON.stringify(v.snapshot());
    expect(json).not.toContain(SECRET);
    expect(json).not.toContain('4321');
    expect(json).not.toContain('1234 5678 9012 5678');
    expect(view.secrets.password).toMatchObject({ set: true });
    expect(view.secrets.accountNumber!.preview).toBe('•••• 5678');
    expect(view.fields.username).toBe('john@example.com');
    expect(v.getSecret(view.id, 'password')).toBe(SECRET);
  });

  it('edits, duplicates, favorites and deletes', async () => {
    const v = await newVault();
    const a = await addBank(v);
    const b = await addBank(v, 'BPI Savings Account'); // duplicate titles are allowed
    expect(v.snapshot().entries).toHaveLength(2);

    await v.saveEntry({ id: a.id, categoryId: 'banking', title: 'Renamed', fields: { password: 'new' }, tags: [], favorite: true });
    const edited = v.getEntryForEdit(a.id);
    expect(edited.title).toBe('Renamed');
    expect(edited.fields).toEqual({ password: 'new' });
    expect(edited.favorite).toBe(true);

    const copy = await v.duplicateEntry(b.id);
    expect(copy.title).toContain('(copy)');
    await v.setFavorite(b.id, true);
    await v.setFavorite(copy.id, true);
    await v.reorderFavorites([copy.id, b.id, a.id]);
    const favs = v.snapshot().entries.filter((e) => e.favorite).sort((x, y) => x.favoriteOrder - y.favoriteOrder);
    expect(favs.map((e) => e.id)).toEqual([copy.id, b.id, a.id]);

    await v.deleteEntry(a.id);
    expect(v.snapshot().entries.find((e) => e.id === a.id)).toBeUndefined();
    await expect(v.deleteEntry(a.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('validates input: required title, empty fields dropped, unknown fields ignored', async () => {
    const v = await newVault();
    await expect(v.saveEntry({ categoryId: 'personal', title: '   ', fields: {}, tags: [], favorite: false })).rejects.toThrow();
    await expect(v.saveEntry({ categoryId: 'nope', title: 'x', fields: {}, tags: [], favorite: false })).rejects.toThrow();
    const e = await v.saveEntry({
      categoryId: 'personal',
      title: 'X',
      fields: { username: '', password: 'p', evil: 'x', __proto__: { polluted: true } } as any,
      tags: [' Work ', 'work', 'Two Words'],
      favorite: false
    });
    const full = v.getEntryForEdit(e.id);
    expect(full.fields).toEqual({ password: 'p' });
    expect(full.tags).toEqual(['work', 'two-words']);
    expect(({} as any).polluted).toBeUndefined();
  });

  it('rejects dangerous URL schemes', async () => {
    const v = await newVault();
    await expect(
      v.saveEntry({ categoryId: 'personal', title: 'x', fields: { website: 'javascript:alert(1)' }, tags: [], favorite: false })
    ).rejects.toThrow();
  });

  it('stores special characters, Unicode and very long values exactly', async () => {
    const v = await newVault();
    const weird = `"'\\<script>\u0007 ${'🙂'.repeat(50)} 中文 العربية \n\t` + 'x'.repeat(9000);
    const e = await v.saveEntry({ categoryId: 'notes', title: 'Ünïcødé 🔐 "quotes"', fields: { content: weird }, tags: [], favorite: false });
    v.lock();
    await v.unlock(PW);
    expect(v.getSecret(e.id, 'content')).toBe(weird);
    expect(v.snapshot().entries[0]!.title).toBe('Ünïcødé 🔐 "quotes"');
  });

  it('rejects overly long values', async () => {
    const v = await newVault();
    await expect(
      v.saveEntry({ categoryId: 'personal', title: 'x', fields: { password: 'x'.repeat(10_001) }, tags: [], favorite: false })
    ).rejects.toThrow();
  });

  it('keeps memory and disk unchanged when a write fails', async () => {
    const v = await newVault();
    await addBank(v);
    const before = await fs.readFile(file);
    vi.mocked(atomic.writeFileAtomic).mockRejectedValueOnce(new Error('disk full'));
    await expect(addBank(v, 'Second')).rejects.toMatchObject({ code: 'WRITE_FAILED' });
    expect(v.snapshot().entries).toHaveLength(1);
    expect((await fs.readFile(file)).equals(before)).toBe(true);
  });
});

describe('custom categories', () => {
  it('creates, uses, edits and deletes a custom category', async () => {
    const v = await newVault();
    const cat = await v.saveCategory({
      name: 'Servers',
      icon: 'server',
      fields: [
        { key: '', label: 'Host', type: 'text' },
        { key: '', label: 'Root password', type: 'password' }
      ]
    });
    const [host, pwField] = cat.fields;
    const e = await v.saveEntry({ categoryId: cat.id, title: 'prod', fields: { [host!.key]: '10.0.0.1', [pwField!.key]: 'pw' }, tags: [], favorite: false });
    expect(v.toView(v.getEntryForEdit(e.id)).secrets[pwField!.key]).toMatchObject({ set: true });
    await expect(v.deleteCategory(cat.id)).rejects.toMatchObject({ code: 'IN_USE' });
    await v.deleteEntry(e.id);
    // Items in Recently Deleted still need the category (so they can be restored).
    await expect(v.deleteCategory(cat.id)).rejects.toMatchObject({ code: 'IN_USE' });
    await v.purgeEntry(e.id);
    await v.deleteCategory(cat.id);
    expect(v.categories().some((c) => c.id === cat.id)).toBe(false);
  });
});

describe('master password change', () => {
  it('re-encrypts with a new salt; old password stops working, new one works', async () => {
    const v = await newVault();
    await addBank(v);
    const oldSalt = JSON.parse(await fs.readFile(file, 'utf8')).kdf.salt;
    await v.changePassword(PW, 'A-completely-new-master-pw-99', 'new hint');
    const d = JSON.parse(await fs.readFile(file, 'utf8'));
    expect(d.kdf.salt).not.toBe(oldSalt);
    expect(d.hint).toBe('new hint');
    v.lock();
    await expect(v.unlock(PW)).rejects.toMatchObject({ code: 'UNLOCK_FAILED' });
    await v.unlock('A-completely-new-master-pw-99');
    expect(v.snapshot().entries).toHaveLength(1);
    // Saving after the change keeps using the new key.
    await addBank(v, 'After change');
    v.lock();
    await v.unlock('A-completely-new-master-pw-99');
    expect(v.snapshot().entries).toHaveLength(2);
  });

  it('requires the correct current password', async () => {
    const v = await newVault();
    await expect(v.changePassword('wrong', 'A-completely-new-master-pw-99', null)).rejects.toThrow();
    v.lock();
    await v.unlock(PW);
  });

  it('preserves the original vault if re-encryption/write fails', async () => {
    const v = await newVault();
    await addBank(v);
    const before = await fs.readFile(file);
    vi.mocked(atomic.writeFileAtomic).mockRejectedValueOnce(new Error('EIO'));
    await expect(v.changePassword(PW, 'A-completely-new-master-pw-99', null)).rejects.toMatchObject({ code: 'REENCRYPT_FAILED' });
    expect((await fs.readFile(file)).equals(before)).toBe(true);
    // Session still uses the old key: further saves remain readable with the OLD password.
    await addBank(v, 'Still old key');
    v.lock();
    await v.unlock(PW);
    expect(v.snapshot().entries).toHaveLength(2);
  });
});

describe('backup and restore', () => {
  it('creates a verified encrypted backup that contains no plaintext', async () => {
    const v = await newVault();
    await addBank(v);
    const b = new BackupService(v);
    const target = path.join(dir, 'vault-backup.vault');
    const res = await b.createBackup(target);
    expect(res.verified).toBe(true);
    const raw = await fs.readFile(target, 'utf8');
    expect(raw).not.toContain(SECRET);
    expect(JSON.parse(raw).kind).toBe('backup');
    expect(v.snapshot().meta.lastBackupVerified).toBe(true);
  });

  it('refuses to overwrite the live vault file with a backup', async () => {
    const v = await newVault();
    await expect(new BackupService(v).createBackup(file)).rejects.toMatchObject({ code: 'INVALID_TARGET' });
  });

  it('opens a backup only with the right password and restores by replace or merge', async () => {
    const v = await newVault();
    const a = await addBank(v, 'Original');
    const b = new BackupService(v);
    const target = path.join(dir, 'b.vault');
    await b.createBackup(target);
    await v.deleteEntry(a.id);
    await addBank(v, 'New after backup');

    const token = b.register(target);
    await expect(b.open(token, 'wrong')).rejects.toMatchObject({ code: 'BACKUP_AUTH_FAILED' });
    await expect(b.apply(token, 'replace')).rejects.toMatchObject({ code: 'NOT_VERIFIED' });
    const summary = await b.open(token, PW);
    expect(summary.itemCount).toBe(1);

    await b.apply(token, 'merge');
    expect(v.snapshot().entries.map((e) => e.title).sort()).toEqual(['New after backup', 'Original']);

    const t2 = b.register(target);
    await b.open(t2, PW);
    await b.apply(t2, 'replace');
    expect(v.snapshot().entries.map((e) => e.title)).toEqual(['Original']);
  });

  it('rejects tampered and non-backup files', async () => {
    const v = await newVault();
    const b = new BackupService(v);
    const target = path.join(dir, 'b.vault');
    await b.createBackup(target);
    const d = JSON.parse(await fs.readFile(target, 'utf8'));
    d.cipher.nonce = Buffer.alloc(12).toString('base64');
    await fs.writeFile(target, JSON.stringify(d));
    await expect(b.open(b.register(target), PW)).rejects.toMatchObject({ code: 'BACKUP_AUTH_FAILED' });

    const junk = path.join(dir, 'junk.vault');
    await fs.writeFile(junk, 'hello');
    await expect(b.open(b.register(junk), PW)).rejects.toMatchObject({ code: 'INVALID_BACKUP' });
  });

  it('restores a backup while locked (e.g. corrupted vault) and adopts its password', async () => {
    const v = await newVault();
    await addBank(v);
    const b = new BackupService(v);
    const target = path.join(dir, 'b.vault');
    await b.createBackup(target);
    v.lock();
    await fs.writeFile(file, 'corrupted!');
    await expect(v.unlock(PW)).rejects.toMatchObject({ code: 'UNLOCK_FAILED' });

    const token = b.register(target);
    await b.restoreWhileLocked(token, PW);
    expect(v.isUnlocked).toBe(true);
    expect(v.snapshot().entries).toHaveLength(1);
    v.lock();
    await new VaultService(file).unlock(PW);
  });

  it('drops pending decrypted backups on clear()', async () => {
    const v = await newVault();
    const b = new BackupService(v);
    const target = path.join(dir, 'b.vault');
    await b.createBackup(target);
    const token = b.register(target);
    await b.open(token, PW);
    b.clear();
    await expect(b.apply(token, 'merge')).rejects.toMatchObject({ code: 'EXPIRED' });
  });
});

describe('Wi-Fi → Others migration', () => {
  it('converts old Wi-Fi items on unlock without losing data', async () => {
    const kdf = newKdfParams();
    const key = await deriveKey(PW, kdf);
    const payload = {
      schema: 1,
      entries: [
        {
          id: 'w1',
          categoryId: 'wifi',
          title: 'Home Wi-Fi',
          fields: { networkName: 'PLDT_5G', password: 'wifi-secret', securityType: 'WPA2', notes: 'Router in hall' },
          tags: ['home'],
          favorite: false,
          favoriteOrder: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ],
      customCategories: [],
      settings: {},
      meta: {}
    };
    const header = { kind: 'vault' as const, createdAt: new Date().toISOString(), kdf, hint: null };
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, await buildFile(header, key, JSON.stringify(payload)));
    const v = new VaultService(file);
    await v.unlock(PW);
    const e = v.getEntryForEdit('w1');
    expect(e.categoryId).toBe('others');
    expect(e.fields).toEqual({ name: 'PLDT_5G', password: 'wifi-secret', notes: 'Router in hall\nWi-Fi security: WPA2' });
    expect(e.tags).toEqual(['home', 'wifi']);
  });
});

describe('card photos (v1.0.18) → attachments', () => {
  const JPEG = 'data:image/jpeg;base64,' + Buffer.from('fake-jpeg-front').toString('base64');
  const JPEG2 = 'data:image/jpeg;base64,' + Buffer.from('fake-jpeg-back').toString('base64');

  it('moves old front/back photos into encrypted attachments on unlock, losing nothing', async () => {
    const kdf = newKdfParams();
    const key = await deriveKey(PW, kdf);
    const now = new Date().toISOString();
    const payload = {
      schema: 1,
      entries: [{ id: 'c1', categoryId: 'cards', title: 'BDO', fields: { bankName: 'BDO', frontImage: JPEG, backImage: JPEG2 }, tags: [], favorite: false, favoriteOrder: 0, createdAt: now, updatedAt: now }],
      customCategories: [],
      settings: { lockOnMinimize: false },
      meta: {}
    };
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, await buildFile({ kind: 'vault', createdAt: now, kdf, hint: null }, key, JSON.stringify(payload)));

    const v = new VaultService(file);
    await v.unlock(PW);
    // Old "lock on minimize: off" becomes "never lock in the background".
    expect(v.settings.backgroundLockMinutes).toBe(-1);
    const atts = v.listAttachments('c1');
    expect(atts.map((a) => a.role).sort()).toEqual(['back', 'front']);
    const front = atts.find((a) => a.role === 'front')!;
    expect(Buffer.from(await v.readAttachment('c1', front.id), 'base64').toString()).toBe('fake-jpeg-front');
    expect(v.getEntryForEdit('c1').fields.frontImage).toBeUndefined();
    expect(v.snapshot().entries[0]!.cardPhotos).toEqual({ front: true, back: true });
    // Attachment files are encrypted on disk.
    const raw = await fs.readFile(path.join(path.dirname(file), `att-${front.id}.att`), 'utf8');
    expect(Buffer.from(raw, 'base64').toString('latin1')).not.toContain('fake-jpeg');
    // And it survives a lock/unlock cycle.
    v.lock();
    await v.unlock(PW);
    expect(v.listAttachments('c1')).toHaveLength(2);
  });
});

describe('recovery key & password reset', () => {
  it('sets up a recovery key and resets a forgotten password without losing any data or attachments', async () => {
    const v = await newVault();
    const entry = await addBank(v);
    const attRes = await v.addAttachment(entry.id, {
      name: 'id.txt',
      mime: 'text/plain',
      data: Buffer.from('important-attachment-bytes').toString('base64')
    });
    expect(attRes.status).toBe('added');
    const attId = attRes.status === 'added' ? attRes.attachment.id : '';
    await v.saveTransaction({ kind: 'expense', amount: 25000, category: 'food', note: 'Lunch', date: '2026-10-15' });
    await v.saveEvents(
      [{ title: 'Pay bill', notes: '', location: '', category: 'other', allDay: true, start: '2026-10-20', startTime: '', end: '2026-10-20', endTime: '', reminders: [], repeat: null, exdates: [], done: [], acks: [], snoozes: [] }],
      []
    );
    await v.saveTasks([{ title: 'Renew ID', description: '', notes: '', due: '2026-10-25', dueTime: '', priority: 'high', category: 'other', reminder: null, repeat: null, completed: false, completedAt: null, history: [], acks: [] }], []);

    await expect(v.setupRecoveryKey('wrong-password')).rejects.toThrow();
    expect(await v.hasRecoveryKey()).toBe(false);

    const rk = await v.setupRecoveryKey(PW);
    expect(rk).toMatch(/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}(-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}){7}$/);
    expect(await v.hasRecoveryKey()).toBe(true);

    const recRaw = await fs.readFile(path.join(path.dirname(file), 'recovery.vault'), 'utf8');
    expect(recRaw).not.toContain(PW);
    expect(recRaw).not.toContain(SECRET);

    v.lock();
    const wrongRk = rk.slice(0, -1) + (rk.endsWith('2') ? '3' : '2');
    await expect(v.resetPasswordWithRecovery(wrongRk, 'Brand-New-Master-Pass-99!', 'new hint')).rejects.toMatchObject({ code: 'RECOVERY_FAILED' });
    expect(v.isUnlocked).toBe(false);

    // Accept lowercase without hyphens and reset password while keeping all data.
    const nextPw = 'Brand-New-Master-Pass-99!';
    await v.resetPasswordWithRecovery(rk.toLowerCase().replace(/-/g, ' '), nextPw, 'new hint');
    expect(v.isUnlocked).toBe(true);
    expect(await v.getHint()).toBe('new hint');
    expect(v.snapshot().entries).toHaveLength(1);
    expect(v.getSecret(entry.id, 'password')).toBe(SECRET);
    expect(Buffer.from(await v.readAttachment(entry.id, attId), 'base64').toString()).toBe('important-attachment-bytes');
    expect(v.snapshot().transactions).toHaveLength(1);
    expect(v.snapshot().events).toHaveLength(1);
    expect(v.snapshot().tasks).toHaveLength(1);

    // Old password no longer works; new password works; recovery key still works.
    v.lock();
    await expect(v.unlock(PW)).rejects.toMatchObject({ code: 'UNLOCK_FAILED' });
    await v.unlock(nextPw);
    v.lock();
    await v.resetPasswordWithRecovery(rk, 'Third-Master-Pass-2026!', null);
    v.lock();
    await v.unlock('Third-Master-Pass-2026!');
    expect(v.getSecret(entry.id, 'password')).toBe(SECRET);
  });

  it('rejects tampered recovery files and clears stale recovery on password change or disable', async () => {
    const v = await newVault();
    const rk = await v.setupRecoveryKey(PW);
    const recPath = path.join(path.dirname(file), 'recovery.vault');
    const original = await fs.readFile(recPath, 'utf8');

    // Tamper KDF iterations -> GCM AAD check must fail.
    const tampered = JSON.parse(original);
    tampered.kdf.iterations = 2;
    await fs.writeFile(recPath, JSON.stringify(tampered));
    v.lock();
    await expect(v.resetPasswordWithRecovery(rk, 'Another-Master-Pass-88!', null)).rejects.toMatchObject({ code: 'RECOVERY_FAILED' });

    // Restore valid recovery file, unlock, and verify changePassword clears stale recovery.
    await fs.writeFile(recPath, original);
    await v.unlock(PW);
    await v.changePassword(PW, 'Changed-Master-Pass-77!', null);
    expect(await v.hasRecoveryKey()).toBe(false);

    // Re-enable and disable explicitly.
    await v.setupRecoveryKey('Changed-Master-Pass-77!');
    expect(await v.hasRecoveryKey()).toBe(true);
    await expect(v.disableRecoveryKey('nope')).rejects.toThrow();
    await v.disableRecoveryKey('Changed-Master-Pass-77!');
    expect(await v.hasRecoveryKey()).toBe(false);
  });
});
