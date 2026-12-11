import { HDUI } from '../../design-system/HDPrimitives.jsx';
import {createMessageSendController} from '../../services/messageSendController.js';
import { orderRevision } from '../../utils/customerProductAutoSync.js';
import { isCustomerOrderAwaitingCompany, isCustomerOrderCancelledByCustomer, isCustomerOrderUnitAwaitingPrice } from '../../utils/customerOrderLifecycle.js';
import { useState, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { filterCustomerVisibleProducts, isCustomerVisibleProduct } from "../../utils/customerProductVisibility.js";
import { buildVietQrBankAppDeeplink, isVietQrBankAppSupported, launchBankPaymentAndCopyReference, resolveVietQrBankAppId } from "../../utils/bankAppDeeplink.js";
import { buildCustomerSupportConversationId, getCustomerMessagingEmployeeId } from "../../utils/employeeScopedCustomerMessaging.js";
import { buildCustomerInboxConversations, getCustomerInboxItemTimestamp, getUnreadCustomerInboxItems, isCustomerScopedMessage, isCustomerScopedNotification } from "../../utils/customerMessaging.js";
import { getCustomerPortalLineConversion, getCustomerPortalOrderLines as mapCustomerPortalOrderLines, getCustomerPortalOrderSelection, getCustomerPortalOrderTotal as getMappedCustomerPortalOrderTotal, resolveCustomerPortalOrderSelection } from "../../utils/customerPortalOrderDetail.js";
import { useCallback } from "react";
import { buildCustomerProductBillingSnapshot, isSameBillingUnit, resolveCustomerProductActualUnit, resolveTransactionBillingSnapshot } from "../../services/customerProductBilling.js";
import { getProductPricingUnits, normalizeProductPricingUnit, PRODUCT_PRICING_UNIT_OPTIONS } from "../../services/productPricingUnits.js";
import { buildPricingEngineSnapshot } from "../../services/pricingEngineService.js";
import { getEnabledLoyaltyEligibilityConditions } from "../../utils/customerLoyaltyEligibility.js";
import { Bell, CalendarDays, Check, FileText, MapPin, Settings, WalletCards, X, AlertCircle, ChevronLeft, UserCircle, CheckCircle, TrendingUp, ChevronDown, ChevronUp, CreditCard, ShoppingCart, Search, Star, Package, Wallet, Banknote, Target, Receipt, Percent, Send, Gift, MessageCircle, Megaphone } from "lucide-react";
import { getOrderInputUnitOptions } from "../../services/smartCustomerOrdering.js";
import { AppShell } from "../../layout/index.js";
import { PortalChips, PortalInbox, PortalNavigation, PortalNotificationSettings, PortalProduct, PortalRow, PortalSheet, PortalSignature, PortalTitle, PortalTracking, formatPortalChartAmount, portalNotificationGroup, usePortalPreferences } from '../customers/CustomerPortalScreens.jsx';
import '../customers/customer-portal-reference.css';
// Transitional bundle boundary. Only stable local module bindings are injected;
// all actor/company/business data continues to arrive through current props.
// Generated binding contract is checked against the real source AST.
export function createCustomerPortalView(runtime) {
  const {AppSectionErrorBoundary,BANK_APP_OPEN_OPTIONS,BANK_ID_OPTIONS,CustomerEmptyState,CustomerStatCard,DEFAULT_CUSTOMER_LOYALTY_SETTINGS,PRICING_TODAY_PRICE_COLUMNS,appId,buildCustomerLedger,buildCustomerLocationFromPosition,buildLatestPricingInputsByGroup,buildPayosPaymentQrImageSource,buildPricingGroupRowsFromInputs,buildPricingSalesGroupsByActivity,buildPricingTodayPriceMatrix,calculateCustomerLoyaltySummary,copyTextToClipboard,formatCurrency,formatDateLabel,formatDateTimeLabel,formatNumber,formatOrderCode,formatPricingVnd,getBankOptionLabel,getCompanyDisplayName,getCompanyLogoUrl,getCustomerBranchById,getCustomerBranchDisplayName,getCustomerBranchFixedProductIds,getCustomerBranchProductConfigSource,getCustomerFixedProductIds,getCustomerLocationShareText,getCustomerPlainName,getCustomerProductAttribute,getCustomerProductSize,getDeliveryAssignmentIds,getEmployeeAvatarUrl,getEmployeePositionLabel,getEntityTimestamp,getFriendlyFirebaseErrorMessage,getInitials,getInvoiceTransferProfile,getOrderPlacedAtLabel,getPaymentDateKey,getTodayString,isCashflowOfficial,isSameLoginPhone,normalizeCustomerBranches,normalizeCustomerLocationFields,normalizeCustomerPhone,normalizeLookupText,normalizePricingRuleDraft,openExternalPaymentUrl,parseCustomerLocationInput,parseLooseMoneyValue,parseLooseQuantityValue,readImageFileAsDataUrl,requestCurrentLocation,requestCustomerDebtPaymentIntent,resolveCustomerProductBillingConfiguration,resolveEntityDateKey,roundMoneyValue} = runtime;
  function CustomerPortalView({
  renderAccountSecurity,
  catalogState = {status:'ready',error:''},onRetryCatalog,
  financialState = {status:'loading',confirmedAt:null},
  firebaseUser,
  currentUser,
  currentCompany,
  customer,
  products = [],
  orders = [],
  orderRequests = [],
  warehouseImports = [],
  warehouseDispatches = [],
  deliveryReports = [],
  payments = [],
  bankAccounts = [],
  employees = [],
  messages = [],
  customerPoints = [],
  rewardCatalog = [],
  promotions = [],
  notifications = [],
  pricingInputs = [],
  pricingRules = [],
  onAddOrderRequest,
  onEditOrderRequest,
  onCancelOrderRequest,
  onEditCustomer,
  onAddMessage,
  onMarkCustomerInboxItemsRead,
  onRedeemCustomerPoints,
  onLinkCustomerBankAccount,
  onLogout
}) {
  const financialReady=Boolean(financialState.scope&&financialState.status==='ready');
  const financialPresentationRef=useRef(null);
  if(financialPresentationRef.current?.scope!==financialState.scope)financialPresentationRef.current=null;
  const financialAccessRef=useRef(financialState);financialAccessRef.current=financialState;
  const hasFreshFinancialAccess=()=>financialReady&&financialAccessRef.current===financialState;
  const cachedFinancialPresentation=!financialReady&&financialState.scope
    &&financialPresentationRef.current?.scope===financialState.scope?financialPresentationRef.current:null;
  const financialStatus=financialReady?'ready':cachedFinancialPresentation?'revalidating':'loading';
  const financialCachedAt=cachedFinancialPresentation?.confirmedAt??financialState.confirmedAt;
  const financialFields={};
  const financialValue=(key,value)=>{
    if(financialReady){financialFields[key]=value;return value;}
    return cachedFinancialPresentation&&Object.prototype.hasOwnProperty.call(cachedFinancialPresentation.values,key)
      ?cachedFinancialPresentation.values[key]:'—';
  };
  useLayoutEffect(()=>{
    const keys=['debt','points','monthlyOrders','monthlySales','paid','remainingDebtLimit'];
    if(financialReady&&keys.every(key=>Object.prototype.hasOwnProperty.call(financialFields,key))){
      // Presentation only: six completed Home fields, never a ledger/draft or
      // a source for payment/order decisions. Commit together after rendering.
      financialPresentationRef.current={scope:financialState.scope,confirmedAt:financialState.confirmedAt,values:financialFields};
    }
  });
  const customerAvatarInputRef = useRef(null);
  const [activeTab, setActiveTab] = useState(() => (
    typeof window !== 'undefined' && new window.URLSearchParams(window.location.search).get('customerView') === 'debt'
      ? 'debt' : 'home'
  ));
  const [cart, setCart] = useState([]);
  const [deliveryDate, setDeliveryDate] = useState(getTodayString());
  const [orderNote, setOrderNote] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [productFilter, setProductFilter] = useState('all');
  const [reviewingCart, setReviewingCart] = useState(false);
  const [orderFilter, setOrderFilter] = useState('all');
  const [orderListKind, setOrderListKind] = useState('order');
  const [orderPeriod, setOrderPeriod] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [showOrderSearch, setShowOrderSearch] = useState(false);
  const [statementPeriod, setStatementPeriod] = useState('current');
  const [showStatement, setShowStatement] = useState(false);
  const [showDeliveryReceipt, setShowDeliveryReceipt] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackTopic, setFeedbackTopic] = useState('Chất lượng hàng');
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackText, setFeedbackText] = useState('');
  const [confirmReceiptRow, setConfirmReceiptRow] = useState(null);
  const confirmReceiptBusyRef = useRef(false);
  const [submitMessage, setSubmitMessage] = useState('');
  const editingOrderRevision = useRef(null);
  const cancellingOrder = useRef(false);
  const [profileDraft, setProfileDraft] = useState(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isGettingProfileGps, setIsGettingProfileGps] = useState(false);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [editingOrderRequestId, setEditingOrderRequestId] = useState('');
  const [isPaymentSheetOpen, setIsPaymentSheetOpen] = useState(false);
  const [selectedPaymentBankId, setSelectedPaymentBankId] = useState('BIDV');
  const [selectedPaymentOrderIds, setSelectedPaymentOrderIds] = useState([]);
  const [debtPaymentIntent, setDebtPaymentIntent] = useState(null);
  const [isPreparingDebtPayment, setIsPreparingDebtPayment] = useState(false);
  const [debtPaymentActionMessage, setDebtPaymentActionMessage] = useState('');
  const [bankLinkForm, setBankLinkForm] = useState({
    bankCode: 'BIDV',
    bankName: getBankOptionLabel('BIDV'),
    accountNumber: '',
    accountName: ''
  });
  const [isLinkingBankAccount, setIsLinkingBankAccount] = useState(false);
  const [bankLinkMessage, setBankLinkMessage] = useState('');
  const [selectedCustomerOrderSelection, setSelectedCustomerOrderSelection] = useState(null);
  const customerOrderListScrollTopRef = useRef(0);
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [redeemPointsInput, setRedeemPointsInput] = useState('');
  const [isRedeemingPoints, setIsRedeemingPoints] = useState(false);
  const [redeemPointsMessage, setRedeemPointsMessage] = useState('');
  const [isPointWithdrawSheetOpen, setIsPointWithdrawSheetOpen] = useState(false);
  const [pointWithdrawMode, setPointWithdrawMode] = useState('debt');
  const [pointWithdrawInput, setPointWithdrawInput] = useState('');
  const [selectedPointRewardId, setSelectedPointRewardId] = useState('');
  const [pointWithdrawNote, setPointWithdrawNote] = useState('');
  const [isSubmittingPointWithdraw, setIsSubmittingPointWithdraw] = useState(false);
  const [pointWithdrawMessage, setPointWithdrawMessage] = useState('');
  const [selectedCustomerConversationId, setSelectedCustomerConversationId] = useState('');
  const [customerMessageText, setCustomerMessageText] = useState('');
  const [isSendingCustomerMessage, setIsSendingCustomerMessage] = useState(false);
  const customerSendContextRef = useRef({active:false,scope:''});
  const customerSendControllerRef = useRef(null);
  if (!customerSendControllerRef.current) customerSendControllerRef.current = createMessageSendController({isCurrent:scope=>customerSendContextRef.current.active&&customerSendContextRef.current.scope===scope});
  const customerInboxReadInFlightRef = useRef(new Set());
  const [confirmingReceivedTrackingId, setConfirmingReceivedTrackingId] = useState('');
  const [isCustomerProfileEditorOpen, setIsCustomerProfileEditorOpen] = useState(false);
  const safeProducts = useMemo(() => Array.isArray(products) ? products : [], [products]);
  const customerVisibleProducts = useMemo(
    () => filterCustomerVisibleProducts(safeProducts),
    [safeProducts]
  );
  const customerVisibleProductIds = useMemo(
    () => new Set(customerVisibleProducts.map(product => `${product?.id || ''}`).filter(Boolean)),
    [customerVisibleProducts]
  );
  useEffect(() => {
    // Do not clear a draft while the product stream is still empty during startup.
    if (safeProducts.length === 0 || cart.length === 0) return;
    const unavailableItems = cart.filter(item => (
      item?.productId && !customerVisibleProductIds.has(`${item.productId}`)
    ));
    if (unavailableItems.length === 0) return;

    setCart(previous => previous.filter(item => (
      !item?.productId || customerVisibleProductIds.has(`${item.productId}`)
    )));
    setSubmitMessage(unavailableItems.length === 1
      ? 'Một sản phẩm đã được công ty ẩn nên đã được bỏ khỏi giỏ hàng.'
      : `${unavailableItems.length} sản phẩm đã được công ty ẩn nên đã được bỏ khỏi giỏ hàng.`);
  }, [cart, customerVisibleProductIds, safeProducts.length]);
  const safeOrders = useMemo(() => Array.isArray(orders) ? orders : [], [orders]);
  const safeOrderRequests = useMemo(() => Array.isArray(orderRequests) ? orderRequests : [], [orderRequests]);
  const safeWarehouseImports = useMemo(() => Array.isArray(warehouseImports) ? warehouseImports : [], [warehouseImports]);
  const safeWarehouseDispatches = useMemo(() => Array.isArray(warehouseDispatches) ? warehouseDispatches : [], [warehouseDispatches]);
  const safeDeliveryReports = useMemo(() => Array.isArray(deliveryReports) ? deliveryReports : [], [deliveryReports]);
  const safePayments = useMemo(() => Array.isArray(payments) ? payments : [], [payments]);
  const safeBankAccounts = useMemo(() => Array.isArray(bankAccounts) ? bankAccounts : [], [bankAccounts]);
  const safeEmployees = useMemo(() => Array.isArray(employees) ? employees : [], [employees]);
  const safeMessages = useMemo(() => Array.isArray(messages) ? messages : [], [messages]);
  const safeCustomerPoints = useMemo(() => Array.isArray(customerPoints) ? customerPoints : [], [customerPoints]);
  const safeRewardCatalog = useMemo(() => Array.isArray(rewardCatalog) ? rewardCatalog : [], [rewardCatalog]);
  const safePromotions = useMemo(() => Array.isArray(promotions) ? promotions : [], [promotions]);
  const safeNotifications = useMemo(() => Array.isArray(notifications) ? notifications : [], [notifications]);
  const safePricingInputs = useMemo(() => Array.isArray(pricingInputs) ? pricingInputs : [], [pricingInputs]);
  const safePricingRules = useMemo(() => Array.isArray(pricingRules) ? pricingRules : [], [pricingRules]);
  function getCustomerBankDisplayText(value, fallback = '') {
    if (value === null || value === undefined) return fallback;
    if (typeof value === 'string' || typeof value === 'number') return `${value}`.trim() || fallback;
    if (typeof value === 'boolean') return value ? 'Có' : 'Không';
    if (typeof value === 'object') {
      const nestedValue = value.label ?? value.name ?? value.title ?? value.value ?? value.id ?? value.code ?? fallback;
      return getCustomerBankDisplayText(nestedValue, fallback);
    }
    return fallback;
  }
  const customerPortalEmployeeLookup = useMemo(
    () => new Map(safeEmployees.map(employeeItem => [employeeItem.id, employeeItem])),
    [safeEmployees]
  );
  const customerProfile = useMemo(() => customer || {
    id: currentUser?.customerId || '',
    companyId: currentUser?.companyId || '',
    name: currentUser?.name || '',
    phone: currentUser?.phone || ''
  }, [customer, currentUser?.customerId, currentUser?.companyId, currentUser?.name, currentUser?.phone]);
  const [portalPreferences, setPortalPreference] = usePortalPreferences(currentCompany?.id || customerProfile?.companyId, customerProfile?.id);
  const customerInboxCustomerId = `${customerProfile?.id || currentUser?.customerId || ''}`.trim();
  const customerBranches = useMemo(
    () => normalizeCustomerBranches(customerProfile || {}, customerVisibleProducts),
    [customerProfile, customerVisibleProducts]
  );
  const customerDefaultBankAccount = useMemo(() => {
    const customerId = customerProfile?.id || currentUser?.customerId || '';
    if (!customerId) return null;
    return safeBankAccounts.find(account => account.customerId === customerId && account.isDefault && !account.isArchived)
      || safeBankAccounts.find(account => account.customerId === customerId && !account.isArchived)
      || null;
  }, [currentUser?.customerId, customerProfile?.id, safeBankAccounts]);
  useEffect(() => {
    const bankCode = `${customerDefaultBankAccount?.bankCode || customerDefaultBankAccount?.bankId || ''}`.trim().toUpperCase();
    if (bankCode && isVietQrBankAppSupported(bankCode)) {
      setSelectedPaymentBankId(bankCode);
    }
  }, [customerDefaultBankAccount?.bankCode, customerDefaultBankAccount?.bankId]);
  const customerBankStatus = getCustomerBankDisplayText(customerDefaultBankAccount?.status, 'unlinked') || 'unlinked';
  const customerBankStatusLabel = {
    linked: 'Đã liên kết',
    active: 'Đã liên kết',
    verifying: 'Đang xác minh',
    pending: 'Đang xác minh',
    error: 'Liên kết lỗi',
    failed: 'Liên kết lỗi',
    unlinked: 'Chưa liên kết'
  }[customerBankStatus] || 'Chưa liên kết';
  const selectedCustomerBranch = useMemo(
    () => getCustomerBranchById(customerProfile || {}, selectedBranchId, customerVisibleProducts),
    [customerProfile, customerVisibleProducts, selectedBranchId]
  );
  const responsibleEmployee = useMemo(() => {
    const managerId = getCustomerMessagingEmployeeId(customerProfile);
    const managerPhone = customerProfile?.managerPhone || customerProfile?.salesPhone || customerProfile?.employeePhone || '';
    const managerName = customerProfile?.managerName || customerProfile?.salesName || customerProfile?.employeeName || customerProfile?.salesOwnerName || '';
    const normalizedManagerName = normalizeLookupText(managerName);
    return safeEmployees.find(item => item.id === managerId)
      || safeEmployees.find(item => managerPhone && isSameLoginPhone(item.phone, managerPhone))
      || safeEmployees.find(item => normalizedManagerName && normalizeLookupText(item.name || '') === normalizedManagerName)
      || safeEmployees.find(item => normalizedManagerName && normalizeLookupText(item.name || '').includes(normalizedManagerName))
      || null;
  }, [customerProfile?.empId, customerProfile?.employeeName, customerProfile?.employeePhone, customerProfile?.managerEmpId, customerProfile?.managerName, customerProfile?.managerPhone, customerProfile?.salesEmpId, customerProfile?.salesName, customerProfile?.salesOwnerName, customerProfile?.salesPhone, safeEmployees]);
  const responsibleEmployeeName = responsibleEmployee?.name
    || customerProfile?.managerName
    || customerProfile?.salesName
    || customerProfile?.employeeName
    || customerProfile?.salesOwnerName
    || 'Chưa gán nhân viên';
  const responsibleEmployeePhone = responsibleEmployee?.phone
    || customerProfile?.managerPhone
    || customerProfile?.salesPhone
    || customerProfile?.employeePhone
    || '';
  const responsibleEmployeeId = responsibleEmployee?.id
    || getCustomerMessagingEmployeeId(customerProfile)
    || '';
  const responsibleEmployeeChatTitle = [
    'Tin nhắn',
    'NVKD',
    responsibleEmployeeName,
    responsibleEmployeePhone
  ].filter(Boolean).join(' - ');
  const customerResponsibleConversationId = useMemo(
    () => buildCustomerSupportConversationId(customerProfile?.id || currentUser?.customerId || ''),
    [currentUser?.customerId, customerProfile?.id]
  );
  const customerSendScope = JSON.stringify([firebaseUser?.uid||'',currentUser?.id||'',customerProfile?.companyId||'',customerInboxCustomerId,
    customerResponsibleConversationId,responsibleEmployeeId,selectedCustomerConversationId]);
  useLayoutEffect(()=>{
    customerSendContextRef.current={active:true,scope:customerSendScope};
    customerSendControllerRef.current.clearExcept(customerSendScope);
    setCustomerMessageText('');setIsSendingCustomerMessage(false);
    return()=>{customerSendContextRef.current.active=false;};
  },[customerSendScope]);
  const isCurrentCustomerSendScope = scope => customerSendContextRef.current.active&&customerSendContextRef.current.scope===scope;
  const customerResponsibleMessages = useMemo(() => (
    safeMessages
      .filter(message => isCustomerScopedMessage(message, customerInboxCustomerId))
      .sort((left, right) => getCustomerInboxItemTimestamp(left) - getCustomerInboxItemTimestamp(right))
      .slice(-100)
  ), [customerInboxCustomerId, safeMessages]);

  useEffect(() => {
    if (customerBranches.length === 0) {
      if (selectedBranchId) setSelectedBranchId('');
      return;
    }
    if (!customerBranches.some(branch => branch.id === selectedBranchId)) {
      setSelectedBranchId(customerBranches[0].id);
    }
  }, [customerBranches, selectedBranchId]);

  useEffect(() => {
    if (!customerProfile?.id) return;
    setProfileDraft({
      name: customerProfile.name || '',
      phone: customerProfile.phone || currentUser?.phone || '',
      avatarUrl: customerProfile.avatarUrl || customerProfile.avatar || '',
      address: customerProfile.address || '',
      location: customerProfile.location || null,
      locationInput: getCustomerLocationShareText(customerProfile || {}) || customerProfile.locationUrl || customerProfile.address || '',
      birthday: customerProfile.birthday || customerProfile.dateOfBirth || '',
      email: customerProfile.email || '',
      zaloGroupLink: customerProfile.zaloGroupLink || customerProfile.zaloLink || ''
    });
  }, [customerProfile?.id, customerProfile?.name, customerProfile?.phone, customerProfile?.avatarUrl, customerProfile?.avatar, customerProfile?.address, customerProfile?.location, customerProfile?.locationUrl, customerProfile?.birthday, customerProfile?.dateOfBirth, customerProfile?.email, customerProfile?.zaloGroupLink, customerProfile?.zaloLink, currentUser?.phone]);

  useEffect(() => {
    if (!customerProfile?.id) return;
    if (customerDefaultBankAccount) {
      const bankCode = getCustomerBankDisplayText(customerDefaultBankAccount.bankCode || customerDefaultBankAccount.bankId, 'BIDV');
      const selectedBank = BANK_ID_OPTIONS.find(option => option.value === bankCode);
      setBankLinkForm({
        bankCode,
        bankName: getCustomerBankDisplayText(customerDefaultBankAccount.bankName, selectedBank?.label || getBankOptionLabel(bankCode)),
        accountNumber: getCustomerBankDisplayText(customerDefaultBankAccount.accountNumber || customerDefaultBankAccount.bankAccountNumber),
        accountName: getCustomerBankDisplayText(customerDefaultBankAccount.accountName || customerDefaultBankAccount.bankAccountName)
      });
      return;
    }
    setBankLinkForm(prev => ({
      ...prev,
      bankCode: prev.bankCode || 'BIDV',
      bankName: prev.bankName || getBankOptionLabel(prev.bankCode || 'BIDV')
    }));
  }, [customerDefaultBankAccount, customerProfile?.id]);

  const customerOrders = useMemo(
    () => safeOrders.filter(order => order.customerId === customerProfile?.id).sort((a, b) => `${b.createdAt || b.date || ''}`.localeCompare(`${a.createdAt || a.date || ''}`)),
    [safeOrders, customerProfile?.id]
  );
  const customerRequests = useMemo(() => {
    const grouped = new Map();
    safeOrderRequests
      .filter(request => request.customerId === customerProfile?.id && !request.isArchived)
      .forEach((request) => {
        const versionKey = request.customerOrderRootId
          || request.sourceCustomerRequestId
          || request.clientRequestId
          || request.id;
        const current = grouped.get(versionKey);
        if (!current || (getEntityTimestamp(request) || 0) >= (getEntityTimestamp(current) || 0)) {
          grouped.set(versionKey, request);
        }
      });
    return Array.from(grouped.values())
      .sort((a, b) => `${b.updatedAt || b.createdAt || b.date || ''}`.localeCompare(`${a.updatedAt || a.createdAt || a.date || ''}`));
  }, [safeOrderRequests, customerProfile?.id]);
  const customerPortalOrderDisplayNumberMap = useMemo(() => {
    const map = new Map();
    const addItems = (items, type) => {
      const sorted = items
        .map(item => ({ ...item, type }))
        .sort((a, b) => (getEntityTimestamp(a) || 0) - (getEntityTimestamp(b) || 0));
      sorted.forEach((item, index) => {
        const displayNumber = index + 1;
      [
        `${type}::${item.id || ''}`,
        item.id,
        item.customerOrderRootId,
        item.sourceCustomerRequestId,
        item.clientRequestId,
        item.requestCode,
        item.orderId,
        item.orderCode,
        item.code
      ].filter(Boolean).forEach(key => {
        map.set(`${key}`, displayNumber);
      });
      });
    };
    addItems(customerRequests, 'request');
    addItems(customerOrders, 'order');
    return map;
  }, [customerOrders, customerRequests]);
  const customerPortalDetailItems = useMemo(
    () => [
      ...customerRequests.map(item => ({ ...item, type: 'request' })),
      ...customerOrders.map(item => ({ ...item, type: 'order' })),
    ],
    [customerOrders, customerRequests]
  );
  const selectedCustomerOrderItem = useMemo(
    () => resolveCustomerPortalOrderSelection(customerPortalDetailItems, selectedCustomerOrderSelection),
    [customerPortalDetailItems, selectedCustomerOrderSelection]
  );
  const openCustomerOrderDetail = useCallback((item) => {
    const selection = getCustomerPortalOrderSelection(item);
    if (!selection) return;
    if (typeof window !== 'undefined') {
      customerOrderListScrollTopRef.current = window.scrollY || document.documentElement.scrollTop || 0;
    }
    setSelectedCustomerOrderSelection(selection);
  }, []);
  const closeCustomerOrderDetail = useCallback(() => {
    const scrollTop = customerOrderListScrollTopRef.current;
    setSelectedCustomerOrderSelection(null);
    if (typeof window !== 'undefined' && Number.isFinite(scrollTop)) {
      window.requestAnimationFrame(() => window.scrollTo({ top: scrollTop, behavior: 'auto' }));
    }
  }, []);
  useEffect(() => {
    if (!selectedCustomerOrderSelection || typeof document === 'undefined') return undefined;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeCustomerOrderDetail();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [closeCustomerOrderDetail, selectedCustomerOrderSelection]);
  const editingOrderRequest = useMemo(
    () => safeOrderRequests.find(request => request.id === editingOrderRequestId) || null,
    [safeOrderRequests, editingOrderRequestId]
  );
  const customerPayments = useMemo(
    () => safePayments
      .filter(payment => payment.customerId === customerProfile?.id && isCashflowOfficial(payment))
      .sort((a, b) => `${b.createdAt || b.date || ''}`.localeCompare(`${a.createdAt || a.date || ''}`)),
    [safePayments, customerProfile?.id]
  );
  const ledger = useMemo(() => customerProfile?.id ? buildCustomerLedger(customerProfile, safeOrders, safePayments) : buildCustomerLedger('', [], []), [customerProfile, safeOrders, safePayments]);
  const pointsInfo = useMemo(() => {
    const customerId = customerProfile?.id || currentUser?.customerId || '';
    const normalizedPhone = normalizeCustomerPhone(customerProfile?.phone || currentUser?.phone || '');
    return safeCustomerPoints.find(item => {
      const pointCustomerId = item?.customer_id || item?.customerId || item?.customer || '';
      const pointDocId = item?.id || '';
      const pointPhone = normalizeCustomerPhone(item?.phone || item?.customerPhone || item?.customer_phone || '');
      return (
        (customerId && (pointCustomerId === customerId || pointDocId === `customer_points_${customerId}` || pointDocId === customerId)) ||
        (normalizedPhone && pointPhone && pointPhone === normalizedPhone)
      );
    }) || {};
  }, [safeCustomerPoints, customerProfile?.id, customerProfile?.phone, currentUser?.customerId, currentUser?.phone]);
  const loyaltySummary = useMemo(() => calculateCustomerLoyaltySummary({
    customer: customerProfile || {},
    ledger,
    company: currentCompany,
    pointsRecord: pointsInfo
  }), [customerProfile, ledger, currentCompany, pointsInfo]);
  const monthKey = getTodayString().slice(0, 7);
  const monthlyOrders = useMemo(() => customerOrders.filter(order => `${order.date || order.createdAt || ''}`.slice(0, 7) === monthKey), [customerOrders, monthKey]);
  const monthlySales = useMemo(() => monthlyOrders.reduce((sum, order) => sum + parseLooseMoneyValue(order.total || order.totalAmount || order.finalTotal || order.amount), 0), [monthlyOrders]);
  const resolveCustomerPortalProductConfiguration = (product, branchId = '', criteria = {}) => {
    const configSource = getCustomerBranchProductConfigSource(customerProfile, branchId, customerVisibleProducts);
    return resolveCustomerProductBillingConfiguration(configSource, product, criteria);
  };
  const buildCustomerPortalBillingSnapshot = ({
    item = {},
    product = null,
    branchId = '',
    preserveSavedSnapshot = false,
    forceCurrentConfiguration = false,
  } = {}) => {
    const currentConfiguration = resolveCustomerPortalProductConfiguration(product, branchId, forceCurrentConfiguration
      ? {}
      : {
          configurationId: item.configurationId || '',
          sizeLabel: item.sizeLabel || item.size || '',
          attributeLabel: item.attributeLabel || item.productAttribute || '',
        });
    const savedSnapshot = resolveTransactionBillingSnapshot({ record: item, configuration: currentConfiguration, product });
    const shouldUseSavedSnapshot = savedSnapshot.hasFrozenPricing
      && !forceCurrentConfiguration
      && !item.isDraftCartLine;
    const billingConfiguration = shouldUseSavedSnapshot
      ? {
          ...currentConfiguration,
          configurationId: savedSnapshot.configurationId || currentConfiguration.configurationId,
          billingUnit: savedSnapshot.billingUnit,
          pricingUnit: savedSnapshot.billingUnit,
          unitPrice: savedSnapshot.unitPrice,
          unitConversions: savedSnapshot.unitConversions || currentConfiguration.unitConversions || '',
          source: 'customer_order_snapshot',
        }
      : currentConfiguration;
    const orderUnit = normalizeProductPricingUnit(
      item.orderUnit
      || item.inputUnit
      || item.quantityUnit
      || item.actualUnit
      || item.unit
      || (shouldUseSavedSnapshot ? savedSnapshot.orderUnit || savedSnapshot.actualUnit : '')
      || billingConfiguration.defaultOrderUnit
      || resolveCustomerProductActualUnit(billingConfiguration, product)
    );
    const actualUnit = shouldUseSavedSnapshot
      ? savedSnapshot.actualUnit
      : orderUnit;
    if (preserveSavedSnapshot && shouldUseSavedSnapshot) return savedSnapshot;
    const snapshot = buildCustomerProductBillingSnapshot({
      configuration: billingConfiguration,
      product,
      productId: product?.id || item.productId || '',
      productName: product?.name || item.productName || item.productNameSnapshot || '',
      sizeLabel: forceCurrentConfiguration
        ? (billingConfiguration.sizeLabel || '')
        : (item.sizeLabel || item.size || billingConfiguration.sizeLabel || ''),
      attributeLabel: forceCurrentConfiguration
        ? (billingConfiguration.attributeLabel || '')
        : (item.attributeLabel || item.productAttribute || billingConfiguration.attributeLabel || ''),
      actualQuantity: item.actualQuantity ?? item.quantity ?? 0,
      actualUnit,
      orderUnit,
      actualWeightKg: item.actualWeightKg ?? item.weightKg ?? 0,
      conversionFactor: item.conversionFactor ?? item.unitConversionFactor ?? (shouldUseSavedSnapshot ? savedSnapshot.conversionFactor : 0),
      unitConversions: item.unitConversions ?? item.conversions ?? billingConfiguration.unitConversions ?? '',
    });
    return isCustomerOrderUnitAwaitingPrice(snapshot) ? { ...snapshot, pricingPendingActual: true } : snapshot;
  };
  const availableProducts = useMemo(() => {
    const fixedIds = selectedBranchId
      ? getCustomerBranchFixedProductIds(customerProfile, selectedBranchId, customerVisibleProducts)
      : getCustomerFixedProductIds(customerProfile, customerVisibleProducts);
    const source = fixedIds.length > 0 ? customerVisibleProducts.filter(product => fixedIds.includes(product.id)) : [];
    const keyword = normalizeLookupText(searchTerm);
    return source
      .filter(product => !keyword || normalizeLookupText(`${product.name || ''} ${product.shortName || ''} ${product.code || ''}`).includes(keyword))
      .slice(0, 80);
  }, [customerProfile, customerVisibleProducts, searchTerm, selectedBranchId]);
  const activePromotions = useMemo(() => safePromotions.filter(item => !item.status || ['active', 'published'].includes(item.status)), [safePromotions]);
  const customerPricingRules = useMemo(
    () => normalizePricingRuleDraft(safePricingRules.find(rule => rule?.id === 'pricing_engine_rules') || safePricingRules[0] || {}),
    [safePricingRules]
  );
  const customerLatestWarehouseInputsByGroup = useMemo(
    () => buildLatestPricingInputsByGroup(safeWarehouseImports),
    [safeWarehouseImports]
  );
  const customerSalesPricingGroupsByGroup = useMemo(
    () => buildPricingSalesGroupsByActivity({
      orders: safeOrders,
      orderRequests: safeOrderRequests,
      products: customerVisibleProducts,
    }),
    [safeOrders, safeOrderRequests, customerVisibleProducts]
  );
  const customerPricingGroupRows = useMemo(
    () => buildPricingGroupRowsFromInputs(customerLatestWarehouseInputsByGroup, customerSalesPricingGroupsByGroup, customerVisibleProducts),
    [customerLatestWarehouseInputsByGroup, customerSalesPricingGroupsByGroup, customerVisibleProducts]
  );
  const customerVisiblePricingGroupRows = useMemo(() => {
    const hiddenSet = new Set(Array.isArray(customerPricingRules.hiddenTodayPriceGroupKeys)
      ? customerPricingRules.hiddenTodayPriceGroupKeys
      : []);
    return customerPricingGroupRows.filter(group => !hiddenSet.has(group.key));
  }, [customerPricingGroupRows, customerPricingRules.hiddenTodayPriceGroupKeys]);
  const customerPricingSnapshot = useMemo(() => buildPricingEngineSnapshot({
    currentCompany,
    products: customerVisibleProducts,
    orders: safeOrders,
    orderRequests: safeOrderRequests,
    warehouseImports: safeWarehouseImports,
    warehouseDispatches: safeWarehouseDispatches,
    pricingInputs: safePricingInputs,
    pricingRules: [customerPricingRules],
  }), [
    currentCompany,
    customerVisibleProducts,
    safeOrders,
    safeOrderRequests,
    safeWarehouseImports,
    safeWarehouseDispatches,
    safePricingInputs,
    customerPricingRules,
  ]);
  const customerPricingTotals = customerPricingSnapshot.totals || {};
  const customerPricingCostPerKg = customerPricingTotals.pricingCostPerKg || customerPricingTotals.latestInputCostPerKg || customerPricingTotals.costPerKg || 0;
  const customerTodayInputPriceOverrides = customerPricingRules.todayInputPriceOverrides || {};
  const customerEffectiveLatestInputsByGroup = useMemo(() => {
    const next = { ...customerLatestWarehouseInputsByGroup };
    Object.entries(customerTodayInputPriceOverrides).forEach(([groupKey, override]) => {
      const pricePerKg = parseLooseMoneyValue(override?.pricePerKg);
      if (pricePerKg <= 0) return;
      const base = next[groupKey] || {};
      const group = customerPricingGroupRows.find(item => item.key === groupKey);
      const totalKg = parseLooseQuantityValue(base.totalKg);
      const quantity = parseLooseQuantityValue(base.quantity);
      next[groupKey] = {
        ...base,
        id: base.id || `customer-today-price-${groupKey}`,
        source: 'manual_today_price',
        groupKey,
        groupName: group?.label || base.groupName || override.groupName || groupKey,
        rawKgPrice: pricePerKg,
        unitPrice: pricePerKg,
        pricePerKg,
        totalKg: totalKg > 0 ? totalKg : 1,
        quantity,
        amount: pricePerKg * (totalKg > 0 ? totalKg : 1),
        date: getTodayString(),
        timestamp: Number.MAX_SAFE_INTEGER - 1,
        isManualTodayPrice: true,
      };
    });
    return next;
  }, [customerLatestWarehouseInputsByGroup, customerTodayInputPriceOverrides, customerPricingGroupRows]);
  const customerFocusedPricingSuggestions = useMemo(() => {
    const existing = (customerPricingSnapshot.priceSuggestions || []).map(item => ({
      id: item.productId || item.productName,
      productName: item.productName,
      groupName: item.groupName,
      unit: item.unit || 'kg',
      costBase: item.costBase,
      suggestedMargin: item.suggestedMargin,
      suggestedPrice: item.suggestedPrice,
      currentPrice: item.currentPrice,
      monthRevenue: item.monthRevenue,
      monthQuantity: item.monthQuantity,
      monthKg: item.monthKg,
      profit: item.profit,
    }));
    if (existing.length) return existing;
    return (customerPricingSnapshot.inputRows || []).slice(0, 8).map((item, index) => ({
      id: item.batchCode || `${item.groupName}-${index}`,
      productName: item.groupName || 'Gia cầm',
      groupName: item.groupName || 'Gia cầm',
      unit: item.totalKg > 0 ? 'kg' : 'con',
      suggestedPrice: item.totalKg > 0 ? customerPricingCostPerKg * (1 + (customerPricingRules.targetMargin || 0) / 100) : 0,
      currentPrice: 0,
      monthRevenue: 0,
      monthQuantity: item.quantity,
      monthKg: item.totalKg,
      profit: 0,
    }));
  }, [customerPricingSnapshot.priceSuggestions, customerPricingSnapshot.inputRows, customerPricingCostPerKg, customerPricingRules.targetMargin]);
  const customerTodayPriceMatrix = useMemo(() => buildPricingTodayPriceMatrix({
    groupPresets: customerVisiblePricingGroupRows,
    typeColumns: PRICING_TODAY_PRICE_COLUMNS,
    lossStageGroups: customerPricingRules.lossStageGroups,
    products: customerVisibleProducts,
    focusedSuggestions: customerFocusedPricingSuggestions,
    pricingCostPerKg: customerPricingCostPerKg,
    latestInputsByGroup: customerEffectiveLatestInputsByGroup,
    marginByGroup: customerPricingRules.marginByGroup,
    marginByProduct: customerPricingRules.marginByProduct,
    fallbackMargin: customerPricingRules.targetMargin,
    cutParts: customerPricingRules.cutParts,
    cutPartGroups: customerPricingRules.cutPartGroups,
  }), [
    customerVisiblePricingGroupRows,
    customerPricingRules.lossStageGroups,
    customerPricingRules.marginByGroup,
    customerPricingRules.marginByProduct,
    customerPricingRules.targetMargin,
    customerPricingRules.cutParts,
    customerPricingRules.cutPartGroups,
    customerVisibleProducts,
    customerFocusedPricingSuggestions,
    customerPricingCostPerKg,
    customerEffectiveLatestInputsByGroup,
  ]);
  const customerTodayPriceGroups = useMemo(
    () => customerTodayPriceMatrix.filter(group => (group.cells || []).some(cell => parseLooseMoneyValue(cell?.price) > 0)),
    [customerTodayPriceMatrix]
  );
  const customerHiddenTodayPriceProductKeySet = useMemo(
    () => new Set(Array.isArray(customerPricingRules.hiddenTodayPriceProductKeys)
      ? customerPricingRules.hiddenTodayPriceProductKeys
      : []),
    [customerPricingRules.hiddenTodayPriceProductKeys],
  );
  const customerTodayPriceRows = useMemo(
    () => PRICING_TODAY_PRICE_COLUMNS
      .filter(column => !customerHiddenTodayPriceProductKeySet.has(column.key))
      .map(column => {
        const columnIndex = PRICING_TODAY_PRICE_COLUMNS.findIndex(item => item.key === column.key);
        return {
          ...column,
          columnIndex,
          hasPrice: customerTodayPriceGroups.some(group => parseLooseMoneyValue(group.cells?.[columnIndex]?.price) > 0),
        };
      })
      .filter(row => row.hasPrice),
    [customerTodayPriceGroups, customerHiddenTodayPriceProductKeySet]
  );
  const customerTodayPriceGridTemplate = {
    gridTemplateColumns: `minmax(74px,0.9fr) repeat(${Math.max(customerTodayPriceGroups.length, 1)}, minmax(70px,1fr))`,
  };
  const customerTodayPriceTableMinWidth = Math.max(300, 86 + customerTodayPriceGroups.length * 78);
  const hasCustomerTodayPriceTable = customerTodayPriceGroups.length > 0 && customerTodayPriceRows.length > 0;
  const customerNotificationItems = useMemo(() => (
    safeNotifications
      .filter(notification => isCustomerScopedNotification(notification, customerInboxCustomerId))
      .sort((left, right) => getCustomerInboxItemTimestamp(right) - getCustomerInboxItemTimestamp(left))
      .slice(0, 100)
  ), [customerInboxCustomerId, safeNotifications]);
  const customerInboxConversations = useMemo(() => buildCustomerInboxConversations({
    messages: customerResponsibleMessages,
    notifications: customerNotificationItems,
    customerId: customerInboxCustomerId,
    responsibleConversationId: customerResponsibleConversationId,
    responsibleName: responsibleEmployeeName || 'Hỗ trợ khách hàng'
  }), [
    customerInboxCustomerId,
    customerNotificationItems,
    customerResponsibleMessages,
    customerResponsibleConversationId,
    responsibleEmployeeName
  ]);
  const selectedCustomerConversation = useMemo(
    () => customerInboxConversations.find(conversation => conversation.id === selectedCustomerConversationId) || null,
    [customerInboxConversations, selectedCustomerConversationId]
  );
  useEffect(() => {
    if (selectedCustomerConversationId && !selectedCustomerConversation) {
      setSelectedCustomerConversationId('');
    }
  }, [selectedCustomerConversation, selectedCustomerConversationId]);
  const customerMessageBadgeCount = useMemo(() => customerInboxConversations.reduce(
    (total, conversation) => total + getUnreadCustomerInboxItems(conversation, customerInboxCustomerId).length,
    0
  ), [customerInboxConversations, customerInboxCustomerId]);
  const markCustomerConversationAsRead = async (conversation) => {
    if (typeof onMarkCustomerInboxItemsRead !== 'function') return;
    const unreadItems = getUnreadCustomerInboxItems(conversation, customerInboxCustomerId);
    const pendingItems = unreadItems.filter(item => {
      const key = `${item.__inboxKind}:${item.id}`;
      if (customerInboxReadInFlightRef.current.has(key)) return false;
      customerInboxReadInFlightRef.current.add(key);
      return true;
    });
    if (!pendingItems.length) return;
    try {
      await onMarkCustomerInboxItemsRead(pendingItems);
    } catch (error) {
      console.warn('Cannot mark customer inbox items as read:', error);
    } finally {
      pendingItems.forEach(item => {
        customerInboxReadInFlightRef.current.delete(`${item.__inboxKind}:${item.id}`);
      });
    }
  };
  const openCustomerInbox = () => {
    setSelectedCustomerConversationId('');
    setActiveTab('messages');
  };
  const openCustomerConversation = (conversation) => {
    setSelectedCustomerConversationId(conversation.id);
    setActiveTab('messages');
    void markCustomerConversationAsRead(conversation);
  };
  const openCustomerSalesConversation = () => {
    const salesConversation = customerInboxConversations.find(conversation => conversation.kind === 'sales_chat');
    if (salesConversation) {
      openCustomerConversation(salesConversation);
      return;
    }
    if (customerResponsibleConversationId) {
      setSelectedCustomerConversationId(`sales:${customerResponsibleConversationId}`);
      setActiveTab('messages');
    }
  };
  const cartTotal = useMemo(() => cart.reduce((sum, item) => sum + parseLooseMoneyValue(
    item.amount ?? item.pricingAmount ?? item.lineTotal ?? item.total ?? 0
  ), 0), [cart]);
  const cartHasUnresolvedPricing = useMemo(
    () => cart.some(item => (item.billingSnapshotValid === false || item.pricingPendingActual)
      && !isCustomerOrderUnitAwaitingPrice(item)),
    [cart]
  );
  const cartAwaitsPrice = cart.some(isCustomerOrderUnitAwaitingPrice);
  const cartTotalLabel = cartAwaitsPrice ? 'Chờ xác nhận giá' : `${formatCurrency(cartTotal)} đ`;
  const cartItemCount = useMemo(() => cart.reduce((sum, item) => sum + Math.max(1, Math.floor(parseFloat(item.quantity) || 0)), 0), [cart]);
  const debtLimit = parseLooseMoneyValue(customerProfile?.debtLimit || customerProfile?.debtLimitAmount || customerProfile?.creditLimit || 0);
  const noDebtAllowed = customerProfile?.debtPolicy === 'no_debt' || customerProfile?.debtLimitMode === 'no_debt' || customerProfile?.allowDebt === false || debtLimit <= 0;
  const remainingDebtLimit = debtLimit > 0 ? Math.max(0, debtLimit - Math.max(0, ledger.currentDebt || 0)) : 0;
  const isOrderingLocked = financialReady && noDebtAllowed && (ledger.currentDebt || 0) > 0;
  const debtPaymentAmount = Math.max(0, Math.round(ledger.currentDebt || 0));
  const unpaidCustomerOrdersForPayment = useMemo(() => {
    const ledgerOrders = Array.isArray(ledger.orders) ? ledger.orders : [];
    return ledgerOrders
      .filter(order => (
        !order.isArchived
        && !order.isOpeningDebt
        && `${order.id || order.orderId || ''}`.trim()
        && Math.round(parseLooseMoneyValue(order.outstandingAmount)) > 0
      ))
      .sort((a, b) => (getEntityTimestamp(b) || 0) - (getEntityTimestamp(a) || 0));
  }, [ledger.orders]);
  const unpaidPaymentOrderIdSet = useMemo(
    () => new Set(unpaidCustomerOrdersForPayment.map(order => `${order.id || order.orderId || order.code || order.orderCode || ''}`).filter(Boolean)),
    [unpaidCustomerOrdersForPayment]
  );
  useEffect(() => {
    setSelectedPaymentOrderIds(prev => prev.filter(orderId => unpaidPaymentOrderIdSet.has(orderId)));
  }, [unpaidPaymentOrderIdSet]);
  const selectedPaymentOrders = useMemo(
    () => unpaidCustomerOrdersForPayment.filter(order => selectedPaymentOrderIds.includes(`${order.id || order.orderId || order.code || order.orderCode || ''}`)),
    [unpaidCustomerOrdersForPayment, selectedPaymentOrderIds]
  );
  const selectedPaymentOrderAmount = useMemo(
    () => selectedPaymentOrders.reduce((sum, order) => sum + Math.max(0, Math.round(parseLooseMoneyValue(order.outstandingAmount))), 0),
    [selectedPaymentOrders]
  );
  const allPayableInvoiceAmount = useMemo(
    () => unpaidCustomerOrdersForPayment.reduce((sum, order) => sum + Math.max(0, Math.round(parseLooseMoneyValue(order.outstandingAmount))), 0),
    [unpaidCustomerOrdersForPayment]
  );
  const customerPaymentAmount = selectedPaymentOrders.length > 0
    ? selectedPaymentOrderAmount
    : allPayableInvoiceAmount;
  const activeDebtPaymentAmount = Math.max(0, Math.round(parseLooseMoneyValue(debtPaymentIntent?.amount))) || customerPaymentAmount;
  const activeDebtPaymentOrderCount = Math.max(0, Math.floor(parseLooseMoneyValue(debtPaymentIntent?.orderCount)))
    || selectedPaymentOrders.length;
  const loyaltyPointValue = Math.max(1, parseLooseMoneyValue(loyaltySummary.redeemValuePerPoint) || DEFAULT_CUSTOMER_LOYALTY_SETTINGS.redeemValuePerPoint);
  const availableCustomerPoints = Math.max(0, Math.floor(parseLooseMoneyValue(
    loyaltySummary.currentPoints
    ?? pointsInfo.available_points
    ?? pointsInfo.availablePoints
    ?? pointsInfo.available
    ?? pointsInfo.total_points
    ?? pointsInfo.totalPoints
    ?? 0
  )));
  const redeemablePointMoney = Math.max(0, roundMoneyValue(loyaltySummary.redeemValue ?? (availableCustomerPoints * loyaltyPointValue)));
  const redeemPointsNumber = Math.max(0, Math.floor(parseLooseMoneyValue(redeemPointsInput)));
  const maxRedeemPointsForDebt = debtPaymentAmount > 0 && loyaltyPointValue > 0
    ? Math.min(availableCustomerPoints, Math.floor(debtPaymentAmount / loyaltyPointValue))
    : 0;
  const redeemPointsToUse = Math.min(availableCustomerPoints, redeemPointsNumber, maxRedeemPointsForDebt);
  const redeemPointsMoney = redeemPointsToUse * loyaltyPointValue;
  const activeRewardCatalog = useMemo(
    () => safeRewardCatalog.filter(item => !item.isArchived && !['inactive', 'archived', 'disabled'].includes(`${item.status || ''}`.toLowerCase())),
    [safeRewardCatalog]
  );
  const pointWithdrawPointsNumber = Math.max(0, Math.floor(parseLooseMoneyValue(pointWithdrawInput)));
  const pointWithdrawPointsToUse = Math.min(availableCustomerPoints, pointWithdrawPointsNumber, maxRedeemPointsForDebt);
  const pointWithdrawDebtAmount = pointWithdrawPointsToUse * loyaltyPointValue;
  const enabledLoyaltyEligibilityConditions = useMemo(
    () => getEnabledLoyaltyEligibilityConditions(loyaltySummary.eligibilityConditions),
    [loyaltySummary.eligibilityConditions]
  );
  const selectedPointReward = useMemo(
    () => activeRewardCatalog.find(item => item.id === selectedPointRewardId) || null,
    [activeRewardCatalog, selectedPointRewardId]
  );
  const selectedPointRewardCost = Math.max(0, Math.floor(parseLooseMoneyValue(
    selectedPointReward?.points
    ?? selectedPointReward?.requiredPoints
    ?? selectedPointReward?.pointCost
    ?? selectedPointReward?.cost
    ?? 0
  )));
  const totalCustomerPoints = Math.max(0, Math.floor(parseLooseMoneyValue(
    loyaltySummary.earnedPoints
    ?? pointsInfo.total_points
    ?? pointsInfo.totalPoints
    ?? pointsInfo.total
    ?? availableCustomerPoints
  )));
  const usedCustomerPoints = Math.max(0, Math.floor(parseLooseMoneyValue(
    loyaltySummary.usedPoints
    ?? pointsInfo.used_points
    ?? pointsInfo.usedPoints
    ?? pointsInfo.redeemed_points
    ?? pointsInfo.redeemedPoints
    ?? 0
  )));
  const expiredCustomerPoints = Math.max(0, Math.floor(parseLooseMoneyValue(
    pointsInfo.expired_points
    ?? pointsInfo.expiredPoints
    ?? 0
  )));
  const redemptionPointsInfo = useMemo(() => ({
    ...pointsInfo,
    currentPoints: availableCustomerPoints,
    current_points: availableCustomerPoints,
    availablePoints: availableCustomerPoints,
    available_points: availableCustomerPoints,
    totalPoints: totalCustomerPoints,
    total_points: totalCustomerPoints,
    usedPoints: usedCustomerPoints,
    used_points: usedCustomerPoints,
    expiredPoints: expiredCustomerPoints,
    expired_points: expiredCustomerPoints
  }), [pointsInfo, availableCustomerPoints, totalCustomerPoints, usedCustomerPoints, expiredCustomerPoints]);
  const loyaltyHistory = useMemo(() => {
    const source = Array.isArray(pointsInfo.history)
      ? pointsInfo.history
      : (Array.isArray(pointsInfo.pointHistory)
        ? pointsInfo.pointHistory
        : (Array.isArray(pointsInfo.transactions) ? pointsInfo.transactions : []));
    return [...source]
      .filter(Boolean)
      .sort((a, b) => (getEntityTimestamp(b) || 0) - (getEntityTimestamp(a) || 0))
      .slice(0, 10);
  }, [pointsInfo]);
  const paymentSelectionKey = useMemo(() => unpaidCustomerOrdersForPayment
    .filter(order => selectedPaymentOrderIds.length === 0 || selectedPaymentOrderIds.includes(`${order.id || order.orderId || order.code || order.orderCode || ''}`))
    .map(order => `${order.id || order.orderId || order.code || order.orderCode || ''}:${Math.round(parseLooseMoneyValue(order.outstandingAmount))}`)
    .sort()
    .join('|'), [selectedPaymentOrderIds, unpaidCustomerOrdersForPayment]);
  useEffect(() => {
    setDebtPaymentIntent(null);
    setDebtPaymentActionMessage('');
  }, [paymentSelectionKey]);
  const debtPaymentReference = `${debtPaymentIntent?.paymentCode || ''}`.trim();
  const debtPaymentCheckoutUrl = `${debtPaymentIntent?.checkoutUrl || debtPaymentIntent?.qrImageUrl || ''}`.trim();
  const debtPaymentQrUrl = useMemo(() => {
    const source = debtPaymentIntent?.paymentQrPayload
      || debtPaymentIntent?.qrCode
      || debtPaymentIntent?.qrImageUrl
      || debtPaymentIntent?.paymentQrImageUrl
      || '';
    return source ? buildPayosPaymentQrImageSource(source) : '';
  }, [debtPaymentIntent]);
  const selectedPaymentBankAppId = resolveVietQrBankAppId(selectedPaymentBankId);
  const selectedPaymentBankName = getBankOptionLabel(selectedPaymentBankId);
  const debtPaymentBankAppUrl = useMemo(() => buildVietQrBankAppDeeplink({
    selectedBankId: selectedPaymentBankId,
    receivingBankCode: debtPaymentIntent?.receivingBankCode || debtPaymentIntent?.receivingBankName || '',
    receivingAccountNumber: debtPaymentIntent?.receivingBankAccountNumber || '',
    amount: activeDebtPaymentAmount,
    transferContent: debtPaymentReference,
    receivingAccountName: debtPaymentIntent?.receivingBankAccountName || '',
    returnUrl: typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : ''
  }), [
    activeDebtPaymentAmount,
    debtPaymentIntent?.receivingBankAccountName,
    debtPaymentIntent?.receivingBankAccountNumber,
    debtPaymentIntent?.receivingBankCode,
    debtPaymentIntent?.receivingBankName,
    debtPaymentReference,
    selectedPaymentBankId
  ]);

  const getCustomerPortalOrderCode = (item = {}) => {
    if (item.type === 'order') return item.orderCode || item.code || formatOrderCode(item.id || item.orderId || '');
    return item.code || item.orderCode || item.requestCode || item.id || 'Đơn đặt';
  };

  const getCustomerPortalDisplayOrderCode = (item = {}) => {
    const typeKey = item.type || 'order';
    const displayNumber = customerPortalOrderDisplayNumberMap.get(`${typeKey}::${item.id || ''}`)
      || customerPortalOrderDisplayNumberMap.get(`${item.id || ''}`)
      || customerPortalOrderDisplayNumberMap.get(`${item.customerOrderRootId || ''}`)
      || customerPortalOrderDisplayNumberMap.get(`${item.sourceCustomerRequestId || ''}`)
      || customerPortalOrderDisplayNumberMap.get(`${item.clientRequestId || ''}`)
      || customerPortalOrderDisplayNumberMap.get(`${item.requestCode || ''}`)
      || customerPortalOrderDisplayNumberMap.get(`${item.orderId || ''}`)
      || customerPortalOrderDisplayNumberMap.get(`${item.orderCode || ''}`)
      || customerPortalOrderDisplayNumberMap.get(`${item.code || ''}`);
    if (typeKey === 'request') {
      return displayNumber ? `Đơn đặt ${displayNumber}` : 'Đơn đặt';
    }
    const orderCode = getCustomerPortalOrderCode(item);
    return displayNumber ? `Đơn hàng ${displayNumber} - ${orderCode}` : `Đơn hàng - ${orderCode}`;
  };

  const getCustomerPortalOrderLines = (item = {}) => mapCustomerPortalOrderLines(item);

  const getCustomerPortalOrderTotal = (item = {}) => getMappedCustomerPortalOrderTotal(item);

  const formatCustomerQuantityLabel = (line = {}) => {
    if (!line.quantity) return '--';
    const actualLabel = `${formatNumber(line.quantity)}${line.unit ? ` ${line.unit}` : ''}`;
    const hasSeparateBilling = line.billingQuantity > 0 && (
      !isSameBillingUnit(line.unit, line.billingUnit)
      || parseLooseQuantityValue(line.quantity) !== parseLooseQuantityValue(line.billingQuantity)
    );
    if (!hasSeparateBilling) return actualLabel;
    return `${actualLabel} • tính tiền ${formatNumber(line.billingQuantity)} ${line.billingUnit}`;
  };

  const formatCustomerUnitPriceLabel = (line = {}) => `${formatCurrency(line.unitPrice)} đ${line.billingUnit ? `/${line.billingUnit}` : ''}`;

  const formatCustomerConversionLabel = (line = {}) => {
    const conversion = getCustomerPortalLineConversion(line);
    if (!conversion?.fromUnit || !conversion?.toUnit) return '';
    return `Quy đổi: 1 ${conversion.fromUnit} = ${formatNumber(conversion.factor)} ${conversion.toUnit}`;
  };

  const statusLabel = (status = '') => {
    const map = { pending: 'Chờ duyệt', accepted: 'Đã nhận', received: 'Đã nhận', confirmed: 'Đã xác nhận', preparing: 'Đang chuẩn bị', shipping: 'Đang giao', completed: 'Hoàn thành', cancelled: 'Đã hủy', draft: 'Chờ kiểm tra' };
    return map[status] || map[`${status}`.toLowerCase()] || status || 'Đang xử lý';
  };

  const customerOrderTrackingSteps = ['Đã đặt hàng', 'Đã lên đơn', 'Đã cân hàng', 'Đang giao hàng', 'Chờ xác nhận'];
  const getCustomerPortalTrackingTimestamp = (item = {}) => (
    getEntityTimestamp(item)
    || Date.parse(item.updatedAt || item.createdAt || item.date || item.requestedAt || '') || 0
  );
  const getCustomerPortalTrackingDateKey = (item = {}) => (
    resolveEntityDateKey(item, '') || `${item.date || item.deliveryDate || item.requestedDeliveryDate || item.createdAt || item.updatedAt || ''}`.slice(0, 10)
  );
  const getCustomerPortalTrackingRefs = (item = {}) => new Set([
    item.id,
    item.orderId,
    item.orderCode,
    item.code,
    item.requestCode,
    item.clientRequestId,
    item.customerOrderRootId,
    item.sourceCustomerRequestId,
    item.sourceOrderRequestId,
    item.sourceOrderRequestRowKey,
    item.orderRequestId,
    item.orderRequestRowKey,
    item.customerRequestId,
    item.requestId,
    item.requestRowKey,
    item.rowKey,
    item.sourceMessageId
  ].filter(Boolean).map(value => `${value}`));
  const getReceiptConfirmation = (item = {}) => item.customerReceivedConfirmedAt || item.customerReceivedAt || item.receivedConfirmedAt || '';
  const isCustomerPortalTrackingDelivered = (item = {}) => {
    if (
      item.customerConfirmedReceived
      || item.customerReceivedAt
      || item.customerReceivedConfirmedAt
      || item.receivedConfirmedAt
      || item.deliveredAt
      || item.deliveryCompletedAt
      || item.completedAt
    ) {
      return true;
    }
    const normalizedStatus = normalizeLookupText([
      item.status,
      item.reviewStatus,
      item.orderStatus,
      item.deliveryStatus,
      item.trackingStatus,
      item.customerStatus
    ].filter(Boolean).join(' '));
    return [
      'delivered',
      'completed',
      'complete',
      'done',
      'customer received',
      'customer_received',
      'received by customer',
      'da giao',
      'giao thanh cong',
      'da nhan hang',
      'hoan thanh'
    ].some(word => normalizedStatus.includes(word));
  };
  const getCustomerPortalDispatchDriverInfo = (dispatch = {}) => {
    const driverIds = getDeliveryAssignmentIds(dispatch);
    const driverNames = driverIds
      .map(driverId => customerPortalEmployeeLookup.get(driverId)?.name)
      .filter(Boolean);
    const fallbackName = `${dispatch.assignedDriverNameSnapshot || dispatch.driverNameSnapshot || dispatch.assignedDriverName || dispatch.driverName || ''}`.trim();
    const driverName = (driverNames.length ? driverNames.join(', ') : fallbackName).trim();
    return { driverId: driverIds[0] || '', driverName };
  };
  const getCustomerPortalDispatchDriverSummary = (dispatches = []) => {
    const driverMap = new Map();
    dispatches.forEach((dispatch) => {
      const driverInfo = getCustomerPortalDispatchDriverInfo(dispatch);
      const driverKey = driverInfo.driverId || normalizeLookupText(driverInfo.driverName);
      if (!driverKey) return;
      driverMap.set(driverKey, driverInfo.driverName || 'Tài xế được phân công');
    });
    return Array.from(driverMap.values()).filter(Boolean).join(', ');
  };
  const customerOrderTrackingRows = useMemo(() => {
    const customerId = customerProfile?.id || '';
    if (!customerId) return [];
    const customerDispatches = safeWarehouseDispatches
      .filter(dispatch => dispatch.customerId === customerId && !dispatch.isArchived);
    const customerReports = safeDeliveryReports
      .filter(report => report.customerId === customerId && !report.isArchived);
    const receivedStatusWords = ['approved', 'confirmed', 'accepted', 'converted', 'processing', 'preparing', 'da duyet', 'da nhan', 'da xac nhan', 'xac nhan'];

    const indexByReference = (rows, getRefs = getCustomerPortalTrackingRefs) => {
      const index = new Map();
      for (const row of rows) for (const ref of getRefs(row)) {
        if (!index.has(ref)) index.set(ref, []);
        index.get(ref).push(row);
      }
      return index;
    };
    const ordersByRef = indexByReference(customerOrders.filter(order => !order.isArchived));
    const dispatchesByRef = indexByReference(customerDispatches);
    const reportsByRef = indexByReference(customerReports);
    const reportsByDispatch = indexByReference(customerReports, report => report.dispatchId ? [String(report.dispatchId)] : []);
    const linked = (index, refs) => [...new Set([...refs].flatMap(ref => index.get(ref) || []))];

    return customerRequests.map(request => {
        const requestItem = { ...request, type: 'request' };
        const sourceRefs = getCustomerPortalTrackingRefs(requestItem);
        const matchedOrders = linked(ordersByRef, sourceRefs);
        const relatedRefs = new Set([...sourceRefs, ...matchedOrders.flatMap(order => [...getCustomerPortalTrackingRefs(order)])]);
        const referencedDispatchIds = new Set(matchedOrders.flatMap(order => [
          ...(Array.isArray(order.sourceDispatchIds) ? order.sourceDispatchIds : []), order.sourceDispatchId, order.dispatchId,
        ]).filter(Boolean).map(String));
        const matchedDispatches = linked(dispatchesByRef, new Set([...relatedRefs, ...referencedDispatchIds]));
        const dispatchIds = matchedDispatches.map(dispatch => String(dispatch.id));
        const matchedReports = [...new Set([...linked(reportsByRef, relatedRefs), ...linked(reportsByDispatch, dispatchIds)])];
        const normalizedStatus = normalizeLookupText(`${request.status || ''} ${request.reviewStatus || ''} ${request.orderStatus || ''}`);
        const stopped = /cancel|reject|tu choi|da huy/.test(normalizedStatus);
        const confirmedAt = getReceiptConfirmation(request);
        const confirmed = Boolean(confirmedAt || request.customerConfirmedReceived);
        const delivered = confirmed || isCustomerPortalTrackingDelivered(requestItem)
          || matchedDispatches.some(isCustomerPortalTrackingDelivered) || matchedReports.some(isCustomerPortalTrackingDelivered);
        const isReceived = matchedOrders.length > 0 || receivedStatusWords.some(word => normalizedStatus.includes(word));
        const assigned = matchedDispatches.find(dispatch => getDeliveryAssignmentIds(dispatch).length || dispatch.driverName || dispatch.assignedDriverName);
        const stageIndex = delivered ? 4 : assigned ? 3 : matchedDispatches.length > 0 ? 2 : isReceived ? 1 : 0;
        const driver = assigned && customerPortalEmployeeLookup.get(getCustomerPortalDispatchDriverInfo(assigned).driverId);
        const assignedPhone = assigned?.assignedDriverPhoneSnapshot || assigned?.driverPhoneSnapshot || driver?.phone;
        const driverPhone = assignedPhone && normalizeCustomerPhone(assignedPhone);
        const lines = getCustomerPortalOrderLines(requestItem);
        const productSummary = lines.slice(0, 3)
          .map(line => `${line.productName}${line.quantity ? ` ${formatCustomerQuantityLabel(line)}` : ''}`).join(', ');
        return {
          id: request.id || request.clientRequestId || request.requestCode || `${request.customerId}_${request.createdAt || request.date || ''}`,
          sourceRequestId: request.id || '',
          invoiceIds: matchedOrders.map(order => order.id),
          code: getCustomerPortalDisplayOrderCode(requestItem),
          dateLabel: formatDateTimeLabel(request.updatedAt || request.createdAt || request.date || request.requestedAt),
          productSummary: productSummary || 'Đơn đặt hàng',
          stageIndex,
          statusLabel: stopped ? statusLabel(request.status || request.reviewStatus)
            : confirmed ? 'Đã xác nhận nhận hàng' : customerOrderTrackingSteps[stageIndex],
          assignedDriverSummary: stageIndex >= 2 ? getCustomerPortalDispatchDriverSummary(matchedDispatches) : '',
          driverPhone,
          orderCode: matchedOrders[0] ? getCustomerPortalDisplayOrderCode({ ...matchedOrders[0], type: 'order' }) : '',
          weightSummary: matchedDispatches.map(dispatch => {
            const quantity = dispatch.weightKg ?? dispatch.kg;
            return quantity > 0 ? `${formatNumber(quantity)} kg` : '';
          }).filter(Boolean).join(' · '),
          canConfirmReceived: Boolean(request.id && delivered && !confirmed && !stopped),
          confirmed,
          confirmedAt: confirmedAt ? formatDateTimeLabel(confirmedAt) : '',
          stopped,
          timestamp: getCustomerPortalTrackingTimestamp(requestItem)
        };
      })
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }, [customerOrders, customerPortalEmployeeLookup, customerProfile?.id, customerRequests, safeDeliveryReports, safeWarehouseDispatches]);
  const handleConfirmCustomerOrderReceived = async (row, signature) => {
    const requestId = row?.sourceRequestId || '';
    if (!requestId || !row.canConfirmReceived || confirmReceiptBusyRef.current || !hasFreshFinancialAccess()
      || typeof onEditOrderRequest !== 'function') return;
    if (!signature?.name || signature.image.length > 100000) {
      setSubmitMessage('Chữ ký quá lớn. Vui lòng ký lại.');
      return;
    }
    confirmReceiptBusyRef.current = true;
    const now = new Date().toISOString();
    setConfirmingReceivedTrackingId(row.id || requestId);
    try {
      await onEditOrderRequest(requestId, {
        status: 'completed',
        orderStatus: 'delivered',
        deliveryStatus: 'delivered',
        trackingStatus: 'delivered',
        customerStatus: 'received',
        customerConfirmedReceived: true,
        customerReceivedAt: now,
        customerReceivedConfirmedAt: now,
        customerReceiptSignerName: signature.name,
        customerReceiptSignature: signature.image,
        deliveredAt: now,
        completedAt: now
      }, 'customer_portal');
      setConfirmReceiptRow(null);
      setSubmitMessage('Đã xác nhận nhận hàng.');
    } catch (error) {
      setSubmitMessage(getFriendlyFirebaseErrorMessage(error, 'Chưa xác nhận được đã nhận hàng. Vui lòng thử lại.'));
    } finally {
      confirmReceiptBusyRef.current = false;
      setConfirmingReceivedTrackingId('');
    }
  };

  const openCustomerProfileEditor = () => {
    setActiveTab('more');
    setIsCustomerProfileEditorOpen(true);
    window.setTimeout(() => {
      document.getElementById('customer-profile-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const resolveCustomerUnitPrice = (product, branchId = '') => (
    resolveCustomerPortalProductConfiguration(product, branchId || selectedBranchId).unitPrice || 0
  );

  const normalizeCustomerCartItem = (item = {}, { forceCurrentConfiguration = false } = {}) => {
    const product = item.productId ? customerVisibleProducts.find(productItem => productItem.id === item.productId) : null;
    if (!product) return item;
    const snapshot = buildCustomerPortalBillingSnapshot({
      item,
      product,
      branchId: item.branchId || '',
      forceCurrentConfiguration,
    });
    return {
      ...item,
      ...snapshot,
      orderUnit: snapshot.orderUnit || item.orderUnit || item.quantityUnit || item.actualUnit || item.unit || '',
      unit: snapshot.orderUnit || snapshot.actualUnit,
      quantityUnit: snapshot.orderUnit || snapshot.actualUnit,
      actualUnit: snapshot.actualUnit,
      price: snapshot.unitPrice,
      total: snapshot.amount,
      size: snapshot.sizeLabel,
      attributeLabel: snapshot.attributeLabel,
    };
  };

  const addToCart = (product) => {
    if (!product?.id || !isCustomerVisibleProduct(product) || !customerVisibleProductIds.has(`${product.id}`)) {
      setSubmitMessage('Sản phẩm này hiện không được công ty hiển thị cho tài khoản khách hàng.');
      return;
    }
    const branchId = selectedCustomerBranch?.id || '';
    const branchName = selectedCustomerBranch ? getCustomerBranchDisplayName(selectedCustomerBranch) : '';
    const configuration = resolveCustomerPortalProductConfiguration(product, branchId);
    const orderUnit = normalizeProductPricingUnit(
      configuration.defaultOrderUnit || resolveCustomerProductActualUnit(configuration, product)
    );
    const baseItem = {
      productId: product.id,
      productName: product.name || product.shortName || 'Sản phẩm',
      productNameSnapshot: product.name || product.shortName || 'Sản phẩm',
      shortName: product.shortName || '',
      branchId,
      branchName,
      branchAddress: selectedCustomerBranch?.address || '',
      quantity: 1,
      actualQuantity: 1,
      actualUnit: orderUnit,
      orderUnit,
      quantityUnit: orderUnit,
      unit: orderUnit,
      isDraftCartLine: true,
      size: configuration.sizeLabel || getCustomerProductSize(customerProfile, product),
      sizeLabel: configuration.sizeLabel || getCustomerProductSize(customerProfile, product),
      attributeLabel: configuration.attributeLabel || getCustomerProductAttribute(customerProfile, product),
      configurationId: configuration.configurationId || '',
    };
    setCart(prev => {
      const exists = prev.find(item => item.productId === product.id && (item.branchId || '') === branchId);
      if (exists) return prev.map(item => item.lineId === exists.lineId
        ? normalizeCustomerCartItem({ ...item, quantity: (parseFloat(item.quantity) || 0) + 1, actualQuantity: (parseFloat(item.quantity) || 0) + 1 })
        : item);
      return [{
        ...normalizeCustomerCartItem(baseItem),
        lineId: `${product.id}_${branchId || 'main'}_${Date.now()}`,
      }, ...prev];
    });
  };

  const updateCartItem = (lineId, patch) => setCart(prev => prev.map(item => {
    if (item.lineId !== lineId) return item;
    const nextPatch = typeof patch === 'function' ? patch(item) : patch;
    const nextItem = { ...item, ...nextPatch };
    if (Object.prototype.hasOwnProperty.call(nextPatch || {}, 'quantity')) nextItem.actualQuantity = nextItem.quantity;
    const hasOrderUnitPatch = ['orderUnit', 'quantityUnit', 'actualUnit', 'unit']
      .some(field => Object.prototype.hasOwnProperty.call(nextPatch || {}, field));
    if (hasOrderUnitPatch) {
      const orderUnit = normalizeProductPricingUnit(
        nextPatch?.orderUnit || nextPatch?.quantityUnit || nextPatch?.actualUnit || nextPatch?.unit
      );
      nextItem.orderUnit = orderUnit;
      nextItem.quantityUnit = orderUnit;
      nextItem.actualUnit = orderUnit;
      nextItem.unit = orderUnit;
      nextItem.actualWeightKg = 0;
      nextItem.billingQuantity = 0;
      nextItem.pricingQuantity = 0;
      nextItem.conversionFactor = 0;
    }
    const branchChanged = Object.prototype.hasOwnProperty.call(nextPatch || {}, 'branchId')
      && `${nextItem.branchId || ''}` !== `${item.branchId || ''}`;
    return normalizeCustomerCartItem(nextItem, { forceCurrentConfiguration: branchChanged });
  }));
  const removeCartItem = (lineId) => setCart(prev => prev.filter(item => item.lineId !== lineId));

  const handleOpenDebtPayment = async () => {
    if(!hasFreshFinancialAccess()){setDebtPaymentActionMessage('Đang đối chiếu công nợ và thanh toán. Vui lòng chờ xác nhận dữ liệu mới.');return;}
    if (isPreparingDebtPayment) return;
    if (customerPaymentAmount <= 0) {
      setDebtPaymentActionMessage(debtPaymentAmount > 0
        ? 'Khoản nợ này chưa gắn với hóa đơn để tạo QR tự đối soát. Vui lòng liên hệ công ty.'
        : 'Hiện tại bạn không có công nợ cần thanh toán.');
      return;
    }
    const payableOrders = selectedPaymentOrders.length > 0
      ? selectedPaymentOrders
      : unpaidCustomerOrdersForPayment;
    const orderIds = payableOrders
      .map(order => `${order.id || order.orderId || ''}`.trim())
      .filter(Boolean);
    if (!orderIds.length) {
      setDebtPaymentActionMessage('Không tìm thấy hóa đơn hợp lệ để tạo QR thanh toán.');
      return;
    }

    setIsPreparingDebtPayment(true);
    setDebtPaymentActionMessage('');
    try {
      const payment = await requestCustomerDebtPaymentIntent({ firebaseUser, appId, orderIds });
      if(!hasFreshFinancialAccess())return;
      setDebtPaymentIntent(payment);
      setIsPaymentSheetOpen(true);
    } catch (error) {
      setDebtPaymentActionMessage(error?.message || 'Chưa tạo được QR thanh toán công nợ. Vui lòng thử lại.');
    } finally {
      setIsPreparingDebtPayment(false);
    }
  };

  const handleConfirmPaymentTransfer = async () => {
    if(!hasFreshFinancialAccess())return;
    if (!debtPaymentReference) return;
    if (!selectedPaymentBankAppId || !debtPaymentBankAppUrl) {
      const copied = await copyTextToClipboard(debtPaymentReference);
      setDebtPaymentActionMessage(
        `${copied ? 'Đã sao chép nội dung chuyển khoản. ' : ''}${selectedPaymentBankName} chưa hỗ trợ mở trực tiếp; vui lòng quét QR.`
      );
      return;
    }

    const paymentFallbackUrl = debtPaymentCheckoutUrl || debtPaymentQrUrl;
    const { opened, copied } = await launchBankPaymentAndCopyReference({
      openPayment: () => hasFreshFinancialAccess()?openExternalPaymentUrl(debtPaymentBankAppUrl, paymentFallbackUrl):false,
      copyReference: () => hasFreshFinancialAccess()?copyTextToClipboard(debtPaymentReference):false
    });

    setDebtPaymentActionMessage(opened
      ? `${copied ? 'Đã sao chép nội dung chuyển khoản. ' : ''}Đã mở liên kết thanh toán ${selectedPaymentBankName}.`
      : `${copied ? 'Đã sao chép nội dung chuyển khoản. ' : ''}Chưa mở được ${selectedPaymentBankName}; vui lòng quét QR.`
    );
  };

  const handleCopyDebtPaymentReference = async () => {
    if(!hasFreshFinancialAccess())return;
    if (!debtPaymentReference) return;
    const copied = await copyTextToClipboard(debtPaymentReference);
    setDebtPaymentActionMessage(copied
      ? 'Đã sao chép chính xác nội dung chuyển khoản.'
      : 'Chưa sao chép được. Vui lòng nhấn giữ mã để sao chép.');
  };

  const CustomerDebtPaymentButton = ({ compact = false }) => {
    if (!financialReady || debtPaymentAmount <= 0) return null;
    if (compact) {
      return (
        <button
          type="button"
          onClick={() => {
            setActiveTab('debt');
            window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0);
          }}
          className="mt-3 w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-3 text-sm font-extrabold text-white shadow-lg shadow-emerald-100"
        >
          Thanh toán nợ {formatCurrency(debtPaymentAmount)}
        </button>
      );
    }
    const selectedOrderLabel = selectedPaymentOrders.length > 0
      ? ` (${selectedPaymentOrders.length} đơn)`
      : '';
    return (
      <button
        type="button"
        onClick={handleOpenDebtPayment}
        disabled={isPreparingDebtPayment || customerPaymentAmount <= 0}
        className="mt-4 w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-3 text-sm font-extrabold text-white shadow-lg shadow-emerald-100 disabled:from-gray-300 disabled:to-gray-300 disabled:shadow-none"
      >
        {isPreparingDebtPayment
          ? 'Đang tạo QR chính xác...'
          : `Thanh toán ${formatCurrency(customerPaymentAmount)}${selectedOrderLabel}`}
      </button>
    );
  };

  const openPointWithdrawSheet = () => {
    if(!hasFreshFinancialAccess())return;
    setPointWithdrawMode(debtPaymentAmount > 0 ? 'debt' : 'gift');
    setPointWithdrawInput(debtPaymentAmount > 0 && maxRedeemPointsForDebt > 0 ? String(maxRedeemPointsForDebt) : '');
    setSelectedPointRewardId(activeRewardCatalog[0]?.id || '');
    setPointWithdrawNote('');
    setPointWithdrawMessage('');
    setIsPointWithdrawSheetOpen(true);
  };

  const handleRedeemPointsForDebt = async () => {
    if(!hasFreshFinancialAccess()){setRedeemPointsMessage('Đang đối chiếu điểm và công nợ. Vui lòng chờ xác nhận dữ liệu mới.');return;}
    if (isRedeemingPoints) return;
    if (!onRedeemCustomerPoints) {
      setRedeemPointsMessage('Công ty chưa bật chức năng dùng điểm trừ công nợ.');
      return;
    }
    if (debtPaymentAmount <= 0) {
      setRedeemPointsMessage('Hiện tại bạn không có công nợ cần trừ điểm.');
      return;
    }
    const pointsToUse = redeemPointsToUse;
    const amount = redeemPointsMoney;
    if (pointsToUse <= 0 || amount <= 0) {
      setRedeemPointsMessage('Vui lòng nhập số điểm muốn dùng.');
      return;
    }
    setIsRedeemingPoints(true);
    setRedeemPointsMessage('');
    try {
      const result = await onRedeemCustomerPoints({
        customerId: customerProfile.id,
        customerName: customerProfile.name || currentUser?.name || '',
        pointsInfo: redemptionPointsInfo,
        pointsToUse,
        pointValue: loyaltyPointValue,
        amount
      });
      if (result?.success === false) throw new Error(result.message || 'Chưa dùng được điểm.');
      setRedeemPointsInput('');
      setRedeemPointsMessage(result?.message || `Đã dùng ${formatNumber(pointsToUse)} điểm để trừ công nợ.`);
    } catch (error) {
      setRedeemPointsMessage(getFriendlyFirebaseErrorMessage(error, 'Chưa dùng được điểm, vui lòng thử lại.'));
    } finally {
      setIsRedeemingPoints(false);
    }
  };

  const handleSubmitPointWithdraw = async () => {
    if(!hasFreshFinancialAccess()){setPointWithdrawMessage('Đang đối chiếu điểm và công nợ. Vui lòng chờ xác nhận dữ liệu mới.');return;}
    if (isSubmittingPointWithdraw) return;
    if (availableCustomerPoints <= 0) {
      setPointWithdrawMessage('Bạn chưa có điểm khả dụng để rút.');
      return;
    }

    if (pointWithdrawMode === 'debt') {
      if (!onRedeemCustomerPoints) {
        setPointWithdrawMessage('Công ty chưa bật chức năng dùng điểm trừ công nợ.');
        return;
      }
      if (debtPaymentAmount <= 0) {
        setPointWithdrawMessage('Hiện tại bạn không có công nợ cần trừ điểm.');
        return;
      }
      const pointsToUse = pointWithdrawPointsToUse;
      const amount = pointWithdrawDebtAmount;
      if (pointsToUse <= 0 || amount <= 0) {
        setPointWithdrawMessage('Vui lòng nhập số điểm muốn rút.');
        return;
      }

      setIsSubmittingPointWithdraw(true);
      setPointWithdrawMessage('');
      try {
        const result = await onRedeemCustomerPoints({
          customerId: customerProfile.id,
          customerName: customerProfile.name || currentUser?.name || '',
          pointsInfo: redemptionPointsInfo,
          pointsToUse,
          pointValue: loyaltyPointValue,
          amount,
          note: pointWithdrawNote || 'Khách hàng rút điểm trừ công nợ',
          actorName: customerProfile.name || currentUser?.name || 'Khách hàng'
        });
        if (result?.success === false) throw new Error(result.message || 'Chưa rút được điểm.');
        setPointWithdrawInput('');
        setRedeemPointsInput('');
        setPointWithdrawMessage(result?.message || `Đã rút ${formatNumber(pointsToUse)} điểm để trừ công nợ.`);
      } catch (error) {
        setPointWithdrawMessage(getFriendlyFirebaseErrorMessage(error, 'Chưa rút được điểm, vui lòng thử lại.'));
      } finally {
        setIsSubmittingPointWithdraw(false);
      }
      return;
    }

    const reward = selectedPointReward || activeRewardCatalog[0] || null;
    const rewardCost = Math.max(0, Math.floor(parseLooseMoneyValue(
      reward?.points ?? reward?.requiredPoints ?? reward?.pointCost ?? reward?.cost ?? 0
    )));
    if (!reward) {
      setPointWithdrawMessage('Công ty chưa có quà tặng để đổi điểm.');
      return;
    }
    if (rewardCost > availableCustomerPoints) {
      setPointWithdrawMessage(`Bạn cần ${formatNumber(rewardCost)} điểm để đổi quà này.`);
      return;
    }
    if (typeof onAddMessage !== 'function') {
      setPointWithdrawMessage('Chưa gửi được yêu cầu đổi quà, vui lòng thử lại sau.');
      return;
    }

    setIsSubmittingPointWithdraw(true);
    setPointWithdrawMessage('');
    try {
      const rewardName = reward.name || reward.title || 'Quà tặng';
      const requestText = [
        `Khách hàng yêu cầu rút điểm đổi quà: ${rewardName}`,
        rewardCost > 0 ? `Số điểm dự kiến: ${formatNumber(rewardCost)}` : '',
        pointWithdrawNote ? `Ghi chú: ${pointWithdrawNote}` : ''
      ].filter(Boolean).join('\n');
      await onAddMessage({
        source: 'customer_portal',
        type: 'loyalty_point_withdraw_request',
        conversationType: 'customer_support',
        conversationId: customerResponsibleConversationId,
        customerId: customerProfile.id,
        customerName: customerProfile.name || currentUser?.name || currentUser?.phone || '',
        customerPhone: customerProfile.phone || currentUser?.phone || '',
        senderType: 'customer',
        senderCustomerId: customerProfile.id,
        senderName: customerProfile.name || currentUser?.name || currentUser?.phone || 'Khách hàng',
        receiverEmpId: responsibleEmployeeId,
        recipientEmpId: responsibleEmployeeId,
        receiverName: responsibleEmployeeName,
        text: requestText,
        message: requestText,
        status: 'unread',
        requestStatus: 'pending',
        rewardId: reward.id || '',
        rewardName,
        pointsRequested: rewardCost,
        note: pointWithdrawNote || ''
      });
      setPointWithdrawMessage('Đã gửi yêu cầu đổi quà cho nhân viên phụ trách.');
      setPointWithdrawNote('');
    } catch (error) {
      setPointWithdrawMessage(getFriendlyFirebaseErrorMessage(error, 'Chưa gửi được yêu cầu đổi quà, vui lòng thử lại.'));
    } finally {
      setIsSubmittingPointWithdraw(false);
    }
  };

  const handleSendCustomerMessage = async (messageOverride) => {
    if (isSendingCustomerMessage || customerSendControllerRef.current.isBusy(customerSendScope)) return;
    const cleanText = (typeof messageOverride === 'string' ? messageOverride : customerMessageText).trim();
    if (!cleanText) {
      setSubmitMessage('Vui lòng nhập nội dung tin nhắn.');
      return;
    }
    if (typeof onAddMessage !== 'function') {
      setSubmitMessage('Chức năng nhắn tin chưa sẵn sàng, vui lòng thử lại sau.');
      return;
    }

    const scope = customerSendScope;
    setIsSendingCustomerMessage(true);
    try {
      const result = await customerSendControllerRef.current.send({scope,action:'text',save:onAddMessage,payload:{
        source: 'customer_portal',
        type: 'customer_to_employee',
        conversationType: 'customer_support',
        conversationId: customerResponsibleConversationId,
        customerId: customerProfile.id,
        customerName: customerProfile.name || currentUser?.name || currentUser?.phone || '',
        customerPhone: customerProfile.phone || currentUser?.phone || '',
        senderType: 'customer',
        senderCustomerId: customerProfile.id,
        senderName: customerProfile.name || currentUser?.name || currentUser?.phone || 'Khách hàng',
        receiverEmpId: responsibleEmployeeId,
        recipientEmpId: responsibleEmployeeId,
        targetEmpId: responsibleEmployeeId,
        receiverName: responsibleEmployeeName,
        recipientName: responsibleEmployeeName,
        targetEmpName: responsibleEmployeeName,
        receiverPhone: responsibleEmployeePhone,
        recipientPhone: responsibleEmployeePhone,
        targetEmpPhone: responsibleEmployeePhone,
        text: cleanText,
        message: cleanText,
        status: 'unread'
      }});
      if (!result.success || !isCurrentCustomerSendScope(scope)) return;
      setCustomerMessageText('');
      setSubmitMessage(responsibleEmployeeId
        ? 'Đã gửi tin nhắn cho nhân viên phụ trách.'
        : 'Đã gửi tin nhắn vào hàng chờ phân loại.');
      return true;
    } catch (error) {
      if (!isCurrentCustomerSendScope(scope)) return;
      setSubmitMessage(getFriendlyFirebaseErrorMessage(error, 'Chưa gửi được tin nhắn, vui lòng thử lại.'));
    } finally {
      if (isCurrentCustomerSendScope(scope)) setIsSendingCustomerMessage(false);
    }
  };

  const renderPointWithdrawSheet = () => {
    if (!isPointWithdrawSheetOpen) return null;
    const isDebtMode = pointWithdrawMode === 'debt';
    const canSubmitDebt = isDebtMode && debtPaymentAmount > 0 && pointWithdrawPointsNumber > 0 && pointWithdrawDebtAmount > 0;
    const canSubmitGift = !isDebtMode && Boolean(selectedPointReward || activeRewardCatalog[0]);
    const withdrawMessageIsSuccess = pointWithdrawMessage.startsWith('Đã ');

    return (
      <div
        style={{display:financialReady?undefined:'none'}} aria-hidden={!financialReady}
        className="fixed inset-0 z-[93] flex items-end justify-center bg-black/45 p-4 sm:items-center cp-point-sheet cp-legacy"
        onClick={() => setIsPointWithdrawSheetOpen(false)}
      >
        <div
          className="w-full max-w-md overflow-hidden rounded-[32px] bg-white shadow-2xl"
          onClick={event => event.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3 border-b border-amber-100 bg-gradient-to-br from-amber-50 via-white to-emerald-50 p-5">
            <div className="min-w-0">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-amber-700">Rút điểm</p>
              <h3 className="mt-1 text-2xl font-black text-gray-900">{formatNumber(availableCustomerPoints)} điểm</h3>
              <p className="mt-1 text-xs font-semibold text-gray-500">
                Quy đổi: 1 điểm = {formatCurrency(loyaltyPointValue)} đ
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsPointWithdrawSheetOpen(false)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-gray-500 shadow-sm"
              aria-label="Đóng rút điểm"
            >
              <X size={20} />
            </button>
          </div>

          <div className="max-h-[65vh] overflow-y-auto p-5">
            <div className="grid grid-cols-2 gap-2 rounded-3xl bg-gray-50 p-1.5">
              <button
                type="button"
                onClick={() => {
                  setPointWithdrawMode('debt');
                  setPointWithdrawInput(maxRedeemPointsForDebt > 0 ? String(maxRedeemPointsForDebt) : '');
                  setPointWithdrawMessage('');
                }}
                className={`rounded-2xl px-3 py-3 text-sm font-extrabold transition ${isDebtMode ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500'}`}
              >
                Trừ công nợ
              </button>
              <button
                type="button"
                onClick={() => {
                  setPointWithdrawMode('gift');
                  setSelectedPointRewardId(selectedPointRewardId || activeRewardCatalog[0]?.id || '');
                  setPointWithdrawMessage('');
                }}
                className={`rounded-2xl px-3 py-3 text-sm font-extrabold transition ${!isDebtMode ? 'bg-white text-amber-700 shadow-sm' : 'text-gray-500'}`}
              >
                Đổi quà
              </button>
            </div>

            {isDebtMode ? (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-3xl border border-emerald-100 bg-emerald-50 p-3 text-center">
                    <p className="text-[10px] font-black uppercase text-emerald-700">Công nợ</p>
                    <p className="mt-1 text-lg font-black text-gray-900">{formatCurrency(debtPaymentAmount)} đ</p>
                  </div>
                  <div className="rounded-3xl border border-amber-100 bg-amber-50 p-3 text-center">
                    <p className="text-[10px] font-black uppercase text-amber-700">Sẽ trừ</p>
                    <p className="mt-1 text-lg font-black text-gray-900">{formatCurrency(pointWithdrawDebtAmount)} đ</p>
                  </div>
                </div>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={pointWithdrawInput}
                    onChange={event => setPointWithdrawInput(event.target.value)}
                    placeholder="Nhập số điểm muốn rút"
                    className="min-w-0 rounded-3xl border border-amber-100 bg-white px-4 py-3 text-sm font-bold text-gray-900 outline-none focus:border-amber-300"
                  />
                  <button
                    type="button"
                    onClick={() => setPointWithdrawInput(String(maxRedeemPointsForDebt))}
                    disabled={maxRedeemPointsForDebt <= 0}
                    className="rounded-3xl bg-amber-100 px-4 py-3 text-xs font-extrabold text-amber-800 disabled:opacity-40"
                  >
                    Tối đa
                  </button>
                </div>
                {debtPaymentAmount <= 0 && (
                  <p className="rounded-2xl bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-500">
                    Bạn chưa có công nợ cần trừ. Có thể chuyển sang lựa chọn đổi quà nếu công ty đã tạo quà tặng.
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {activeRewardCatalog.length > 0 ? activeRewardCatalog.map((reward) => {
                  const rewardCost = Math.max(0, Math.floor(parseLooseMoneyValue(
                    reward.points ?? reward.requiredPoints ?? reward.pointCost ?? reward.cost ?? 0
                  )));
                  const selected = (selectedPointRewardId || activeRewardCatalog[0]?.id) === reward.id;
                  return (
                    <button
                      key={reward.id || reward.name || reward.title}
                      type="button"
                      onClick={() => setSelectedPointRewardId(reward.id || '')}
                      className={`w-full rounded-3xl border p-4 text-left transition ${selected ? 'border-amber-300 bg-amber-50 shadow-sm' : 'border-gray-100 bg-white'}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-gray-900">{reward.name || reward.title || 'Quà tặng'}</p>
                          {reward.description && <p className="mt-1 line-clamp-2 text-xs font-semibold text-gray-500">{reward.description}</p>}
                        </div>
                        <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-black text-amber-700 shadow-sm">
                          {formatNumber(rewardCost)} điểm
                        </span>
                      </div>
                    </button>
                  );
                }) : (
                  <CustomerEmptyState text="Công ty chưa tạo quà tặng để đổi điểm." />
                )}
                {selectedPointReward && selectedPointRewardCost > availableCustomerPoints && (
                  <p className="rounded-2xl bg-red-50 px-3 py-2 text-xs font-bold text-red-600">
                    Bạn chưa đủ điểm để đổi quà này.
                  </p>
                )}
              </div>
            )}

            <textarea
              value={pointWithdrawNote}
              onChange={event => setPointWithdrawNote(event.target.value)}
              rows={2}
              placeholder="Ghi chú thêm nếu cần"
              className="mt-4 w-full rounded-3xl border border-gray-100 bg-gray-50/70 p-3 text-sm font-semibold text-gray-800 outline-none focus:border-emerald-200"
            />

            {pointWithdrawMessage && (
              <p className={`mt-3 rounded-2xl px-3 py-2 text-xs font-bold ${withdrawMessageIsSuccess ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
                {pointWithdrawMessage}
              </p>
            )}

            <button
              type="button"
              onClick={handleSubmitPointWithdraw}
              disabled={!financialReady || isSubmittingPointWithdraw || (isDebtMode ? !canSubmitDebt : !canSubmitGift)}
              className="mt-4 w-full rounded-3xl bg-gradient-to-r from-emerald-500 to-teal-500 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-100 disabled:from-gray-300 disabled:to-gray-300 disabled:shadow-none"
            >
              {isSubmittingPointWithdraw
                ? 'Đang xử lý...'
                : (isDebtMode ? 'Rút điểm trừ công nợ' : 'Gửi yêu cầu đổi quà')}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderCustomerMessages = () => {
    if (selectedCustomerConversation) {
      const conversation = selectedCustomerConversation;
      const conversationItems = Array.isArray(conversation.items) ? conversation.items : [];
      const isSalesConversation = conversation.kind === 'sales_chat';
      return (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedCustomerConversationId('')}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-gray-600 shadow-sm ring-1 ring-gray-100"
              aria-label="Quay lại danh sách tin nhắn"
            >
              <ChevronLeft size={22} />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-emerald-700">
                {isSalesConversation ? 'Trao đổi' : 'Thông báo'}
              </p>
              <h2 className="truncate text-xl font-extrabold text-gray-950">{conversation.label}</h2>
            </div>
          </div>

          <section className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm">
            <div className="max-h-[min(62vh,680px)] space-y-3 overflow-y-auto bg-gray-50/70 p-4">
              {conversationItems.length > 0 ? conversationItems.map((item, index) => {
                const isNotification = item.__inboxKind === 'notification';
                const isMine = !isNotification && (
                  item.senderType === 'customer' || item.senderCustomerId === customerInboxCustomerId
                );
                const itemText = item.text || item.message || item.body || item.note || item.description || item.title || 'Có thông báo mới.';
                const itemKey = `${item.__inboxKind || 'message'}-${item.id || getCustomerInboxItemTimestamp(item) || index}`;
                if (isNotification) {
                  return (
                    <div key={itemKey} className="flex justify-start">
                      <div className="max-w-[88%] rounded-[22px] border border-sky-100 bg-white px-4 py-3 text-gray-800 shadow-sm">
                        <div className="mb-1 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.14em] text-sky-600">
                          <Megaphone size={14} />
                          <span>{item.title || conversation.label}</span>
                        </div>
                        <p className="whitespace-pre-wrap text-sm font-semibold leading-5">{itemText}</p>
                        <p className="mt-1 text-[10px] font-bold text-gray-400">
                          {formatDateTimeLabel(item.createdAt || getCustomerInboxItemTimestamp(item))}
                        </p>
                      </div>
                    </div>
                  );
                }
                return (
                  <div key={itemKey} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[78%] rounded-[22px] px-4 py-2.5 shadow-sm ${isMine ? 'bg-emerald-500 text-white' : 'border border-gray-100 bg-white text-gray-800'}`}>
                      <p className="whitespace-pre-wrap text-sm font-semibold leading-5">{itemText}</p>
                      <p className={`mt-1 text-[10px] font-bold ${isMine ? 'text-emerald-50/80' : 'text-gray-400'}`}>
                        {formatDateTimeLabel(item.createdAt || getCustomerInboxItemTimestamp(item))}
                      </p>
                    </div>
                  </div>
                );
              }) : (
                <div className="rounded-3xl border border-dashed border-emerald-100 bg-white p-5 text-center">
                  <MessageCircle className="mx-auto mb-2 text-emerald-500" size={24} />
                  <p className="text-sm font-bold text-gray-700">
                    {isSalesConversation ? 'Chưa có tin nhắn nào.' : 'Chưa có thông báo nào.'}
                  </p>
                  {isSalesConversation && (
                    <p className="mt-1 text-xs text-gray-500">Bạn có thể nhắn trực tiếp cho nhân viên phụ trách tại đây.</p>
                  )}
                </div>
              )}
            </div>

            {isSalesConversation && (
              <div className="border-t border-gray-100 bg-white p-4">
                <div className="flex items-end gap-2">
                  <textarea
                    value={customerMessageText}
                    disabled={isSendingCustomerMessage}
                    onChange={event => setCustomerMessageText(event.target.value)}
                    onKeyDown={event => {
                      if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent?.isComposing) {
                        event.preventDefault();
                        handleSendCustomerMessage();
                      }
                    }}
                    enterKeyHint="send"
                    rows={2}
                    placeholder="Nhập nội dung cần trao đổi..."
                    className="min-h-[72px] flex-1 resize-none rounded-3xl border border-emerald-100 bg-emerald-50/40 p-3 text-sm font-semibold outline-none focus:border-emerald-300"
                  />
                  <button
                    type="button"
                    onClick={handleSendCustomerMessage}
                    disabled={isSendingCustomerMessage || !customerMessageText.trim()}
                    className="flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 text-sm font-extrabold text-white shadow-lg shadow-emerald-100 disabled:from-gray-300 disabled:to-gray-300"
                    aria-label="Gửi tin nhắn"
                  >
                    <Send size={18} />
                    <span className="hidden sm:inline">{isSendingCustomerMessage ? 'Đang gửi' : 'Gửi'}</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      );
    }

    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.16em] text-emerald-700">Hộp thư của tôi</p>
          <h2 className="mt-1 text-2xl font-extrabold text-gray-950">Tin nhắn</h2>
          <p className="mt-1 text-sm font-medium text-gray-500">Thông báo và trao đổi được cập nhật ngay khi có dữ liệu mới.</p>
        </div>
        <section className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm">
          {customerInboxConversations.length > 0 ? customerInboxConversations.map(conversation => {
            const unreadCount = getUnreadCustomerInboxItems(conversation, customerInboxCustomerId).length;
            const isSalesConversation = conversation.kind === 'sales_chat';
            return (
              <button
                key={conversation.id}
                type="button"
                onClick={() => openCustomerConversation(conversation)}
                className="flex w-full items-center gap-3 border-b border-gray-100 px-4 py-4 text-left transition last:border-b-0 hover:bg-emerald-50/40 active:bg-emerald-50"
              >
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${isSalesConversation ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'}`}>
                  {isSalesConversation ? <MessageCircle size={20} /> : <Megaphone size={20} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className={`truncate text-sm ${unreadCount > 0 ? 'font-extrabold text-gray-950' : 'font-bold text-gray-800'}`}>{conversation.label}</span>
                    {unreadCount > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-black text-white">{unreadCount > 99 ? '99+' : unreadCount}</span>
                    )}
                  </span>
                  <span className={`mt-1 block truncate text-sm ${unreadCount > 0 ? 'font-semibold text-gray-700' : 'text-gray-500'}`}>{conversation.preview}</span>
                </span>
                <span className="shrink-0 text-[10px] font-bold text-gray-400">
                  {conversation.latestTimestamp ? formatDateTimeLabel(conversation.latestTimestamp) : ''}
                </span>
              </button>
            );
          }) : (
            <div className="p-6 text-center">
              <MessageCircle className="mx-auto mb-2 text-emerald-500" size={26} />
              <p className="text-sm font-bold text-gray-700">Chưa có tin nhắn hoặc thông báo.</p>
            </div>
          )}
        </section>
      </div>
    );
  };

  const renderPaymentSheet = () => {
    if (!isPaymentSheetOpen) return null;
    return (
      <div style={{display:financialReady?undefined:'none'}} aria-hidden={!financialReady} className="fixed inset-0 z-[90] bg-white text-slate-950">
        <div className="customer-payment-sheet mx-auto flex min-h-screen w-full max-w-md flex-col overflow-y-auto px-5 pt-6">
          <button
            type="button"
            onClick={() => setIsPaymentSheetOpen(false)}
            className="mb-5 flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-900 shadow-sm"
            aria-label="Đóng thanh toán"
          >
            <X size={28} />
          </button>

          <div className="space-y-5">
            <section>
              <p className="text-sm font-black uppercase tracking-[0.18em] text-emerald-700">Thanh toán công nợ</p>
              <h2 className="mt-1 text-2xl font-black text-slate-950">Quét QR hoặc mở app ngân hàng</h2>
              <p className="mt-1 text-sm font-semibold text-slate-500">QR đã chứa đúng số tiền và nội dung để SePay tự đối soát.</p>
            </section>

            <section className="rounded-[2rem] border border-emerald-100 bg-emerald-50/60 p-4 text-center">
              <div className="flex flex-col items-center">
                <img
                  src={debtPaymentQrUrl}
                  alt="Mã QR thanh toán"
                  className="h-56 w-56 rounded-3xl border border-white bg-white object-contain p-3 shadow-sm"
                />
                <p className="mt-3 text-3xl font-black tracking-tight text-slate-950">{formatNumber(activeDebtPaymentAmount)} đ</p>
                <p className="mt-1 text-sm font-semibold text-emerald-700">{activeDebtPaymentOrderCount} hóa đơn</p>
              </div>
            </section>

            <section className="rounded-3xl border border-slate-100 bg-slate-50 p-4">
              <div className="grid grid-cols-[1fr_auto] items-center gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Nội dung chuyển khoản</p>
                  <p className="mt-1 break-all text-xl font-black text-slate-950">{debtPaymentReference}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyDebtPaymentReference}
                  className="rounded-2xl bg-white px-4 py-3 text-sm font-black text-emerald-700 shadow-sm"
                >
                  Sao chép
                </button>
              </div>
              <div className="mt-4 border-t border-slate-200 pt-3 text-sm font-semibold text-slate-600">
                <p>{debtPaymentIntent?.receivingBankName || debtPaymentIntent?.receivingBankCode || 'Ngân hàng nhận'}</p>
                <p className="mt-1 font-black text-slate-900">{debtPaymentIntent?.receivingBankAccountNumber || ''}</p>
                <p className="mt-1 text-xs uppercase text-slate-500">{debtPaymentIntent?.receivingBankAccountName || ''}</p>
              </div>
            </section>

            <section className="rounded-3xl border border-slate-100 bg-slate-50/70 p-3">
              <label htmlFor="customer-payment-bank" className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                Chọn app ngân hàng muốn mở
              </label>
              <select
                id="customer-payment-bank"
                value={selectedPaymentBankId}
                onChange={event => setSelectedPaymentBankId(event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold outline-none focus:border-emerald-400"
              >
                {BANK_APP_OPEN_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>

              {debtPaymentActionMessage && (
                <p className="mt-3 rounded-2xl bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700">{debtPaymentActionMessage}</p>
              )}

              <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-white p-3 shadow-sm">
                <p className="min-w-0 text-xs font-semibold leading-5 text-slate-500">
                  App sẽ sao chép mã <strong>{debtPaymentReference}</strong> và mở {selectedPaymentBankName} trên điện thoại.
                </p>
                <button
                  type="button"
                  onClick={handleConfirmPaymentTransfer}
                  className="min-h-11 whitespace-nowrap rounded-[1.2rem] bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-100"
                >
                  Mở {selectedPaymentBankName}
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  };

  const startEditCustomerRequest = (request = {}) => {
    if (!request?.id || !isCustomerOrderAwaitingCompany(request)) return;
    const requestItems = (Array.isArray(request.items) && request.items.length > 0)
      ? request.items
      : (request.primaryItem ? [request.primaryItem] : []);
    const unavailableItem = requestItems.find(item => (
      item?.productId && !customerVisibleProductIds.has(`${item.productId}`)
    ));
    if (unavailableItem) {
      setSubmitMessage(`${unavailableItem.productName || 'Sản phẩm này'} hiện đã được công ty ẩn nên không thể chỉnh sửa trong tài khoản khách hàng.`);
      return;
    }
    const nextCart = requestItems.map((item, index) => {
      const product = item.productId ? customerVisibleProducts.find(productItem => productItem.id === item.productId) : null;
      const branchId = item.branchId || item.customerBranchId || '';
      const branch = getCustomerBranchById(customerProfile || {}, branchId, customerVisibleProducts);
      const snapshot = buildCustomerPortalBillingSnapshot({
        item,
        product,
        branchId,
        preserveSavedSnapshot: true,
      });
      return {
        ...item,
        ...snapshot,
        lineId: item.lineId || `${item.productId || `customer_item_${index}`}_${branchId || 'main'}_${index}`,
        productId: item.productId || `customer_item_${index}`,
        productName: item.productName || item.productNameSnapshot || item.description || product?.name || 'Sản phẩm',
        shortName: item.shortName || product?.shortName || '',
        branchId,
        branchName: item.branchName || item.customerBranchName || (branch ? getCustomerBranchDisplayName(branch) : ''),
        branchAddress: item.branchAddress || item.customerBranchAddress || branch?.address || '',
        isDraftCartLine: true,
        orderUnit: snapshot.orderUnit || item.orderUnit || item.quantityUnit || item.actualUnit || item.unit || '',
        unit: snapshot.orderUnit || snapshot.actualUnit,
        quantityUnit: snapshot.orderUnit || snapshot.actualUnit,
        actualUnit: snapshot.actualUnit,
        quantity: snapshot.actualQuantity || item.quantity || 1,
        price: snapshot.unitPrice,
        total: snapshot.amount,
        size: item.size || item.sizeLabel || item.weightKg || '',
        attributeLabel: item.attributeLabel || item.productAttribute || item.attribute || ''
      };
    });
    setCart(nextCart.filter(item => item.productName));
    setDeliveryDate(request.requestedDeliveryDate || request.date || getTodayString());
    setOrderNote(request.note || '');
    editingOrderRevision.current = orderRevision(request);
    setEditingOrderRequestId(request.id);
    setSubmitMessage(`Đang sửa đơn ${request.code || request.orderCode || request.id}. Bấm cập nhật để lưu bản mới nhất.`);
    setReviewingCart(true);
    setActiveTab('order');
  };

  const cancelCustomerRequest = async (request) => {
    if (cancellingOrder.current || !isCustomerOrderAwaitingCompany(request) || !onCancelOrderRequest) return;
    if (!window.confirm('Hủy đơn đặt này? Công ty sẽ thấy đơn đã được hủy khỏi danh sách chờ xử lý.')) return;
    cancellingOrder.current = true;
    try {
      await onCancelOrderRequest(request.id, orderRevision(request));
      closeCustomerOrderDetail();
      setSubmitMessage('Đã hủy đơn đặt.');
    } catch (error) {
      setSubmitMessage(getFriendlyFirebaseErrorMessage(error, 'Chưa hủy được đơn đặt.'));
      closeCustomerOrderDetail();
    } finally {
      cancellingOrder.current = false;
    }
  };

  const submitOrderRequest = async () => {
    if(!hasFreshFinancialAccess()){setSubmitMessage('Đang đối chiếu công nợ. Bạn vẫn có thể chọn sản phẩm và chuẩn bị đơn.');return;}
    if (!customerProfile?.id || cart.length === 0 || isSubmittingOrder || isOrderingLocked) return;
    if (cartHasUnresolvedPricing) {
      setSubmitMessage('Vui lòng kiểm tra số lượng và giá của sản phẩm trước khi gửi.');
      return;
    }
    setIsSubmittingOrder(true);
    setSubmitMessage('');
    try {
      const normalizedItems = cart
        .filter(item => (parseFloat(item.quantity) || 0) > 0)
        .map(item => {
          const product = item.productId ? customerVisibleProducts.find(productItem => productItem.id === item.productId) : null;
          const branch = getCustomerBranchById(customerProfile || {}, item.branchId, customerVisibleProducts);
          const branchId = item.branchId || branch?.id || '';
          const branchName = item.branchName || (branch ? getCustomerBranchDisplayName(branch) : '');
          const branchAddress = item.branchAddress || branch?.address || '';
          const fixedProductIds = branchId
            ? getCustomerBranchFixedProductIds(customerProfile, branchId, customerVisibleProducts)
            : getCustomerFixedProductIds(customerProfile, customerVisibleProducts);
          const existingSnapshot = resolveTransactionBillingSnapshot({ record: item, product });
          if (!product) {
            throw new Error(`Sản phẩm ${item.productName || ''} hiện đã được công ty ẩn và không thể gửi đơn.`);
          }
          if (!fixedProductIds.includes(product.id) && !existingSnapshot.hasFrozenPricing) {
            throw new Error(`Sản phẩm ${item.productName || ''} không còn trong danh sách cố định của khách hàng.`);
          }
          const snapshot = buildCustomerPortalBillingSnapshot({ item, product, branchId });
          if ((!snapshot.billingSnapshotValid || snapshot.pricingPendingActual)
              && !isCustomerOrderUnitAwaitingPrice(snapshot)) {
            throw new Error(`Chưa thể tính tiền cho ${product.name || item.productName || 'sản phẩm'}.`);
          }
          return {
            ...item,
            ...snapshot,
            productId: item.productId,
            productName: item.productName,
            productNameSnapshot: item.productName,
            shortName: item.shortName || '',
            branchId,
            branchName,
            branchAddress,
            customerBranchId: branchId,
            customerBranchName: branchName,
            customerBranchAddress: branchAddress,
            orderUnit: snapshot.orderUnit || item.orderUnit || item.quantityUnit || item.actualUnit || item.unit || '',
            unit: snapshot.orderUnit || snapshot.actualUnit,
            quantityUnit: snapshot.orderUnit || snapshot.actualUnit,
            actualUnit: snapshot.actualUnit,
            basePriceUnit: snapshot.basePriceUnit || snapshot.billingUnit || snapshot.pricingUnit || '',
            conversionFactor: snapshot.conversionFactor || 0,
            unitConversions: snapshot.unitConversions || '',
            price: snapshot.unitPrice,
            total: snapshot.amount,
            size: item.size || '',
            attributeLabel: item.attributeLabel || ''
          };
        });
      if (normalizedItems.length === 0) throw new Error('Vui lòng nhập số lượng sản phẩm.');
      const primaryItem = normalizedItems[0];
      const requestBranches = Array.from(new Map(normalizedItems
        .filter(item => item.branchId)
        .map(item => [item.branchId, {
          id: item.branchId,
          name: item.branchName,
          address: item.branchAddress
        }])
      ).values());
      const customerOrderRootId = editingOrderRequest?.customerOrderRootId || editingOrderRequestId || '';
      const customerSubmittedAt = new Date().toISOString();
      const requestPayload = {
        source: 'customer_portal',
        customerId: customerProfile.id,
        customerName: customerProfile.name || currentUser?.name || '',
        customerNameSnapshot: customerProfile.name || currentUser?.name || '',
        phone: customerProfile.phone || currentUser?.phone || '',
        date: deliveryDate || getTodayString(),
        requestedDeliveryDate: deliveryDate || getTodayString(),
        note: orderNote,
        salesEmpId: responsibleEmployeeId,
        assignedSalesEmpId: responsibleEmployeeId,
        responsibleEmployeeId,
        customerSubmittedAt,
        submittedByCustomerAccountId: currentUser?.id || currentUser?.uid || '',
        items: normalizedItems,
        primaryItem,
        customerBranches: requestBranches,
        hasMultipleBranches: requestBranches.length > 1,
        branchId: primaryItem.branchId || '',
        branchName: primaryItem.branchName || '',
        branchAddress: primaryItem.branchAddress || '',
        customerBranchId: primaryItem.branchId || '',
        customerBranchName: primaryItem.branchName || '',
        productId: primaryItem.productId,
        productName: primaryItem.productName,
        quantity: primaryItem.quantity,
        unit: primaryItem.unit,
        orderUnit: primaryItem.orderUnit || primaryItem.quantityUnit || primaryItem.unit,
        basePriceUnit: primaryItem.basePriceUnit || primaryItem.billingUnit || primaryItem.pricingUnit || '',
        conversionFactor: primaryItem.conversionFactor || 0,
        unitPrice: primaryItem.unitPrice,
        totalAmount: normalizedItems.some(isCustomerOrderUnitAwaitingPrice) ? 0
          : normalizedItems.reduce((sum, item) => sum + parseLooseMoneyValue(item.amount), 0),
        createdByRole: 'customer',
        createdByCustomerId: customerProfile.id,
        customerOrderRootId: customerOrderRootId || undefined,
        customerOrderVersion: editingOrderRequest
          ? (parseInt(editingOrderRequest.customerOrderVersion || 1, 10) || 1) + 1
          : 1,
        customerEditedAt: editingOrderRequest ? customerSubmittedAt : ''
      };
      if (editingOrderRequestId && onEditOrderRequest) {
        await onEditOrderRequest(editingOrderRequestId, requestPayload, 'customer_portal', {
          expectedRevision: editingOrderRevision.current,
        });
      } else {
        await onAddOrderRequest('customer_portal', requestPayload);
      }
      setCart([]);
      setOrderNote('');
      setDeliveryDate(getTodayString());
      setEditingOrderRequestId('');
      setSubmitMessage(editingOrderRequestId
        ? 'Đã cập nhật đơn đặt hàng. Công ty sẽ chỉ thấy bản mới nhất.'
        : 'Đã gửi đơn đặt hàng. Công ty có thể xem đơn trong mục Đơn đặt.');
      setReviewingCart(false);
      openPortalOrderList('request');
    } catch (error) {
      setSubmitMessage(getFriendlyFirebaseErrorMessage(error, 'Chưa gửi được đơn đặt hàng.'));
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const saveProfile = async () => {
    if (!customerProfile?.id || !profileDraft) return;
    setIsSavingProfile(true);
    try {
      const locationPayload = profileDraft.location || parseCustomerLocationInput(profileDraft.locationInput);
      const normalizedLocationFields = normalizeCustomerLocationFields(locationPayload || profileDraft.locationInput, profileDraft.address, 'customer_portal_profile');
      await onEditCustomer(customerProfile.id, {
        name: profileDraft.name,
        phone: profileDraft.phone || currentUser?.phone || customerProfile.phone || '',
        avatarUrl: profileDraft.avatarUrl,
        address: profileDraft.address,
        ...normalizedLocationFields,
        birthday: profileDraft.birthday,
        email: profileDraft.email,
        zaloGroupLink: profileDraft.zaloGroupLink
      });
      setSubmitMessage('Đã cập nhật hồ sơ cá nhân.');
    } catch (error) {
      setSubmitMessage(getFriendlyFirebaseErrorMessage(error, 'Chưa lưu được hồ sơ.'));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleUseCurrentGpsForProfile = async () => {
    if (!profileDraft || isGettingProfileGps) return;
    setIsGettingProfileGps(true);
    setSubmitMessage('Đang lấy GPS hiện tại...');
    try {
      const position = await requestCurrentLocation();
      const location = buildCustomerLocationFromPosition(position);
      if (!location) throw new Error('Không đọc được tọa độ GPS.');
      const locationInput = getCustomerLocationShareText({ location, address: profileDraft.address }) || `${location.lat}, ${location.lng}`;
      setProfileDraft(prev => ({
        ...prev,
        location,
        locationInput
      }));
      if (!onEditCustomer || !customerProfile?.id) {
        throw new Error('Chưa kết nối được hồ sơ khách hàng để lưu vị trí.');
      }
      const normalizedLocationFields = normalizeCustomerLocationFields(location, profileDraft.address || customerProfile.address || '', 'customer_portal_gps');
      await onEditCustomer(customerProfile.id, {
        ...normalizedLocationFields,
        address: profileDraft.address || customerProfile.address || '',
      });
      setSubmitMessage(`Đã cập nhật vị trí giao hàng lên hệ thống${location.accuracy ? ` (sai số ${location.accuracy}m)` : ''}.`);
    } catch (error) {
      setSubmitMessage(getFriendlyFirebaseErrorMessage(error, 'Không thể lấy GPS hiện tại. Hãy kiểm tra quyền vị trí.'));
    } finally {
      setIsGettingProfileGps(false);
    }
  };

  const handleCustomerAvatarSelect = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 512, 0.82);
      setProfileDraft(prev => ({ ...(prev || {}), avatarUrl: dataUrl }));
      setSubmitMessage('Đã chọn ảnh đại diện. Bấm Lưu hồ sơ để cập nhật.');
    } catch (error) {
      setSubmitMessage(getFriendlyFirebaseErrorMessage(error, 'Không thể đọc ảnh đại diện.'));
    } finally {
      event.target.value = '';
    }
  };



  const handleCustomerBankLinkSubmit = async (event) => {
    event?.preventDefault?.();
    if (!customerProfile?.id) return;
    const selectedBank = BANK_ID_OPTIONS.find(option => option.value === bankLinkForm.bankCode);
    const payload = {
      bankCode: bankLinkForm.bankCode,
      bankName: bankLinkForm.bankName || selectedBank?.label || getBankOptionLabel(bankLinkForm.bankCode),
      accountNumber: bankLinkForm.accountNumber,
      accountName: bankLinkForm.accountName
    };
    if (!payload.bankCode || !String(payload.accountNumber || '').trim() || !String(payload.accountName || '').trim()) {
      setBankLinkMessage('Vui lòng nhập đủ ngân hàng, số tài khoản và tên chủ tài khoản.');
      return;
    }
    if (typeof onLinkCustomerBankAccount !== 'function') {
      setBankLinkMessage('Chưa sẵn sàng kết nối ngân hàng. Vui lòng thử lại sau.');
      return;
    }

    setIsLinkingBankAccount(true);
    setBankLinkMessage('Đang xác minh và liên kết tài khoản...');
    try {
      const result = await onLinkCustomerBankAccount(customerProfile.id, payload);
      setBankLinkMessage(result?.message || (result?.success ? 'Đã liên kết tài khoản ngân hàng.' : 'Không thể liên kết tài khoản ngân hàng.'));
    } catch (error) {
      setBankLinkMessage(getFriendlyFirebaseErrorMessage(error, 'Liên kết ngân hàng bị lỗi. Vui lòng thử lại.'));
    } finally {
      setIsLinkingBankAccount(false);
    }
  };

  if (!customerProfile?.id) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl shadow-xl p-6 text-center max-w-sm">
          <AlertCircle className="mx-auto text-amber-500 mb-3" size={32} />
          <h2 className="font-bold text-lg">Chưa tìm thấy hồ sơ khách hàng</h2>
          <p className="text-sm text-gray-500 mt-2">Tài khoản này chưa liên kết đúng với hồ sơ khách hàng.</p>
          <button onClick={onLogout} className="mt-5 w-full bg-emerald-500 text-white font-bold py-3 rounded-2xl">Đăng xuất</button>
        </div>
      </div>
    );
  }

  const customerName = getCustomerPlainName(customerProfile) || customerProfile.name || 'Khách hàng';
  const portalMoney = amount => `${formatCurrency(amount)} đ`;
  const viewMoney = (key, amount) => financialValue(key, portalMoney(amount));
  const today = getTodayString();
  const linkedLedgerOrders = new Map((ledger.orders || []).filter(item => !item.isArchived && !item.isOpeningDebt)
    .map(item => [String(item.id || item.orderId || ''), item]));
  const checkedOrders = customerOrders.filter(item => item.id && !item.isArchived && linkedLedgerOrders.has(String(item.id)));
  const favoriteNames = new Set(customerOrders.slice(0, 12).flatMap(order => getCustomerPortalOrderLines(order)
    .map(line => normalizeLookupText(line.productName))).filter(Boolean));
  const isFrequentProduct = product => favoriteNames.has(normalizeLookupText(product.name || product.shortName));
  const promotionFor = product => activePromotions.find(promotion => promotion.productId === product.id
    || (Array.isArray(promotion.productIds) && promotion.productIds.includes(product.id)));
  const productFilters = [['all', 'Tất cả'], ['promo', 'Khuyến mãi'], ['frequent', 'Hay đặt'], ['duck', 'Vịt'], ['chicken', 'Gà']];
  const matchesProductFilter = product => {
    if (productFilter === 'all') return true;
    if (productFilter === 'promo') return Boolean(promotionFor(product));
    if (productFilter === 'frequent') return isFrequentProduct(product);
    return normalizeLookupText(product.name || product.category || '').includes(productFilter === 'duck' ? 'vit' : 'ga');
  };
  const renderPortalProduct = (product, fromHome = false) => {
    const price = resolveCustomerUnitPrice(product, selectedBranchId);
    const billing = resolveCustomerPortalProductConfiguration(product, selectedBranchId);
    return <PortalProduct key={product.id} product={product}
      price={price > 0 ? portalMoney(price) + (billing.billingUnit ? '/' + billing.billingUnit : '') : 'Liên hệ để biết giá'}
      meta={getCustomerProductSize(customerProfile, product) || product.category}
      frequent={isFrequentProduct(product)} discount={Boolean(promotionFor(product))}
      disabled={isOrderingLocked || !onAddOrderRequest} onAdd={() => {
        addToCart(product);
        if (fromHome) {
          setReviewingCart(false);
          setActiveTab('order');
        }
      }} />;
  };
  const periodOptions = [['current', 'Tháng này'], ['previous', 'Tháng trước'], ['quarter', '3 tháng'], ['year', 'Năm nay']];
  const dayFromToday = offset => {
    const [year, month, day] = today.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10);
  };
  const shiftedMonth = offset => {
    const [year, month] = today.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1 + offset, 1));
    return date.toISOString().slice(0, 7);
  };
  const orderMonth = item => getCustomerPortalTrackingDateKey(item).slice(0, 7);
  const matchesPeriod = (item, period) => {
    const month = orderMonth(item);
    if (!month || month > today.slice(0, 7)) return false;
    if (period === 'current') return month === today.slice(0, 7);
    if (period === 'previous') return month === shiftedMonth(-1);
    if (period === 'year') return month.startsWith(today.slice(0, 4));
    return month >= shiftedMonth(-2);
  };
  const periodOrders = period => checkedOrders.filter(item => matchesPeriod(item, period));
  const orderBalance = (item, key) => Math.round(parseLooseMoneyValue(linkedLedgerOrders.get(String(item.id))?.[key]));
  const debtRow = () => <div className="cp-card cp-rows cp-debt">
    <PortalRow icon={WalletCards} tone="orange" title={`Chưa thu · ${unpaidCustomerOrdersForPayment.length} đơn`}
      value={viewMoney('debt', ledger.currentDebt || 0)} onClick={() => setActiveTab('debt')} />
  </div>;
  const goPortal = tab => {
    if (tab === 'order') {
      setReviewingCart(false);
      setProductFilter('all');
      setSearchTerm('');
      setSubmitMessage('');
    }
    if (tab === 'orders') { openPortalOrderList('order'); return; }
    setActiveTab(tab);
    document.querySelector('.customer-portal-main')?.scrollTo(0, 0);
  };
  const openPortalOrderList = kind => {
    setOrderListKind(kind);
    setOrderFilter('all');
    setOrderPeriod('all');
    setOrderSearch('');
    setShowOrderSearch(false);
    setActiveTab('orders');
    document.querySelector('.customer-portal-main')?.scrollTo(0, 0);
  };
  const openTrackingOrder = row => {
    const request = customerRequests.find(item => item.id === row.sourceRequestId);
    if (request) openCustomerOrderDetail({ ...request, type: 'request' });
  };
  const renderCustomerOverview = () => (
    <div className="space-y-4">
      <div aria-busy={!financialReady} data-hd-customer-financial-status={financialStatus} className="rounded-[2rem] bg-gradient-to-br from-emerald-500 to-teal-600 text-white p-5 shadow-lg">
        <div className="grid grid-cols-2 gap-3">
          <div className="flex min-h-[78px] flex-col items-center justify-center rounded-2xl bg-white/15 p-3 text-center">
            <p className="text-[11px] uppercase tracking-wider opacity-80">Công nợ</p>
            <p className="mt-1 text-lg font-black">{financialValue('debt',formatCurrency(ledger.currentDebt || 0))}</p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('points')}
            className="flex min-h-[78px] flex-col items-center justify-center rounded-2xl bg-white/15 p-3 text-center transition active:scale-[0.98]"
          >
            <p className="text-[11px] uppercase tracking-wider opacity-80">Điểm</p>
            <p className="mt-1 text-lg font-black">{financialValue('points',formatNumber(availableCustomerPoints))}</p>
          </button>
        </div>
      </div>
      {financialReady && debtPaymentAmount > 0 && (
        <div className={`rounded-2xl border p-4 text-sm font-semibold ${isOrderingLocked ? 'border-red-100 bg-red-50 text-red-700' : 'border-emerald-100 bg-emerald-50 text-emerald-800'}`}>
          <p>{isOrderingLocked
            ? 'Tài khoản đang có công nợ cần thanh toán trước khi đặt thêm đơn mới.'
            : 'Bạn đang có công nợ. Mở danh sách hóa đơn để chọn và thanh toán.'}</p>
          <CustomerDebtPaymentButton compact />
        </div>
      )}
      {!financialReady && <p role="status" className="text-xs text-slate-500">{cachedFinancialPresentation
        ?<>Đang đối chiếu lại công nợ và thanh toán… Số liệu đã xác nhận{financialCachedAt?` lúc ${formatDateTimeLabel(financialCachedAt)}`:''} đang được giữ để tham khảo.</>
        :<>Đang đối chiếu công nợ và thanh toán… Bạn vẫn có thể xem sản phẩm.</>}</p>}
      <div aria-busy={!financialReady} className="grid grid-cols-2 gap-3">
        <CustomerStatCard label="Đơn tháng này" value={financialValue('monthlyOrders',monthlyOrders.length)} icon={Receipt} tone="blue" />
        <CustomerStatCard label="Doanh số tháng" value={financialValue('monthlySales',formatCurrency(monthlySales))} icon={TrendingUp} tone="emerald" />
        <CustomerStatCard label="Đã thanh toán" value={financialValue('paid',formatCurrency(customerPayments.reduce((sum, item) => sum + parseLooseMoneyValue(item.amount), 0)))} icon={CreditCard} tone="orange" />
        <CustomerStatCard label="Còn được nợ" value={financialValue('remainingDebtLimit',debtLimit > 0 ? formatCurrency(remainingDebtLimit) : '0 đ')} icon={CheckCircle} tone="purple" />
      </div>
      <div className="bg-white rounded-3xl p-4 shadow-sm border border-emerald-100">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-gray-900">Theo dõi đơn hàng</h3>
            <p className="text-[11px] font-semibold text-gray-400">Cập nhật theo đơn đặt, phiếu xuất và báo cáo giao hàng.</p>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-700">{customerOrderTrackingRows.length}</span>
        </div>
        {customerOrderTrackingRows.length === 0 ? (
          <p className="rounded-2xl bg-gray-50 p-4 text-center text-sm font-semibold text-gray-400">Chưa có đơn nào để theo dõi.</p>
        ) : (
          <div className="space-y-3">
            {customerOrderTrackingRows.filter(row => !row.stopped && !row.confirmed).slice(0, 6).map((row) => (
              <div key={`customer_tracking_${row.id}`} className="rounded-3xl border border-rose-100 bg-gradient-to-br from-white to-emerald-50/40 p-3 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-gray-900">{row.code}</p>
                    <p className="mt-0.5 truncate text-[11px] font-semibold text-gray-500">{row.productSummary}</p>
                    <p className="mt-1 text-[10px] font-bold text-gray-400">{row.dateLabel}</p>
                    {row.assignedDriverSummary && (
                      <p className="mt-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-black text-emerald-700">
                        Đang giao bởi tài xế {row.assignedDriverSummary}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-black text-emerald-700">{row.statusLabel}</span>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-1.5">
                  {customerOrderTrackingSteps.map((step, stepIndex) => {
                    const isDone = stepIndex <= row.stageIndex;
                    const isCurrent = stepIndex === row.stageIndex;
                    return (
                      <div
                        key={`${row.id}_${step}`}
                        className={`rounded-2xl px-1.5 py-2 text-center transition ${isDone ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-50 text-gray-300'} ${isCurrent ? 'ring-1 ring-emerald-300' : ''}`}
                      >
                        <span className={`mx-auto mb-1 block h-2.5 w-2.5 rounded-full ${isDone ? 'bg-emerald-500' : 'bg-gray-200'}`} />
                        <span className="block text-[9px] font-black leading-tight">{step}</span>
                      </div>
                    );
                  })}
                </div>
                {row.canConfirmReceived && (
                  <button
                    type="button"
                    onClick={() => setConfirmReceiptRow(row)}
                    disabled={confirmingReceivedTrackingId === row.id}
                    className="mt-3 w-full rounded-2xl bg-emerald-500 px-4 py-2.5 text-sm font-black text-white shadow-sm transition active:scale-[0.98] disabled:opacity-60"
                  >
                    {confirmingReceivedTrackingId === row.id ? 'Đang xác nhận...' : 'Đã nhận hàng'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
          <div className="bg-white rounded-3xl p-4 shadow-sm border border-emerald-100">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-slate-900">Bảng giá hôm nay</h3>
              <TrendingUp size={18} className="text-emerald-500" />
            </div>
            {hasCustomerTodayPriceTable ? (
              <div className="overflow-hidden rounded-2xl border border-emerald-100">
                <div className="overflow-x-auto">
                  <div style={{ minWidth: `${customerTodayPriceTableMinWidth}px` }}>
                    <div
                      style={customerTodayPriceGridTemplate}
                      className="grid bg-emerald-50 text-center text-[9px] font-black uppercase tracking-[0.03em] text-emerald-800"
                    >
                      <div className="border-r border-emerald-100 px-2 py-2 text-left">Sản phẩm</div>
                      {customerTodayPriceGroups.map(group => (
                        <div
                          key={`customer-price-head-${group.groupKey}`}
                          className="border-r border-emerald-100 px-1.5 py-2 last:border-r-0"
                        >
                          <span className="block break-words">{group.groupLabel}</span>
                        </div>
                      ))}
                    </div>
                    {customerTodayPriceRows.map(row => (
                      <div
                        key={`customer-price-row-${row.key}`}
                        style={customerTodayPriceGridTemplate}
                        className="grid border-t border-emerald-100 bg-white text-center"
                      >
                        <div className="flex items-center border-r border-emerald-100 px-2 py-2 text-left">
                          <p className="truncate text-xs font-black text-slate-900">{row.label}</p>
                        </div>
                        {customerTodayPriceGroups.map(group => {
                          const price = parseLooseMoneyValue(group.cells?.[row.columnIndex]?.price);
                          return (
                            <div
                              key={`customer-price-cell-${row.key}-${group.groupKey}`}
                              className="flex min-w-0 items-center justify-center border-r border-emerald-100 px-1.5 py-2 last:border-r-0"
                            >
                              <span className={`whitespace-nowrap text-[11px] font-black ${price > 0 ? 'text-emerald-700' : 'text-slate-300'}`}>
                                {price > 0 ? formatPricingVnd(price) : ''}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="rounded-2xl bg-slate-50 px-3 py-4 text-center text-sm font-bold text-slate-400">
                Chưa có bảng giá hôm nay.
              </p>
            )}
          </div>
      <div className="grid grid-cols-3 gap-2">
        {[
          ['Đặt hàng', 'order', ShoppingCart],
          ['Ngân hàng', 'bank', CreditCard],
          ['Thanh toán', 'payments', CreditCard],
          ['Công nợ', 'debt', Wallet],
          ['Khuyến mãi', 'more', Gift],
          ['Hồ sơ', 'more', UserCircle]
        ].map(([label, tab, Icon]) => (
          <button key={label} onClick={() => setActiveTab(tab)} className="bg-white rounded-2xl p-3 border border-gray-100 shadow-sm text-center">
            <Icon size={20} className="mx-auto text-emerald-500 mb-1" />
            <span className="text-[11px] font-bold">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const renderOrder = () => (
    <>
      <PortalTitle title={reviewingCart ? 'Xem lại đơn' : 'Đặt hàng'}
        onBack={reviewingCart ? () => setReviewingCart(false) : undefined}>
        {!reviewingCart && <button type="button" className="cp-secondary" onClick={() => openPortalOrderList('request')}>Đơn đặt</button>}
        {!reviewingCart && cart.length > 0 && <button type="button" aria-label="Mở giỏ hàng" className="cp-icon-button" onClick={() => setReviewingCart(true)}><ShoppingCart size={20} /><small>{cartItemCount}</small></button>}
      </PortalTitle>
      {!reviewingCart && <>
        <label className="cp-search"><Search size={17} /><input aria-label="Tìm sản phẩm" data-hd-search-input="true" value={searchTerm}
          onChange={event => setSearchTerm(event.target.value)} placeholder="Tìm vịt, gà, tên viết tắt…" /></label>
        <PortalChips label="Lọc sản phẩm" options={productFilters} value={productFilter} onChange={setProductFilter} />
        {customerBranches.length > 0 && <label className="cp-card">Chi nhánh đặt hàng
          <select aria-label="Chi nhánh đặt hàng" className="cp-field" value={selectedBranchId} onChange={event => setSelectedBranchId(event.target.value)}>
            {customerBranches.map((branch, index) => <option key={branch.id} value={branch.id}>{getCustomerBranchDisplayName(branch, index)}</option>)}
          </select>
        </label>}
        {isOrderingLocked && <div className="cp-notice">Bạn cần thanh toán công nợ trước khi đặt đơn mới. <CustomerDebtPaymentButton compact /></div>}
        <div className="cp-catalog">
          {availableProducts.filter(matchesProductFilter).map(product => renderPortalProduct(product))}
          {!availableProducts.some(matchesProductFilter) && <p className="cp-empty">Không có sản phẩm phù hợp.</p>}
        </div>
        {cart.length > 0 && <button type="button" className="cp-primary cp-cart-summary" onClick={() => setReviewingCart(true)}>
          <span>Xem lại đơn · {cart.length} mặt hàng</span><strong>{cartTotalLabel}</strong>
        </button>}
      </>}
      {reviewingCart && <div className="customer-portal-cart cp-stack cp-legacy">
        {editingOrderRequestId && <p className="cp-notice">Đang chỉnh sửa đơn đã lưu.</p>}
        {cart.length === 0 ? <p className="cp-empty">Chưa chọn sản phẩm.</p> : (
          <section className="cp-card cp-stack">
            {cart.map((item, index) => {
              const lineId = item.lineId || `${item.productId || 'item'}_${item.branchId || 'main'}_${index}`;
              const cartProduct = item.productId
                ? customerVisibleProducts.find(productItem => productItem.id === item.productId)
                : null;
              const cartConfiguration = resolveCustomerPortalProductConfiguration(cartProduct, item.branchId || '');
              const selectedOrderUnit = normalizeProductPricingUnit(
                item.orderUnit
                || item.quantityUnit
                || item.actualUnit
                || item.unit
                || cartConfiguration.defaultOrderUnit
                || resolveCustomerProductActualUnit(cartConfiguration, cartProduct)
              );
              const orderUnitOptions = getOrderInputUnitOptions({
                product: cartProduct,
                pricingUnit: item.basePriceUnit || item.billingUnit || item.pricingUnit || cartConfiguration.billingUnit,
                currentUnit: selectedOrderUnit,
                catalogUnits: [
                  ...(Array.isArray(cartConfiguration.orderUnits) ? cartConfiguration.orderUnits : getProductPricingUnits(cartConfiguration.orderUnits, '')),
                  ...PRODUCT_PRICING_UNIT_OPTIONS,
                ],
                fallback: cartConfiguration.defaultOrderUnit || resolveCustomerProductActualUnit(cartConfiguration, cartProduct),
              });
              const isMissingUnitConversion = isCustomerOrderUnitAwaitingPrice(item);
              return (
              <div key={lineId} className="cp-cart-line">
                <div className="cp-cart-line-main">
                  <div>
                    <p className="font-bold text-sm">{item.productName || item.shortName}</p>
                    <p className="text-xs text-gray-500">{formatCurrency(item.unitPrice)} / {item.billingUnit || item.pricingUnit}</p>
                    {item.branchName && <p className="mt-0.5 truncate text-[11px] font-bold text-sky-700">{item.branchName}</p>}
                  </div>
                <div className="cp-stepper">
                  <button type="button" aria-label={'Giảm số lượng ' + item.productName}
                    disabled={parseLooseQuantityValue(item.quantity) <= 1}
                    onClick={() => updateCartItem(lineId, { quantity: Math.max(1, parseLooseQuantityValue(item.quantity) - 1) })}>−</button>
                  <input type="number" min="0" step="any" inputMode="decimal" aria-label={'Số lượng ' + item.productName}
                    value={item.quantity} onChange={event => updateCartItem(lineId, { quantity: event.target.value })} />
                  <button type="button" aria-label={'Tăng số lượng ' + item.productName}
                    onClick={() => updateCartItem(lineId, { quantity: parseLooseQuantityValue(item.quantity) + 1 })}>+</button>
                </div>
                <select
                  aria-label={`Đơn vị đặt của ${item.shortName || item.productName || 'sản phẩm'}`}
                  value={selectedOrderUnit}
                  onChange={event => updateCartItem(lineId, { orderUnit: event.target.value })}
                  className="w-full rounded-xl border border-emerald-100 bg-emerald-50 p-2 text-center text-xs font-bold text-emerald-700 outline-none focus:ring-2 focus:ring-emerald-400"
                >
                  {orderUnitOptions.map(unit => <option key={unit} value={unit}>{unit}</option>)}
                </select>
                <button type="button" aria-label={`Bỏ ${item.productName}`} onClick={() => removeCartItem(lineId)} className="cp-remove"><X size={16} /></button>
                </div>
                {(item.billingSnapshotValid === false || item.pricingPendingActual) && (
                  <p className="mt-2 rounded-xl bg-amber-50 px-2 py-1.5 text-[11px] font-semibold text-amber-700">
                    {isMissingUnitConversion
                      ? 'Công ty sẽ xác nhận giá cho số lượng và đơn vị bạn chọn.'
                      : `Chưa thể tính tiền cho ${item.shortName || item.productName || 'sản phẩm'}; hãy kiểm tra giá và đơn vị tính giá.`}
                  </p>
                )}
                {customerBranches.length > 0 && (
                  <select
                    value={item.branchId || ''}
                    onChange={e => {
                      const branch = getCustomerBranchById(customerProfile || {}, e.target.value, customerVisibleProducts);
                      updateCartItem(lineId, {
                        branchId: branch?.id || '',
                        branchName: branch ? getCustomerBranchDisplayName(branch) : '',
                        branchAddress: branch?.address || ''
                      });
                    }}
                    className="mt-2 w-full rounded-xl border border-sky-100 bg-white px-3 py-2 text-xs font-bold text-sky-800 outline-none"
                  >
                    <option value="">Khách chính</option>
                    {customerBranches.map((branch, branchIndex) => (
                      <option key={branch.id} value={branch.id}>{getCustomerBranchDisplayName(branch, branchIndex)}</option>
                    ))}
                  </select>
                )}
              </div>
              );
            })}
            <button type="button" className="cp-text cp-start" onClick={() => setReviewingCart(false)}>+ Thêm hàng</button>
          </section>
        )}
        {cart.length > 0 && <>
          <section className="cp-card cp-stack">
            <h3>Ngày giao</h3>
            <PortalChips label="Ngày giao nhanh" options={['Hôm nay', 'Ngày mai', 'Ngày kia'].map((label, offset) => [dayFromToday(offset), label])}
              value={deliveryDate} onChange={setDeliveryDate} />
            <input type="date" aria-label="Chọn ngày giao" value={deliveryDate} min={editingOrderRequestId ? undefined : today}
              onChange={event => setDeliveryDate(event.target.value)} className="cp-field" />
            <PortalRow icon={MapPin} title={selectedCustomerBranch?.address || customerProfile.address || 'Địa chỉ giao hàng'}
              value="Đổi" onClick={() => customerBranches.length ? setReviewingCart(false) : openCustomerProfileEditor()} />
          </section>
          <section className="cp-card cp-stack">
            <label className="cp-stack">Dặn thêm
              <input value={orderNote} onChange={event => setOrderNote(event.target.value)} placeholder="VD: giao trước 6 giờ sáng" className="cp-field" />
            </label>
            <div className="cp-between"><strong>Tạm tính</strong><strong>{cartTotalLabel}</strong></div>
            <button type="button" disabled={!financialReady || isSubmittingOrder || isOrderingLocked || cartHasUnresolvedPricing}
              onClick={submitOrderRequest} className="cp-primary cp-wide">
              {isSubmittingOrder ? 'Đang gửi…' : (editingOrderRequestId ? 'Cập nhật đơn' : 'Gửi đơn đặt')}
            </button>
              {editingOrderRequestId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingOrderRequestId('');
                    setCart([]);
                    setOrderNote('');
                    setSubmitMessage('');
                  }}
                  className="w-full rounded-2xl bg-gray-100 py-3 text-sm font-extrabold text-gray-600"
                >
                  Hủy sửa đơn
                </button>
              )}
          </section>
        </>}
      </div>}
    </>
  );

  const renderOrders = () => {
    const isRequestList = orderListKind === 'request';
    const listTitle = isRequestList ? 'Đơn đặt' : 'Đơn hàng';
    const source = isRequestList ? customerRequests : customerOrders;
    const needle = normalizeLookupText(orderSearch);
    const rows = source.filter(item => !item.isArchived).map(item => ({ ...item, type: orderListKind })).filter(item => {
      if (orderPeriod !== 'all' && !matchesPeriod(item, orderPeriod)) return false;
      if (!isRequestList && orderFilter === 'unpaid' && !unpaidPaymentOrderIdSet.has(String(item.id))) return false;
      if (isRequestList && orderFilter === 'pending' && !isCustomerOrderAwaitingCompany(item)) return false;
      return !needle || normalizeLookupText([
        getCustomerPortalDisplayOrderCode(item),
        ...getCustomerPortalOrderLines(item).map(line => line.productName)
      ].join(' ')).includes(needle);
    }).sort((a, b) => getCustomerPortalTrackingTimestamp(b) - getCustomerPortalTrackingTimestamp(a));
    const groups = new Map();
    for (const item of rows) {
      const month = orderMonth(item);
      if (!groups.has(month)) groups.set(month, []);
      groups.get(month).push(item);
    }
    return <>
      <PortalTitle title={listTitle}>
        <button type="button" className="cp-icon-button" onClick={() => setShowOrderSearch(value => !value)} aria-label="Tìm đơn"><Search size={18} /></button>
        {!isRequestList && <button type="button" className="cp-secondary" onClick={() => setShowStatement(true)}><FileText size={15} /> Sao kê</button>}
      </PortalTitle>
      <PortalChips label="Loại danh sách" options={[[ 'request','Đơn đặt' ],[ 'order','Đơn hàng' ]]}
        value={orderListKind} onChange={openPortalOrderList} />
      {showOrderSearch && <label className="cp-search"><Search size={17} /><input data-hd-search-input="true" aria-label="Tìm theo mã hoặc sản phẩm"
        placeholder="Mã đơn, tên sản phẩm…" value={orderSearch} onChange={event => setOrderSearch(event.target.value)} /></label>}
      <div className="cp-order-tools">
        <select className="cp-order-period" aria-label={`Thời gian ${listTitle.toLowerCase()}`} value={orderPeriod} onChange={event => setOrderPeriod(event.target.value)}>
          <option value="all">Mọi lúc</option>
          {periodOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <PortalChips label="Trạng thái đơn" options={isRequestList ? [[ 'all','Tất cả' ],[ 'pending','Chờ công ty duyệt' ]]
          : [[ 'all','Tất cả' ],[ 'unpaid','Chưa thu' ]]}
          value={orderFilter} onChange={setOrderFilter} />
      </div>
      {!isRequestList && unpaidCustomerOrdersForPayment.length > 0 && debtRow()}
      {Array.from(groups).map(([month, items]) => <section key={month} className="cp-month-list">
        <div className="cp-between cp-subheading"><h2 className="cp-section-title">{month ? 'Tháng ' + month.slice(5) + '/' + month.slice(0, 4) : 'Chưa rõ ngày'}</h2>
          <small className="cp-form-note">{items.length} đơn{!isRequestList && ` · ${portalMoney(items.reduce((sum, item) => sum + getCustomerPortalOrderTotal(item), 0))}`}</small>
        </div>
        <div className="cp-card cp-rows">
          {items.map(item => {
            const tracking = customerOrderTrackingRows.find(row => item.type === 'request' ? row.sourceRequestId === item.id : row.invoiceIds.includes(item.id));
            const unpaid = item.type === 'order' && unpaidPaymentOrderIdSet.has(String(item.id));
            const lines = getCustomerPortalOrderLines(item);
            const awaitsPrice = isRequestList && lines.some(line => line.pricingPendingActual);
            return <PortalRow key={item.type + ':' + item.id} icon={unpaid ? Receipt : Check} tone={unpaid ? 'orange' : 'green'}
              title={getCustomerPortalDisplayOrderCode(item)} note={[getCustomerPortalTrackingDateKey(item) && formatDateLabel(getCustomerPortalTrackingDateKey(item)),
                lines.map(line => line.productName).join(', ')].filter(Boolean).join(' · ')}
              value={<><strong>{awaitsPrice ? 'Chờ xác nhận giá' : portalMoney(getCustomerPortalOrderTotal(item))}</strong><small>{tracking?.statusLabel || (unpaid ? 'Chưa thu' : statusLabel(item.status || item.reviewStatus))}</small></>}
              onClick={() => openCustomerOrderDetail(item)} />;
          })}
        </div>
      </section>)}
      {!rows.length && <p className="cp-empty">Chưa có {listTitle.toLowerCase()} phù hợp.</p>}
    </>;
  };

  const renderCustomerOrderDetailSheet = () => {
    if (!selectedCustomerOrderSelection || !financialReady) return null;
    if (!selectedCustomerOrderItem) {
      return (
        <div className="fixed inset-0 z-[80] bg-slate-50" role="dialog" aria-modal="true" aria-label="Chi tiết đơn hàng">
          <div className="flex h-[100dvh] min-h-0 flex-col" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
            <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-3 shadow-sm">
              <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
                <p className="font-extrabold text-slate-900">Chi tiết đơn hàng</p>
                <button type="button" onClick={closeCustomerOrderDetail} className="rounded-2xl bg-slate-100 px-4 py-2 text-sm font-extrabold text-slate-700">
                  Quay lại
                </button>
              </div>
            </header>
            <main className="flex min-h-0 flex-1 items-center justify-center px-4 text-center">
              <div className="max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <p className="font-extrabold text-slate-900">Đơn hàng không còn khả dụng</p>
                <p className="mt-2 text-sm font-medium text-slate-500">Dữ liệu đơn vừa được cập nhật hoặc không còn trong danh sách của bạn.</p>
              </div>
            </main>
          </div>
        </div>
      );
    }

    const item = selectedCustomerOrderItem;
    const lines = getCustomerPortalOrderLines(item);
    const total = getCustomerPortalOrderTotal(item);
    const awaitsPrice = item.type === 'request' && lines.some(line => line.pricingPendingActual);
    const backLabel = item.type === 'request' ? 'Quay lại đơn đặt' : 'Quay lại đơn hàng';
    const orderCode = getCustomerPortalDisplayOrderCode(item);
    const customerName = item.customerName || item.customerNameSnapshot || customerProfile?.name || 'Khách hàng';
    const customerPhone = item.customerPhone || item.phone || customerProfile?.phone || '';
    const tracking = customerOrderTrackingRows.find(row => item.type === 'request' ? row.sourceRequestId === item.id : row.invoiceIds.includes(item.id));
    const orderStatus = tracking?.statusLabel || statusLabel(item.status || item.reviewStatus);
    const canChange = item.type === 'request' && isCustomerOrderAwaitingCompany(item) && !tracking?.stageIndex && !tracking?.stopped;
    const received = tracking?.confirmed || getReceiptConfirmation(item) || item.customerConfirmedReceived;
    const statusHistory = [item.statusHistory, item.orderStatusHistory, item.statusTimeline, item.timeline]
      .find(value => Array.isArray(value)) || [];

    return (
      <div className="fixed inset-0 z-[80] cp-detail-view cp-legacy" role="dialog" aria-modal="true" aria-label={`Chi tiết ${orderCode}`}>
        <div className="flex h-[100dvh] min-h-0 flex-col" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-3 shadow-sm">
            <div className="mx-auto flex max-w-5xl items-center gap-3">
              <button
                type="button"
                onClick={closeCustomerOrderDetail}
                className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-2xl bg-slate-100 px-3 text-sm font-extrabold text-slate-700 transition hover:bg-slate-200"
                aria-label={backLabel}
              >
                <ChevronLeft size={20} />
                <span className="hidden sm:inline">{backLabel}</span>
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-black uppercase tracking-[0.18em] text-emerald-700">{item.type === 'request' ? 'Chi tiết đơn đặt' : 'Chi tiết hóa đơn'}</p>
                <h3 className="mt-0.5 truncate text-lg font-black text-slate-950 sm:text-xl">{orderCode}</h3>
                <p className="mt-0.5 truncate text-xs font-semibold text-slate-500">{getOrderPlacedAtLabel(item)}</p>
              </div>
              <span className="hidden shrink-0 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-700 sm:inline-flex">{orderStatus}</span>
              <button
                type="button"
                onClick={closeCustomerOrderDetail}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 transition hover:bg-slate-200"
                aria-label="Đóng chi tiết đơn hàng"
              >
                <X size={20} />
              </button>
            </div>
          </header>
          <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-slate-50 px-4 py-4 pb-6">
                        <div className="cp-detail-content">
              {tracking && !tracking.stopped && <PortalTracking key={tracking.id} row={tracking}
                onSupport={() => { closeCustomerOrderDetail(); openCustomerSalesConversation(); }}
                onConfirm={() => setConfirmReceiptRow(tracking)} onDriver={tracking.driverPhone && 'tel:' + tracking.driverPhone} />}
              <div className="cp-card cp-rows">
                {received && <PortalRow icon={FileText} title="Phiếu giao nhận" onClick={() => setShowDeliveryReceipt(true)} />}
                {canChange && onEditOrderRequest && <PortalRow icon={ShoppingCart} title="Sửa đơn đặt" onClick={() => { closeCustomerOrderDetail(); startEditCustomerRequest(item); }} />}
                {canChange && onCancelOrderRequest && <PortalRow icon={X} tone="red" title="Hủy đơn đặt" onClick={() => cancelCustomerRequest(item)} />}
                <PortalRow icon={MessageCircle} title="Góp ý · phản ánh" onClick={() => { setSubmitMessage(''); setShowFeedback(true); }} />
              </div>
              <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">Khách hàng</p>
                    <p className="mt-1 truncate text-lg font-extrabold text-slate-950">{customerName}</p>
                    {customerPhone && <p className="mt-1 text-sm font-semibold text-slate-500">{customerPhone}</p>}
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-700 sm:hidden">{orderStatus}</span>

                </div>
              </section>

              <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-emerald-700">Sản phẩm</p>
                    <h4 className="mt-1 text-lg font-extrabold text-slate-950">Chi tiết đơn hàng</h4>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-extrabold text-slate-600">{lines.length} dòng</span>
                </div>
                <div className="space-y-3">
                  {lines.map((line, index) => (
                    <article key={line.id || index} className="rounded-3xl border border-emerald-100 bg-emerald-50/35 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="break-words font-extrabold leading-snug text-slate-950">{line.productName}</p>
                          {line.branchName && <p className="mt-1 text-xs font-bold text-sky-700">Chi nhánh: {line.branchName}</p>}
                          {line.size && <p className="mt-1 text-xs font-semibold text-slate-500">Size/thuộc tính: {line.size}</p>}
                          {formatCustomerConversionLabel(line) && <p className="mt-1 text-xs font-semibold text-emerald-700">{formatCustomerConversionLabel(line)}</p>}
                        </div>
                        <p className="shrink-0 text-right text-sm font-black text-slate-950">{line.pricingPendingActual ? 'Chờ xác nhận giá' : portalMoney(line.lineTotal)}</p>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                        <div className="rounded-2xl bg-white/90 p-3">
                          <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Số lượng thực tế</p>
                          <p className="mt-1 break-words text-sm font-extrabold text-emerald-700">{formatCustomerQuantityLabel(line)}</p>
                        </div>
                        <div className="rounded-2xl bg-white/90 p-3">
                          <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Đơn giá</p>
                          <p className="mt-1 break-words text-sm font-extrabold text-slate-800">{formatCustomerUnitPriceLabel(line)}</p>
                        </div>
                        <div className="col-span-2 rounded-2xl bg-white/90 p-3 sm:col-span-1">
                          <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Thành tiền</p>
                          <p className="mt-1 text-sm font-black text-slate-950">{line.pricingPendingActual ? 'Chờ xác nhận giá' : portalMoney(line.lineTotal)}</p>
                        </div>
                      </div>
                    </article>
                  ))}
                  {lines.length === 0 && <p className="rounded-2xl bg-slate-50 p-4 text-center text-sm font-semibold text-slate-500">Đơn này chưa có dòng sản phẩm.</p>}
                </div>
              </section>

              {statusHistory.length > 0 && (
                <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                  <p className="text-[11px] font-black uppercase tracking-[0.16em] text-emerald-700">Lịch sử trạng thái</p>
                  <div className="mt-3 space-y-2">
                    {statusHistory.slice(-10).reverse().map((historyItem, index) => (
                      <div key={`${historyItem?.id || historyItem?.at || historyItem?.createdAt || index}`} className="flex items-start justify-between gap-3 rounded-2xl bg-slate-50 px-3 py-3">
                        <p className="text-sm font-bold text-slate-800">{statusLabel(historyItem?.status || historyItem?.label || historyItem?.state)}</p>
                        <p className="shrink-0 text-xs font-semibold text-slate-500">{getOrderPlacedAtLabel(historyItem)}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="flex items-center justify-between gap-4 rounded-3xl bg-slate-950 px-5 py-4 text-white shadow-lg">
                <div>
                  <p className="text-sm font-bold text-white/70">Tổng tiền</p>
                  <p className="mt-1 text-xs font-semibold text-white/60">{item.type === 'request' ? 'Theo đơn đặt hàng' : 'Theo hóa đơn đã lưu'}</p>
                </div>
                <p className="shrink-0 text-right text-xl font-black sm:text-2xl">{awaitsPrice ? 'Chờ xác nhận giá' : portalMoney(total)}</p>
              </section>
            </div>
          </main>
        </div>
      </div>
    );
  };

  const renderDebt = () => (
    <div className="space-y-4">
      <h2 className="text-xl font-extrabold">Công nợ của tôi</h2>
      <div className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm">
        <div className="grid grid-cols-2 gap-3">
          <CustomerStatCard label="Hạn mức" value={debtLimit > 0 ? formatCurrency(debtLimit) : 'Không cho nợ'} icon={Target} tone="blue" />
          <CustomerStatCard label="Đang nợ" value={formatCurrency(ledger.currentDebt || 0)} icon={Wallet} tone={(ledger.currentDebt || 0) > 0 ? 'red' : 'emerald'} />
          <CustomerStatCard label="Còn được nợ" value={financialValue('remainingDebtLimit',debtLimit > 0 ? formatCurrency(remainingDebtLimit) : '0 đ')} icon={CreditCard} tone="emerald" />
          <CustomerStatCard label="Tiền dư" value={formatCurrency(ledger.creditBalance || 0)} icon={Banknote} tone="purple" />
        </div>
        <div className="mt-3 rounded-3xl border border-amber-100 bg-gradient-to-br from-amber-50 to-white p-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-700">Tích điểm</p>
              <p className="mt-1 text-sm font-semibold text-gray-500">Dùng điểm để trừ trực tiếp vào công nợ hiện tại.</p>
            </div>
            <Star size={22} className="shrink-0 text-amber-500" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-white p-3 text-center shadow-sm">
              <p className="text-[11px] font-bold uppercase text-gray-400">Điểm khả dụng</p>
              <p className="mt-1 text-lg font-black text-gray-900">{formatNumber(availableCustomerPoints)}</p>
            </div>
            <div className="rounded-2xl bg-white p-3 text-center shadow-sm">
              <p className="text-[11px] font-bold uppercase text-gray-400">Quy đổi</p>
              <p className="mt-1 text-lg font-black text-emerald-600">{formatCurrency(redeemablePointMoney)} đ</p>
            </div>
          </div>
          {debtPaymentAmount > 0 && availableCustomerPoints > 0 ? (
            <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={redeemPointsInput}
                onChange={event => setRedeemPointsInput(event.target.value)}
                placeholder="Nhập số điểm"
                className="min-w-0 rounded-2xl border border-amber-100 bg-white px-3 py-3 text-sm font-bold text-gray-900 outline-none focus:border-amber-300"
              />
              <button
                type="button"
                onClick={() => setRedeemPointsInput(String(maxRedeemPointsForDebt))}
                className="rounded-2xl bg-amber-100 px-3 py-3 text-xs font-extrabold text-amber-800"
              >
                Dùng tối đa
              </button>
              <button
                type="button"
                disabled={isRedeemingPoints || redeemPointsMoney <= 0}
                onClick={handleRedeemPointsForDebt}
                className="col-span-2 rounded-2xl bg-amber-500 px-4 py-3 text-sm font-extrabold text-white shadow-lg shadow-amber-100 disabled:bg-gray-300 disabled:shadow-none"
              >
                {isRedeemingPoints
                  ? 'Đang dùng điểm...'
                  : `Dùng điểm trừ ${formatCurrency(redeemPointsMoney)} đ`}
              </button>
            </div>
          ) : (
            <div className="mt-3 rounded-2xl bg-white/70 p-3 text-center text-xs font-semibold text-gray-500">
              {debtPaymentAmount <= 0 ? 'Bạn chưa có công nợ cần trừ điểm.' : 'Bạn chưa có điểm khả dụng để sử dụng.'}
            </div>
          )}
          {redeemPointsMessage && (
            <p className={`mt-3 rounded-2xl px-3 py-2 text-xs font-bold ${redeemPointsMessage.includes('Đã dùng') ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
              {redeemPointsMessage}
            </p>
          )}
        </div>
        {unpaidCustomerOrdersForPayment.length > 0 && (
          <div className="mt-3 rounded-3xl border border-emerald-100 bg-white p-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-black uppercase tracking-[0.16em] text-emerald-700">Chọn đơn thanh toán</p>
                <p className="mt-1 text-xs font-semibold text-gray-500">
                  {selectedPaymentOrders.length > 0
                    ? `Đã chọn ${selectedPaymentOrders.length} đơn • ${formatCurrency(customerPaymentAmount)} đ`
                    : 'Không chọn đơn nào thì app thanh toán toàn bộ công nợ.'}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPaymentOrderIds(unpaidCustomerOrdersForPayment.map(order => `${order.id || order.orderId || order.code || order.orderCode || ''}`).filter(Boolean))}
                  className="rounded-full bg-emerald-50 px-3 py-2 text-[11px] font-extrabold text-emerald-700"
                >
                  Chọn tất cả
                </button>
                {selectedPaymentOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedPaymentOrderIds([])}
                    className="rounded-full bg-gray-50 px-3 py-2 text-[11px] font-extrabold text-gray-500"
                  >
                    Bỏ chọn
                  </button>
                )}
              </div>
            </div>
            <div className="mt-3 space-y-2">
              {unpaidCustomerOrdersForPayment.slice(0, 30).map((order, index) => {
                const orderId = `${order.id || order.orderId || order.code || order.orderCode || `payment_order_${index}`}`;
                const isSelected = selectedPaymentOrderIds.includes(orderId);
                const orderCode = formatOrderCode(order.orderCode || order.code || order.id || order.orderId || orderId);
                const outstanding = Math.max(0, Math.round(parseLooseMoneyValue(order.outstandingAmount)));
                return (
                  <button
                    key={orderId}
                    type="button"
                    onClick={() => setSelectedPaymentOrderIds(prev => (
                      prev.includes(orderId)
                        ? prev.filter(id => id !== orderId)
                        : [...prev, orderId]
                    ))}
                    className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left transition ${
                      isSelected
                        ? 'border-emerald-300 bg-emerald-50 shadow-sm'
                        : 'border-gray-100 bg-gray-50/80'
                    }`}
                  >
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-black ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-500 text-white'
                        : 'border-gray-200 bg-white text-white'
                    }`}>
                      {isSelected ? '✓' : ''}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-extrabold text-gray-900">{orderCode}</span>
                      <span className="mt-0.5 block truncate text-[11px] font-semibold text-gray-500">
                        {formatDateTimeLabel(order.date || order.createdAt || order.updatedAt)}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-black text-gray-900">{formatCurrency(outstanding)} đ</span>
                      <span className="text-[10px] font-semibold text-gray-400">còn nợ</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <CustomerDebtPaymentButton />
        {debtPaymentActionMessage && !isPaymentSheetOpen && (
          <p className="mt-3 rounded-2xl bg-red-50 px-3 py-2 text-xs font-bold text-red-600">{debtPaymentActionMessage}</p>
        )}
      </div>
      <div className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm">
        <h3 className="font-extrabold mb-3">Lịch sử công nợ</h3>
        {(ledger.entries || []).slice(0, 40).map((entry, index) => (
          <div key={index} className="py-3 border-b border-gray-50 last:border-0">
            <div className="flex justify-between gap-2"><p className="font-bold text-sm">{entry.label || entry.type || 'Phát sinh'}</p><p className={`font-black ${(entry.amount || 0) < 0 ? 'text-emerald-600' : 'text-gray-900'}`}>{formatCurrency(Math.abs(entry.amount || 0))}</p></div>
            <p className="text-xs text-gray-400 mt-1">{formatDateLabel(entry.date || entry.createdAt)} • Số dư: {formatCurrency(entry.balance || 0)}</p>
          </div>
        ))}
        {(!ledger.entries || ledger.entries.length === 0) && <p className="text-sm text-gray-400">Chưa có lịch sử công nợ.</p>}
      </div>
    </div>
  );

  const renderPayments = () => (
    <div className="space-y-3">
      <h2 className="text-xl font-extrabold">Lịch sử thanh toán</h2>
      {customerPayments.map(payment => (
        <div key={payment.id} className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm">
          <div className="flex justify-between gap-3">
            <div><p className="font-extrabold">{formatCurrency(payment.amount || 0)}</p><p className="text-xs text-gray-400 mt-1">{formatDateLabel(getPaymentDateKey(payment) || payment.date || payment.createdAt)} • {payment.method || payment.type || 'Thanh toán'}</p><p className="text-xs text-gray-500 mt-1">Người thu: {payment.collectorName || payment.employeeName || payment.createdByName || 'Công ty'}</p></div>
            <button className="px-3 py-2 rounded-2xl bg-gray-50 text-gray-500 text-xs font-bold">PDF</button>
          </div>
        </div>
      ))}
      {customerPayments.length === 0 && <CustomerEmptyState text="Chưa có thanh toán nào." />}
    </div>
  );

  const renderBank = () => {
    const transferProfile = getInvoiceTransferProfile(currentCompany || {});
    const companyBankIdText = getCustomerBankDisplayText(transferProfile.bankId);
    const companyBankNameText = getCustomerBankDisplayText(transferProfile.bankName, companyBankIdText || 'Ngân hàng');
    const companyReceivingAccountNumber = transferProfile.sepayReceivingAccountNumber || transferProfile.accountNumber;
    const companyBankAccountText = getCustomerBankDisplayText(companyReceivingAccountNumber);
    const companyBankAccountNameText = getCustomerBankDisplayText(transferProfile.accountName, 'Công ty');
    const companyBankAccountLabel = transferProfile.sepayUseVirtualAccount
      ? `${companyBankNameText} • ${companyBankAccountText} (VA)`
      : `${companyBankNameText} • ${companyBankAccountText}`;
    const safeBankLinkCode = getCustomerBankDisplayText(bankLinkForm.bankCode, 'BIDV');
    const safeBankLinkAccountNumber = getCustomerBankDisplayText(bankLinkForm.accountNumber);
    const safeBankLinkAccountName = getCustomerBankDisplayText(bankLinkForm.accountName);
    const hasCompanyBank = Boolean(companyBankAccountText && companyBankIdText);
    const normalizedBankLinkMessage = `${bankLinkMessage || ''}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
    const bankLinkMessageTone = normalizedBankLinkMessage.includes('dang ')
      ? 'border-amber-100 bg-amber-50 text-amber-700'
      : (
          normalizedBankLinkMessage.includes('loi')
          || normalizedBankLinkMessage.includes('khong')
          || normalizedBankLinkMessage.includes('chua')
          || normalizedBankLinkMessage.includes('vui long')
        )
          ? 'border-red-100 bg-red-50 text-red-600'
          : 'border-emerald-100 bg-emerald-50 text-emerald-700';
    const statusTone = ['linked', 'active'].includes(customerBankStatus)
      ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
      : ['error', 'failed'].includes(customerBankStatus)
        ? 'border-red-100 bg-red-50 text-red-600'
        : ['verifying', 'pending'].includes(customerBankStatus)
          ? 'border-amber-100 bg-amber-50 text-amber-700'
          : 'border-gray-100 bg-gray-50 text-gray-500';

    return (
      <div className="space-y-4">
        <div className="rounded-3xl border border-emerald-100 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700">Ngân hàng & Thanh toán</p>
              <h2 className="mt-1 text-xl font-extrabold text-slate-900">Liên kết tài khoản</h2>
              <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
                Khách hàng chỉ cần nhập tài khoản. Hệ thống tự tạo QR, nhận giao dịch và đối soát công nợ khi server ghi nhận chuyển khoản.
              </p>
            </div>
            <span className={`shrink-0 rounded-full border px-3 py-1 text-xs font-black ${statusTone}`}>{customerBankStatusLabel}</span>
          </div>

          <form onSubmit={handleCustomerBankLinkSubmit} className="mt-4 space-y-3">
            <label className="block">
              <span className="mb-1 block text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">Ngân hàng</span>
              <select
                value={safeBankLinkCode}
                onChange={(event) => {
                  const selectedBank = BANK_ID_OPTIONS.find(option => option.value === event.target.value);
                  setBankLinkForm(prev => ({
                    ...prev,
                    bankCode: event.target.value,
                    bankName: selectedBank?.label || prev.bankName
                  }));
                }}
                className="w-full rounded-2xl border border-gray-200 bg-white px-3 py-3 text-sm font-bold text-slate-900 outline-none focus:border-emerald-400"
              >
                {BANK_ID_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">Số tài khoản</span>
                <input
                  value={safeBankLinkAccountNumber}
                  onChange={event => setBankLinkForm(prev => ({ ...prev, accountNumber: event.target.value }))}
                  inputMode="numeric"
                  placeholder="Nhập số tài khoản"
                  className="w-full rounded-2xl border border-gray-200 px-3 py-3 text-sm font-bold text-slate-900 outline-none focus:border-emerald-400"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">Tên chủ tài khoản</span>
                <input
                  value={safeBankLinkAccountName}
                  onChange={event => setBankLinkForm(prev => ({ ...prev, accountName: event.target.value }))}
                  placeholder="VD: NGUYEN VAN A"
                  className="w-full rounded-2xl border border-gray-200 px-3 py-3 text-sm font-bold text-slate-900 outline-none focus:border-emerald-400"
                />
              </label>
            </div>
            {bankLinkMessage && (
              <p className={`rounded-2xl border px-3 py-2 text-sm font-bold ${bankLinkMessageTone}`}>{bankLinkMessage}</p>
            )}
            <button
              type="submit"
              disabled={isLinkingBankAccount}
              className="w-full rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-black text-white shadow-sm transition active:scale-[0.98] disabled:bg-gray-300"
            >
              {isLinkingBankAccount ? 'Đang liên kết...' : 'Liên kết tài khoản'}
            </button>
          </form>
        </div>

        <div className="rounded-3xl border border-sky-100 bg-white p-4 shadow-sm">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-sky-700">Tài khoản công ty nhận tiền</p>
          {hasCompanyBank ? (
            <div className="mt-3 rounded-2xl bg-sky-50 p-3">
              <p className="text-lg font-black text-slate-900">{companyBankAccountNameText}</p>
              <p className="mt-1 text-sm font-bold text-slate-600">{companyBankAccountLabel}</p>
              <p className="mt-2 text-xs font-semibold leading-5 text-sky-700">
                Khi phát sinh hóa đơn hoặc công nợ, app tự tạo mã chuyển khoản duy nhất theo mã hóa đơn để đối soát và trừ nợ tự động.
              </p>
            </div>
          ) : (
            <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm font-bold text-amber-700">
              Công ty chưa cấu hình tài khoản nhận tiền. Vui lòng báo kế toán/chủ doanh nghiệp cập nhật trong Cài đặt.
            </p>
          )}
        </div>

        <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-sm font-extrabold text-slate-900">Cách hệ thống xử lý tự động</p>
          <div className="mt-3 space-y-2 text-xs font-semibold leading-5 text-slate-500">
            <p>1. Mã chuyển khoản luôn là mã duy nhất của hóa đơn, không dùng tên khách hàng.</p>
            <p>2. Chuyển thiếu sẽ ghi nhận thanh toán một phần, chuyển đủ sẽ đóng hóa đơn, chuyển dư sẽ tạo tiền dư cho khách.</p>
            <p>3. Giao dịch không khớp mã hóa đơn sẽ vào danh sách chờ kế toán xử lý, không tự trừ nợ.</p>
          </div>
        </div>
      </div>
    );
  };

  const renderPoints = () => (
    <div className="cp-stack cp-legacy">
      <PortalTitle title="Tích điểm" />
      <section className="cp-card cp-points">
        <div className="cp-between"><div><small>ĐIỂM KHẢ DỤNG</small>
          <h2>{formatNumber(availableCustomerPoints)} điểm</h2><p>Quy đổi {portalMoney(redeemablePointMoney)}</p></div>
          <span className="cp-feature-icon"><Star size={24} /></span></div>
        <div className="cp-points-totals">
          {[['Tổng tích', totalCustomerPoints], ['Đã dùng', usedCustomerPoints], ['Hết hạn', expiredCustomerPoints]].map(([title, amount]) =>
            <div key={title}><small>{title}</small><strong>{formatNumber(amount)}</strong></div>)}
        </div>
        <button type="button" className="cp-primary cp-wide" onClick={openPointWithdrawSheet} disabled={availableCustomerPoints <= 0}>Dùng điểm</button>
        <small>1 điểm = {portalMoney(loyaltyPointValue)}</small>
      </section>
      <section className="cp-card cp-rows">
        <PortalRow icon={Star} tone="orange" title="Hạng thành viên" onClick={() => goPortal('membership')} />
        <PortalRow icon={Gift} tone="orange" title="Quà đổi điểm" onClick={() => { openPointWithdrawSheet(); setPointWithdrawMode('gift'); }} />
        <PortalRow icon={Send} title="Giới thiệu bạn bè" onClick={() => goPortal('referral')} />
      </section>

      {enabledLoyaltyEligibilityConditions.length > 0 && (
        <section className="rounded-3xl border border-emerald-100 bg-emerald-50/40 p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-base font-black text-white">+</span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-emerald-950">Điều kiện nhận điểm</h3>
              <p className="mt-1 text-xs leading-5 text-emerald-800">Đơn hàng sẽ được cộng điểm khi đáp ứng toàn bộ điều kiện công ty đang áp dụng.</p>
            </div>
          </div>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {enabledLoyaltyEligibilityConditions.map((condition) => (
              <li key={condition.id} className="flex items-center gap-2 rounded-xl bg-white/85 px-3 py-2 text-sm font-semibold text-emerald-950">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-xs text-white">✓</span>
                {condition.label}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-gray-900">Dùng điểm trừ công nợ</h3>
            <p className="mt-1 text-xs font-semibold text-gray-500">Nếu đang có nợ, bạn có thể dùng điểm khả dụng để giảm số tiền phải thanh toán.</p>
          </div>
          <Percent size={20} className="shrink-0 text-emerald-600" />
        </div>
        {debtPaymentAmount > 0 && availableCustomerPoints > 0 ? (
          <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
            <input
              type="number"
              min="0"
              inputMode="numeric"
              value={redeemPointsInput}
              onChange={event => setRedeemPointsInput(event.target.value)}
              placeholder="Nhập số điểm"
              className="min-w-0 rounded-2xl border border-amber-100 bg-white px-3 py-3 text-sm font-bold text-gray-900 outline-none focus:border-amber-300"
            />
            <button
              type="button"
              onClick={() => setRedeemPointsInput(String(maxRedeemPointsForDebt))}
              className="rounded-2xl bg-amber-100 px-3 py-3 text-xs font-extrabold text-amber-800"
            >
              Tối đa
            </button>
            <button
              type="button"
              disabled={isRedeemingPoints || redeemPointsMoney <= 0}
              onClick={handleRedeemPointsForDebt}
              className="col-span-2 rounded-2xl bg-amber-500 px-4 py-3 text-sm font-extrabold text-white shadow-lg shadow-amber-100 disabled:bg-gray-300 disabled:shadow-none"
            >
              {isRedeemingPoints
                ? 'Đang dùng điểm...'
                : `Dùng điểm trừ ${formatCurrency(redeemPointsMoney)} đ`}
            </button>
          </div>
        ) : (
          <div className="mt-3 rounded-2xl bg-gray-50 p-3 text-center text-xs font-semibold text-gray-500">
            {debtPaymentAmount <= 0 ? 'Bạn chưa có công nợ cần trừ điểm.' : 'Bạn chưa có điểm khả dụng để sử dụng.'}
          </div>
        )}
        {redeemPointsMessage && (
          <p className={`mt-3 rounded-2xl px-3 py-2 text-xs font-bold ${redeemPointsMessage.includes('Đã dùng') ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
            {redeemPointsMessage}
          </p>
        )}
      </div>

      <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h3 className="font-extrabold text-gray-900">Lịch sử điểm</h3>
          <Gift size={18} className="text-amber-500" />
        </div>
        {loyaltyHistory.length > 0 ? loyaltyHistory.map((entry, index) => {
          const pointValue = Math.round(parseLooseMoneyValue(
            entry.points
            ?? entry.pointDelta
            ?? entry.delta
            ?? entry.point
            ?? entry.amount
            ?? 0
          ));
          const positive = pointValue >= 0;
          return (
            <div key={entry.id || index} className="flex items-start justify-between gap-3 border-b border-gray-50 py-3 last:border-0">
              <div className="min-w-0">
                <p className="font-bold text-sm text-gray-900">{entry.label || entry.reason || entry.type || 'Biến động điểm'}</p>
                <p className="mt-1 text-xs font-semibold text-gray-400">{formatDateLabel(entry.date || entry.createdAt || entry.updatedAt)}</p>
              </div>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-black ${positive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
                {positive ? '+' : ''}{formatNumber(pointValue)}
              </span>
            </div>
          );
        }) : (
          <CustomerEmptyState text="Chưa có lịch sử tích điểm. Điểm sẽ tự hiển thị sau khi công ty xác nhận đơn hàng hoặc thanh toán." />
        )}
      </div>
    </div>
  );

  const renderMore = () => (
    <div className="space-y-4">
      <h2 className="text-xl font-extrabold">Thông tin khách hàng</h2>
      <div className="grid grid-cols-2 gap-3">
        <CustomerStatCard label="Điểm khả dụng" value={formatNumber(availableCustomerPoints)} icon={Star} tone="amber" />
        <CustomerStatCard label="Giá trị điểm" value={formatCurrency(redeemablePointMoney)} icon={Percent} tone="emerald" />
      </div>
      <div className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Nhân viên phụ trách</p>
        <div className="mt-3 flex items-center gap-3">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-black">
            {getEmployeeAvatarUrl(responsibleEmployee) ? (
              <img src={getEmployeeAvatarUrl(responsibleEmployee)} alt="" className="h-full w-full object-cover" />
            ) : (
              <span>{getInitials(responsibleEmployeeName)}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-extrabold text-gray-900">{responsibleEmployeeName}</p>
            <p className="mt-0.5 text-xs font-semibold text-gray-500">
              {responsibleEmployee ? getEmployeePositionLabel(responsibleEmployee.position) : 'Người chăm sóc khách hàng'}
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-2">
            {responsibleEmployeePhone && (
              <a
                href={`tel:${responsibleEmployeePhone}`}
                className="rounded-2xl bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-700"
              >
                {responsibleEmployeePhone}
              </a>
            )}
            <button
              type="button"
              onClick={openCustomerSalesConversation}
              className="rounded-2xl bg-sky-50 px-3 py-2 text-xs font-extrabold text-sky-700 disabled:opacity-50"
            >
              Nhắn tin
            </button>
          </div>
        </div>
      </div>
      <div className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm">
        <h3 className="font-extrabold mb-3">Đổi quà</h3>
        {safeRewardCatalog.length > 0 ? safeRewardCatalog.slice(0, 5).map(item => (
          <div key={item.id} className="flex justify-between py-2 border-b border-gray-50 last:border-0"><span className="font-semibold text-sm">{item.name || item.title}</span><span className="text-xs font-bold text-emerald-600">{formatNumber(item.points || item.requiredPoints || 0)} điểm</span></div>
        )) : <p className="text-sm text-gray-400">Chưa có quà đổi điểm.</p>}
      </div>
      <div id="customer-profile-editor" className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm scroll-mt-24">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setIsCustomerProfileEditorOpen(prev => !prev)}
            className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-2xl text-left active:scale-[0.99]"
          >
            <h3 className="font-extrabold">Hồ sơ cá nhân</h3>
            {isCustomerProfileEditorOpen ? <ChevronUp size={18} className="shrink-0 text-emerald-600" /> : <ChevronDown size={18} className="shrink-0 text-emerald-600" />}
          </button>
        </div>
        {isCustomerProfileEditorOpen && profileDraft && (
          <div className="mt-3 space-y-3">
            <div className="rounded-3xl border border-emerald-100 bg-emerald-50/60 p-3 flex items-center gap-3">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-3xl border border-white bg-white shadow-sm flex items-center justify-center text-lg font-black text-emerald-600">
                {profileDraft.avatarUrl ? (
                  <img src={profileDraft.avatarUrl} alt="Ảnh đại diện khách hàng" className="h-full w-full object-cover" />
                ) : (
                  <span>{getInitials(profileDraft.name || customerProfile.name || 'KH')}</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-black text-gray-900">Ảnh đại diện</p>
                <p className="mt-1 text-xs leading-5 text-gray-500">Bấm chọn ảnh để cập nhật logo/cá nhân của tài khoản khách hàng.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => customerAvatarInputRef.current?.click()}
                    className="rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm"
                  >
                    Tải ảnh
                  </button>
                  <button
                    type="button"
                    disabled={!profileDraft.avatarUrl}
                    onClick={() => setProfileDraft(prev => ({ ...prev, avatarUrl: '' }))}
                    className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-bold text-gray-600 disabled:opacity-40"
                  >
                    Xóa ảnh
                  </button>
                </div>
                <input ref={customerAvatarInputRef} type="file" accept="image/*" onChange={handleCustomerAvatarSelect} className="hidden" />
              </div>
            </div>
            <input value={profileDraft.avatarUrl} onChange={e => setProfileDraft(prev => ({ ...prev, avatarUrl: e.target.value }))} placeholder="Link ảnh đại diện nếu có" className="w-full rounded-2xl border border-gray-200 p-3 text-sm outline-none" />
            <input value={profileDraft.name} onChange={e => setProfileDraft(prev => ({ ...prev, name: e.target.value }))} placeholder="Họ tên" className="w-full rounded-2xl border border-gray-200 p-3 text-sm outline-none" />
            <input type="tel" value={profileDraft.phone} onChange={e => setProfileDraft(prev => ({ ...prev, phone: e.target.value }))} placeholder="Số điện thoại" className="w-full rounded-2xl border border-gray-200 p-3 text-sm outline-none" />
            <input value={profileDraft.address} onChange={e => setProfileDraft(prev => ({ ...prev, address: e.target.value }))} placeholder="Địa chỉ" className="w-full rounded-2xl border border-gray-200 p-3 text-sm outline-none" />
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <input
                value={profileDraft.locationInput || ''}
                onChange={e => {
                  const nextValue = e.target.value;
                  setProfileDraft(prev => ({
                    ...prev,
                    locationInput: nextValue,
                    location: parseCustomerLocationInput(nextValue)
                  }));
                }}
                placeholder="Vị trí giao hàng / link Maps / tọa độ"
                className="w-full rounded-2xl border border-gray-200 p-3 text-sm outline-none"
              />
              <button
                type="button"
                onClick={handleUseCurrentGpsForProfile}
                disabled={isGettingProfileGps}
                className="rounded-2xl bg-emerald-500 px-4 text-sm font-extrabold text-white shadow-sm disabled:bg-gray-300"
              >
                {isGettingProfileGps ? 'Đang lấy' : 'GPS'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={profileDraft.birthday} onChange={e => setProfileDraft(prev => ({ ...prev, birthday: e.target.value }))} className="rounded-2xl border border-gray-200 p-3 text-sm outline-none" />
              <input value={profileDraft.email} onChange={e => setProfileDraft(prev => ({ ...prev, email: e.target.value }))} placeholder="Email" className="rounded-2xl border border-gray-200 p-3 text-sm outline-none" />
            </div>
            <input value={profileDraft.zaloGroupLink} onChange={e => setProfileDraft(prev => ({ ...prev, zaloGroupLink: e.target.value }))} placeholder="Link Zalo" className="w-full rounded-2xl border border-gray-200 p-3 text-sm outline-none" />
            <div className="rounded-2xl bg-gray-50 p-3 text-xs text-gray-500">Mã khách hàng, nhóm khách, giá bán, công nợ và điểm thưởng do công ty quản lý.</div>
            <button onClick={saveProfile} disabled={isSavingProfile} className="w-full bg-emerald-500 text-white font-extrabold py-3 rounded-2xl disabled:bg-gray-300">{isSavingProfile ? 'Đang lưu...' : 'Lưu hồ sơ'}</button>
          </div>
        )}
      </div>
    </div>
  );

  const renderHome = () => {
    const hour = new Date().getHours();
    const tracking = financialReady ? customerOrderTrackingRows.find(row => !row.stopped) : null;
    const promotion = activePromotions[0];
    return <>
      <header className="cp-greeting">
        <span className="cp-avatar">{customerProfile.avatarUrl
          ? <img src={customerProfile.avatarUrl} alt="" /> : getInitials(customerName)}</span>
        <div className="cp-greeting-text"><small>{hour < 12 ? 'Chào buổi sáng' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'}</small><strong>{customerName}</strong></div>
        <button type="button" className="cp-icon-button" aria-label="Tìm sản phẩm" onClick={() => goPortal('order')}><Search size={19} /></button>
        <button type="button" className="cp-icon-button" aria-label="Thông báo" onClick={() => goPortal('notifications')}><Bell size={19} />
          {customerMessageBadgeCount > 0 && <small>{customerMessageBadgeCount}</small>}
        </button>
      </header>
      {tracking ? <PortalTracking key={tracking.id} row={tracking} onDetail={() => openTrackingOrder(tracking)}
        onSupport={openCustomerSalesConversation} onConfirm={() => setConfirmReceiptRow(tracking)}
        onDriver={tracking.driverPhone && 'tel:' + tracking.driverPhone} /> : <section className="cp-card cp-tracking" aria-busy={!financialReady}>
        <small>Theo dõi đơn</small><h2>{financialReady ? 'Chưa có đơn đang giao' : 'Đang cập nhật đơn hàng…'}</h2>
      </section>}
      {financialReady && debtPaymentAmount > 0 && debtRow()}
      {!financialReady && <p role="status" className="cp-form-note">Đang đối chiếu công nợ và thanh toán…</p>}
      {promotion && <div className="cp-promotion"><PortalRow icon={Gift} tone="orange"
        title={promotion.title || promotion.name || 'Khuyến mãi'} onClick={() => { goPortal('order'); setProductFilter('promo'); }} /></div>}
      <div className="cp-between"><h2 className="cp-section-title">Giá hôm nay</h2><small className="cp-form-note">{formatDateLabel(today)}</small></div>
      {availableProducts.length ? <div className="cp-card cp-rows cp-lines">
        {availableProducts.slice(0, 4).map(product => renderPortalProduct(product, true))}
      </div> : <p className="cp-empty">Chưa có sản phẩm được công ty cài đặt cho tài khoản này.</p>}
      <button type="button" className="cp-text" onClick={() => goPortal('order')}>Xem tất cả hàng ›</button>
    </>;
  };

  const renderDeliveryReceipt = () => {
    const item = selectedCustomerOrderItem;
    if (!showDeliveryReceipt || !item || !financialReady) return null;
    const tracking = customerOrderTrackingRows.find(row => item.type === 'request' ? row.sourceRequestId === item.id : row.invoiceIds.includes(item.id));
    const source = (tracking && customerRequests.find(request => request.id === tracking.sourceRequestId)) || item;
    const confirmedAt = tracking?.confirmedAt || (getReceiptConfirmation(item) ? formatDateTimeLabel(getReceiptConfirmation(item)) : '');
    const signature = source.customerReceiptSignature;
    return <PortalSheet title="Phiếu giao nhận" onClose={() => setShowDeliveryReceipt(false)}>
      <section className="cp-print-document cp-stack">
        <h2>Phiếu giao nhận · {getCustomerPortalDisplayOrderCode(item)}</h2>
        <PortalRow title={getCompanyDisplayName(currentCompany)} note={getOrderPlacedAtLabel(item)} />
        <PortalRow title="Người nhận" value={source.customerReceiptSignerName || customerName} note={item.deliveryAddress || customerProfile.address} />
        <table className="cp-receipt-table">
          <thead><tr>{['Mặt hàng', 'Số lượng', 'Đơn giá', 'Thành tiền'].map(title => <th key={title}>{title}</th>)}</tr></thead>
          <tbody>{getCustomerPortalOrderLines(item).map((line, index) => <tr key={line.id || index}>
            <td>{line.productName}</td><td>{formatCustomerQuantityLabel(line)}</td><td>{formatCustomerUnitPriceLabel(line)}</td>
            <td>{portalMoney(line.lineTotal)}</td>
          </tr>)}</tbody>
        </table>
        <div className="cp-summary"><div><span>Tổng tiền</span><strong>{portalMoney(getCustomerPortalOrderTotal(item))}</strong></div>
          <div><span>Đã xác nhận nhận hàng</span><strong>{confirmedAt}</strong></div></div>
        {typeof signature === 'string' && /^data:image\/png;base64,[a-z0-9+/=]+$/i.test(signature) &&
          <img className="cp-receipt-signature" src={signature} alt="Chữ ký người nhận" />}
        <button type="button" className="cp-primary cp-no-print" onClick={() => window.print()}>In / Lưu PDF</button>
      </section>
    </PortalSheet>;
  };

  const renderStatement = () => {
    if (!showStatement || !financialReady) return null;
    const orders = periodOrders(statementPeriod);
    const total = orders.reduce((sum, item) => sum + orderBalance(item, 'amount'), 0);
    const paid = orders.reduce((sum, item) => sum + orderBalance(item, 'appliedAmount'), 0);
    const debt = orders.reduce((sum, item) => sum + orderBalance(item, 'outstandingAmount'), 0);
    const summary = [['Số đơn', orders.length], ['Tổng tiền hàng', portalMoney(total)], ['Đã thu', portalMoney(paid)], ['Còn nợ', portalMoney(debt)]];
    const exportStatement = async () => {
      try {
        const { buildCustomerReconciliationWorkbook, downloadCustomerReconciliationWorkbook } = await import('../../utils/customerReconciliationExport.js');
        if (!hasFreshFinancialAccess()) return;
        const rows = orders.map(item => ({
          dateLabel: formatDateLabel(getCustomerPortalTrackingDateKey(item)), direction: 'customer_purchase',
          reference: getCustomerPortalDisplayOrderCode({ ...item, type: 'order' }), amount: orderBalance(item, 'amount'),
          detail: getCustomerPortalOrderLines(item).map(line => line.productName).join(', '),
          amountLabel: `Đã thu ${portalMoney(orderBalance(item, 'appliedAmount'))} · Còn nợ ${portalMoney(orderBalance(item, 'outstandingAmount'))}`,
        }));
        const bytes = buildCustomerReconciliationWorkbook({ companyName: getCompanyDisplayName(currentCompany),
          customerName, filter: 'customer_purchase', rows,
          balances: [{ label: 'Đã thu theo đơn đã lọc', amount: paid }, { label: 'Còn nợ theo đơn đã lọc', amount: debt }] });
        downloadCustomerReconciliationWorkbook({ bytes, fileName: 'sao-ke-don-hang-' + today + '.xlsx' });
      } catch (error) {
        setSubmitMessage(getFriendlyFirebaseErrorMessage(error, 'Chưa tải được sao kê Excel.'));
      }
    };
    return <PortalSheet title="Sao kê đơn hàng" onClose={() => setShowStatement(false)}>
      <PortalChips label="Kỳ sao kê" options={periodOptions} value={statementPeriod} onChange={setStatementPeriod} />
      <div className="cp-summary" data-cp-statement>
        {summary.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </div>
      <div className="cp-actions">
        <button type="button" className="cp-secondary" onClick={() => { setShowStatement(false); goPortal('statement-print'); }}>Tải PDF</button>
        <button type="button" className="cp-primary" onClick={exportStatement}>Tải Excel</button>
      </div>
    </PortalSheet>;
  };

  const renderStatementPrint = () => <section className="cp-card cp-print-document">
    <h2>Sao kê đơn hàng · {customerName}</h2>
    <p>{periodOptions.find(([id]) => id === statementPeriod)?.[1]}</p>
    <table className="cp-receipt-table"><thead><tr>{['Đơn', 'Tổng tiền', 'Đã thu', 'Còn nợ'].map(value => <th key={value}>{value}</th>)}</tr></thead>
      <tbody>{periodOrders(statementPeriod).map(item => <tr key={item.id}><td>{getCustomerPortalDisplayOrderCode({ ...item, type: 'order' })}</td>
        {['amount','appliedAmount','outstandingAmount'].map(key => <td key={key}>{portalMoney(orderBalance(item, key))}</td>)}</tr>)}</tbody></table>
    <button type="button" className="cp-primary cp-no-print" onClick={() => window.print()}>In / Lưu PDF</button>
  </section>;

  const renderAccount = () => <>
    <PortalTitle title="Tài khoản" />
    <section className="cp-card cp-greeting">
      <span className="cp-avatar">{customerProfile.avatarUrl ? <img src={customerProfile.avatarUrl} alt="" /> : getInitials(customerName)}</span>
      <div className="cp-greeting-text"><strong>{customerName}</strong><small>{customerProfile.phone || currentUser?.phone}</small></div>
      <button type="button" className="cp-text" onClick={openCustomerProfileEditor}>Sửa</button>
    </section>
    <section className="cp-card cp-rows"><PortalRow icon={Star} tone="orange" title="Điểm tích lũy"
      value={financialValue('points', formatNumber(availableCustomerPoints)) + ' điểm'} note={financialReady ? portalMoney(redeemablePointMoney) : undefined}
      onClick={() => goPortal('points')} /></section>
    <h2 className="cp-section-title cp-subheading">TIỆN ÍCH</h2>
    <section className="cp-card cp-rows">
      <PortalRow icon={Receipt} tone="orange" title="Sổ nhập hàng" value={viewMoney('monthlySales', monthlySales)} onClick={() => goPortal('purchases')} />
      <PortalRow icon={CalendarDays} tone="orange" title="Đơn định kỳ" value={portalPreferences.repeatProduct ? 'Đã lưu mẫu' : 'Chưa có'} onClick={() => goPortal('recurring')} />
      <PortalRow icon={FileText} title="Sao kê công nợ" onClick={() => financialReady ? setShowStatement(true) : goPortal('debt')} />
    </section>
    <h2 className="cp-section-title cp-subheading">CÀI ĐẶT</h2>
    <section className="cp-card cp-rows">
      <PortalRow icon={UserCircle} title="Thông tin cá nhân" onClick={openCustomerProfileEditor} />
      <PortalRow icon={MapPin} title="Địa chỉ giao hàng" note={customerProfile.address} onClick={openCustomerProfileEditor} />
      <PortalRow icon={Bell} title="Thông báo đơn hàng" onClick={() => goPortal('notification-settings')} />
      {renderAccountSecurity && <PortalRow icon={Settings} title="Bảo mật tài khoản" onClick={() => goPortal('security')} />}
      <div className="cp-row"><span className="cp-row-icon"><Settings size={17} /></span>
        <label className="cp-pref-row grow">Chữ lớn <input type="checkbox" role="switch" checked={Boolean(portalPreferences.largeText)}
          onChange={event => setPortalPreference('largeText', event.target.checked)} /></label></div>
      <PortalRow icon={Gift} title="Mã giới thiệu" onClick={() => goPortal('referral')} />
    </section>
    <h2 className="cp-section-title cp-subheading">HỖ TRỢ</h2>
    <section className="cp-card cp-rows">
      <PortalRow icon={MessageCircle} title="Góp ý · phản ánh" onClick={() => { setSubmitMessage(''); setShowFeedback(true); }} />
      <PortalRow icon={WalletCards} title="Ngân hàng & thanh toán" onClick={() => goPortal('bank')} />
      <PortalRow icon={FileText} title="Thông tin tài khoản" onClick={() => goPortal('overview')} />
      <button type="button" className="cp-row cp-orange" onClick={onLogout}>Đăng xuất</button>
    </section>
  </>;

  const renderPurchases = () => {
    const purchases = periodOrders(statementPeriod);
    const total = purchases.reduce((sum, item) => sum + orderBalance(item, 'amount'), 0);
    const totalsByMonth = Array.from({ length: 6 }, (_, index) => {
      const month = shiftedMonth(index - 5);
      return [month, checkedOrders.filter(item => orderMonth(item) === month).reduce((sum, item) => sum + orderBalance(item, 'amount'), 0)];
    });
    const highest = Math.max(1, ...totalsByMonth.map(([, amount]) => amount));
    const byProduct = new Map();
    for (const item of purchases) for (const line of getCustomerPortalOrderLines(item)) {
      byProduct.set(line.productName, (byProduct.get(line.productName) || 0) + line.lineTotal);
    }
    return <>
      <PortalChips label="Kỳ nhập hàng" options={periodOptions} value={statementPeriod} onChange={setStatementPeriod} />
      <section className="cp-card"><small>Tiền nhập hàng</small><h2>{portalMoney(total)}</h2><small>{purchases.length} đơn</small></section>
      <section className="cp-card"><h3>6 tháng gần đây</h3><div className="cp-chart">
        {totalsByMonth.map(([month, amount]) => <div key={month} title={portalMoney(amount)}>
          <small>{amount ? formatPortalChartAmount(amount) : '0'}</small>
          <span style={{ height: Math.max(3, amount / highest * 74) }} /><small>T{Number(month.slice(5))}</small>
        </div>)}
      </div></section>
      <section className="cp-card"><h3>Theo mặt hàng</h3>
        {[...byProduct].sort((a, b) => b[1] - a[1]).map(([name, amount]) => <PortalRow key={name} title={name} value={portalMoney(amount)} />)}
        {!byProduct.size && <small>Chưa có hàng được ghi nhận trong kỳ này.</small>}
      </section>
    </>;
  };

  const renderRecurring = () => {
    const product = availableProducts.find(item => item.id === portalPreferences.repeatProduct);
    return <section className="cp-card cp-stack">
      <h2>Mẫu đặt hàng</h2>
      <p className="cp-muted">Lưu mặt hàng thường đặt trên thiết bị này để dùng lại khi cần.</p>
      <label className="cp-stack">Mặt hàng
        <select className="cp-field" value={product?.id || ''} onChange={event => setPortalPreference('repeatProduct', event.target.value)}>
          <option value="">Chọn mặt hàng</option>
          {availableProducts.map(item => <option key={item.id} value={item.id}>{item.name || item.shortName}</option>)}
        </select>
      </label>
      <button type="button" className="cp-primary cp-wide" disabled={!product} onClick={() => {
        addToCart(product);
        setActiveTab('order');
        setReviewingCart(true);
      }}>Dùng mẫu đặt hàng</button>
    </section>;
  };

  const renderReferral = () => {
    const referralCode = customerProfile.referralCode || pointsInfo.referralCode;
    return <section className="cp-card cp-stack">
      <span className="cp-feature-icon"><Gift size={24} /></span>
      <h2>Giới thiệu bạn bè</h2>
      {referralCode ? <>
        <div className="cp-summary"><div><span>Mã của bạn</span><strong>{referralCode}</strong></div></div>
        <button type="button" className="cp-primary" onClick={async () => {
          try {
            const copied = await copyTextToClipboard(String(referralCode));
            setSubmitMessage(copied === false ? 'Chưa sao chép được mã giới thiệu.' : 'Đã sao chép mã giới thiệu.');
          } catch {
            setSubmitMessage('Chưa sao chép được mã giới thiệu.');
          }
        }}>Sao chép mã</button>
      </> : <p className="cp-muted">Tài khoản chưa được cấp mã giới thiệu.</p>}
    </section>;
  };

  const renderMembership = () => <section className="cp-card cp-stack">
    <span className="cp-feature-icon"><Star size={24} /></span>
    <h2>{customerProfile.memberTierName || customerProfile.tierName || 'Thành viên'}</h2>
    <PortalRow title="Điểm khả dụng" value={formatNumber(availableCustomerPoints) + ' điểm'} />
    <PortalRow title="Giá trị quy đổi" value={portalMoney(redeemablePointMoney)} />
    {enabledLoyaltyEligibilityConditions.length > 0 && <><h3>Điều kiện nhận điểm</h3>
      {enabledLoyaltyEligibilityConditions.map(condition => <PortalRow key={condition.id} icon={Check} title={condition.label} />)}
    </>}
  </section>;

  const renderFeedback = () => showFeedback && <PortalSheet title="Góp ý · phản ánh" onClose={() => {
    if (!isSendingCustomerMessage) setShowFeedback(false);
  }}>
    <PortalRow icon={MessageCircle} title="Người nhận" value={responsibleEmployeeName || 'Hỗ trợ HD'} />
    <form className="cp-stack" onSubmit={async event => {
      event.preventDefault();
      if (!feedbackText.trim()) return;
      const reference = selectedCustomerOrderItem ? ' · ' + getCustomerPortalDisplayOrderCode(selectedCustomerOrderItem) : '';
      const rating = feedbackRating ? ' · ' + feedbackRating + '/5 sao' : '';
      const sent = await handleSendCustomerMessage('Góp ý · ' + feedbackTopic + rating + reference + '\n' + feedbackText.trim());
      if (!sent) return;
      setFeedbackText('');
      setFeedbackRating(0);
      setShowFeedback(false);
    }}>
      <label className="cp-stack">Nội dung góp ý
        <select className="cp-field" value={feedbackTopic} onChange={event => setFeedbackTopic(event.target.value)}>
          {['Chất lượng hàng', 'Giao hàng', 'Hóa đơn & công nợ', 'Khác'].map(topic => <option key={topic}>{topic}</option>)}
        </select>
      </label>
      <div className="cp-rating" role="group" aria-label="Đánh giá mức độ hài lòng">
        {[1, 2, 3, 4, 5].map(rating => <button key={rating} type="button" aria-label={rating + ' sao'}
          aria-pressed={feedbackRating === rating} onClick={() => setFeedbackRating(rating)}>
          <Star size={25} fill={rating <= feedbackRating ? 'currentColor' : 'none'} />
        </button>)}
      </div>
      <textarea className="cp-field" placeholder="Chia sẻ ý kiến của bạn" aria-label="Chi tiết góp ý" rows={4} maxLength={1000}
        required value={feedbackText} onChange={event => setFeedbackText(event.target.value)} />
      {submitMessage && <p role="status" className="cp-muted">{submitMessage}</p>}
      <button type="submit" className="cp-primary" disabled={isSendingCustomerMessage || !feedbackText.trim()}>
        <Send size={16} /> {isSendingCustomerMessage ? 'Đang gửi…' : 'Gửi góp ý'}
      </button>
    </form>
  </PortalSheet>;

  const renderNotificationInbox = () => {
    const items = customerNotificationItems.filter(item => portalPreferences[portalNotificationGroup(item)] !== false);
    const unread = new Set(customerInboxConversations.flatMap(conversation => getUnreadCustomerInboxItems(conversation, customerInboxCustomerId))
      .filter(item => item.__inboxKind === 'notification').map(item => item.id));
    const read = ids => {
      for (const conversation of customerInboxConversations) {
        const matching = conversation.items.filter(item => item.__inboxKind === 'notification' && ids.has(item.id));
        if (matching.length) void markCustomerConversationAsRead({ ...conversation, items: matching });
      }
    };
    return <PortalInbox notifications={items} unread={unread} formatDate={formatDateTimeLabel}
      onRead={item => read(new Set([item.id]))} onReadAll={() => read(new Set(items.map(item => item.id)))} onMessages={openCustomerInbox} />;
  };

  const secondaryTitles = { more: 'Thông tin cá nhân', debt: 'Công nợ', bank: 'Ngân hàng & thanh toán',
    payments: 'Thanh toán', messages: 'Hộp thư hỗ trợ', notifications: 'Thông báo', purchases: 'Sổ nhập hàng', recurring: 'Đơn định kỳ',
    referral: 'Mã giới thiệu', membership: 'Hạng thành viên', 'notification-settings': 'Cài đặt thông báo', 'statement-print': 'Sao kê đơn hàng', overview: 'Thông tin tài khoản' };
  const renderContent = () => {
    const financialScreens = ['orders','debt','payments','points','purchases','statement-print','membership'];
    if (!financialReady && financialScreens.includes(activeTab)) return <div role="status" aria-busy="true"
      data-hd-customer-financial-status="loading" className="cp-notice">Đang đối chiếu đơn hàng, công nợ và thanh toán…</div>;
    switch (activeTab) {
      case 'home': return renderHome();
      case 'order': return renderOrder();
      case 'orders': return renderOrders();
      case 'points': return renderPoints();
      case 'account':
      case 'settings': return renderAccount();
      case 'purchases': return renderPurchases();
      case 'notifications': return renderNotificationInbox();
      case 'notification-settings': return <PortalNotificationSettings preferences={portalPreferences} onChange={setPortalPreference} />;
      case 'recurring': return renderRecurring();
      case 'security': return renderAccountSecurity?.({ onBack: () => goPortal('account') });
      case 'referral': return renderReferral();
      case 'membership': return renderMembership();
      case 'statement-print': return renderStatementPrint();
      case 'messages': return <div className="cp-legacy">{renderCustomerMessages()}</div>;
      case 'debt': return <div className="cp-legacy">{renderDebt()}</div>;
      case 'payments': return <div className="cp-legacy">{renderPayments()}</div>;
      case 'bank': return <div className="cp-legacy">{renderBank()}</div>;
      case 'more': return <div className="cp-legacy">{renderMore()}</div>;
      case 'overview': return <div className="cp-legacy">{renderCustomerOverview()}</div>;
      default: return renderHome();
    }
  };

  const primaryTab = ['home','orders','order','points','account'].includes(activeTab) ? activeTab : 'account';
  const switchBack = () => {
    if (activeTab === 'statement-print') { goPortal('orders'); setShowStatement(true); }
    else goPortal(activeTab === 'membership' ? 'points' : activeTab === 'debt' ? 'orders' : activeTab === 'messages' ? 'notifications' : 'account');
  };
  return (
    <AppShell data-hd-instant-shell="customer" data-hd-customer-financial-source={financialStatus}
      className={`customer-portal-shell hd-shell--customer min-h-screen cp-shell${portalPreferences.largeText ? ' cp-large' : ''}`}>
      {renderPaymentSheet()}
      {renderCustomerOrderDetailSheet()}
      {renderPointWithdrawSheet()}
      {renderStatement()}
      {renderDeliveryReceipt()}
      {renderFeedback()}
      {confirmReceiptRow && <PortalSheet title="Xác nhận đã nhận hàng" onClose={() => {
        if (!confirmingReceivedTrackingId) setConfirmReceiptRow(null);
      }}>
        <div className="cp-summary"><div><span>{confirmReceiptRow.code}</span><strong>{confirmReceiptRow.productSummary}</strong></div>
          {confirmReceiptRow.weightSummary && <div><span>Số kg</span><strong>{confirmReceiptRow.weightSummary}</strong></div>}</div>
        {submitMessage && <p role="status" className="cp-muted">{submitMessage}</p>}
        <PortalSignature name={customerName} busy={Boolean(confirmingReceivedTrackingId)}
          onConfirm={signature => handleConfirmCustomerOrderReceived(customerOrderTrackingRows.find(row => row.id === confirmReceiptRow.id), signature)} />
      </PortalSheet>}
      <HDUI.Main className="customer-portal-main hd-shell-content cp-main">
        <div className="cp-page">
          {secondaryTitles[activeTab] && <PortalTitle title={secondaryTitles[activeTab]} onBack={switchBack} />}
          {submitMessage && <div role="status" className="cp-notice cp-between"><span>{submitMessage}</span>
            <button type="button" aria-label="Đóng thông báo" onClick={() => setSubmitMessage('')}><X size={17} /></button></div>}
          <AppSectionErrorBoundary name={`customer_${activeTab}`} resetKey={activeTab} onReset={() => goPortal('home')}>
            {(['home','account','settings','security'].includes(activeTab) || catalogState.status === 'ready') ? renderContent() : <div data-hd-customer-bootstrap-status={catalogState.status}
              data-hd-module-loading aria-busy="true" className="cp-card">
              {catalogState.status === 'error' ? <><p role="alert">{catalogState.error}</p><button type="button" onClick={onRetryCatalog}
                className="cp-primary">Thử lại</button></> : <p role="status">Đang lấy danh mục và thông tin khách hàng…</p>}
            </div>}
          </AppSectionErrorBoundary>
        </div>
      </HDUI.Main>
      <div className="customer-portal-nav cp-bottom"><PortalNavigation current={primaryTab} onNavigate={goPortal}
        pendingOrders={financialReady ? unpaidCustomerOrdersForPayment.length : 0} /></div>
    </AppShell>
  );
}
  return CustomerPortalView;
}
