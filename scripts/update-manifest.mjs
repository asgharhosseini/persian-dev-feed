import { createHash, randomUUID, sign, verify } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const stableVersion = /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/;
const repository = 'asgharhosseini/persian-dev-feed';
const manifestName = 'Nabz-Update-Manifest.json';
const keyFile = fileURLToPath(new URL('../installer/UpdatePublicKey.pem', import.meta.url));

export function installerName(version) {
  if (!stableVersion.test(version)) throw new Error('Invalid stable update version');
  return `Nabz-Setup-${version}-x64.exe`;
}

async function checksum(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

export function readSignedManifest(file, version, publicKey) {
  if (statSync(file).size > 16_384) throw new Error('Update manifest is too large');
  const envelope = JSON.parse(readFileSync(file, 'utf8'));
  if (typeof envelope.payload !== 'string' || typeof envelope.signature !== 'string') throw new Error('Invalid manifest format');
  const payload = Buffer.from(envelope.payload, 'base64');
  const signature = Buffer.from(envelope.signature, 'base64');
  if (signature.length !== 64 || !verify(null, payload, publicKey, signature)) throw new Error('Invalid update signature');
  const manifest = JSON.parse(payload.toString('utf8'));
  if (manifest.repository !== repository || manifest.version !== version || manifest.file !== installerName(version)
      || !Number.isSafeInteger(manifest.size) || manifest.size < 1 || manifest.size > 2_000_000_000
      || !/^[a-f0-9]{64}$/.test(manifest.sha256)) throw new Error('Invalid update manifest contents');
  return manifest;
}

export async function verifyInstaller(path, manifest) {
  if (basename(path) !== manifest.file || statSync(path).size !== manifest.size || await checksum(path) !== manifest.sha256) {
    throw new Error('Update installer failed integrity verification');
  }
}

export async function createManifest(path, version, privateKey) {
  const file = installerName(version);
  if (basename(path) !== file) throw new Error('Installer name does not match version');
  const record = { version, file, repository, size: statSync(path).size, sha256: await checksum(path) };
  const payload = Buffer.from(JSON.stringify(record));
  return JSON.stringify({ payload: payload.toString('base64'), signature: sign(null, payload, privateKey).toString('base64') });
}

const httpHeaders = { 'User-Agent': 'Nabz-Windows-Updater' };

async function publicRelease() {
  const response = await fetch(`https://api.github.com/repos/${repository}/releases/latest`, {
    headers: { ...httpHeaders, Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Public update channel returned HTTP ${response.status}`);
  const release = await response.json();
  if (typeof release.tag_name !== 'string' || !Array.isArray(release.assets)) throw new Error('Invalid public update channel response');
  return { tagName: release.tag_name, isDraft: release.draft, isPrerelease: release.prerelease, assets: release.assets };
}

async function downloadPublic(path, version) {
  const file = basename(path);
  const expectedInstaller = installerName(version);
  if (file !== manifestName && file !== expectedInstaller) throw new Error('Invalid update download name');
  const limit = file === manifestName ? 16_384 : readSignedManifest(
    resolve(dirname(path), manifestName), version, readFileSync(keyFile),
  ).size;
  const response = await fetch(`https://github.com/${repository}/releases/download/v${version}/${file}`, {
    headers: httpHeaders, signal: AbortSignal.timeout(105 * 60_000),
  });
  if (!response.ok) throw new Error(`Update asset returned HTTP ${response.status}`);
  const temporary = `${path}.${randomUUID()}.partial`;
  let bytes = 0;
  try {
    await pipeline(response.body, new Transform({
      transform(chunk, encoding, done) {
        bytes += chunk.length;
        if (bytes > limit) return done(new Error('Update download exceeded its expected size'));
        done(null, chunk);
      },
    }), createWriteStream(temporary, { flags: 'wx' }));
    renameSync(temporary, path);
  } finally { rmSync(temporary, { force: true }); }
}

function feedBusy(database) {
  if (!existsSync(database)) return false;
  const db = new DatabaseSync(database, { readOnly: true });
  try {
    db.exec('PRAGMA busy_timeout = 1500');
    const lease = db.prepare("SELECT value FROM settings WHERE key='lease'").get();
    return Date.parse(JSON.parse(lease?.value || 'null')?.expires) > Date.now();
  } finally { db.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, path, version, binary] = process.argv.slice(2);
  try {
    if (command === 'busy') {
      console.log(feedBusy(path) ? 'busy' : 'idle');
    } else if (command === 'sign') {
      const signed = await createManifest(path, version, process.env.NABZ_UPDATE_SIGNING_KEY);
      const manifestFile = resolve(dirname(path), manifestName);
      writeFileSync(manifestFile, signed);
      readSignedManifest(manifestFile, version, readFileSync(keyFile));
    } else if (command === 'verify') {
      const manifest = readSignedManifest(path, version, readFileSync(keyFile));
      if (binary) await verifyInstaller(binary, manifest);
    } else if (command === 'latest') {
      console.log(JSON.stringify(await publicRelease()));
    } else if (command === 'download') {
      await downloadPublic(path, version);
    } else throw new Error('Unknown update operation');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
