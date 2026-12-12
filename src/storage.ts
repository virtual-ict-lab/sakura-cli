import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import type { BrowserContext } from 'playwright-core';

const dir = join(process.env.XDG_STATE_HOME || join(homedir(), '.local/state'), 'sakura-cli');
const state = join(dir, 'session.json');
const ids = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'sakura-cli', 'ids');

export const loginRequired = 'sakura-cli login でログインしてください。';

export async function loadSession(): Promise<Awaited<ReturnType<BrowserContext['storageState']>>> {
  try {
    return JSON.parse(await readFile(state, 'utf8'));
  } catch {
    throw new Error(loginRequired);
  }
}

export async function saveSession(context: BrowserContext) {
  const data = await context.storageState();
  const official = (host: string) => /(^|\.)390390\.jp$/.test(host);
  data.cookies = data.cookies.filter(c => official(c.domain));
  data.origins = data.origins.filter(o => official(new URL(o.origin).hostname));
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const temp = `${state}.${process.pid}`;
  await writeFile(temp, JSON.stringify(data), { mode: 0o600, flag: 'wx' });
  await rename(temp, state);
}

export async function clearSession() {
  await rm(state, { force: true });
  await clearIds();
}

export function clearIds() {
  return rm(ids, { force: true });
}

export async function cacheIds(items: { id: string }[]) {
  try {
    await mkdir(dirname(ids), { recursive: true, mode: 0o700 });
    await writeFile(ids, items.map(item => item.id).join('\n'), { mode: 0o600 });
  } catch {
    // 一覧は補完用キャッシュを書き込めない環境でも表示する。
  }
}
