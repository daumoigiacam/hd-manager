import React, { useState, useEffect, useRef } from "react";
import { useAppScreenBack } from "../../hooks/useAppScreenBack.js";
import { LOYALTY_ELIGIBILITY_CONDITION_DEFINITIONS, normalizeLoyaltyEligibilityConditions } from "../../utils/customerLoyaltyEligibility.js";
import { Check, ChevronRight, Banknote, ArchiveRestore, Database, Download, LogOut, Info, Landmark, ArrowRightLeft, Coins, Package, UserRoundCog, ShieldCheck, MessageSquareMore, MessageCirclePlus, CloudUpload, Plus, Trash2 } from "lucide-react";
import CustomerCareSettings, { CARE_RULES } from "../settings/CustomerCareSettings.jsx";
import { isVpsMode } from "@hd/hd-connect-runtime";
import CompanyBankAccounts from "../settings/CompanyBankAccounts.jsx";
import EmployeeReviewSettings from "../settings/EmployeeReviewSettings.jsx";
import {isEmployeeReviewEnabled} from "../../utils/companyEmployeeReviews.js";
import {useSettingsSave} from "../../hooks/useSettingsSave.js";
import {settingsInteger, settingsMoney, settingsPercent} from "../../utils/settingsFormValidation.js";
import {createSettingsSaveController} from "../../services/settingsSaveController.js";
import {getCompanyBankAccounts} from "../settings/companyBankAccounts.js";
// Transitional bundle boundary. Only stable local module bindings are injected;
// all actor/company/business data continues to arrive through current props.
// Generated binding contract is checked against the real source AST.
const loyaltyConditionLabels = {
  notOverdue: 'Trả hết trước 23:59 trong ngày',
  withinCreditLimit: 'Không vượt hạn mức công ty cho phép',
  orderedViaHdManager: 'Khách tự đặt trên app',
  delivered: 'Đơn đã giao xong',
};

export function createSettingsView(runtime) {
  const {BANK_ID_OPTIONS,DEFAULT_CUSTOMER_CARE_SETTINGS,DEFAULT_CUSTOMER_LOYALTY_SETTINGS,DEFAULT_INVOICE_TRANSFER_PROFILE,LazyIdentitySecurityCenter,RESET_DATA_SCOPE_OPTIONS,SALARY_ADVANCE_DEPARTMENT_OPTIONS,ZaloCampaignPanel,ZaloDispatcherPanel,ZaloInboxPanel,ZaloOrderRequestPanel,buildBackupFilename,buildSalaryAdvanceSettingsForm,countBackupRecords,describeSalaryAdvanceLimitInput,formatCurrency,formatInputCurrency,getAutoBackupStateForCompany,getCustomerCareSettings,getCustomerLoyaltySettings,getFriendlyFirebaseErrorMessage,getInvoiceTransferProfile,getTodayString,getWarehouseOrderAutoCancelDays,identitySecurityApi,isOrderCodeAutoMatchEnabled,normalizeResetDateKey,parseInputCurrency,parseSalaryAdvancePercentSettingInput,readFileAsText,shareContentFile} = runtime;
  function SettingsView({
  currentUser,
  isCompanyAccount = false,
  showOwnSecurityHeader = true,
  readIdentity = '',
  onGetIdentityToken,
  onLogout,
  isAccounting,
  employee,
  currentCompany,
  customers = [],
  products = [],
  onUpdateCompanySettings,
  onResetCompanyDemoData,
  onCreateCompanyBackup,
  onRestoreCompanyBackup,
  orders = [],
  payments = [],
  zaloSendQueue = [],
  zaloCampaigns = [],
  zaloCampaignQueue = [],
  zaloInboxMessages = [],
  zaloInboxBridgeLogs = [],
  zaloOrderRequests = [],
  aiReplyRules = [],
  onCreateZaloCampaign,
  onCancelZaloCampaign,
  onRetryZaloCampaignQueueItem,
  onProcessZaloInboxMessage,
  onSendAiZaloReply,
  onIgnoreZaloInboxMessage,
  onMarkNeedHumanZaloInboxMessage,
  onToggleCustomerAiReply,
  onSaveAiReplyRule,
  onArchiveAiReplyRule,
  onUpdateZaloOrderRequest,
  onConvertZaloOrderRequest,
  setActiveTab,
  canViewBankPayments = false,
  canEditCompanyProfile = false,
  canManageEmployeeReviewSettings = false,
  canManageBankAccounts = false,
  canManagePaymentQr = false,
  canManageLoyaltySettings = false,
  canManageCustomerCareSettings = false,
  canManageWarehouseSettings = false,
  canManageQuickActionDefaults = false,
  canConfigureSalaryAdvanceLimit = false,
  canBackupData = false,
  canRestoreData = false,
  canResetCompanyData = false
}) {
  const [activeSettingsPanel, setActiveSettingsPanel] = useState('');
  const [bankAccountDraft, setBankAccountDraft] = useState(null);
  const [careRuleId, setCareRuleId] = useState('');
  const saveScope = JSON.stringify([readIdentity, currentCompany?.id, employee?.id, canManageBankAccounts, canManagePaymentQr, canManageLoyaltySettings, canManageCustomerCareSettings, canManageWarehouseSettings, canManageQuickActionDefaults, canConfigureSalaryAdvanceLimit, canBackupData, canRestoreData, canResetCompanyData, canManageEmployeeReviewSettings]);
  const settingsSave = useSettingsSave(saveScope, onUpdateCompanySettings);
  const dataSaveRef = useRef(null);
  if (!dataSaveRef.current) dataSaveRef.current = createSettingsSaveController({isCurrent: value => settingsSave.isCurrent(value)});
  const settingsBaseRef = useRef(currentCompany);
  const operationLock = useRef(false);
  const [isSavingPanel, setIsSavingPanel] = useState(false);
  useAppScreenBack(() => {
    if (settingsSave.isBusy() || operationLock.current) return true;
    if (activeSettingsPanel === 'care' && careRuleId) {
      setCareRuleId('');
      return true;
    }
    if (activeSettingsPanel === 'account' && bankAccountDraft) {
      setBankAccountDraft(null);
      return true;
    }
    if (!activeSettingsPanel) return false;
    setActiveSettingsPanel('');
    return true;
  });
  const [selectedResetScopes, setSelectedResetScopes] = useState(() => RESET_DATA_SCOPE_OPTIONS.map(option => option.id));
  const [resetDateRange, setResetDateRange] = useState({ dateFrom: '', dateTo: '' });
  const [bankSaveStatus, setBankSaveStatus] = useState('');
  const [loyaltySaveStatus, setLoyaltySaveStatus] = useState('');
  const [isSavingLoyalty, setIsSavingLoyalty] = useState(false);
  const loyaltySaveInFlight = useRef(false);
  const [customerCareSaveStatus, setCustomerCareSaveStatus] = useState('');
  const [warehouseSaveStatus, setWarehouseSaveStatus] = useState('');
  const [advanceSaveStatus, setAdvanceSaveStatus] = useState('');
  const [bubbleSaveStatus, setBubbleSaveStatus] = useState('');
  const [backupStatus, setBackupStatus] = useState('');
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoringBackup, setIsRestoringBackup] = useState(false);
  const [resetStatus, setResetStatus] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const backupFileInputRef = useRef(null);
  const [bankForm, setBankForm] = useState(() => {
    const profile = getInvoiceTransferProfile(currentCompany);
    return {
      bankId: profile.bankId || '',
      bankName: profile.bankName || '',
      bankAccountName: profile.accountName || '',
      bankAccountNumber: profile.accountNumber || '',
      sepayVirtualAccountNumber: profile.sepayVirtualAccountNumber || '',
      sepayUseVirtualAccount: Boolean(profile.sepayUseVirtualAccount),
      invoiceQrTemplate: profile.template || DEFAULT_INVOICE_TRANSFER_PROFILE.template,
      autoReconcileByOrderCode: isOrderCodeAutoMatchEnabled(currentCompany)
    };
  });
  const [loyaltyForm, setLoyaltyForm] = useState(() => {
    const loyaltySettings = getCustomerLoyaltySettings(currentCompany);
    return {
      customerLoyaltyEnabled: loyaltySettings.enabled,
      loyaltyEarnMode: loyaltySettings.earnMode,
      loyaltyRevenuePercent: String(loyaltySettings.revenuePercent),
      loyaltyEarnAmountPerPoint: formatInputCurrency(loyaltySettings.earnAmountPerPoint),
      loyaltyRedeemValuePerPoint: formatInputCurrency(loyaltySettings.redeemValuePerPoint),
      loyaltyEligibilityConditions: normalizeLoyaltyEligibilityConditions(loyaltySettings.eligibilityConditions)
    };
  });
  const [customerCareForm, setCustomerCareForm] = useState(() => {
    const customerCareSettings = getCustomerCareSettings(currentCompany);
    return {
      customerCareReminderEnabled: customerCareSettings.enabled,
      customerCareInactiveDays: String(customerCareSettings.inactiveDays)
    };
  });
  const [warehouseForm, setWarehouseForm] = useState(() => ({
    warehouseOrderAutoCancelDays: String(getWarehouseOrderAutoCancelDays(currentCompany) || 0)
  }));
  const [advanceForm, setAdvanceForm] = useState(() => buildSalaryAdvanceSettingsForm(currentCompany));
  const [bubbleForm, setBubbleForm] = useState(() => ({
    floatingQuickActionEnabled: currentCompany?.floatingQuickActionEnabled !== false
  }));
  useEffect(() => { setLoyaltySaveStatus(''); }, [loyaltyForm]);
  useEffect(() => { setWarehouseSaveStatus(''); }, [warehouseForm]);
  useEffect(() => { setAdvanceSaveStatus(''); }, [advanceForm]);
  useEffect(() => { setBubbleSaveStatus(''); }, [bubbleForm]);

  const refreshSettingsForms = () => {
    const profile = getInvoiceTransferProfile(currentCompany);
    const loyaltySettings = getCustomerLoyaltySettings(currentCompany);
    const customerCareSettings = getCustomerCareSettings(currentCompany);
    const warehouseAutoCancelDays = getWarehouseOrderAutoCancelDays(currentCompany);
    setBankForm({
      bankId: profile.bankId || '',
      bankName: profile.bankName || '',
      bankAccountName: profile.accountName || '',
      bankAccountNumber: profile.accountNumber || '',
      sepayVirtualAccountNumber: profile.sepayVirtualAccountNumber || '',
      sepayUseVirtualAccount: Boolean(profile.sepayUseVirtualAccount),
      invoiceQrTemplate: profile.template || DEFAULT_INVOICE_TRANSFER_PROFILE.template,
      autoReconcileByOrderCode: isOrderCodeAutoMatchEnabled(currentCompany)
    });
    setLoyaltyForm({
      customerLoyaltyEnabled: loyaltySettings.enabled,
      loyaltyEarnMode: loyaltySettings.earnMode,
      loyaltyRevenuePercent: String(loyaltySettings.revenuePercent),
      loyaltyEarnAmountPerPoint: formatInputCurrency(loyaltySettings.earnAmountPerPoint),
      loyaltyRedeemValuePerPoint: formatInputCurrency(loyaltySettings.redeemValuePerPoint),
      loyaltyEligibilityConditions: normalizeLoyaltyEligibilityConditions(loyaltySettings.eligibilityConditions)
    });
    setCustomerCareForm({
      customerCareReminderEnabled: customerCareSettings.enabled,
      customerCareInactiveDays: String(customerCareSettings.inactiveDays)
    });
    setWarehouseForm({
      warehouseOrderAutoCancelDays: String(warehouseAutoCancelDays || 0)
    });
    setAdvanceForm(buildSalaryAdvanceSettingsForm(currentCompany));
    setBubbleForm({
      floatingQuickActionEnabled: currentCompany?.floatingQuickActionEnabled !== false
    });
    setBankSaveStatus('');
    setLoyaltySaveStatus('');
    setCustomerCareSaveStatus('');
    setWarehouseSaveStatus('');
    setAdvanceSaveStatus('');
    setBubbleSaveStatus('');
    setBackupStatus('');
    setResetStatus('');
  };
  useEffect(() => {
    // Realtime updates refresh the menu, but must not replace an open draft.
    if (!activeSettingsPanel) refreshSettingsForms();
  }, [currentCompany, activeSettingsPanel]);
  useEffect(() => {
    setActiveSettingsPanel(''); setBankAccountDraft(null); setCareRuleId('');
    settingsBaseRef.current = currentCompany;
    setIsSavingPanel(false);
  }, [saveScope]);

  const saveScopedSettings = async (patch, options = {}) => {
    const scope = settingsSave.scope;
    if (settingsSave.isBusy()) throw Object.assign(new Error('Đang chờ xác nhận lần lưu trước.'), {code: 'settings/save-busy'});
    setIsSavingPanel(true);
    try {
      const base = options.baseCompany || settingsBaseRef.current;
      const result = await settingsSave.save(patch, base);
      if (settingsSave.isCurrent(scope)) settingsBaseRef.current = {...base, ...patch};
      return result;
    }
    finally { if (settingsSave.isCurrent(scope)) setIsSavingPanel(false); }
  };
  const submitSettingsPatch = async (patch, setStatus, successMessage) => {
    if (settingsSave.isBusy()) return;
    const scope = settingsSave.scope;
    setStatus('');
    try {
      await saveScopedSettings(patch);
      if (settingsSave.isCurrent(scope)) setStatus(successMessage);
    } catch (error) {
      if (settingsSave.isCurrent(scope)) setStatus(getFriendlyFirebaseErrorMessage(error, 'Không thể lưu cài đặt. Vui lòng thử lại.'));
    }
  };
  const saveSettingsData = (kind, payload, save) => dataSaveRef.current.save({
    scope: saveScope, patch: {[kind]: payload}, baseCompany: {},
    save: (command, options) => save(command[kind], {clientCommandId: options.clientCommandId, clientMutationAt: options.clientMutationAt})
  });

  const savedBankAccounts = getCompanyBankAccounts(currentCompany);
  const savedPrimaryBank = savedBankAccounts.find(account => account.id === currentCompany?.primaryCompanyBankAccountId) || savedBankAccounts[0];
  const bankAccountDescription = savedPrimaryBank?.bankAccountNumber
    ? `${savedPrimaryBank.bankName || 'Ngân hàng'} · •••• ${String(savedPrimaryBank.bankAccountNumber).slice(-4)}`
    : 'Chưa cài tài khoản nhận tiền';
  const warehouseAutoCancelDaysPreview = Math.max(0, parseInt(warehouseForm.warehouseOrderAutoCancelDays, 10) || 0);
  const advanceLimitPreview = describeSalaryAdvanceLimitInput(advanceForm.salaryAdvancePercent);
  const canManageBankTransferSettings = Boolean(canManageBankAccounts || canManagePaymentQr);
  const canOpenBankPaymentCenter = Boolean(canViewBankPayments);
  const canManageSalaryAdvanceSettings = Boolean(canConfigureSalaryAdvanceLimit);
  const canAccessSettings = Boolean(
    typeof onLogout === 'function' ||
    currentUser ||
    isAccounting ||
    canEditCompanyProfile ||
    canManageEmployeeReviewSettings ||
    canManageBankTransferSettings ||
    canOpenBankPaymentCenter ||
    canManageLoyaltySettings ||
    canManageCustomerCareSettings ||
    canManageWarehouseSettings ||
    canManageSalaryAdvanceSettings ||
    canBackupData ||
    canRestoreData ||
    canResetCompanyData
  );
  const settingsPanels = [
    { id: 'security', label: 'Bảo mật tài khoản', description: 'Mật khẩu, PIN, thiết bị', icon: ShieldCheck, enabled: Boolean(currentUser) },
    { id: 'account', label: 'Tài khoản nhận tiền', description: bankAccountDescription, icon: Landmark, enabled: canManageBankTransferSettings },
    { id: 'bank_payments', label: 'Ngân hàng', description: 'Giao dịch · đối soát', icon: ArrowRightLeft, enabled: canOpenBankPaymentCenter },
    { id: 'loyalty', label: 'Tích điểm', description: loyaltyForm.customerLoyaltyEnabled ? 'Đang bật' : 'Đang tắt', icon: Coins, enabled: canManageLoyaltySettings },
    { id: 'care', label: 'Nhắc khách hàng', description: 'Tin nhắn tự động', icon: MessageSquareMore, enabled: canManageCustomerCareSettings },
    { id: 'warehouse', label: 'Xu\u1ea5t kho', description: warehouseAutoCancelDaysPreview > 0 ? `T\u1ef1 \u1ea9n sau ${warehouseAutoCancelDaysPreview} ng\u00e0y` : 'Kh\u00f4ng t\u1ef1 \u1ea9n \u0111\u01a1n \u0111\u1eb7t', icon: Package, enabled: canManageWarehouseSettings },
    { id: 'salary_advance', label: 'Ứng lương', description: advanceLimitPreview, icon: Banknote, enabled: canManageSalaryAdvanceSettings },
    { id: 'employee_reviews', label: 'Đánh giá nhân sự', description: isEmployeeReviewEnabled(currentCompany) ? 'Đang bật' : 'Đang tắt', icon: UserRoundCog, enabled: canManageEmployeeReviewSettings },
    { id: 'bubble', label: 'Bong bóng +', description: bubbleForm.floatingQuickActionEnabled ? 'Đang bật' : 'Đang tắt', icon: MessageCirclePlus, enabled: canManageQuickActionDefaults },
    { id: 'data', label: 'Sao lưu và dữ liệu', description: 'Sao lưu, khôi phục, quản lý', icon: CloudUpload, enabled: canBackupData || canRestoreData || canResetCompanyData }
  ].filter(panel => panel.enabled);
  const safeActiveSettingsPanel = settingsPanels.some(panel => panel.id === activeSettingsPanel)
    ? activeSettingsPanel
    : '';
  const settingsPanelRef = useRef(null);
  const editingBankAccount = Boolean(bankAccountDraft);
  useEffect(() => {
    const scrollArea = settingsPanelRef.current?.closest("main");
    if (scrollArea) scrollArea.scrollTop = 0;
  }, [safeActiveSettingsPanel, careRuleId, editingBankAccount]);
  const settingsPageTitle = safeActiveSettingsPanel === 'care' && careRuleId
    ? CARE_RULES.find(([id]) => id === careRuleId)?.[1] || 'Nhắc khách hàng'
    : safeActiveSettingsPanel === 'account' && bankAccountDraft
    ? (bankAccountDraft.bankName || 'Tài khoản mới')
    : safeActiveSettingsPanel === 'account'
    ? 'Tài khoản nhận tiền'
    : settingsPanels.find(panel => panel.id === safeActiveSettingsPanel)?.label || 'Cài đặt';
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('hd-settings-title', { detail: settingsPageTitle }));
    return () => window.dispatchEvent(new CustomEvent('hd-settings-title', { detail: 'Cài đặt' }));
  }, [settingsPageTitle]);
  const todayAutoBackupState = getAutoBackupStateForCompany(currentCompany?.id || '', getTodayString());
  const toggleResetScope = (scopeId) => {
    setSelectedResetScopes(prev => (
      prev.includes(scopeId)
        ? prev.filter(id => id !== scopeId)
        : [...prev, scopeId]
    ));
    setResetStatus('');
  };

  const handleBankSettingSubmit = async (event) => {
    event.preventDefault();
    if (!canManageBankTransferSettings) {
      setBankSaveStatus('Bạn chưa được cấp quyền chỉnh sửa tài khoản nhận chuyển khoản.');
      return;
    }
    const normalizedBankAccountNumber = bankForm.bankAccountNumber.trim().replace(/\s+/g, '');
    const normalizedVirtualAccountNumber = bankForm.sepayVirtualAccountNumber.trim().replace(/\s+/g, '').toUpperCase();
    const shouldUseVirtualAccount = Boolean(bankForm.sepayUseVirtualAccount && normalizedVirtualAccountNumber);
    const payload = {
      bankId: bankForm.bankId.trim().toUpperCase(),
      bankName: bankForm.bankName.trim(),
      bankAccountName: bankForm.bankAccountName.trim().toUpperCase(),
      bankAccountNumber: normalizedBankAccountNumber,
      sepayVirtualAccountNumber: normalizedVirtualAccountNumber,
      sepayUseVirtualAccount: shouldUseVirtualAccount,
      sepayReceivingAccountNumber: shouldUseVirtualAccount ? normalizedVirtualAccountNumber : normalizedBankAccountNumber,
      invoiceQrTemplate: bankForm.invoiceQrTemplate || DEFAULT_INVOICE_TRANSFER_PROFILE.template,
      autoReconcileByOrderCode: Boolean(bankForm.autoReconcileByOrderCode)
    };
    if (!payload.bankId || !payload.bankName || !payload.bankAccountName || !payload.bankAccountNumber) {
      setBankSaveStatus('Vui lòng nhập đủ mã ngân hàng, tên ngân hàng, số tài khoản và chủ tài khoản.');
      return;
    }
    const result = await onUpdateCompanySettings?.(payload);
    setBankSaveStatus(result?.success ? 'Đã lưu tài khoản nhận chuyển khoản.' : (result?.message || 'Không thể lưu tài khoản nhận chuyển khoản.'));
  };

  const handleLoyaltySettingSubmit = async (event) => {
    event.preventDefault();
    if (loyaltySaveInFlight.current) return;
    if (!canManageLoyaltySettings) {
      setLoyaltySaveStatus('Bạn chưa được cấp quyền chỉnh sửa tích điểm khách hàng.');
      return;
    }
    try {
    const mode = loyaltyForm.loyaltyEarnMode === 'revenue_percent' ? 'revenue_percent' : 'fixed';
    const patch = {
      customerLoyaltyEnabled: Boolean(loyaltyForm.customerLoyaltyEnabled),
      loyaltyEarnMode: mode,
      ...(mode === 'revenue_percent'
        ? {loyaltyRevenuePercent: settingsPercent(loyaltyForm.loyaltyRevenuePercent)}
        : {loyaltyEarnAmountPerPoint: settingsMoney(loyaltyForm.loyaltyEarnAmountPerPoint, 'Tiền để được 1 điểm')}),
      loyaltyRedeemValuePerPoint: settingsMoney(loyaltyForm.loyaltyRedeemValuePerPoint, 'Giá trị quy đổi 1 điểm'),
      loyaltyEligibilityConditions: normalizeLoyaltyEligibilityConditions(loyaltyForm.loyaltyEligibilityConditions)
    };
    if (settingsSave.isBusy()) return;
    loyaltySaveInFlight.current = true;
    setIsSavingLoyalty(true);
    await submitSettingsPatch(patch, setLoyaltySaveStatus, 'Đã lưu cài đặt tích điểm khách hàng.');
    } catch (error) {
      setLoyaltySaveStatus(error.message);
    } finally {
      loyaltySaveInFlight.current = false;
      if (settingsSave.isCurrent(saveScope)) setIsSavingLoyalty(false);
    }
  };

  const handleCustomerCareSettingSubmit = async (event) => {
    event.preventDefault();
    if (!canManageCustomerCareSettings) {
      setCustomerCareSaveStatus('Bạn chưa được cấp quyền cài nhắc chăm sóc khách hàng.');
      return;
    }
    const inactiveDays = Math.max(1, parseInt(customerCareForm.customerCareInactiveDays, 10) || DEFAULT_CUSTOMER_CARE_SETTINGS.inactiveDays);
    const result = await onUpdateCompanySettings?.({
      customerCareReminderEnabled: Boolean(customerCareForm.customerCareReminderEnabled),
      customerCareInactiveDays: inactiveDays
    });
    setCustomerCareSaveStatus(result?.success ? 'Đã lưu cài đặt nhắc chăm sóc khách hàng.' : (result?.message || 'Không thể lưu cài đặt nhắc chăm sóc.'));
  };

  const handleWarehouseSettingSubmit = async (event) => {
    event.preventDefault();
    if (!canManageWarehouseSettings) {
      setWarehouseSaveStatus('B\u1ea1n ch\u01b0a \u0111\u01b0\u1ee3c c\u1ea5p quy\u1ec1n c\u00e0i \u0111\u1eb7t xu\u1ea5t kho.');
      return;
    }
    try {
    const autoCancelDays = settingsInteger(warehouseForm.warehouseOrderAutoCancelDays, {min: 0, blank: 0, label: 'Số ngày tự ẩn đơn đặt'});
    await submitSettingsPatch({
      warehouseOrderAutoCancelDays: autoCancelDays
    }, setWarehouseSaveStatus, 'Đã lưu cài đặt tự ẩn đơn đặt.');
    } catch (error) { setWarehouseSaveStatus(error.message); }
  };

  const handleAdvanceSettingSubmit = async (event) => {
    event.preventDefault();
    if (!canManageSalaryAdvanceSettings) {
      setAdvanceSaveStatus('Bạn chưa được cấp quyền cấu hình ứng lương.');
      return;
    }
    const companyLimit = parseSalaryAdvancePercentSettingInput(advanceForm.salaryAdvancePercent);
    if (companyLimit.invalid) {
      setAdvanceSaveStatus('Vui lòng nhập % mặc định hợp lệ, hoặc bỏ trống để không giới hạn.');
      return;
    }
    const nextPercentByDepartment = {};
    for (const department of SALARY_ADVANCE_DEPARTMENT_OPTIONS) {
      const parsed = parseSalaryAdvancePercentSettingInput(advanceForm.salaryAdvancePercentByDepartment?.[department.key]);
      if (parsed.invalid) {
        setAdvanceSaveStatus(`% ứng của ${department.label} chưa hợp lệ.`);
        return;
      }
      nextPercentByDepartment[department.key] = parsed.percent;
    }
    await submitSettingsPatch({
      salaryAdvancePercent: companyLimit.percent,
      salaryAdvancePercentByDepartment: nextPercentByDepartment
    }, setAdvanceSaveStatus, 'Đã lưu cấu hình ứng lương. Bỏ trống nghĩa là nhân viên được nhập số tiền muốn ứng và chờ duyệt.');
  };

  const handleBubbleSettingSubmit = async (event) => {
    event.preventDefault();
    if (!canManageQuickActionDefaults) {
      setBubbleSaveStatus('Bạn chưa được cấp quyền cài đặt bong bóng +.');
      return;
    }
    await submitSettingsPatch({
      floatingQuickActionEnabled: Boolean(bubbleForm.floatingQuickActionEnabled)
    }, setBubbleSaveStatus, 'Đã lưu cài đặt bong bóng +.');
  };

  const handleCreateBackupFile = async () => {
    if (operationLock.current || settingsSave.isBusy()) return;
    if (!canBackupData) {
      setBackupStatus('Bạn chưa được cấp quyền sao lưu dữ liệu.');
      return;
    }
    const scope = saveScope;
    operationLock.current = true;
    try {
      setIsBackingUp(true);
      setBackupStatus('');
      const result = await onCreateCompanyBackup?.();
      if (!settingsSave.isCurrent(scope)) return;
      if (!result?.success || !result.backup) {
        setBackupStatus(result?.message || 'Không thể tạo file sao lưu.');
        return;
      }
      const shareResult = await shareContentFile({
        filename: result.filename || buildBackupFilename(currentCompany?.name || 'HD Manager'),
        content: JSON.stringify(result.backup, null, 2),
        mimeType: 'application/json;charset=utf-8',
        title: 'Sao lưu HD Manager',
        text: 'File sao lưu dữ liệu HD Manager',
        dialogTitle: 'Lưu hoặc chia sẻ file sao lưu'
      });
      if (!settingsSave.isCurrent(scope)) return;
      if (shareResult.status === 'shared') {
        setBackupStatus(`Đã tạo file sao lưu ${result.count || 0} bản ghi và mở bảng chia sẻ.`);
      } else if (shareResult.status === 'saved') {
        setBackupStatus(`Đã lưu file sao lưu ${result.count || 0} bản ghi trong thư mục HDManager.`);
      } else if (shareResult.status === 'downloaded') {
        setBackupStatus(`Đã tải file sao lưu ${result.count || 0} bản ghi về máy.`);
      } else if (shareResult.status === 'cancelled') {
        setBackupStatus('Đã tạo file sao lưu nhưng bạn đã hủy chia sẻ.');
      } else {
        setBackupStatus('Không thể xuất file sao lưu trên thiết bị này.');
      }
    } catch (error) {
      if (settingsSave.isCurrent(scope)) setBackupStatus(getFriendlyFirebaseErrorMessage(error, 'Không thể tạo file sao lưu.'));
    } finally {
      operationLock.current = false;
      if (settingsSave.isCurrent(scope)) setIsBackingUp(false);
    }
  };

  const handleRestoreBackupFile = async (event) => {
    const file = event.target.files?.[0];
    if (event.target) event.target.value = '';
    if (!file) return;
    if (operationLock.current || settingsSave.isBusy()) return;
    if (!canRestoreData) {
      setBackupStatus('Bạn chưa được cấp quyền khôi phục dữ liệu.');
      return;
    }

    const scope = saveScope;
    operationLock.current = true;
    try {
      setIsRestoringBackup(true);
      setBackupStatus('');
      const rawText = await readFileAsText(file);
      if (!settingsSave.isCurrent(scope)) return;
      const parsedBackup = JSON.parse(rawText);
      const recordCount = countBackupRecords(parsedBackup);
      if (recordCount <= 0) {
        setBackupStatus('File sao lưu không có dữ liệu để khôi phục.');
        return;
      }
      const confirmed = window.confirm(`Khôi phục ${recordCount} bản ghi từ file sao lưu này? Dữ liệu trùng ID sẽ được cập nhật, dữ liệu hiện có không bị xóa.`);
      if (!confirmed) {
        setBackupStatus('Đã hủy khôi phục dữ liệu.');
        return;
      }
      if (!settingsSave.isCurrent(scope)) return;
      const result = await saveSettingsData('restore', parsedBackup, (payload, metadata) => onRestoreCompanyBackup?.(payload, metadata));
      if (!settingsSave.isCurrent(scope)) return;
      setBackupStatus(result?.message || (result?.success ? 'Đã khôi phục dữ liệu.' : 'Không thể khôi phục dữ liệu.'));
    } catch (error) {
      if (settingsSave.isCurrent(scope)) setBackupStatus(error?.name === 'SyntaxError'
        ? 'File sao lưu không phải JSON hợp lệ. Vui lòng chọn lại file.'
        : getFriendlyFirebaseErrorMessage(error, 'File sao lưu không hợp lệ hoặc không thể khôi phục.'));
    } finally {
      operationLock.current = false;
      if (settingsSave.isCurrent(scope)) setIsRestoringBackup(false);
    }
  };

  const handleResetDemoData = async () => {
    if (operationLock.current || settingsSave.isBusy()) return;
    if (!canResetCompanyData) {
      setResetStatus('Bạn chưa được cấp quyền reset dữ liệu.');
      return;
    }
    if (selectedResetScopes.length === 0) {
      setResetStatus('Vui lòng chọn ít nhất một phạm vi dữ liệu cần reset.');
      return;
    }
    const selectedLabels = RESET_DATA_SCOPE_OPTIONS
      .filter(option => selectedResetScopes.includes(option.id))
      .map(option => option.label)
      .join(', ');
    const normalizedResetDateFrom = normalizeResetDateKey(resetDateRange.dateFrom);
    const normalizedResetDateTo = normalizeResetDateKey(resetDateRange.dateTo);
    if (normalizedResetDateFrom && normalizedResetDateTo && normalizedResetDateFrom > normalizedResetDateTo) {
      setResetStatus('Khoảng thời gian reset chưa hợp lệ.');
      return;
    }
    const resetDateText = normalizedResetDateFrom || normalizedResetDateTo
      ? ` trong khoảng ${normalizedResetDateFrom || 'đầu'} đến ${normalizedResetDateTo || 'nay'}`
      : '';
    const firstConfirm = window.confirm(`Reset sẽ chỉ xóa các phạm vi đã chọn: ${selectedLabels}${resetDateText}. Tài khoản nhân sự và cài đặt doanh nghiệp vẫn được giữ lại. Bạn có muốn tiếp tục không?`);
    if (!firstConfirm) return;
    const secondConfirm = window.confirm(`Xác nhận lần cuối: ${selectedLabels}${resetDateText} sẽ bị xóa và không thể hoàn tác. Bạn vẫn muốn reset chứ?`);
    if (!secondConfirm) return;
    if (!settingsSave.isCurrent(saveScope)) return;

    const scope = saveScope;
    operationLock.current = true;
    try {
      setIsResetting(true);
      setResetStatus('');
      const result = await saveSettingsData('reset', {scopes: selectedResetScopes, dateFrom: normalizedResetDateFrom, dateTo: normalizedResetDateTo},
        (payload, metadata) => onResetCompanyDemoData?.(payload.scopes, {dateFrom: payload.dateFrom, dateTo: payload.dateTo, ...metadata}));
      if (!settingsSave.isCurrent(scope)) return;
      setResetStatus(result?.message || (result?.success ? 'Đã reset dữ liệu.' : 'Không thể reset dữ liệu.'));
    } catch (error) {
      if (settingsSave.isCurrent(scope)) setResetStatus(getFriendlyFirebaseErrorMessage(error, 'Không thể reset dữ liệu.'));
    } finally {
      operationLock.current = false;
      if (settingsSave.isCurrent(scope)) setIsResetting(false);
    }
  };

  if (!canAccessSettings) {
    return <div className="p-4 text-center text-sm text-gray-500">Bạn không có quyền truy cập mục cài đặt.</div>;
  }

  const profileName = employee?.name || currentUser?.name || '';
  if (!safeActiveSettingsPanel) return (
    <div data-settings-page="menu" className="settings-ref st-menu">
      {profileName && <button type="button" className="st-profile" onClick={() => setActiveTab?.('profile')}>
        <span className="st-icon" aria-hidden="true">{profileName.trim().split(/\s+/).slice(-2).map(word => word[0]).join('').toLocaleUpperCase('vi-VN')}</span>
        <span className="st-copy"><strong>{profileName}</strong>
          {(isCompanyAccount || employee?.position) && <small>{isCompanyAccount ? 'Chủ doanh nghiệp' : employee.position}</small>}
        </span><ChevronRight size={17} className="st-chevron" aria-hidden="true" />
      </button>}
      {[
        ['Tài khoản', ['security', 'account', 'bank_payments']],
        ['Vận hành', ['loyalty', 'care', 'warehouse', 'salary_advance', 'employee_reviews', 'bubble']],
        ['Dữ liệu', ['data']],
      ].map(([heading, ids]) => {
        const visiblePanels = settingsPanels.filter(panel => ids.includes(panel.id));
        if (!visiblePanels.length) return null;
        return <section key={heading} aria-label={heading}>
          <h2>{heading}</h2>
          <div className="st-card">
            {visiblePanels.map(panel => {
              const Icon = panel.icon;
              const hasState = ['loyalty', 'employee_reviews', 'bubble'].includes(panel.id);
              return <button key={panel.id} data-panel={panel.id} type="button" className="st-row" onClick={() => {
                if (panel.id === 'bank_payments') { setActiveTab?.('bank_payments'); return; }
                settingsBaseRef.current = currentCompany;
                refreshSettingsForms();
                setActiveSettingsPanel(panel.id);
              }}>
                <span className="st-icon" aria-hidden="true"><Icon size={19} /></span>
                <span className="st-copy"><strong>{panel.label}</strong>
                  <small><span className={hasState ? 'st-state' : undefined} data-on={hasState ? panel.description === 'Đang bật' : undefined}>{panel.description}</span></small>
                </span>
                <ChevronRight size={16} className="st-chevron" aria-hidden="true" />
              </button>;
            })}
          </div>
        </section>;
      })}
      {onLogout && <button type="button" onClick={onLogout} className="st-logout"><LogOut size={17} />Đăng xuất</button>}
    </div>
  );

  return (
    <div ref={settingsPanelRef} data-settings-page={safeActiveSettingsPanel} className="settings-ref">
      <fieldset disabled={isSavingPanel}>
      {safeActiveSettingsPanel === 'employee_reviews' && <EmployeeReviewSettings key={saveScope} company={currentCompany} canManage={canManageEmployeeReviewSettings} onSave={saveScopedSettings} />}
      {safeActiveSettingsPanel === 'security' && <React.Suspense fallback={<div aria-busy="true">Đang tải...</div>}><LazyIdentitySecurityCenter standalone
        embedded={!showOwnSecurityHeader} onBack={() => setActiveSettingsPanel('')} identityApi={identitySecurityApi} identityUser={currentUser} vpsMode={isVpsMode}
        onGetIdentityToken={onGetIdentityToken} onLogout={onLogout} /></React.Suspense>}
      {safeActiveSettingsPanel === 'account' && <CompanyBankAccounts key={saveScope} scope={saveScope} company={currentCompany} banks={BANK_ID_OPTIONS}
        canEdit={canManageBankTransferSettings} canManageAccounts={canManageBankAccounts} canManageQr={canManagePaymentQr}
        onSave={saveScopedSettings} draft={bankAccountDraft} setDraft={setBankAccountDraft} />}

      {safeActiveSettingsPanel === 'loyalty' && <form className="st-form" onSubmit={handleLoyaltySettingSubmit}>
        <div className="st-card st-row"><span className="st-icon"><Coins size={19} /></span>
          <span className="st-copy"><strong id="loyalty-status-label">Tích điểm cho khách</strong><small>{loyaltyForm.customerLoyaltyEnabled ? 'Đang bật' : 'Đang tắt'}</small></span>
          <button type="button" className="st-toggle" role="switch" aria-labelledby="loyalty-status-label" aria-checked={loyaltyForm.customerLoyaltyEnabled}
            data-on={loyaltyForm.customerLoyaltyEnabled} disabled={!canManageLoyaltySettings} onClick={() => setLoyaltyForm(previous => ({
              ...previous, customerLoyaltyEnabled: !previous.customerLoyaltyEnabled
            }))} />
        </div>
        <h2 className="st-label">Quy đổi</h2>
        <section className="st-card st-box">
          <div className="st-fields">
            <label className="st-field">Mua để được 1 điểm<span className="st-input">
              <input type="tel" disabled={loyaltyForm.loyaltyEarnMode === 'revenue_percent'} value={loyaltyForm.loyaltyEarnAmountPerPoint}
                onChange={event => setLoyaltyForm(previous => ({...previous, loyaltyEarnAmountPerPoint: event.target.value}))} /><b>đ</b>
            </span></label>
            <label className="st-field">1 điểm đổi được<span className="st-input">
              <input type="tel" value={loyaltyForm.loyaltyRedeemValuePerPoint}
                onChange={event => setLoyaltyForm(previous => ({...previous, loyaltyRedeemValuePerPoint: event.target.value}))} /><b>đ</b>
            </span></label>
          </div>
          <label className="st-field st-select-row">Kiểu tích điểm
            <select className="st-select" value={loyaltyForm.loyaltyEarnMode || 'fixed'}
              onChange={event => setLoyaltyForm(previous => ({...previous, loyaltyEarnMode: event.target.value}))}>
              <option value="fixed">Theo số tiền mua</option><option value="revenue_percent">Theo % doanh thu</option>
            </select>
          </label>
          {loyaltyForm.loyaltyEarnMode === 'revenue_percent' && <label className="st-field st-select-row">Tỷ lệ thưởng trên doanh thu
            <span className="st-input"><input aria-label="Tỷ lệ tích điểm theo doanh thu" type="number" min="0" max="100" step="0.01"
              value={loyaltyForm.loyaltyRevenuePercent}
              onChange={event => setLoyaltyForm(previous => ({...previous, loyaltyRevenuePercent: event.target.value}))} /><b>%</b></span>
          </label>}
        </section>
        <h2 className="st-label">Điều kiện nhận điểm</h2>
        <section className="st-card">
          {LOYALTY_ELIGIBILITY_CONDITION_DEFINITIONS.map(condition => <button key={condition.id} type="button"
            className="st-row st-condition" aria-pressed={loyaltyForm.loyaltyEligibilityConditions[condition.id] === true}
            onClick={() => setLoyaltyForm(previous => ({
              ...previous, loyaltyEligibilityConditions: {
                ...previous.loyaltyEligibilityConditions, [condition.id]: !previous.loyaltyEligibilityConditions[condition.id]
              }
            }))}>
            <span className="st-checkbox" aria-hidden="true"><Check size={15} /></span>
            <span className="st-copy"><strong>{condition.label}</strong><small>{loyaltyConditionLabels[condition.id] ?? condition.customerDescription}</small></span>
          </button>)}
        </section>
        <p className="st-note">Đơn phải đạt tất cả điều kiện đã chọn. Không chọn điều kiện nào thì giữ cách tích hiện tại.</p>
        {loyaltySaveStatus && <p role="status" className="st-callout">{loyaltySaveStatus}</p>}
        <div className="st-actions"><button type="submit" className="st-action" disabled={isSavingLoyalty || !canManageLoyaltySettings}>
          {isSavingLoyalty ? 'Đang lưu…' : 'Lưu thay đổi'}</button></div>
      </form>}

      {safeActiveSettingsPanel === 'care' && <CustomerCareSettings key={saveScope} scope={saveScope} company={currentCompany}
        selected={careRuleId} onSelect={setCareRuleId} onSave={saveScopedSettings} canEdit={canManageCustomerCareSettings} />}

      {safeActiveSettingsPanel === 'warehouse' && <form className="st-form" onSubmit={handleWarehouseSettingSubmit}>
        <section className="st-card">
          <div className="st-row"><span className="st-icon"><Package size={19} /></span><span className="st-copy">
            <strong>Tự ẩn đơn đặt</strong><small>Ẩn khỏi danh sách đóng hàng sau số ngày chọn</small></span></div>
          <div className="st-box pt-0">
            <div className="st-preset" role="group" aria-label="Chọn nhanh số ngày tự ẩn">
              {[0, 1, 3, 7].map(days => <button key={days} type="button" disabled={!canManageWarehouseSettings}
                aria-pressed={(warehouseForm.warehouseOrderAutoCancelDays.trim() || '0') === String(days)}
                onClick={() => setWarehouseForm({warehouseOrderAutoCancelDays: String(days)})}>
                {days === 0 ? 'Không ẩn' : days + ' ngày'}</button>)}
            </div>
            <label className="st-field">Hoặc nhập số ngày<span className="st-input">
              <input type="tel" inputMode="numeric" disabled={!canManageWarehouseSettings} placeholder="0"
                value={warehouseForm.warehouseOrderAutoCancelDays}
                onChange={event => setWarehouseForm({warehouseOrderAutoCancelDays: event.target.value})} /><b>ngày</b>
            </span></label>
            <p className="st-note">Nhập 0 để không tự ẩn</p>
          </div>
        </section>
        <p className="st-callout"><Info size={15} /><span>Hiện tại: <strong>{getWarehouseOrderAutoCancelDays(currentCompany) > 0
          ? `Tự ẩn sau ${getWarehouseOrderAutoCancelDays(currentCompany)} ngày.` : 'Không tự ẩn đơn đặt.'}</strong> Áp dụng cho phiếu xuất kho toàn hệ thống.</span></p>
        {warehouseSaveStatus && <p role="status" className="st-callout">{warehouseSaveStatus}</p>}
        <div className="st-actions"><button type="submit" className="st-action" disabled={!canManageWarehouseSettings}>Lưu thay đổi</button></div>
      </form>}

      {safeActiveSettingsPanel === 'salary_advance' && <form className="st-form" onSubmit={handleAdvanceSettingSubmit}>
        <div className="st-card st-row"><span className="st-icon"><Banknote size={19} /></span>
          <span className="st-copy"><strong>Ứng lương</strong><small>Cấu hình hạn mức theo kỳ lương</small></span>
        </div>
        <h2 className="st-label">Mặc định toàn công ty</h2>
        <section className="st-card">
          <label className="st-row st-limit"><span className="st-copy"><strong>Ứng tối đa</strong><small>Tính trên lương của kỳ</small></span>
            <span className="st-input" data-default-limit><input type="tel" inputMode="decimal" disabled={!canManageSalaryAdvanceSettings}
              value={advanceForm.salaryAdvancePercent} placeholder="—"
              onChange={event => setAdvanceForm(previous => ({...previous, salaryAdvancePercent: event.target.value}))} /><b>%</b></span>
          </label>
        </section>
        <h2 className="st-label">Theo bộ phận</h2>
        <section className="st-card">
          {SALARY_ADVANCE_DEPARTMENT_OPTIONS.map(department => {
            const amount = advanceForm.salaryAdvancePercentByDepartment?.[department.key] ?? '';
            return <label key={department.key} className="st-row st-limit"><span className="st-copy"><strong>{department.label}</strong>
              <small>{describeSalaryAdvanceLimitInput(amount)}</small></span>
              <span className="st-input"><input type="tel" inputMode="decimal" disabled={!canManageSalaryAdvanceSettings}
                value={amount} placeholder="Mặc định"
                onChange={event => setAdvanceForm(previous => ({...previous,
                  salaryAdvancePercentByDepartment: {...previous.salaryAdvancePercentByDepartment, [department.key]: event.target.value}
                }))} /><b>%</b></span>
            </label>;
          })}
        </section>
        <p className="st-note">Để trống để dùng mức mặc định của công ty.</p>
        {advanceSaveStatus && <p role="status" className="st-callout">{advanceSaveStatus}</p>}
        <div className="st-actions"><button type="submit" className="st-action" disabled={!canManageSalaryAdvanceSettings}>Lưu thay đổi</button></div>
      </form>}

      {safeActiveSettingsPanel === 'bubble' && <form className="st-form" onSubmit={handleBubbleSettingSubmit}>
        <p className="st-note mb-4">Nút + nổi để thao tác nhanh</p>
        <div className="st-card st-row"><span className="st-icon"><MessageCirclePlus size={19} /></span>
          <span className="st-copy"><strong id="settings-bubble-label">Hiện nút + nổi</strong>
            <small>{bubbleForm.floatingQuickActionEnabled ? 'Đang bật' : 'Đang tắt'}</small></span>
          <button type="button" className="st-toggle" role="switch" aria-labelledby="settings-bubble-label" aria-checked={bubbleForm.floatingQuickActionEnabled}
            data-on={bubbleForm.floatingQuickActionEnabled} disabled={!canManageQuickActionDefaults}
            onClick={() => setBubbleForm(previous => ({floatingQuickActionEnabled: !previous.floatingQuickActionEnabled}))} />
        </div>
        <div className="st-card st-bubble-preview" aria-hidden="true" data-on={bubbleForm.floatingQuickActionEnabled}>
          <div><i /><i /><i /></div><span className="st-preview-plus"><Plus size={23} /></span>
        </div>
        <p className="st-callout"><Info size={15} />Khi tắt, mọi tài khoản trong công ty không thấy nút +. Quyền theo vai trò vẫn được ưu tiên riêng.</p>
        {bubbleSaveStatus && <p role="status" className="st-callout">{bubbleSaveStatus}</p>}
        {bubbleForm.floatingQuickActionEnabled !== (currentCompany?.floatingQuickActionEnabled !== false) &&
          <div className="st-actions"><button type="submit" className="st-action">Lưu thay đổi</button></div>}
      </form>}

      {safeActiveSettingsPanel === 'zalo_dispatcher' && (
        <ZaloDispatcherPanel
          currentCompany={currentCompany}
          customers={customers}
          orders={orders}
          zaloSendQueue={zaloSendQueue}
          zaloCampaigns={zaloCampaigns}
          zaloCampaignQueue={zaloCampaignQueue}
          zaloInboxMessages={zaloInboxMessages}
          zaloInboxBridgeLogs={zaloInboxBridgeLogs}
          onProcessZaloInboxMessage={onProcessZaloInboxMessage}
          onUpdateCompanySettings={onUpdateCompanySettings}
        />
      )}

      {safeActiveSettingsPanel === 'zalo_inbox' && (
        <ZaloInboxPanel
          currentCompany={currentCompany}
          employee={employee}
          customers={customers}
          products={products}
          orders={orders}
          payments={payments}
          zaloInboxMessages={zaloInboxMessages}
          aiReplyRules={aiReplyRules}
          onUpdateCompanySettings={onUpdateCompanySettings}
          onProcessMessage={onProcessZaloInboxMessage}
          onSendReply={onSendAiZaloReply}
          onIgnoreMessage={onIgnoreZaloInboxMessage}
          onMarkNeedHuman={onMarkNeedHumanZaloInboxMessage}
          onToggleCustomerAiReply={onToggleCustomerAiReply}
          onSaveAiReplyRule={onSaveAiReplyRule}
          onArchiveAiReplyRule={onArchiveAiReplyRule}
        />
      )}

      {safeActiveSettingsPanel === 'zalo_order_requests' && (
        <ZaloOrderRequestPanel
          employee={employee}
          customers={customers}
          products={products}
          zaloInboxMessages={zaloInboxMessages}
          zaloOrderRequests={zaloOrderRequests}
          onUpdateRequest={onUpdateZaloOrderRequest}
          onConvertRequest={onConvertZaloOrderRequest}
        />
      )}

      {safeActiveSettingsPanel === 'zalo_campaigns' && (
        <ZaloCampaignPanel
          currentCompany={currentCompany}
          employee={employee}
          customers={customers}
          products={products}
          zaloCampaigns={zaloCampaigns}
          zaloCampaignQueue={zaloCampaignQueue}
          onCreateCampaign={onCreateZaloCampaign}
          onCancelCampaign={onCancelZaloCampaign}
          onRetryQueueItem={onRetryZaloCampaignQueueItem}
        />
      )}

      {safeActiveSettingsPanel === 'data' && (canBackupData || canRestoreData) && <>
        <h2 className="st-label">Sao lưu</h2>
        <section className="st-card">
          <div className="st-row">
            <span className="st-icon"><CloudUpload size={20} /></span><span className="st-copy">
              <strong>Sao lưu / khôi phục</strong><small>Khôi phục chỉ thêm hoặc cập nhật, không xóa dữ liệu đã có</small></span>
          </div>
          <div className="st-box pt-0">
            <div className="st-fields">
              {canBackupData && <button className="st-action" type="button" disabled={isBackingUp || isRestoringBackup} onClick={handleCreateBackupFile}>
                <Download size={16} />{isBackingUp ? 'Đang sao lưu…' : 'Sao lưu'}</button>}
              {canRestoreData && <button className="st-action" data-tone="light" type="button" disabled={isBackingUp || isRestoringBackup}
                onClick={() => backupFileInputRef.current?.click()}><ArchiveRestore size={16} />{isRestoringBackup ? 'Đang khôi phục…' : 'Khôi phục'}</button>}
            </div>
            {canRestoreData && <input ref={backupFileInputRef} type="file" accept="application/json,.json" onChange={handleRestoreBackupFile} className="hidden" />}
            {backupStatus && <p className="st-callout" role="status">{backupStatus}</p>}
            <p className="st-callout" data-tone="green"><Check size={15} />{todayAutoBackupState?.status === 'saved'
              ? `Đã sao lưu hôm nay (${todayAutoBackupState.recordCount || 0} bản ghi).`
              : todayAutoBackupState?.status === 'manual_required' ? 'Thiết bị yêu cầu sao lưu thủ công.'
                : todayAutoBackupState?.status === 'failed' ? (todayAutoBackupState.message || 'Chưa sao lưu được hôm nay.')
                  : 'Tự động mỗi ngày, sau khi app mở và tải xong dữ liệu.'}</p>
          </div>
        </section>
      </>}

      {safeActiveSettingsPanel === 'data' && canResetCompanyData && <>
        <h2 className="st-label">Reset dữ liệu</h2>
        <section className="st-card st-reset">
          <div className="st-row"><span className="st-icon" data-tone="red"><Database size={20} /></span>
            <span className="st-copy"><strong>Xóa dữ liệu vận hành</strong><small>Giữ tài khoản nhân sự và cài đặt công ty</small></span>
          </div>
          <div className="st-box pt-0">
            <div className="st-reset-tools"><strong>Đã chọn {selectedResetScopes.length} mục</strong>
              <button type="button" onClick={() => setSelectedResetScopes(previous =>
                previous.length === RESET_DATA_SCOPE_OPTIONS.length ? [] : RESET_DATA_SCOPE_OPTIONS.map(option => option.id))}>
                {selectedResetScopes.length === RESET_DATA_SCOPE_OPTIONS.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}</button></div>
            <div className="st-reset-list">{RESET_DATA_SCOPE_OPTIONS.map(scope => {
              const checked = selectedResetScopes.includes(scope.id);
              return <button type="button" key={scope.id} aria-pressed={checked} aria-description={scope.description || undefined}
                onClick={() => toggleResetScope(scope.id)}><span aria-hidden="true">{checked && <Check size={13} />}</span>{scope.label}</button>;
            })}</div>
            <details className="st-data-details" open={resetDateRange.dateFrom || resetDateRange.dateTo ? true : undefined}>
              <summary>Phạm vi và thời gian cần xóa</summary>
              <div className="st-fields mt-2">
                <label>Từ ngày<input type="date" value={resetDateRange.dateFrom}
                  onChange={event => { setResetDateRange(previous => ({...previous, dateFrom: event.target.value})); setResetStatus(''); }} /></label>
                <label>Đến ngày<input type="date" value={resetDateRange.dateTo}
                  onChange={event => { setResetDateRange(previous => ({...previous, dateTo: event.target.value})); setResetStatus(''); }} /></label>
              </div>
              <p className="st-note">Để trống hai ngày để áp dụng cho tất cả bản ghi trong phạm vi đã chọn.</p>
              <dl className="mt-2">{RESET_DATA_SCOPE_OPTIONS.map(scope => scope.description &&
                <div key={scope.id}><dt><strong>{scope.label}</strong></dt><dd>{scope.description}</dd></div>)}</dl>
            </details>
            {resetStatus && <p className="st-callout" role="status">{resetStatus}</p>}
            <button type="button" onClick={handleResetDemoData} disabled={isResetting || !selectedResetScopes.length}
              className="st-action" data-tone="red"><Trash2 size={17} />{isResetting ? 'Đang reset dữ liệu…' : 'Reset dữ liệu đã chọn'}</button>
          </div>
        </section>
      </>}
      </fieldset>
    </div>
  );
}
  return SettingsView;
}
