const crypto = require('node:crypto');
const { normalizePhone, buildPhoneVariants, isOwnerIdentity } = require('./identityCenter');
const { initialPlans, fraudDefaults, bill, dateKey, monthKey, dateValue, addMonths, quoteChange, subscriptionStatus, validatePolicy, fraudState, error, count, dayMs } = require('./serviceBillingDomain');

const own = (record, id) => ({ ...record, id });
const requireId = value => {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(value)) throw error(400, 'Mã không hợp lệ.');
  return value;
};
const invoiceProfile = data => ({
  name: String(data?.name || '').trim().slice(0, 160),
  taxCode: String(data?.taxCode || '').trim().slice(0, 20),
  address: String(data?.address || '').trim().slice(0, 240),
  email: String(data?.email || '').trim().slice(0, 120),
});
const person = doc => {
  const row = doc.data();
  return { id: doc.id, name: row.name || row.customerName || '', phone: row.phone || row.phoneNumber || '', role: row.position || row.role || '', active: row.isArchived !== true && !['inactive','blocked','disabled','deleted'].includes(row.status) };
};
const planDoc = doc => own(doc.data(), doc.id);

function createServiceBilling({ db, identityCenter, admin, appId, verifyPlatformAdmin, now = () => new Date() }) {
  const app = db.collection('artifacts').doc(requireId(appId));
  const business = name => app.collection('public').doc('data').collection(name);
  const plans = app.collection('servicePlans');
  const accounts = app.collection('serviceBillingAccounts');
  const settings = app.collection('serviceBillingSettings');
  const companies = business('companies');
  const identities = db.collection('identity_accounts');
  const policyRef = settings.doc('antiSpam');
  const paymentRef = settings.doc('payment');
  const ledger = (id, name) => accounts.doc(id).collection(name);
  const byCompany = (name, id) => business(name).where('companyId', '==', id);
  const audit = (tx, id, actor, action, before, after) => {
    tx.create(ledger(id, 'audit').doc(), { actor: actor?.identityId || 'scheduler', action, before, after, timestamp: now().toISOString() });
  };

  async function actorFor(authorization) {
    try {
      const actor = await identityCenter.getVerifiedIdentity(authorization);
      const { identity, decoded } = actor;
      if (identity.companyId !== decoded.companyId || identity.appUserId !== decoded.appUserId || identity.accountType !== decoded.accountType) {
        throw error(403, 'Phiên không thuộc tài khoản hiện tại.');
      }
      return actor;
    } catch (cause) {
      if (cause.statusCode) throw cause;
      if (String(cause.code || '').startsWith('auth/')) throw error(401, 'Phiên đăng nhập đã hết hạn.');
      throw cause;
    }
  }

  function allowAdmin(actor) {
    if (actor.platformEmail === true) return;
    if (actor.decoded.platformAdmin !== true || actor.identity.platformAdmin !== true || actor.identity.accountType !== 'employee') throw error(403, 'Chỉ quản trị nền tảng có quyền mở mục này.');
  }

  function allowBilling(actor, company, employee, change) {
    if (!employee || employee.isArchived || actor.identity.accountType !== 'employee' || employee.companyId !== actor.identity.companyId) {
      throw error(403, 'Bạn chưa được cấp quyền Gói cước.');
    }
    if (isOwnerIdentity(employee)) return;
    const employeeId = actor.identity.appUserId;
    const department = { 'Kế toán & nhân sự': 'accounting', 'Tài xế': 'driver', 'Kinh doanh': 'sales', 'Cộng tác viên kinh doanh': 'sales', 'Xuất kho': 'warehouse' }[employee.position] || 'production';
    const individual = Object.hasOwn(company.employeeRolePermissions || {}, employeeId);
    const modules = individual ? company.employeeRolePermissions[employeeId] : company.rolePermissions?.[department];
    const actions = individual ? company.employeeRolePermissionActions?.[employeeId] : company.rolePermissionActions?.[department];
    const enabled = modules?.billing === true;
    if (!enabled || actions?.billing?.[change ? 'manage_billing' : 'view_billing'] !== true) throw error(403, 'Bạn chưa được cấp quyền Gói cước.');
  }

  async function readCompany(id) {
    const document = await companies.doc(id).get();
    if (!document.exists) throw error(404, 'Không tìm thấy công ty.');
    return document.data();
  }

  function summarize(id, company, account) {
    const subscription = account?.planId ? account : company.status === 'trial' ? {
      planId: 'trial', cycle: 'month', periodStart: company.createdAtIso || company.createdAt || null, periodEnd: company.expiresAt || null,
    } : null;
    return { id, name: company.name || company.displayName || 'Công ty', ownerName: company.ownerName || '',
      ownerPhone: company.ownerPhone || '', createdAt: company.createdAtIso || company.createdAt || null,
      status: subscriptionStatus(company, subscription, now()), subscription,
      review: company.serviceReviewState || '', lastActiveAt: company.serviceLastActiveAt || null };
  }

  async function seed(actor) {
    await db.runTransaction(async tx => {
      const keys = Object.keys(initialPlans);
      const snapshots = await tx.getAll(...keys.map(id => plans.doc(id)));
      keys.forEach((id, index) => {
        if (!snapshots[index].exists) tx.create(plans.doc(id), { ...initialPlans[id], yearlyMonths: 10, active: true });
      });
      audit(tx, 'platform', actor, 'initialize-plans', null, keys);
    });
  }

  async function list({ cursor, status, search }) {
    let query = companies.orderBy('__name__');
    if (cursor) query = query.startAfter(companies.doc(requireId(cursor)));
    const result = await query.limit(60).get();
    const subscriptions = result.empty ? [] : await db.getAll(...result.docs.map(doc => accounts.doc(doc.id)));
    const text = String(search || '').trim().toLocaleLowerCase('vi').slice(0, 100);
    const rows = result.docs.map((doc, index) => summarize(doc.id, doc.data(), subscriptions[index].data()))
      .filter(row => (!status || row.status === status) && (!text || [row.name,row.ownerPhone,row.id].some(value => value.toLocaleLowerCase('vi').includes(text))));
    return { rows, cursor: result.size === 60 ? result.docs.at(-1).id : null };
  }

  async function getOwner(company, id) {
    const candidates = (await identities.where('companyId', '==', id).where('accountType', '==', 'employee').get()).docs
      .filter(doc => doc.data().status === 'active' && isOwnerIdentity(doc.data()));
    const matches = candidates.filter(doc => doc.id === company.ownerIdentityId || (company.ownerPhone && normalizePhone(doc.data().phone) === normalizePhone(company.ownerPhone)));
    return matches.length === 1 ? matches[0] : !matches.length && candidates.length === 1 ? candidates[0] : null;
  }

  async function detail(id) {
    const company = await readCompany(id);
    const [account, planRows, employees, customers, owner, invoices, history] = await Promise.all([
      accounts.doc(id).get(), plans.get(), byCompany('employees', id).count().get(), byCompany('customers', id).count().get(), getOwner(company, id),
      ledger(id, 'invoices').orderBy('issuedAt', 'desc').limit(40).get(), ledger(id, 'audit').orderBy('timestamp', 'desc').limit(30).get(),
    ]);
    const devices = owner ? await owner.ref.collection('devices').where('trusted', '==', true).get() : null;
    const ownerData = owner?.data();
    return {
      ...summarize(id, { ...company, ownerName: ownerData?.name || company.ownerName, ownerPhone: ownerData?.phone || company.ownerPhone }, account.data()),
      staffCount: employees.data().count, customerCount: customers.data().count,
      plans: planRows.docs.map(planDoc).filter(plan => plan.active).sort((a,b) => a.rank-b.rank),
      devices: devices?.docs.filter(doc => !doc.data().revokedAt).map(doc => ({ id: doc.id, name: doc.data().name || doc.data().deviceName || 'Thiết bị', lastActiveAt: doc.data().lastLoginAtIso || null })) || [],
      invoices: invoices.docs.map(planDoc), history: history.docs.map(planDoc),
    };
  }

  async function lookup(value) {
    const phone = normalizePhone(value);
    if (!/^0[0-9]{8,10}$/.test(phone)) throw error(400, 'Nhập số điện thoại hợp lệ.');
    const [accountsByPhone, directOwners] = await Promise.all([
      identities.where('phoneNormalized', '==', phone).limit(100).get(),
      companies.where('ownerPhone', 'in', buildPhoneVariants(phone)).limit(50).get(),
    ]);
    const matches = accountsByPhone.docs.filter(doc => doc.data().status !== 'deleted').map(doc => {
      const row = doc.data();
      return { id: doc.id, name: row.name || '', companyId: row.companyId || '', role: row.accountType === 'customer' ? 'Khách hàng' : isOwnerIdentity(row) ? 'Chủ doanh nghiệp' : 'Nhân sự' };
    });
    const ids = [...new Set([...matches.map(row => row.companyId).filter(Boolean), ...directOwners.docs.map(doc => doc.id)])];
    const documents = ids.length ? await db.getAll(...ids.map(id => companies.doc(id))) : [];
    return { phone, name: matches.find(row => row.name)?.name || '', count: matches.length, rows: documents.filter(doc => doc.exists).map(doc => ({
      ...summarize(doc.id, doc.data()), roles: [...new Set(matches.filter(row => row.companyId === doc.id).map(row => row.role))],
    })) };
  }

  async function diagnostics() {
    const [companyRows, identityRows] = await Promise.all([companies.limit(501).get(), identities.limit(2001).get()]);
    const companyById = new Map(companyRows.docs.slice(0,500).map(doc => [doc.id, doc.data()]));
    const ownerIds = new Set(), phones = new Map(), orphans = [], locked = [];
    for (const doc of identityRows.docs.slice(0,2000)) {
      const row = doc.data();
      if (row.status !== 'active') continue;
      const company = companyById.get(row.companyId);
      if (!row.companyId) orphans.push({ id: doc.id, name: row.name || '', companyId: '' });
      if (!company) continue;
      if (isOwnerIdentity(row)) ownerIds.add(row.companyId);
      const number = normalizePhone(row.phoneNormalized || row.phone);
      if (number) {
        if (!phones.has(number)) phones.set(number, new Set());
        phones.get(number).add(row.companyId);
      }
      if (company.serviceAccountLocked === true && dateValue(row.lastLoginAtIso) > dateValue(company.serviceLockedAt)) {
        locked.push({ companyId: row.companyId, name: company.name });
      }
    }
    return { checkedAt: now().toISOString(), limited: companyRows.size > 500 || identityRows.size > 2000,
      issues: {
        duplicates: [...phones].filter(([,ids]) => ids.size > 1).map(([phone,ids]) => ({ phone, count: ids.size })),
        missingOwner: [...companyById].filter(([id]) => !ownerIds.has(id)).map(([companyId,row]) => ({ companyId, name: row.name })),
        locked, orphans,
        suspect: [...companyById].filter(([,row]) => row.serviceReviewState === 'suspect').map(([companyId,row]) => ({ companyId, name: row.name })),
      } };
  }

  async function adminMutation(actor, action, id, body) {
    const companyRef = companies.doc(id), accountRef = accounts.doc(id);
    if (['reset-owner', 'logout-all'].includes(action)) {
      if (id === actor.identity?.companyId) throw error(403, 'Không thu hồi phiên của công ty quản trị đang đăng nhập.');
      const company = await readCompany(id);
      const owner = action === 'reset-owner' ? await getOwner(company, id) : null;
      if (action === 'reset-owner' && (!owner || owner.id === actor.identityId || owner.data().platformAdmin === true)) {
        throw error(409, 'Cần đúng một chủ công ty đang hoạt động để đặt lại mật khẩu.');
      }
      const targets = owner ? [owner] : (await identities.where('companyId', '==', id).get()).docs.filter(doc => doc.id !== actor.identityId && doc.data().platformAdmin !== true);
      for (const target of targets) {
        await identityCenter.revokeForPlatform({ identityId: target.id, companyId: id, resetPassword: action === 'reset-owner' });
      }
      await db.runTransaction(async tx => {
        const cutoff = Math.floor(now().getTime()/1000);
        tx.update(companyRef, owner ? { serviceOwnerRevokedIdentity: owner.id, serviceOwnerRevokedSecond: cutoff } : { serviceAllRevokedSecond: cutoff });
        audit(tx, id, actor, action, null, { count: targets.length });
      });
      return { count: targets.length };
    }
    return db.runTransaction(async tx => {
      const [companySnap, accountSnap] = await tx.getAll(companyRef, accountRef);
      if (!companySnap.exists) throw error(404, 'Không tìm thấy công ty.');
      const company = companySnap.data(), account = accountSnap.data() || {};
      if (action === 'lock' || action === 'unlock' || action === 'archive') {
        const locking = action !== 'unlock';
        if (id === actor.identity?.companyId) throw error(403, 'Không khóa hoặc lưu trữ công ty quản trị đang đăng nhập.');
        if (action === 'archive' && String(body.confirmation || '').trim() !== company.name) throw error(400, 'Tên xác nhận không khớp.');
        const patch = { serviceAccountLocked: locking, serviceLockedAt: locking ? now().toISOString() : null,
          serviceAdminArchived: action === 'archive' || company.serviceAdminArchived === true && locking };
        tx.update(companyRef, patch);
        audit(tx, id, actor, action, { locked: company.serviceAccountLocked === true, archived: company.serviceAdminArchived === true }, patch);
        return {};
      }
      if (action === 'apply-subscription') {
        const plan = await tx.get(plans.doc(requireId(body.planId)));
        const months = Number(body.months);
        if (!plan.data()?.active || ![1,3,6,12].includes(months)) throw error(400, 'Gói hoặc thời hạn không hợp lệ.');
        const previousExpiry = dateValue(account.periodEnd);
        const start = previousExpiry && previousExpiry > now() && account.planId === plan.id ? previousExpiry : now();
        const next = { planId: plan.id, cycle: months === 12 ? 'year' : 'month', periodStart: start.toISOString(), periodEnd: addMonths(start, months), pending: null };
        tx.set(accountRef, next, { merge: true });
        tx.update(companyRef, { serviceGraceUntil: new Date(new Date(next.periodEnd).getTime()+7*dayMs),
          ...(!company.serviceUsageStartedAt ? { serviceUsageStartedAt: now().toISOString() } : {}) });
        audit(tx, id, actor, action, { planId: account.planId || '', periodEnd: account.periodEnd || null }, next);
        return { subscription: next };
      }
      if (action === 'record-payment') {
        const invoiceRef = ledger(id, 'invoices').doc(requireId(body.invoiceId));
        const invoice = (await tx.get(invoiceRef)).data();
        if (!invoice) throw error(404, 'Không tìm thấy hóa đơn.');
        if (invoice.status === 'paid') return { invoiceId: invoiceRef.id, alreadyPaid: true };
        const receipt = String(body.receipt || '').trim().slice(0, 140);
        if (!receipt || invoice.total !== body.amount) throw error(400, 'Kiểm tra số tiền và mã tham chiếu chuyển khoản.');
        const receiptId = crypto.createHash('sha256').update(receipt.normalize('NFKC').replace(/\s+/g,'').toUpperCase()).digest('hex');
        const receiptRef = app.collection('servicePaymentReceipts').doc(receiptId);
        if ((await tx.get(receiptRef)).exists) throw error(409, 'Mã tham chiếu này đã dùng để xác nhận hóa đơn khác.');
        if (invoice.kind !== 'overage' && (invoice.planAtIssue !== (account.planId || '') || invoice.endAtIssue !== (account.periodEnd || ''))) {
          throw error(409, 'Gói đã thay đổi sau khi lập hóa đơn. Cần đối soát trước khi xác nhận.');
        }
        const instant = now();
        if (invoice.kind === 'upgrade' && (!dateValue(account.periodEnd) || dateValue(account.periodEnd) <= instant)) {
          throw error(409, 'Thời hạn áp dụng chênh lệch đã hết. Cần lập lại yêu cầu đổi gói.');
        }
        const validRenewal = invoice.kind === 'renew' && dateValue(account.periodEnd) > instant;
        const start = validRenewal ? dateValue(account.periodEnd) : instant;
        const next = invoice.kind === 'upgrade' ? { planId: invoice.planId } : {
          planId: invoice.planId, cycle: invoice.cycle, periodStart: start.toISOString(), periodEnd: addMonths(start, invoice.cycle === 'year' ? 12 : 1), pending: null,
        };
        if (invoice.kind !== 'overage') {
          tx.set(accountRef, next, { merge: true });
          if (next.periodEnd) tx.update(companyRef, {
            serviceGraceUntil: new Date(new Date(next.periodEnd).getTime()+7*dayMs),
            ...(!company.serviceUsageStartedAt ? { serviceUsageStartedAt: instant.toISOString() } : {}),
          });
        }
        tx.create(receiptRef,{ companyId:id, invoiceId:invoiceRef.id, total:invoice.total, recordedAt:instant.toISOString() });
        tx.update(invoiceRef, { status: 'paid', paidAt: instant.toISOString(), receipt });
        audit(tx, id, actor, action, { status: invoice.status }, { invoiceId: invoiceRef.id, total: invoice.total, receipt });
        return { invoiceId: invoiceRef.id };
      }
      throw error(400, 'Thao tác không hợp lệ.');
    });
  }

  async function tenant(actor, action, body) {
    const id = requireId(actor.identity.companyId);
    const company = await readCompany(id);
    const employeeRef = business('employees').doc(requireId(actor.identity.appUserId));
    const companyRef = companies.doc(id), accountRef = accounts.doc(id);
    if (action === 'overview') {
      const [employee, account, planRows, usage, customers, invoices, transfer] = await Promise.all([
        employeeRef.get(), accountRef.get(), plans.get(), ledger(id,'usage').doc(monthKey(now())).get(),
        byCompany('customers',id).count().get(), ledger(id,'invoices').orderBy('issuedAt','desc').limit(35).get(), paymentRef.get(),
      ]);
      allowBilling(actor, company, employee.data(), false);
      const result = summarize(id, company, account.data());
      const catalog = planRows.docs.map(planDoc).filter(plan => plan.active).sort((a,b) => a.rank-b.rank);
      const current = catalog.find(plan => plan.id === result.subscription?.planId);
      return { ...result, catalog, usage: usage.exists ? usage.data() : null, customerCount: customers.data().count,
        estimate: usage.exists && current ? bill(current,usage.data(), 'month',result.subscription?.cycle === 'year') : null,
        invoiceProfile: invoiceProfile(account.data()?.invoiceProfile), invoices: invoices.docs.map(planDoc),
        transfer: transfer.exists ? { bankId: transfer.data().bankId || '', accountNumber: transfer.data().accountNumber || '', accountName: transfer.data().accountName || '' } : null };
    }
    return db.runTransaction(async tx => {
      const [freshCompany, employee, accountSnap] = await tx.getAll(companyRef, employeeRef, accountRef);
      allowBilling(actor, freshCompany.data() || {}, employee.data(), true);
      if (freshCompany.data()?.serviceAccountLocked) throw error(403, 'Công ty đang bị khóa.');
      const account = accountSnap.data() || {};
      if (action === 'save-invoice-profile') {
        const profile = invoiceProfile(body.profile);
        if (profile.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) throw error(400, 'Email nhận hóa đơn không hợp lệ.');
        tx.set(accountRef, { invoiceProfile: profile }, { merge: true });
        return { profile };
      }
      if (action !== 'select-plan') throw error(400, 'Thao tác không hợp lệ.');
      const selected = requireId(body.planId), cycle = body.cycle;
      const [plan, current, transfer] = await tx.getAll(plans.doc(selected), plans.doc(account.planId || 'trial'), paymentRef);
      const quote = quoteChange(plan.exists && planDoc(plan), current.exists && planDoc(current), account, cycle, now());
      if (quote.kind === 'defer') {
        const pending = { planId: selected, cycle, ...quote };
        tx.set(accountRef, { pending }, { merge: true });
        audit(tx, id, actor, 'defer-plan', account.pending || null, pending);
        return { pending };
      }
      if (!transfer.data()?.bankId || !transfer.data()?.accountNumber) throw error(409, 'HD Manager chưa cấu hình tài khoản nhận phí gói cước.');
      const digest = crypto.createHash('sha256').update(JSON.stringify([selected,cycle,quote.kind,account.planId,account.periodEnd,dateKey(now())])).digest('hex').slice(0,12).toUpperCase();
      const invoice = ledger(id,'invoices').doc(digest);
      const existing = await tx.get(invoice);
      if (existing.exists) return { invoice: planDoc(existing) };
      const issued = { ...quote, companyId: id, planId: selected, planName: plan.data().name, cycle, total: quote.amount,
        period: monthKey(now()), status: 'unpaid', issuedAt: now().toISOString(), planAtIssue: account.planId || '', endAtIssue: account.periodEnd || '',
        transfer: { bankId: transfer.data().bankId, accountNumber: transfer.data().accountNumber, accountName: transfer.data().accountName || '' },
        transferMemo: 'HD ' + id.slice(-8).toUpperCase() + ' ' + invoice.id };
      tx.create(invoice, issued);
      audit(tx, id, actor, 'request-plan-payment', null, { invoice: invoice.id, total: issued.total });
      return { invoice: own(issued,invoice.id) };
    });
  }

  async function handle(authorization, body = {}) {
    const actor = body.scope === 'admin' && body.platformEmail === true && verifyPlatformAdmin
      ? await verifyPlatformAdmin(authorization)
      : await actorFor(authorization);
    const action = body.action;
    if (body.scope === 'billing') return tenant(actor, action, body);
    if (body.scope !== 'admin') throw error(400, 'Phạm vi không hợp lệ.');
    allowAdmin(actor);
    if (action === 'list') return list(body);
    if (action === 'lookup') return lookup(body.phone);
    if (action === 'diagnostics') return diagnostics();
    if (action === 'settings') {
      const [policy, transfer] = await db.getAll(policyRef, paymentRef);
      return { policy: { ...fraudDefaults, ...policy.data() }, transfer: transfer.data() || null };
    }
    if (action === 'save-payment-account') {
      const transfer = {
        bankId: String(body.transfer?.bankId || '').trim(),
        accountNumber: String(body.transfer?.accountNumber || '').trim(),
        accountName: String(body.transfer?.accountName || '').trim(),
      };
      if (!/^[a-zA-Z0-9_-]{2,30}$/.test(transfer.bankId) || !/^\d{4,30}$/.test(transfer.accountNumber) || !transfer.accountName || transfer.accountName.length > 100) {
        throw error(400, 'Mã ngân hàng hoặc tài khoản nhận phí không hợp lệ.');
      }
      await db.runTransaction(async tx => {
        const previous = await tx.get(paymentRef);
        tx.set(paymentRef,transfer);
        audit(tx,'platform',actor,action,previous.data() || null,transfer);
      });
      return { transfer };
    }
    if (action === 'initialize') { await seed(actor); return {}; }
    if (action === 'save-policy') {
      const policy = validatePolicy(body.policy);
      await db.runTransaction(async tx => {
        const old = await tx.get(policyRef);
        tx.set(policyRef, policy);
        audit(tx, 'platform', actor, action, old.data() || null, policy);
      });
      return { policy };
    }
    const id = requireId(body.companyId);
    if (action === 'detail') return detail(id);
    if (action === 'directory') {
      await readCompany(id);
      let query = byCompany(body.kind === 'customers' ? 'customers' : 'employees', id).orderBy('__name__');
      if (body.cursor) query = query.startAfter(business(body.kind === 'customers' ? 'customers' : 'employees').doc(requireId(body.cursor)));
      const batch = await query.limit(80).get();
      return { rows: batch.docs.map(person), cursor: batch.size === 80 ? batch.docs.at(-1).id : null };
    }
    return adminMutation(actor, action, id, body);
  }

  async function track(collection, row, rowId, at, before) {
    if (!row?.companyId || row.isArchived || !['employees','orders'].includes(collection)) return;
    const id = requireId(row.companyId);
    if (collection === 'orders' && before) return;
    const company = (await companies.doc(id).get()).data();
    if (!company?.serviceUsageStartedAt) return;
    const date = dateValue(at) || now();
    if (date < dateValue(company.serviceUsageStartedAt)) return;
    const period = ledger(id,'usage').doc(monthKey(date));
    const order = collection === 'orders';
    const marker = ledger(id,'usageEvents').doc('order-' + requireId(rowId));
    const staff = order ? null : (await byCompany('employees',id).get()).docs.filter(doc => person(doc).active).length;
    await db.runTransaction(async tx => {
      const [previous, seen, totals, currentCompany] = await tx.getAll(period,marker,ledger(id,'usage').doc('total'),companies.doc(id));
      if (!currentCompany.exists) return;
      if (order && seen.exists) return;
      const usage = previous.data() || {};
      tx.set(period,{ orders: count(usage.orders) + Number(order), staffPeak: Math.max(count(usage.staffPeak),staff || 0), updatedAt: now().toISOString() },{merge:true});
      tx.set(ledger(id,'usage').doc('total'), { completeSinceSignup: company.serviceUsageCompleteSinceSignup === true, totalOrders: count(totals.data()?.totalOrders) + Number(order) },{merge:true});
      if (order) tx.create(marker,{ period: period.id, transactionId: rowId });
      const latest = dateValue(currentCompany.data().serviceLastActiveAt)?.getTime() || 0;
      tx.update(companies.doc(id), {
        serviceLastActiveAt: new Date(Math.max(latest,date.getTime())).toISOString(),
        ...(order ? { serviceReviewState: '', serviceReviewAfter: null } : {}),
      });
    });
  }

  async function daily() {
    const policy = { ...fraudDefaults, ...(await policyRef.get()).data() };
    const instant = now();
    const today = dateKey(instant);
    const month = today.slice(0,7);
    const startOfMonth = new Date(month+'-01T00:00:00Z');
    const priorMonth = new Date(startOfMonth.getTime()-dayMs).toISOString().slice(0,7);
    for await (const doc of companies.orderBy('serviceUsageStartedAt').stream()) {
      const id = doc.id;
      const staffPeak = (await byCompany('employees',id).get()).docs.filter(record=>person(record).active).length;
      await db.runTransaction(async tx => {
        const company = (await tx.get(doc.ref)).data();
        if (!company || company.serviceAdminArchived) return;
        const currentUsageRef = ledger(id,'usage').doc(month);
        const [accountSnap, total, usage, close, currentUsage] = await tx.getAll(accounts.doc(id), ledger(id,'usage').doc('total'), ledger(id,'usage').doc(priorMonth), ledger(id,'periodClosures').doc(priorMonth), currentUsageRef);
        const account = accountSnap.data();
        const activePlan = account?.planId ? (await tx.get(plans.doc(account.planId))).data() : null;
        const endDate = dateKey(account?.periodEnd || company.expiresAt);
        const remaining = endDate ? (Date.parse(endDate)-Date.parse(today))/dayMs : NaN;
        const renewalRef = remaining===7||remaining===1 ? business('notifications').doc('service-renewal-'+id+'-'+endDate+'-'+remaining) : null;
        const existingNotice = renewalRef ? await tx.get(renewalRef) : null;
        const state = fraudState(company, total.data(), policy, instant);
        if (staffPeak>count(currentUsage.data()?.staffPeak) || !currentUsage.exists) {
          tx.set(currentUsageRef,{staffPeak:Math.max(staffPeak,count(currentUsage.data()?.staffPeak)), orders:count(currentUsage.data()?.orders), updatedAt:instant.toISOString()},{merge:true});
        }
        if (renewalRef && !existingNotice.exists && !company.serviceAccountLocked) {
          tx.create(renewalRef, { id:renewalRef.id, companyId:id, recipientType:'employee', tab:'billing', type:'service_renewal_reminder',
            title:'Gói cước sắp hết hạn', message:'Gói cước còn '+remaining+' ngày. Mở Gói dịch vụ để gia hạn.',
            status:'unread', date:today, createdAt:instant.toISOString(), updatedAt:instant.toISOString() });
        }
        if (state.suspect && company.serviceReviewState !== 'suspect' || state.review && !company.serviceReviewAfter || state.lock && !company.serviceAccountLocked) {
          const changes = { ...(state.suspect ? { serviceReviewState: 'suspect' } : {}),
            ...(state.review && !company.serviceReviewAfter ? { serviceReviewAfter: new Date(instant.getTime()+7*dayMs).toISOString() } : {}),
            ...(state.lock && !company.serviceAccountLocked ? { serviceAccountLocked: true, serviceLockedAt: instant.toISOString() } : {}) };
          tx.update(doc.ref, changes);
          audit(tx, id, null, 'review-inactive', null, changes);
        }
        if (!close.exists && usage.exists && activePlan?.monthlyPrice && today.slice(-2) === '01'
          && monthKey(account.periodStart) <= priorMonth && monthKey(account.periodEnd) >= priorMonth) {
          const charge = bill(activePlan, usage.data(), 'month', true);
          tx.create(ledger(id,'periodClosures').doc(priorMonth), { ...charge, closedAt: instant.toISOString(), planId: account.planId });
          if (charge.total) tx.create(ledger(id,'invoices').doc('usage-' + priorMonth), {
            ...charge, status: 'unpaid', companyId: id, period: priorMonth, kind: 'overage', planName: activePlan.name,
            issuedAt: instant.toISOString(), transferMemo: 'HD ' + id.slice(-8).toUpperCase() + ' ' + priorMonth.replace('-',''),
          });
        }
        if (account?.pending?.effectiveAt && dateValue(account.pending.effectiveAt) <= instant && !account.pending.readyForPayment) {
          tx.set(accountSnap.ref, { pending: { ...account.pending, readyForPayment: true } }, { merge: true });
        }
      });
    }
  }

  return { handle, seed, track, daily };
}

module.exports = { createServiceBilling };
