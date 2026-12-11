import { getFirebaseFunctionsOrigin } from '../../config/firebase-endpoints.js';

export function createServiceBillingRequest(getToken, {platformEmail=false}={}) {
  return async function request(scope, action, fields = {}, signal) {
    const token = await getToken?.();
    if (!token) throw new Error('Vui lòng đăng nhập để sử dụng Gói cước.');
    const origin = getFirebaseFunctionsOrigin(import.meta.env.VITE_FIREBASE_PROJECT_ID || 'hd-manager-c5839');
    const response = await fetch(origin + '/accountServiceBilling', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ scope, action, ...fields, ...(platformEmail?{platformEmail:true}:{}) }),
      signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || data?.success !== true) throw new Error(data?.message || 'Không thể tải dữ liệu Gói cước.');
    return data;
  };
}
