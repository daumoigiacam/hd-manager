import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
const login = readFileSync(new URL('../src/features/identity/HdLoginReference.jsx', import.meta.url), 'utf8');
const client = readFileSync(new URL('../src/api/client.js', import.meta.url), 'utf8');

test('Firebase login remains phone-first and routes through Identity Center', () => {
  assert.match(login, /type="tel" inputMode="tel"/);
  assert.match(login, /if \(screen === 'login'\).*setScreen\('password'\)/);
  assert.match(app, /const normalizedIdentifier = normalizeEmployeeLoginPhone\(identifier\)/);
  assert.match(app, /await identityLogin\(\{ identifier: normalizedIdentifier, password, appId \}\)/);
});

test('VPS staging login stays in its separate identity flow', () => {
  assert.match(app, /if \(vpsStagingMode\) return <VpsEmailAuthView/);
  assert.match(app, /getHdConnectStagingApi\(\)\.login\(\{ identifier: loginIdentifier, password \}\)/);
  assert.match(client, /isEmail\s*\? \{ email: normalizedIdentifier\.toLowerCase\(\) \}\s*: \{ phone: normalizedIdentifier \}/);
});

test('Firebase registration forwards the verified phone and SMS proof', () => {
  assert.match(login, /if \(flow === 'register'\).*setSmsToken\(proof\)/);
  assert.match(login, /await onRegister\(name\.trim\(\), localPhone\(number\), password, name\.trim\(\), smsToken\)/);
  assert.match(login, /if \(!smsToken \|\| !verifiedPhone\) throw/);
});

test('Firebase recovery completes only after SMS verification', () => {
  assert.match(login, /chooseRecovery\(\{ identifier: localPhone\(verifiedPhone\), smsToken: proof \}\)/);
  assert.doesNotMatch(login, /setScreen\('trusted'\)|Dùng thiết bị tin cậy/);
  assert.match(app, /await identityRequestRecovery\(\{ identifier, smsToken \}\)/);
  assert.doesNotMatch(app, /identityRequestRecovery\(\{ identifier, pin \}\)/);
});
