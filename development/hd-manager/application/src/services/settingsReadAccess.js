// Opening the personal settings menu is not a company-data permission.
// Keep the existing delegated company settings actions as the read boundary.
export function hasCompanySettingsReadAccess({hasModule, hasAction}) {
  return hasModule('settings') || (
    hasModule('bank_payments') && [
      ['bank_payments', 'view_bank_payments'],
      ['bank_payments', 'view_customer_bank_accounts'],
      ['bank_payments', 'view_bank_transactions'],
      ['settings', 'manage_bank_accounts'],
      ['settings', 'manage_payment_qr'],
    ].some(([module, action]) => hasAction(module, action))
  ) || hasAction('payroll', 'configure_salary_advance_limit');
}

export function getSettingsReadCollections(canReadCompanySettings, collections) {
  return canReadCompanySettings ? collections : [];
}
