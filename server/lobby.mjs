import { randomBytes, webcrypto } from 'node:crypto';
import { link, readFile, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLobbyHandler as createCoreLobbyHandler } from '../online-lobby/lobby-core.mjs';

const upFrontSaveKeyFile = resolve(process.env.UP_FRONT_SAVE_KEY_FILE || fileURLToPath(new URL('.up-front-saves.key', import.meta.url)));

async function persistentUpFrontKey(create) {
  try {
    return await readFile(upFrontSaveKeyFile);
  } catch (error) {
    if (error.code !== 'ENOENT' || !create) throw error;
  }
  const key = randomBytes(32);
  const temporary = upFrontSaveKeyFile + '.' + randomBytes(12).toString('hex');
  await writeFile(temporary, key, { flag: 'wx', mode: 0o600 });
  try {
    await link(temporary, upFrontSaveKeyFile);
    return key;
  } catch (error) {
    if (error.code === 'EEXIST') return await readFile(upFrontSaveKeyFile);
    throw error;
  } finally {
    await unlink(temporary);
  }
}

export function createLobbyHandler(options = {}) {
  return createCoreLobbyHandler({ crypto: webcrypto, upFrontSaveKey: persistentUpFrontKey, ...options });
}
