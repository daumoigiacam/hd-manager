const dayMs = 86400000;
const timeZone = 'Asia/Ho_Chi_Minh';

const initialPlans = {
  trial: { name: 'Dùng thử', monthlyPrice: 0, trialDays: 14, includedStaff: 3, includedOrders: 300, overStaff: 0, overOrder: 0, features: ['Đủ tính năng'], rank: 0 },
  basic: { name: 'Cơ bản', monthlyPrice: 199000, includedStaff: 5, includedOrders: 1000, overStaff: 29000, overOrder: 200, features: [], rank: 1 },
  pro: { name: 'Chuyên nghiệp', monthlyPrice: 449000, includedStaff: 15, includedOrders: 5000, overStaff: 25000, overOrder: 150, features: ['Báo cáo nâng cao'], popular: true, rank: 2 },
  business: { name: 'Doanh nghiệp', monthlyPrice: 990000, includedStaff: 50, includedOrders: 20000, overStaff: 19000, overOrder: 100, features: ['Hỗ trợ riêng'], rank: 3 },
};

const fraudDefaults = { phoneLimitEnabled: true, phoneLimit: 1, deviceLimitEnabled: false, deviceLimit: 3, flagEnabled: true, flagDays: 7, lockEnabled: false, lockDays: 30, reviewEnabled: true, reviewDays: 60 };

function error(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

function count(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function dateValue(value) {
  const date = value?.toDate?.() || new Date(value ?? NaN);
  return Number.isFinite(date.getTime()) ? date : null;
}

function dateKey(value = new Date()) {
  const date = dateValue(value);
  return date ? new Intl.DateTimeFormat('sv-SE', { timeZone }).format(date) : '';
}

function monthKey(value) {
  return dateKey(value).slice(0, 7);
}

function addMonths(value, months) {
  const date = dateValue(value);
  if (!date) throw error(400, 'Ngày hiệu lực không hợp lệ.');
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, end));
  return date.toISOString();
}

function bill(plan, usage = {}, cycle = 'month', overageOnly = false) {
  if (!plan) return null;
  const base = overageOnly ? 0 : count(plan.monthlyPrice) * (cycle === 'year' ? count(plan.yearlyMonths || 10) : 1);
  const overStaff = Math.max(0, count(usage.staffPeak) - count(plan.includedStaff)) * count(plan.overStaff);
  const overOrders = Math.max(0, count(usage.orders) - count(plan.includedOrders)) * count(plan.overOrder);
  const total = base + overStaff + overOrders;
  if (!Number.isSafeInteger(total)) throw error(422, 'Số tiền vượt giới hạn tính toán.');
  return { base, overStaff, overOrders, total };
}

function quoteChange(plan, current, account = {}, cycle, now = new Date()) {
  if (!plan?.active || !plan.monthlyPrice || !['month', 'year'].includes(cycle)) throw error(400, 'Chọn gói trả phí và chu kỳ hợp lệ.');
  const periodStart = dateValue(account.periodStart);
  const periodEnd = dateValue(account.periodEnd);
  const future = periodStart && periodEnd && periodEnd > now && periodEnd > periodStart;
  const full = bill(plan, {}, cycle).base;
  if (!future || !current?.monthlyPrice) return { kind: 'start', amount: full };
  if (current.id === plan.id && cycle === account.cycle) return { kind: 'renew', amount: full };
  if (count(plan.rank) < count(current.rank) || cycle !== account.cycle) {
    return { kind: 'defer', amount: 0, effectiveAt: periodEnd.toISOString() };
  }
  const currentBase = bill(current, {}, cycle).base;
  const remaining = Math.min(periodEnd - now, periodEnd - periodStart);
  const amount = Number((BigInt(Math.max(0, full - currentBase)) * BigInt(remaining) + BigInt(periodEnd - periodStart) / 2n) / BigInt(periodEnd - periodStart));
  return { kind: 'upgrade', amount, effectiveAt: now.toISOString() };
}

function subscriptionStatus(company, account, now) {
  if (company.serviceAccountLocked === true || ['locked','blocked','disabled','deleted'].includes(company.status)) return 'locked';
  if (company.serviceReviewState === 'suspect') return 'spam';
  const expires = dateValue(account?.periodEnd || company.expiresAt);
  if (expires && expires <= now) return 'expired';
  if (account?.planId === 'trial' || company.status === 'trial' && !account?.planId) return 'trial';
  if (expires && expires - now <= 7 * dayMs) return 'expiring';
  return account?.planId || company.status === 'active' ? 'active' : 'unconfigured';
}

function validatePolicy(input = {}) {
  const settings = { ...fraudDefaults };
  for (const key of ['deviceLimitEnabled', 'flagEnabled', 'lockEnabled', 'reviewEnabled']) settings[key] = input[key] === true;
  for (const key of ['deviceLimit','flagDays','lockDays','reviewDays']) {
    const value = Number(input[key]);
    if (!Number.isInteger(value) || value < 1 || value > (key === 'deviceLimit' ? 100 : 365)) throw error(400, 'Giới hạn hoặc số ngày không hợp lệ.');
    settings[key] = value;
  }
  if (settings.reviewDays <= settings.flagDays || settings.lockEnabled && settings.lockDays <= settings.flagDays) {
    throw error(400, 'Mốc khóa và xem xét dọn phải sau mốc đánh dấu.');
  }
  return settings;
}

function fraudState(company, usage, policy, now) {
  const created = dateValue(company.createdAtIso || company.createdAt);
  if (!created || !usage || usage.completeSinceSignup !== true || count(usage.totalOrders) > 0) return {};
  const days = Math.floor((now - created) / dayMs);
  const idle = Math.floor((now - (dateValue(company.serviceLastActiveAt) || created)) / dayMs);
  const suspect = policy.flagEnabled && days >= policy.flagDays;
  return {
    suspect,
    lock: suspect && policy.lockEnabled && idle >= policy.lockDays,
    review: suspect && policy.reviewEnabled && idle >= policy.reviewDays - 7,
  };
}

module.exports = { initialPlans, fraudDefaults, bill, quoteChange, dateValue, dateKey, monthKey, addMonths, subscriptionStatus, validatePolicy, fraudState, error, count, dayMs };
