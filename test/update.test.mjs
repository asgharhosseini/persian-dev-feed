import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createManifest, installerName, readSignedManifest, verifyInstaller } from '../scripts/update-manifest.mjs';

test('the updater verifies the release signature, version and installer bytes', async (context) => {
  const directory = mkdtempSync(join(tmpdir(), 'nabz-update-test-'));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  const keys = generateKeyPairSync('ed25519');
  const anotherKey = generateKeyPairSync('ed25519').publicKey;
  const version = '1.2.0';
  const installer = join(directory, installerName(version));
  const manifest = join(directory, 'Nabz-Update-Manifest.json');
  writeFileSync(installer, 'the Windows package');
  writeFileSync(manifest, await createManifest(installer, version, keys.privateKey));
  const signed = readSignedManifest(manifest, version, keys.publicKey);
  await verifyInstaller(installer, signed);
  assert.throws(() => readSignedManifest(manifest, '1.1.0', keys.publicKey), /manifest contents/);
  assert.throws(() => readSignedManifest(manifest, version, anotherKey), /signature/);
  writeFileSync(installer, 'a changed package!!');
  await assert.rejects(verifyInstaller(installer, signed), /integrity/);
});
