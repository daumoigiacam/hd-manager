import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc } from 'firebase/firestore';

const projectId = 'demo-hd-auth-sms';
const environment = await initializeTestEnvironment({ projectId, firestore: { host:'127.0.0.1', port:8184, rules: await readFile('firestore.rules','utf8') } });
const address = 'artifacts/auth-sms-test/public/data/companies/company-otp-check';
const identity = { companyId:'company-otp-check', identityId:'employee-test', appUserId:'employee-test', accountType:'employee', role:'super_admin' };
try {
  await environment.withSecurityRulesDisabled(context => setDoc(doc(context.firestore(), address), { companyId:'company-otp-check', name:'Emulator fixture' }));
  const phoneContext = environment.authenticatedContext('phone-otp-fixture', { ...identity, firebase:{ sign_in_provider:'phone', identities:{} } });
  const normalContext = environment.authenticatedContext('business-otp-fixture', { ...identity, firebase:{ sign_in_provider:'custom', identities:{} } });
  await assertSucceeds(getDoc(doc(normalContext.firestore(), address)));
  await assertFails(getDoc(doc(phoneContext.firestore(), address)));
  console.log('PASS Firestore rejects Phone Auth tokens even with business claims');
} finally { await environment.cleanup(); }
