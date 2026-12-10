import { useState, useEffect, useMemo, useRef } from "react";
import { useCallback } from "react";
import { buildDeliveryRequestIndex, getDeliveryRecordLookup } from "../../utils/deliveryRequestIndex.js";
import { buildCustomerDirectionsUrl } from "../../utils/customerLocationDirections.js";
import { createRecordCalculationCache } from "../../services/recordCalculationCache.js";
import { buildCustomerProductBillingSnapshot, calculateBillableAmount, isCustomerProductUnitAllowed, isSameBillingUnit, resolveTransactionBillingSnapshot } from "../../services/customerProductBilling.js";
import { normalizeProductPricingUnit } from "../../services/productPricingUnits.js";
import { sortProjection } from "../../services/cooperativeProjection.js";
import { useCooperativeProjection } from "../../hooks/useCooperativeProjection.js";
import { DELIVERY_RECONCILIATION_INITIAL_CUSTOMER_LIMIT, buildPendingDeliveryReconciliationGroups, calculateDeliveryActualCollectionTotal, getVisibleDeliveryReconciliationGroups, resolveDeliveryCollectionDraftAmount } from "../../utils/deliveryReconciliationUx.js";
import { createDeliverySavePlan } from "../../utils/deliverySavePlan.js";
import { assertDeliveryCashflowWrite, DELIVERY_STANDALONE_EXPENSE_SOURCE, DELIVERY_STANDALONE_INCOME_SOURCE, isPendingDeliveryCashflow, planDeliveryCashflowChange } from "../../utils/deliveryCashflow.js";
import { deliveryCashflowKey, takeDeliveryCashflow } from "../../utils/deliveryCashflowTotals.js";
import { Check, Lock, MapPin, Phone, Send, Truck, Undo2, Wallet, X } from "lucide-react";
import { DeliveryCompletedScreen, DeliveryExpenseScreen, DeliveryIncomeScreen, DeliveryOption, DeliveryOverview, DeliveryReportScreen, DeliveryScreenHeader } from "../delivery/DeliveryReferenceScreens.jsx";
// Transitional bundle boundary. Only stable local module bindings are injected;
// all actor/company/business data continues to arrive through current props.
// Generated binding contract is checked against the real source AST.
export function createDeliveryReportView(runtime) {
  const {APP_SCREEN_BACK_EVENT,CASHFLOW_APPROVAL_STATUS,RETURN_GOODS_STATUS_LABELS,areLooseQuantityValuesClose,canvasToBlob,capitalizeFirst,collapseLookupText,drawRoundedRect,formatCompactDateLabel,formatCurrency,formatInputCurrency,formatNumber,formatOrderCode,getCompactProductName,getCustomerBranchProductConfigSource,getCustomerLocationDisplayText,getCustomerProductPrice,getCustomerProductPricingUnit,getDeliveryAssignmentIds,getDeliveryProjectionEntry,getDeliveryReportWeightStatus,getEntityTimestamp,getFriendlyFirebaseErrorMessage,getOrderLineQuantityValue,getOrderLineSizeLabel,getOrderLineUnitPriceValue,getOrderLineWeightKgValue,getOrderReturnGoodsRecords,getOrderReturnProductSummary,getPrimaryDeliveryAssignmentId,getProductShortName,getTodayString,isEmployeeDeliveryParticipant,markAppBackHandled,normalizeExpenseCategoryLabel,normalizeLeadingLabel,normalizeLookupText,parseDateInputValue,parseInputCurrency,parseLooseMoneyValue,parseLooseQuantityValue,readImageFileAsDataUrl,resolveCustomerProductBillingConfiguration,resolveEntityDateKey,shareBlobFile,shareTextContent,summarizeOrderReturnGoods,useDismissSearchOnOutsideClick,wrapCanvasText} = runtime;
  function DeliveryReportView({ onGoBack, employee, customers = [], products = [], orderRequests = [], orders = [], payments = [], warehouseImports = [], warehouseDispatches = [], deliveryReports = [], expenses = [], assets = [], assetCostLogs = [], deliveryLedgerMap = null, onAddDeliveryReport, onUpdateDeliveryReport, onSaveDeliveryCommand, onEditOrder, onAddPayment, onAddExpense, onAddAssetCostLog, onEditAssetCostLog, canViewDeliveryReports = true, canCreateDeliveryReport = true, canEditDeliveryReport = false, canDeleteDeliveryReport = false, canUploadDeliveryPhoto = true, canDeleteOldDeliveryPhotos = false, canRecordDeliveryIncome = false, canRecordDeliveryExpense = false, canCreateAssetCostLog = false, canEditAssetCostLog = false }) {
  const [workingDate, setWorkingDate] = useState(getTodayString());
  const [deliveryComposerOpen, setDeliveryComposerOpen] = useState(false);
  const [reportScreen, setReportScreen] = useState('overview');
  const [cashflowReturnScreen, setCashflowReturnScreen] = useState('overview');
  const [cashflowEditor, setCashflowEditor] = useState(null);
  const [chargeFeesToCustomer, setChargeFeesToCustomer] = useState(false);
  const [shippingFee, setShippingFee] = useState('');
  const [returnNote, setReturnNote] = useState('');
  const deliveryOverviewRef = useRef(null);
  const closeDeliveryComposer = useCallback(() => {
    setDeliveryComposerOpen(false);
    deliveryOverviewRef.current?.scrollIntoView({ block: 'start' });
  }, []);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedDispatchId, setSelectedDispatchId] = useState('');
  const [actualWeight, setActualWeight] = useState('');
  const [actualQuantity, setActualQuantity] = useState('');
  const [actualPackageCount, setActualPackageCount] = useState('');
  const [actualQuantityUnit, setActualQuantityUnit] = useState('Con');
  const [actualRows, setActualRows] = useState([]);
  const [note, setNote] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [collectedAmount, setCollectedAmount] = useState('');
  const [collectedAmountManuallyEdited, setCollectedAmountManuallyEdited] = useState(false);
  const [collectedMethod, setCollectedMethod] = useState('Tiền mặt');
  const [deliveryExpenseAmount, setDeliveryExpenseAmount] = useState('');
  const [deliveryExpenseCategory, setDeliveryExpenseCategory] = useState('');
  const [deliveryExpenseAssetId, setDeliveryExpenseAssetId] = useState('');
  const [deliveryExpenseAssetTouched, setDeliveryExpenseAssetTouched] = useState(false);
  const [deliveryExpenseKmAt, setDeliveryExpenseKmAt] = useState('');
  const [deliveryExpenseLiters, setDeliveryExpenseLiters] = useState('');
  const [deliveryExpenseUnitPrice, setDeliveryExpenseUnitPrice] = useState('');
  const [standaloneExpenseNote, setStandaloneExpenseNote] = useState('');
  const [customStandaloneExpenseCategories, setCustomStandaloneExpenseCategories] = useState(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem('hd_delivery_standalone_expense_categories');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch {
      return [];
    }
  });
  const [showExpenseReportSection, setShowExpenseReportSection] = useState(false);
  const [showReturnReportSection, setShowReturnReportSection] = useState(false);
  const [showShippingReportSection, setShowShippingReportSection] = useState(false);
  const [returnWeight, setReturnWeight] = useState('');
  const [returnQuantity, setReturnQuantity] = useState('');
  const [returnQuantityUnit, setReturnQuantityUnit] = useState('Con');
  const [returnPhotoUrl, setReturnPhotoUrl] = useState('');
  const [shippingAmount, setShippingAmount] = useState('');
  const [shippingNote, setShippingNote] = useState('');
  const [showCustomerList, setShowCustomerList] = useState(false);
  const [selectedReportCustomerKey, setSelectedReportCustomerKey] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [statusTone, setStatusTone] = useState('emerald');
  const [editingReportId, setEditingReportId] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const deliverySaveInFlightRef = useRef(false);
  const deliveryCommandIdRef = useRef('');
  const cashflowCommandIdRef = useRef('');
  const reconciliationExpandedSessionKey = `hd_delivery_reconciliation_expanded:${employee?.id || 'shared'}`;
  const [isReconciliationExpanded, setIsReconciliationExpanded] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(`hd_delivery_reconciliation_expanded:${employee?.id || 'shared'}`) === '1';
    } catch {
      return false;
    }
  });
  const [optimisticallyReportedDispatchIds, setOptimisticallyReportedDispatchIds] = useState(() => new Set());
  const [leavingReconciliationGroups, setLeavingReconciliationGroups] = useState(() => new Map());
  const [isReadingPhoto, setIsReadingPhoto] = useState(false);
  const [isReadingReturnPhoto, setIsReadingReturnPhoto] = useState(false);
  const [isReadingCashflowPhoto, setIsReadingCashflowPhoto] = useState(false);
  const photoInputRef = useRef(null);
  const returnPhotoInputRef = useRef(null);
  const deliveryReportFormRef = useRef(null);
  const openPendingReconciliationGroupRef = useRef(null);
  const reconciliationExitTimersRef = useRef(new Set());
  const deliveryFormScrollTimerRef = useRef(null);
  const handleOpenPendingReconciliationGroup = useCallback((groupKey) => {
    openPendingReconciliationGroupRef.current?.(groupKey);
  }, []);
  const toggleReconciliationExpanded = useCallback(() => {
    setIsReconciliationExpanded((current) => {
      const next = !current;
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.setItem(reconciliationExpandedSessionKey, next ? '1' : '0');
        } catch {}
      }
      return next;
    });
  }, [reconciliationExpandedSessionKey]);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      setIsReconciliationExpanded(window.sessionStorage.getItem(reconciliationExpandedSessionKey) === '1');
    } catch {
      setIsReconciliationExpanded(false);
    }
  }, [reconciliationExpandedSessionKey]);
  useEffect(() => {
    reconciliationExitTimersRef.current.forEach(timerId => window.clearTimeout(timerId));
    reconciliationExitTimersRef.current.clear();
    setOptimisticallyReportedDispatchIds(new Set());
    setLeavingReconciliationGroups(new Map());
  }, [workingDate]);
  useEffect(() => () => {
    if (typeof window === 'undefined') return;
    reconciliationExitTimersRef.current.forEach(timerId => window.clearTimeout(timerId));
    reconciliationExitTimersRef.current.clear();
    if (deliveryFormScrollTimerRef.current !== null) window.clearTimeout(deliveryFormScrollTimerRef.current);
  }, []);
  const scrollToDeliveryReportForm = () => {
    setDeliveryComposerOpen(true);
    if (typeof window === 'undefined') return;
    if (deliveryFormScrollTimerRef.current !== null) window.clearTimeout(deliveryFormScrollTimerRef.current);
    deliveryFormScrollTimerRef.current = window.setTimeout(() => {
      deliveryFormScrollTimerRef.current = null;
      const scrollTarget = window.matchMedia('(max-width: 767px)').matches ? deliveryOverviewRef : deliveryReportFormRef;
      scrollTarget.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 0);
  };
  const deliveryQuantityUnitOptions = ['Con', 'Cái', 'Bộ', 'Bọc', 'Bao', 'Thùng', 'Rổ', 'Can', 'Túi', 'Kg'];

  const deliveryStandaloneExpenseOptions = useMemo(() => {
    const baseOptions = ['Đổ xăng/dầu', 'Mua đá', 'Sửa xe', 'Vé đường', 'Bốc xếp', 'Ăn uống', 'Chi phí khác'];
    return Array.from(new Set([...baseOptions, ...customStandaloneExpenseCategories].filter(Boolean)));
  }, [customStandaloneExpenseCategories]);

  const customerLookup = useMemo(() => getDeliveryRecordLookup(customers), [customers]);
  const productLookup = useMemo(() => getDeliveryRecordLookup(products), [products]);
  const assetLookup = useMemo(() => getDeliveryRecordLookup(assets || []), [assets]);
  const isCurrentEmployeeDeliveryParticipant = isEmployeeDeliveryParticipant(employee);
  const currentEmployeeId = `${employee?.id || ''}`.trim();
  const getDeliveryAssetAssigneeIds = (asset = {}) => [
    asset.driverId,
    asset.assignedDriverId,
    asset.driverEmployeeId,
    asset.assignedEmployeeId,
    asset.employeeId,
    asset.managerId,
    asset.responsibleEmployeeId,
    ...(Array.isArray(asset.driverIds) ? asset.driverIds : []),
    ...(Array.isArray(asset.assignedDriverIds) ? asset.assignedDriverIds : []),
    ...(Array.isArray(asset.assignedEmployeeIds) ? asset.assignedEmployeeIds : [])
  ].map(value => `${value || ''}`.trim()).filter(Boolean);
  const isDeliveryAssetAssignedToCurrentEmployee = (asset = {}) => (
    Boolean(currentEmployeeId) && getDeliveryAssetAssigneeIds(asset).includes(currentEmployeeId)
  );
  const deliveryAssetOptions = useMemo(() => (assets || [])
    .filter(asset => !asset?.isArchived)
    .sort((a, b) => {
      const aAssigned = isDeliveryAssetAssignedToCurrentEmployee(a) ? -1 : 0;
      const bAssigned = isDeliveryAssetAssignedToCurrentEmployee(b) ? -1 : 0;
      return aAssigned - bAssigned || (a.name || '').localeCompare(b.name || '', 'vi');
    }), [assets, currentEmployeeId]);
  const defaultDeliveryAsset = useMemo(() => (
    deliveryAssetOptions.find(asset => isDeliveryAssetAssignedToCurrentEmployee(asset)) || null
  ), [deliveryAssetOptions, currentEmployeeId]);
  const defaultDeliveryAssetId = defaultDeliveryAsset?.id || '';
  useEffect(() => {
    if (!defaultDeliveryAssetId) return;
    if (!editingReportId && !deliveryExpenseAssetTouched && !deliveryExpenseAssetId) {
      setDeliveryExpenseAssetId(defaultDeliveryAssetId);
    }
  }, [
    defaultDeliveryAssetId,
    deliveryExpenseAssetId,
    deliveryExpenseAssetTouched,
    editingReportId,
  ]);
  const formatDeliveryAssetOptionLabel = (asset = {}) => {
    const name = asset.name || asset.vehicleName || asset.vehicleModel || asset.vehicleBrand || asset.type || 'Xe/tài sản';
    const plate = asset.plateNumber || asset.licensePlate || asset.plate || asset.vehiclePlate || '';
    return [name, plate].filter(Boolean).join(' - ');
  };
  const dayDispatches = useMemo(() => {
    const sameDayDispatches = (warehouseDispatches || [])
      .filter(dispatch => !dispatch?.isArchived && resolveEntityDateKey(dispatch, workingDate) === workingDate);
    const visibleDispatches = isCurrentEmployeeDeliveryParticipant && employee?.id
      ? sameDayDispatches.filter(dispatch => getDeliveryAssignmentIds(dispatch).includes(employee.id))
      : sameDayDispatches;
    return visibleDispatches.sort((a, b) => {
      const customerA = customerLookup.get(a.customerId)?.name || a.customerNameSnapshot || '';
      const customerB = customerLookup.get(b.customerId)?.name || b.customerNameSnapshot || '';
      return customerA.localeCompare(customerB, 'vi') || (a.productNameSnapshot || '').localeCompare(b.productNameSnapshot || '', 'vi');
    });
  }, [customerLookup, employee?.id, isCurrentEmployeeDeliveryParticipant, warehouseDispatches, workingDate]);
  const dayReports = useMemo(() => (deliveryReports || [])
    .filter(report => !report?.isArchived && resolveEntityDateKey(report, workingDate) === workingDate), [deliveryReports, workingDate]);
  const { standaloneIncome: dayStandaloneDeliveryIncome, standaloneExpenses: dayStandaloneDeliveryExpenses } = useMemo(() => {
    const forDay = (source, sourceType) => (source || []).filter(record => !record?.isArchived
      && record?.sourceType === sourceType
      && record.approvalStatus !== CASHFLOW_APPROVAL_STATUS.rejected
      && resolveEntityDateKey(record, workingDate) === workingDate
      && (!record.createdByEmployeeId || !employee?.id || record.createdByEmployeeId === employee.id))
      .sort((a, b) => (getEntityTimestamp(b) || 0) - (getEntityTimestamp(a) || 0));
    return { standaloneIncome: forDay(payments, DELIVERY_STANDALONE_INCOME_SOURCE),
      standaloneExpenses: forDay(expenses, DELIVERY_STANDALONE_EXPENSE_SOURCE) };
  }, [employee?.id, expenses, payments, workingDate]);
  const latestReportByDispatch = useMemo(() => {
    const reportMap = new Map();
    dayReports.forEach(report => {
      if (!report.dispatchId) return;
      const previous = reportMap.get(report.dispatchId);
      if (!previous || (getEntityTimestamp(report) || 0) >= (getEntityTimestamp(previous) || 0)) {
        reportMap.set(report.dispatchId, report);
      }
    });
    return reportMap;
  }, [dayReports]);
  const dispatchCustomerOptions = useMemo(() => {
    const activeCustomers = customers.filter(customer => !customer?.isArchived);
    const fromDispatch = Array.from(new Set(dayDispatches.map(dispatch => dispatch.customerId).filter(Boolean)))
      .map(customerId => customerLookup.get(customerId))
      .filter(customer => customer && !customer.isArchived);
    const dispatchCustomerIds = new Set(fromDispatch.map(customer => customer.id).filter(Boolean));
    const remainingCustomers = activeCustomers.filter(customer => !dispatchCustomerIds.has(customer.id));
    return [...fromDispatch, ...remainingCustomers];
  }, [customerLookup, customers, dayDispatches]);
  const filteredCustomerOptions = useMemo(() => {
    const keyword = normalizeLookupText(customerSearch);
    if (!keyword) return dispatchCustomerOptions.slice(0, 20);
    return dispatchCustomerOptions
      .filter(customer => [customer.name, customer.phone, customer.address]
        .filter(Boolean)
        .some(value => normalizeLookupText(value).includes(keyword)))
      .slice(0, 30);
  }, [customerSearch, dispatchCustomerOptions]);
  useDismissSearchOnOutsideClick(showCustomerList, () => setShowCustomerList(false));
  const customerDispatches = useMemo(() => (
    selectedCustomerId
      ? dayDispatches.filter(dispatch => dispatch.customerId === selectedCustomerId)
      : []
  ), [dayDispatches, selectedCustomerId]);
  const selectedDispatch = customerDispatches.find(dispatch => dispatch.id === selectedDispatchId) || customerDispatches[0] || null;
  const selectedCustomer = selectedCustomerId ? customerLookup.get(selectedCustomerId) : null;
  const selectedCustomerPhone = `${selectedCustomer?.phone || selectedCustomer?.phoneNumber || ''}`.trim();
  const selectedCustomerPhoneHref = selectedCustomerPhone ? `tel:${selectedCustomerPhone.replace(/[^\d+]/g, '')}` : '';
  const selectedCustomerLocationUrl = selectedCustomer ? buildCustomerDirectionsUrl(selectedCustomer) : '';
  const selectedCustomerLocationLabel = (() => {
    if (!selectedCustomer) return '';
    const rawText = getCustomerLocationDisplayText(selectedCustomer);
    if (/^https?:\/\//i.test(rawText || '')) return selectedCustomer.address || 'Mở vị trí';
    return rawText || selectedCustomer.address || '';
  })();
  const selectedProduct = selectedDispatch?.productId ? productLookup.get(selectedDispatch.productId) : null;
  const selectedProductShortLabel = getProductShortName(selectedProduct) || `${selectedDispatch?.productShortName || selectedDispatch?.productShortNameSnapshot || selectedDispatch?.shortName || ''}`.trim().toUpperCase();
  const selectedProductDisplayName = selectedProductShortLabel || selectedProduct?.name || selectedDispatch?.productNameSnapshot || 'Hàng hóa';
  const expectedWeightKg = parseLooseQuantityValue(selectedDispatch?.weightKg);
  const expectedQuantity = parseLooseQuantityValue(selectedDispatch?.quantity ?? selectedDispatch?.pieceCount ?? selectedDispatch?.quantityCount);
  const expectedQuantityUnit = normalizeLeadingLabel(selectedDispatch?.quantityUnit || selectedDispatch?.unit || selectedProduct?.unit || (expectedQuantity > 0 ? 'Con' : ''));
  const previewStatus = getDeliveryReportWeightStatus({ expectedWeightKg, actualWeightKg: actualWeight });
  const findDeliveryRequests = useMemo(() => buildDeliveryRequestIndex(orderRequests || [], customerLookup, normalizeLookupText), [orderRequests, customerLookup]);
  const getDeliveryRequestMetadata = useMemo(() => createRecordCalculationCache((request, fallbackDate, requestCustomer) => {
    const requestDate = resolveEntityDateKey(request, fallbackDate);
    const requestDateValue = parseDateInputValue(requestDate || '');
    return {
      requestDate,
      requestDateMs: requestDateValue ? requestDateValue.getTime() : 0,
      requestTimestamp: getEntityTimestamp(request)
        || new Date(`${requestDate || fallbackDate}T00:00:00.000`).getTime(),
      requestCustomer,
      requestCustomerName: request.customerNameSnapshot || request.customerName || requestCustomer?.name || '',
      requestItems: Array.isArray(request.items) && request.items.length > 0
        ? request.items : (request.primaryItem ? [request.primaryItem] : []),
      requestBranchId: `${request.branchId || request.customerBranchId || ''}`.trim(),
      requestBranchName: normalizeLookupText(request.branchName || request.customerBranchName || ''),
    };
  }), [employee?.companyId, employee?.tenantId]);
  const getDeliveryItemSearchNames = useMemo(() => createRecordCalculationCache((item, product) => {
    const name = item?.productName || item?.productNameSnapshot || item?.description || product?.name || '';
    const shortName = getProductShortName(product) || item?.productShortName || item?.productShortNameSnapshot || '';
    const labels = [name, shortName].filter(Boolean);
    return { normalized: labels.map(normalizeLookupText), collapsed: labels.map(collapseLookupText) };
  }), [employee?.companyId, employee?.tenantId]);
  const getDeliveryItemBillingSnapshot = useMemo(() => createRecordCalculationCache((item, product) => (
    resolveTransactionBillingSnapshot({ record: item, product })
  )), [employee?.companyId, employee?.tenantId]);
  const getDeliveryItemMatchMetadata = useMemo(() => createRecordCalculationCache((item, product) => ({
    quantity: getOrderLineQuantityValue(item),
    weight: getOrderLineWeightKgValue(item),
    size: normalizeLookupText(getOrderLineSizeLabel(item)),
    unit: normalizeLookupText(item?.quantityUnit || item?.unit || product?.unit || ''),
  })), [employee?.companyId, employee?.tenantId]);
  const calculateDispatchOrderRequestPrice = useCallback((dispatch = {}, product = null, customer = null, productLabel = '') => {
    const dispatchCustomerId = dispatch.customerId || customer?.id || '';
    const dispatchProductId = dispatch.productId || product?.id || '';
    const frozenDispatchSnapshot = resolveTransactionBillingSnapshot({
      record: dispatch,
      product,
    });
    if (frozenDispatchSnapshot.hasFrozenPricing) {
      return {
        unitPrice: frozenDispatchSnapshot.unitPrice,
        unitLabel: frozenDispatchSnapshot.billingUnit,
        pricingUnit: frozenDispatchSnapshot.billingUnit,
        billingQuantity: frozenDispatchSnapshot.billingQuantity,
        amount: frozenDispatchSnapshot.amount,
        inputUnit: frozenDispatchSnapshot.actualUnit,
        hasFrozenPricing: true,
        source: 'dispatch_snapshot',
      };
    }
    const dispatchDate = resolveEntityDateKey(dispatch, workingDate) || workingDate;
    const dispatchDateValue = parseDateInputValue(dispatchDate || workingDate);
    const dispatchDateMs = dispatchDateValue ? dispatchDateValue.getTime() : 0;
    const dispatchBranchId = `${dispatch.branchId || dispatch.customerBranchId || ''}`.trim();
    const dispatchBranchName = normalizeLookupText(dispatch.branchName || dispatch.customerBranchName || '');
    const dispatchConfigurationId = `${dispatch.configurationId || ''}`.trim();
    const normalizedCustomerName = normalizeLookupText(dispatch.customerNameSnapshot || customer?.name || '');
    const productNameCandidates = [
      productLabel,
      dispatch.productNameSnapshot,
      dispatch.productShortName,
      dispatch.productShortNameSnapshot,
      product?.name,
      getProductShortName(product)
    ].filter(Boolean);
    const normalizedProductNames = new Set(productNameCandidates.map(normalizeLookupText).filter(Boolean));
    const collapsedProductNames = new Set(productNameCandidates.map(collapseLookupText).filter(Boolean));
    const sourceRequestDate = dispatch.sourceOrderRequestDate
      || dispatch.orderRequestDate
      || dispatch.requestDate
      || dispatch.requestDateKey
      || dispatchDate;
    const sourceRequestId = `${dispatch.sourceOrderRequestId || dispatch.orderRequestId || dispatch.requestId || ''}`.trim();
    const sourceRequestRowKey = `${dispatch.sourceOrderRequestRowKey || dispatch.orderRequestRowKey || dispatch.requestRowKey || ''}`.trim();
    const dispatchTimestamp = getEntityTimestamp(dispatch)
      || new Date(`${dispatchDate || workingDate}T23:59:59.999`).getTime();
    const directSourceUnitPrice = parseLooseMoneyValue(
      dispatch.sourceOrderRequestUnitPrice
      ?? dispatch.orderRequestUnitPrice
      ?? dispatch.requestUnitPrice
      ?? dispatch.orderedUnitPrice
      ?? dispatch.customerOrderUnitPrice
    );
    const resolveFallbackPricing = () => {
      const fallbackConfigSource = getCustomerBranchProductConfigSource(customer, dispatchBranchId, products);
      const fallbackConfiguration = resolveCustomerProductBillingConfiguration(fallbackConfigSource, product, {
        configurationId: dispatchConfigurationId,
        sizeLabel: dispatch.sizeLabel || dispatch.size || dispatch.productSize || dispatch.variantSize || '',
        attributeLabel: dispatch.attributeLabel || dispatch.productAttribute || dispatch.attribute || '',
      });
      const fallbackPricingUnit = normalizeProductPricingUnit(
        dispatch.sourceOrderRequestPricingUnit
        || dispatch.orderRequestPricingUnit
        || dispatch.requestPricingUnit
        || dispatch.pricingUnit
        || fallbackConfiguration.billingUnit
      );
      const fallbackUnitPrice = directSourceUnitPrice
        || (isCustomerProductUnitAllowed(fallbackConfiguration, fallbackPricingUnit)
          ? fallbackConfiguration.unitPrice
          : 0)
        || parseLooseMoneyValue(
          dispatch.unitPrice
          ?? dispatch.price
          ?? dispatch.sellingPrice
          ?? dispatch.unitPriceVnd
          ?? dispatch.unit_price_vnd
        );
      return { fallbackConfiguration, fallbackPricingUnit, fallbackUnitPrice };
    };
    const dispatchQuantityForMatch = parseLooseQuantityValue(dispatch.quantity ?? dispatch.pieceCount ?? dispatch.quantityCount);
    const dispatchWeightForMatch = parseLooseQuantityValue(dispatch.weightKg ?? dispatch.totalKg ?? dispatch.kg ?? dispatch.actualWeightKg ?? dispatch.weight);
    const dispatchSizeKey = normalizeLookupText(dispatch.size || dispatch.sizeLabel || dispatch.productSize || dispatch.variantSize || '');
    const dispatchUnitKey = normalizeLookupText(dispatch.quantityUnit || dispatch.unit || product?.unit || '');
    let bestCandidate = null;
    let resolveBestCandidatePricing = null;
    const compareCandidates = (a, b) => (
      b.exactRow - a.exactRow
      || b.exactRequest - a.exactRequest
      || b.sameSourceDate - a.sameSourceDate
      || b.sameDispatchDate - a.sameDispatchDate
      || b.configurationMatch - a.configurationMatch
      || b.quantityMatch - a.quantityMatch
      || b.weightMatch - a.weightMatch
      || b.sizeMatch - a.sizeMatch
      || b.unitMatch - a.unitMatch
      || b.exactProductId - a.exactProductId
      || b.requestDateMs - a.requestDateMs
      || b.requestTimestamp - a.requestTimestamp
      || a.itemIndex - b.itemIndex
    );

    findDeliveryRequests(dispatchCustomerId, normalizedCustomerName).forEach((request) => {
      const { requestDate, requestDateMs, requestTimestamp, requestCustomer,
        requestCustomerName, requestItems, requestBranchId, requestBranchName } = getDeliveryRequestMetadata(
        request, dispatchDate || workingDate, customerLookup.get(request.customerId)
      );
      const isExactRequest = Boolean(sourceRequestId && request.id === sourceRequestId);
      if (!isExactRequest && dispatchDateMs && requestDateMs && requestDateMs > dispatchDateMs) return;
      if (!isExactRequest && dispatchTimestamp && requestTimestamp && requestTimestamp > dispatchTimestamp) {
        const sameBusinessDay = Boolean(requestDate && (
          requestDate === dispatchDate
          || requestDate === sourceRequestDate
          || requestDate === workingDate
        ));
        if (!sameBusinessDay) return;
      }

      const customerMatches = Boolean(
        (dispatchCustomerId && request.customerId === dispatchCustomerId)
        || (normalizedCustomerName && normalizeLookupText(requestCustomerName) === normalizedCustomerName)
      );
      if (!customerMatches) return;

      requestItems.forEach((item, index) => {
        const itemBranchId = `${item?.branchId || item?.customerBranchId || requestBranchId || ''}`.trim();
        const itemBranchName = normalizeLookupText(item?.branchName || item?.customerBranchName || requestBranchName || '');
        const branchMatches = Boolean(
          (!dispatchBranchId && !dispatchBranchName)
          || (dispatchBranchId && itemBranchId === dispatchBranchId)
          || (dispatchBranchName && itemBranchName === dispatchBranchName)
        );
        if (!branchMatches) return;

        const requestProduct = item?.productId ? productLookup.get(item.productId) : null;
        const exactProductMatch = Boolean(dispatchProductId && item?.productId === dispatchProductId);
        const requestProductNames = exactProductMatch ? null : getDeliveryItemSearchNames(item, requestProduct);
        const requestProductMatches = Boolean(
          exactProductMatch
          || requestProductNames.normalized.some(name => normalizedProductNames.has(name))
          || requestProductNames.collapsed.some(name => collapsedProductNames.has(name))
        );
        if (!requestProductMatches) return;

        const requestSnapshot = getDeliveryItemBillingSnapshot(item, requestProduct || product);
        const itemConfigurationId = `${requestSnapshot.configurationId || item?.configurationId || ''}`.trim();
        const unitPrice = requestSnapshot.hasFrozenPricing
          ? requestSnapshot.unitPrice
          : getOrderLineUnitPriceValue(item);
        if (unitPrice <= 0) return;
        const itemRowKey = `${item?.rowKey || item?.id || item?.lineId || item?.itemId || ''}`.trim();
        const legacyProductRowKey = `${request.id || 'request'}_${item?.productId || index}`;
        const compositeRowKey = `${request.id || 'request'}_${itemRowKey || item?.productId || index}`;
        const { quantity: itemQuantity, weight: itemWeightKg, size: itemSizeKey, unit: itemUnitKey }
          = getDeliveryItemMatchMetadata(item, product);
        const candidate = {
          unitPrice,
          billingQuantity: requestSnapshot.billingQuantity,
          amount: requestSnapshot.amount,
          hasFrozenPricing: requestSnapshot.hasFrozenPricing,
          configurationId: itemConfigurationId,
          source: requestSnapshot.hasFrozenPricing ? 'order_snapshot' : 'legacy_order',
          requestTimestamp: requestTimestamp || 0,
          exactRequest: isExactRequest ? 1 : 0,
          exactRow: sourceRequestRowKey && [itemRowKey, compositeRowKey, legacyProductRowKey].includes(sourceRequestRowKey) ? 1 : 0,
          sameSourceDate: sourceRequestDate && requestDate === sourceRequestDate ? 1 : 0,
          sameDispatchDate: dispatchDate && requestDate === dispatchDate ? 1 : 0,
          exactProductId: dispatchProductId && item?.productId === dispatchProductId ? 1 : 0,
          configurationMatch: dispatchConfigurationId && itemConfigurationId === dispatchConfigurationId ? 1 : 0,
          quantityMatch: dispatchQuantityForMatch > 0 && areLooseQuantityValuesClose(dispatchQuantityForMatch, itemQuantity, 0.001) ? 1 : 0,
          weightMatch: dispatchWeightForMatch > 0 && areLooseQuantityValuesClose(dispatchWeightForMatch, itemWeightKg) ? 1 : 0,
          sizeMatch: dispatchSizeKey && itemSizeKey && dispatchSizeKey === itemSizeKey ? 1 : 0,
          unitMatch: dispatchUnitKey && itemUnitKey && dispatchUnitKey === itemUnitKey ? 1 : 0,
          requestDateMs,
          itemIndex: index
        };
        // A stable minimum selects the same first candidate as the old full sort.
        if (!bestCandidate || compareCandidates(candidate, bestCandidate) < 0) {
          bestCandidate = candidate;
          resolveBestCandidatePricing = () => {
            const pricingUnit = requestSnapshot.hasFrozenPricing
              ? requestSnapshot.billingUnit
              : normalizeProductPricingUnit(
                item?.pricingUnit
                || item?.defaultUnit
                || getCustomerProductPricingUnit(
                  getCustomerBranchProductConfigSource(requestCustomer, itemBranchId, products),
                  requestProduct || product,
                  item?.quantityUnit || item?.unit || product?.unit || 'Con'
                )
              );
            return {
              unitLabel: pricingUnit,
              pricingUnit,
              inputUnit: requestSnapshot.actualUnit || normalizeProductPricingUnit(item?.quantityUnit || item?.unit || dispatch.quantityUnit || dispatch.unit || ''),
            };
          };
        }
      });
    });

    if (bestCandidate) return { ...bestCandidate, ...resolveBestCandidatePricing() };
    const { fallbackConfiguration, fallbackPricingUnit, fallbackUnitPrice } = resolveFallbackPricing();
    return fallbackUnitPrice > 0 ? {
      unitPrice: fallbackUnitPrice,
      unitLabel: fallbackPricingUnit,
      pricingUnit: fallbackPricingUnit,
      configurationId: dispatchConfigurationId || fallbackConfiguration.configurationId || '',
      inputUnit: normalizeProductPricingUnit(dispatch.quantityUnit || dispatch.unit || ''),
      requestTimestamp: dispatchTimestamp || 0,
      exactRequest: 0,
      exactRow: 0,
      sameSourceDate: 0,
      sameDispatchDate: 0,
      exactProductId: 0,
      configurationMatch: 0,
      quantityMatch: 0,
      weightMatch: 0,
      sizeMatch: 0,
      unitMatch: 0,
      requestDateMs: dispatchDateMs,
      itemIndex: 0
    } : null;
  }, [customerLookup, findDeliveryRequests, getDeliveryRequestMetadata, getDeliveryItemSearchNames, getDeliveryItemBillingSnapshot, getDeliveryItemMatchMetadata, productLookup, products, workingDate]);
  const resolveDispatchOrderRequestPrice = useMemo(
    () => createRecordCalculationCache(calculateDispatchOrderRequestPrice),
    [calculateDispatchOrderRequestPrice]
  );
  const reportCustomerGroups = useMemo(() => {
    const grouped = new Map();
    const seenCollectedByCustomer = new Set();
    const seenExpenseByCustomer = new Set();
    const takeUniqueCustomerCashflow = (seenMap, report, kind, value) => {
      const amount = parseInputCurrency(value);
      return takeDeliveryCashflow(seenMap, report, kind, amount);
    };
    dayReports.forEach((report) => {
      const customer = customerLookup.get(report.customerId);
      const customerKey = report.customerId || normalizeLookupText(report.customerNameSnapshot || customer?.name || 'khach-hang');
      const product = productLookup.get(report.productId);
      const productLabel = getCompactProductName(product || { name: report.productNameSnapshot }) || report.productNameSnapshot || 'Hàng hóa';
      const key = customerKey || 'khach-hang';
      if (!grouped.has(key)) {
        grouped.set(key, {
          key,
          customerKey,
          customerId: report.customerId || '',
          customerName: customer?.name || report.customerNameSnapshot || 'Khách hàng',
          reports: [],
          reportLines: new Map(),
          collectedAmounts: [],
          cash: 0,
          transfer: 0,
          expenseAmounts: []
        });
      }
      const group = grouped.get(key);
      const reportWeight = parseLooseQuantityValue(report.actualWeightKg);
      const reportQuantity = parseLooseQuantityValue(report.actualQuantity);
      group.reports.push(report);
      const uniqueCollectedAmount = takeUniqueCustomerCashflow(seenCollectedByCustomer, report, 'income', report.collectedAmount);
      const uniqueExpenseAmount = takeUniqueCustomerCashflow(seenExpenseByCustomer, report, 'expense', report.deliveryExpenseAmount);
      group.reportLines.set(report.id, { productLabel, reportWeight, reportQuantity,
        quantityUnit: report.actualQuantityUnit || report.expectedQuantityUnit || '',
        collected: uniqueCollectedAmount, expense: uniqueExpenseAmount });
      if (uniqueCollectedAmount > 0) {
        group.collectedAmounts.push(uniqueCollectedAmount);
        if (report.collectedMethod === 'Chuyển khoản') group.transfer += uniqueCollectedAmount;
        else group.cash += uniqueCollectedAmount;
      }
      if (uniqueExpenseAmount > 0) group.expenseAmounts.push(uniqueExpenseAmount);
    });
    return Array.from(grouped.values())
      .map(group => {
        const sortedReports = group.reports.sort((a, b) => (getEntityTimestamp(b) || 0) - (getEntityTimestamp(a) || 0));
        return {
          ...group,
          totalCollectedAmount: group.collectedAmounts.reduce((sum, amount) => sum + amount, 0),
          totalExpenseAmount: group.expenseAmounts.reduce((sum, amount) => sum + amount, 0),
          latestTimestamp: getEntityTimestamp(sortedReports[0]) || 0,
          reports: sortedReports
        };
      })
      .sort((a, b) => {
        const aHasCashflow = parseInputCurrency(a.totalCollectedAmount) > 0 || parseInputCurrency(a.totalExpenseAmount) > 0;
        const bHasCashflow = parseInputCurrency(b.totalCollectedAmount) > 0 || parseInputCurrency(b.totalExpenseAmount) > 0;
        if (aHasCashflow !== bHasCashflow) return aHasCashflow ? -1 : 1;
        if ((b.latestTimestamp || 0) !== (a.latestTimestamp || 0)) return (b.latestTimestamp || 0) - (a.latestTimestamp || 0);
        return a.customerName.localeCompare(b.customerName, 'vi');
      });
  }, [customerLookup, dayReports, productLookup]);
  const prepareDispatchReconciliationGroups = useCallback(function* () {
    const grouped = new Map();
    for (const dispatch of dayDispatches) {
      const customer = customerLookup.get(dispatch.customerId);
      const key = dispatch.customerId || normalizeLookupText(dispatch.customerNameSnapshot || customer?.name || 'khach-hang');
      if (!grouped.has(key)) {
        grouped.set(key, {
          key,
          customerId: dispatch.customerId || '',
          customerName: customer?.name || dispatch.customerNameSnapshot || 'Khách hàng',
          rows: [],
          productWeights: new Map(),
          reportCount: 0,
          pendingCount: 0,
          mismatchCount: 0
        });
      }
      const group = grouped.get(key);
      const product = productLookup.get(dispatch.productId);
      const report = latestReportByDispatch.get(dispatch.id);
      const reportStatus = getDeliveryReportWeightStatus(report || {});
      const productLabel = getProductShortName(product)
        || getCompactProductName(product || { name: dispatch.productNameSnapshot })
        || dispatch.productShortName
        || dispatch.productShortNameSnapshot
        || dispatch.productNameSnapshot
        || 'Hàng hóa';
      const dispatchWeight = parseLooseQuantityValue(dispatch.weightKg);
      const dispatchQuantity = parseLooseQuantityValue(dispatch.quantity ?? dispatch.pieceCount ?? dispatch.quantityCount);
      const dispatchInputUnit = normalizeProductPricingUnit(
        dispatch.quantityUnit || dispatch.unit || product?.unit || ''
      );
      const priceInfo = resolveDispatchOrderRequestPrice(dispatch, product, customer, productLabel);
      const pricingUnit = normalizeProductPricingUnit(
        priceInfo?.pricingUnit || report?.pricingUnit || dispatch.pricingUnit || dispatchInputUnit || 'Kg'
      );
      const frozenReportSnapshot = report
        ? resolveTransactionBillingSnapshot({ record: report, product })
        : null;
      const useFrozenSnapshot = Boolean(
        frozenReportSnapshot?.hasFrozenPricing
        || (!report && priceInfo?.hasFrozenPricing)
      );
      const calculatedPricing = useFrozenSnapshot ? null : calculateBillableAmount({
        configuration: {
          billingUnit: pricingUnit,
          pricingUnit,
          unitPrice: priceInfo?.unitPrice || 0,
        },
        actualUnit: report?.actualQuantityUnit || priceInfo?.inputUnit || dispatchInputUnit,
        actualQuantity: report ? report.actualQuantity : dispatchQuantity,
        actualWeightKg: report ? report.actualWeightKg : dispatchWeight,
      });
      const pricingResult = useFrozenSnapshot
        ? {
            quantity: frozenReportSnapshot?.hasFrozenPricing
              ? frozenReportSnapshot.billingQuantity
              : priceInfo.billingQuantity,
            amount: frozenReportSnapshot?.hasFrozenPricing
              ? frozenReportSnapshot.amount
              : priceInfo.amount,
            isPending: false,
          }
        : {
            quantity: calculatedPricing.billingQuantity,
            amount: calculatedPricing.amount,
            isPending: calculatedPricing.isPending,
          };
      const actualQuantityLabel = report?.actualQuantity > 0
        ? `${formatNumber(report.actualQuantity)} ${report.actualQuantityUnit || dispatch.quantityUnit || 'đv'}`
        : '';
      const actualPackageLabel = parseLooseQuantityValue(report?.actualPackageCount) > 0
        ? `${formatNumber(report.actualPackageCount)} ${report.actualPackageUnit || 'Bọc'}`
        : '';
      const returnLabel = report && (parseLooseQuantityValue(report.returnWeightKg) > 0 || parseLooseQuantityValue(report.returnQuantity) > 0)
        ? [
          parseLooseQuantityValue(report.returnWeightKg) > 0 ? `${formatNumber(report.returnWeightKg)} kg` : '',
          parseLooseQuantityValue(report.returnQuantity) > 0 ? `${formatNumber(report.returnQuantity)} ${report.returnQuantityUnit || 'đv'}` : ''
        ].filter(Boolean).join(' • ')
        : '';
      group.rows.push({
        dispatch,
        customer,
        product,
        report,
        reportStatus,
        isMismatch: Boolean(report && reportStatus.isMismatch),
        productLabel,
        dispatchWeight,
        dispatchQuantity,
        pricingUnit,
        pricingQuantity: pricingResult.quantity,
        pricingPendingActual: pricingResult.isPending,
        unitPrice: priceInfo?.unitPrice || 0,
        totalAmount: pricingResult.amount,
        actualQuantityLabel,
        actualPackageLabel,
        returnLabel
      });
      const productWeightKey = priceInfo?.unitPrice > 0
        ? `${productLabel}__${pricingUnit}__${Math.round(priceInfo.unitPrice)}`
        : `${productLabel}__${pricingUnit}`;
      if (!group.productWeights.has(productWeightKey)) {
        group.productWeights.set(productWeightKey, {
          productLabel,
          weight: 0,
          pricingQuantity: 0,
          pricingUnit,
          imageUrl: product?.imageUrl || product?.photoUrl || product?.photo || '',
          unitPrice: priceInfo?.unitPrice || 0,
          totalAmount: 0
        });
      }
      const productWeightLine = group.productWeights.get(productWeightKey);
      productWeightLine.pricingQuantity += pricingResult.quantity;
      productWeightLine.weight = productWeightLine.pricingQuantity;
      productWeightLine.totalAmount += pricingResult.amount;
      if (report) group.reportCount += 1;
      else group.pendingCount += 1;
      if (report && reportStatus.isMismatch) group.mismatchCount += 1;
      yield;
    }
    const completed = [];
    for (const group of grouped.values()) {
      const productWeightLines = Array.from(group.productWeights.values());
      const paymentSummaryTotal = productWeightLines.reduce((sum, line) => sum + (line.totalAmount || 0), 0);
      const productWeightLabels = productWeightLines.map((line) => (
        line.unitPrice > 0 && line.pricingQuantity > 0
          ? `${line.productLabel} - ${formatNumber(line.pricingQuantity)} ${line.pricingUnit} x ${formatCurrency(line.unitPrice)} = ${formatCurrency(line.totalAmount)}`
          : `${line.productLabel} - ${formatNumber(line.pricingQuantity)} ${line.pricingUnit}`
      ));
      if (paymentSummaryTotal > 0 && productWeightLabels.length > 1) {
        productWeightLabels.push(`Tổng ${formatCurrency(paymentSummaryTotal)} đ`);
      }
      completed.push({
        ...group,
        productWeightLabels,
        paymentSummaryTotal,
        latestTimestamp: Math.max(0, ...group.rows.map(row => getEntityTimestamp(row.report || row.dispatch) || 0))
      });
      yield;
    }
    return yield* sortProjection(completed, (a, b) => {
      const aCompleted = a.pendingCount <= 0;
      const bCompleted = b.pendingCount <= 0;
      if (aCompleted !== bCompleted) return aCompleted ? 1 : -1;
      const aHasMismatch = a.mismatchCount > 0;
      const bHasMismatch = b.mismatchCount > 0;
      if (aHasMismatch !== bHasMismatch) return aHasMismatch ? -1 : 1;
      if ((b.latestTimestamp || 0) !== (a.latestTimestamp || 0)) return (b.latestTimestamp || 0) - (a.latestTimestamp || 0);
      return (a.customerName || '').localeCompare(b.customerName || '', 'vi');
    });
  }, [customerLookup, dayDispatches, latestReportByDispatch, productLookup, resolveDispatchOrderRequestPrice]);
  const deliveryProjectionEntry = getDeliveryProjectionEntry(
    [warehouseDispatches, customers, products, orderRequests, deliveryReports],
    JSON.stringify([workingDate, employee?.id || '', isCurrentEmployeeDeliveryParticipant]),
  );
  const deliveryProjection = useCooperativeProjection(prepareDispatchReconciliationGroups, deliveryProjectionEntry);
  const dispatchReconciliationGroups = deliveryProjection.value;
  const basePendingReconciliationGroups = useMemo(() => (
    buildPendingDeliveryReconciliationGroups(dispatchReconciliationGroups, optimisticallyReportedDispatchIds)
  ), [dispatchReconciliationGroups, optimisticallyReportedDispatchIds]);
  const pendingReconciliationGroups = useMemo(() => {
    const mergedGroups = new Map(basePendingReconciliationGroups.map(group => [group.key, group]));
    leavingReconciliationGroups.forEach((group, key) => {
      if (!mergedGroups.has(key)) mergedGroups.set(key, group);
    });
    return Array.from(mergedGroups.values())
      .sort((a, b) => (a.reconciliationOrder || 0) - (b.reconciliationOrder || 0));
  }, [basePendingReconciliationGroups, leavingReconciliationGroups]);
  const visiblePendingReconciliationGroups = useMemo(() => (
    getVisibleDeliveryReconciliationGroups(
      pendingReconciliationGroups,
      isReconciliationExpanded,
      DELIVERY_RECONCILIATION_INITIAL_CUSTOMER_LIMIT,
    )
  ), [isReconciliationExpanded, pendingReconciliationGroups]);
  const stageReportedReconciliationRows = useCallback((dispatchIds = []) => {
    const completedDispatchIds = new Set(dispatchIds.map(value => `${value || ''}`.trim()).filter(Boolean));
    if (completedDispatchIds.size === 0) return;

    const leavingKeys = new Set();
    const groupSnapshots = new Map(pendingReconciliationGroups.map(group => [group.key, group]));
    basePendingReconciliationGroups.forEach((group) => {
      const allPendingRowsCompleted = group.rows.length > 0 && group.rows.every(row => (
        completedDispatchIds.has(`${row?.dispatch?.id || ''}`.trim())
      ));
      if (allPendingRowsCompleted) leavingKeys.add(group.key);
    });

    if (leavingKeys.size > 0) {
      setLeavingReconciliationGroups((current) => {
        const next = new Map(current);
        leavingKeys.forEach((key) => {
          const snapshot = groupSnapshots.get(key);
          if (snapshot) next.set(key, snapshot);
        });
        return next;
      });
    }
    setOptimisticallyReportedDispatchIds((current) => {
      const next = new Set(current);
      completedDispatchIds.forEach(dispatchId => next.add(dispatchId));
      return next;
    });

    if (leavingKeys.size > 0 && typeof window !== 'undefined') {
      const timerId = window.setTimeout(() => {
        setLeavingReconciliationGroups((current) => {
          const next = new Map(current);
          leavingKeys.forEach(key => next.delete(key));
          return next;
        });
        reconciliationExitTimersRef.current.delete(timerId);
      }, 220);
      reconciliationExitTimersRef.current.add(timerId);
    }
  }, [basePendingReconciliationGroups, pendingReconciliationGroups]);
  useEffect(() => {
    setOptimisticallyReportedDispatchIds((current) => {
      let changed = false;
      const next = new Set(current);
      current.forEach((dispatchId) => {
        if (latestReportByDispatch.has(dispatchId)) {
          next.delete(dispatchId);
          changed = true;
        }
      });
      return changed ? next : current;
    });
  }, [latestReportByDispatch]);
  const selectedReportCustomerGroup = reportCustomerGroups.find(group => group.key === selectedReportCustomerKey) || null;
  const groupedDeliveryCollectedTotal = useMemo(() => (
    reportCustomerGroups.reduce((sum, group) => sum + parseInputCurrency(group.totalCollectedAmount), 0)
    + dayStandaloneDeliveryIncome.reduce((sum, record) => sum + parseInputCurrency(record.amount), 0)
  ), [dayStandaloneDeliveryIncome, reportCustomerGroups]);
  const groupedDeliveryExpenseTotal = useMemo(() => (
    reportCustomerGroups.reduce((sum, group) => sum + parseInputCurrency(group.totalExpenseAmount), 0)
    + dayStandaloneDeliveryExpenses.reduce((sum, expense) => sum + parseInputCurrency(expense.amount), 0)
  ), [dayStandaloneDeliveryExpenses, reportCustomerGroups]);

  const getPriorDebt = (customerId, dispatchIds) => {
    const ledger = deliveryLedgerMap?.[customerId];
    if (!ledger) return 0;
    const ids = new Set(dispatchIds.filter(Boolean));
    const currentDeliveryDebt = (ledger.orders || []).reduce((total, order) => {
      const orderDispatchIds = [...(Array.isArray(order.sourceDispatchIds) ? order.sourceDispatchIds : []), order.sourceDispatchId || order.dispatchId];
      return orderDispatchIds.some(id => id && ids.has(id))
        ? total + parseLooseMoneyValue(order.outstandingAmount) : total;
    }, 0);
    return Math.max(0, parseLooseMoneyValue(ledger.currentDebt) - currentDeliveryDebt);
  };

  const overviewRows = reportScreen === 'overview' && !deliveryComposerOpen
    ? visiblePendingReconciliationGroups.map(group => {
      const names = [...new Set(group.productWeightLines.map(line => line.productLabel))].join(', ');
      const weight = group.rows.reduce((total, row) => total + (row.dispatchWeight || 0), 0);
      return {
        ...group,
        description: weight > 0 ? names + ' · ' + formatNumber(weight) + ' kg' : names,
        priorDebt: getPriorDebt(group.customerId, group.rows.map(row => row.dispatch?.id)),
        leaving: leavingReconciliationGroups.has(group.key),
      };
    }) : [];

  const incomeScreenRows = useMemo(() => reportCustomerGroups.map(group => {
    const charges = group.reports.reduce((totals, report) => ({
      current: totals.current + parseLooseMoneyValue(report.amount ?? report.pricingAmount)
        + (report.deliveryChargeCustomer ? parseLooseMoneyValue(report.deliveryExpenseAmount) : 0),
      old: Math.max(totals.old, parseLooseMoneyValue(report.deliveryPriorDebtAmount)),
    }), { current: 0, old: 0 });
    const balance = Math.max(0, charges.current + charges.old - group.totalCollectedAmount);
    return { ...group, balance, newDebt: Math.min(charges.current, balance) };
  }), [reportCustomerGroups]);

  const reportScreenData = useMemo(() => {
    const incomeRows = [];
    const expenseRows = [];
    const seenReturns = new Set();
    const indexByReport = records => {
      const index = new Map();
      for (const record of records) {
        if (!record.isArchived && record.relatedDeliveryReportId) {
          const list = index.get(record.relatedDeliveryReportId) || [];
          list.push(record);
          index.set(record.relatedDeliveryReportId, list);
        }
      }
      return index;
    };
    const paymentsByReport = indexByReport(payments);
    const expensesByReport = indexByReport(expenses);
    const getLinked = (index, reportId, selectedId) => {
      const linked = index.get(reportId) || [];
      return selectedId ? linked.find(record => record.id === selectedId) : linked.length === 1 ? linked[0] : null;
    };
    const canModify = (record, permitted) => Boolean(record && permitted && isPendingDeliveryCashflow(record));
    const approvalLabel = record => record?.approvalStatus === CASHFLOW_APPROVAL_STATUS.approved ? 'Đã xác nhận'
      : isPendingDeliveryCashflow(record) ? 'Chờ xác nhận' : '';
    let returnWeight = 0;
    for (const group of incomeScreenRows) {
      for (const report of group.reports) {
        const returnKey = deliveryCashflowKey(report, 'income');
        const weight = parseLooseQuantityValue(report.returnWeightKg);
        if (weight > 0 && !seenReturns.has(returnKey)) {
          seenReturns.add(returnKey);
          returnWeight += weight;
        }
        const line = group.reportLines.get(report.id);
        if (line.collected > 0) {
          const record = getLinked(paymentsByReport, report.id, report.paymentId);
          incomeRows.push({ key: report.id, label: group.customerName, amount: line.collected, report, record, customerKey: group.key,
            detail: [report.collectedMethod || 'Tiền mặt', approvalLabel(record)].filter(Boolean).join(' · '),
            editable: canModify(record, canRecordDeliveryIncome && canEditDeliveryReport) });
        }
        const amount = line.expense;
        if (amount <= 0) continue;
        const record = getLinked(expensesByReport, report.id, report.expenseId);
        const key = group.key + ':' + deliveryCashflowKey(report, 'expense');
        const shipping = Math.min(amount, parseInputCurrency(report.deliveryShippingExpenseAmount));
        const detail = [group.customerName, report.deliveryChargeCustomer ? 'Khách chịu' : '',
          shipping > 0 && shipping < amount ? 'Gửi xe ' + formatCurrency(shipping) : '', approvalLabel(record)].filter(Boolean).join(' · ');
        expenseRows.push({
          key, amount, detail, customerKey: group.key, record, report,
          label: shipping === amount ? 'Phí gửi xe khách' : report.deliveryExpenseCategory || 'Chi phí giao hàng',
          type: shipping === amount ? 'shipping' : report.deliveryExpenseCategory === 'Phí vào bãi' ? 'parking' : '',
          editable: canModify(record, canRecordDeliveryExpense && canEditDeliveryReport),
        });
      }
    }
    for (const record of dayStandaloneDeliveryIncome) {
      incomeRows.push({ key: record.id, record, amount: parseInputCurrency(record.amount),
        label: customerLookup.get(record.customerId)?.name || 'Khách hàng',
        detail: [record.method || 'Tiền mặt', record.note, approvalLabel(record)].filter(Boolean).join(' · '),
        editable: canModify(record, canRecordDeliveryIncome) });
    }
    for (const expense of dayStandaloneDeliveryExpenses) {
      expenseRows.push({
        key: expense.id, record: expense, amount: parseInputCurrency(expense.amount), label: expense.category || 'Chi phí giao hàng',
        detail: [expense.note && expense.note !== expense.category ? expense.note : expense.assetName, expense.assetPlate, approvalLabel(expense)].filter(Boolean).join(' · '),
        editable: canModify(expense, canRecordDeliveryExpense),
      });
    }
    const pendingKeys = new Set(basePendingReconciliationGroups.map(group => group.key));
    const completedGroups = incomeScreenRows.filter(group => !pendingKeys.has(group.key));
    return {
      income: incomeRows,
      expenses: expenseRows,
      completedGroups,
      completed: completedGroups.length,
      total: pendingKeys.size + completedGroups.length,
      cash: incomeScreenRows.reduce((total, group) => total + group.cash, 0)
        + dayStandaloneDeliveryIncome.reduce((total, record) => total + (record.method === 'Chuyển khoản' ? 0 : parseInputCurrency(record.amount)), 0),
      transfer: incomeScreenRows.reduce((total, group) => total + group.transfer, 0)
        + dayStandaloneDeliveryIncome.reduce((total, record) => total + (record.method === 'Chuyển khoản' ? parseInputCurrency(record.amount) : 0), 0),
      cashCustomers: new Set([...incomeScreenRows.filter(group => group.cash > 0).map(group => group.key),
        ...dayStandaloneDeliveryIncome.filter(record => record.method !== 'Chuyển khoản').map(record => record.customerId)]).size,
      newDebt: incomeScreenRows.reduce((total, group) => total + group.newDebt, 0),
      expense: groupedDeliveryExpenseTotal,
      expenseCount: expenseRows.length,
      returnWeightLabel: formatNumber(returnWeight) + ' kg',
    };
  }, [basePendingReconciliationGroups, canEditDeliveryReport, canRecordDeliveryExpense, canRecordDeliveryIncome, customerLookup,
    dayStandaloneDeliveryExpenses, dayStandaloneDeliveryIncome, expenses, groupedDeliveryExpenseTotal, incomeScreenRows, payments]);

  const toDeliveryInputValue = (value) => {
    const parsed = parseLooseQuantityValue(value);
    return parsed > 0 ? String(value).replace('.', ',') : '';
  };

  const createManualActualRow = (overrides = {}) => ({
    rowKey: overrides.rowKey || `manual-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    existingReportId: overrides.existingReportId || '',
    dispatchId: overrides.dispatchId || '',
    productId: overrides.productId || '',
    productNameInput: overrides.productNameInput || '',
    productNameSnapshot: overrides.productNameSnapshot || overrides.productNameInput || '',
    expectedWeightKg: parseLooseQuantityValue(overrides.expectedWeightKg),
    expectedQuantity: parseLooseQuantityValue(overrides.expectedQuantity),
    expectedQuantityUnit: normalizeLeadingLabel(overrides.expectedQuantityUnit || overrides.actualQuantityUnit || 'Con'),
    actualWeight: overrides.actualWeight !== undefined ? toDeliveryInputValue(overrides.actualWeight) : '',
    actualQuantity: overrides.actualQuantity !== undefined ? toDeliveryInputValue(overrides.actualQuantity) : '',
    actualPackageCount: overrides.actualPackageCount !== undefined ? toDeliveryInputValue(overrides.actualPackageCount) : '',
    actualQuantityUnit: normalizeLeadingLabel(overrides.actualQuantityUnit || overrides.expectedQuantityUnit || 'Con'),
    actualPackageUnit: normalizeLeadingLabel(overrides.actualPackageUnit || 'Bọc'),
    configurationId: `${overrides.configurationId || ''}`.trim(),
    pricingUnit: normalizeProductPricingUnit(overrides.pricingUnit || ''),
    billingUnit: normalizeProductPricingUnit(overrides.billingUnit || overrides.pricingUnit || ''),
    unitPrice: parseLooseMoneyValue(overrides.unitPrice),
    pricingQuantity: parseLooseQuantityValue(overrides.pricingQuantity),
    billingQuantity: parseLooseQuantityValue(overrides.billingQuantity ?? overrides.pricingQuantity),
    amount: parseLooseMoneyValue(overrides.amount ?? overrides.pricingAmount),
    billingSnapshotVersion: parseLooseQuantityValue(overrides.billingSnapshotVersion),
    billingSnapshotSource: `${overrides.billingSnapshotSource || ''}`.trim(),
    pricingPendingActual: Boolean(overrides.pricingPendingActual),
  });

  const buildActualRowFromDispatch = (dispatch = {}) => {
    const report = latestReportByDispatch.get(dispatch.id);
    const product = productLookup.get(dispatch.productId);
    const expectedWeight = parseLooseQuantityValue(dispatch.weightKg);
    const expectedQty = parseLooseQuantityValue(dispatch.quantity ?? dispatch.pieceCount ?? dispatch.quantityCount);
    const expectedUnit = normalizeLeadingLabel(dispatch.quantityUnit || dispatch.unit || product?.unit || (expectedQty > 0 ? 'Con' : ''));
    const productShortLabel = getProductShortName(product) || `${dispatch.productShortName || dispatch.productShortNameSnapshot || dispatch.shortName || ''}`.trim().toUpperCase();
    const customer = customerLookup.get(dispatch.customerId);
    const priceInfo = resolveDispatchOrderRequestPrice(
      dispatch,
      product,
      customer,
      productShortLabel || product?.name || dispatch.productNameSnapshot || ''
    );
    const reportSnapshot = report ? resolveTransactionBillingSnapshot({ record: report, product }) : null;
    const dispatchSnapshot = resolveTransactionBillingSnapshot({ record: dispatch, product });
    const frozenSnapshot = reportSnapshot?.hasFrozenPricing
      ? reportSnapshot
      : (dispatchSnapshot.hasFrozenPricing ? dispatchSnapshot : null);
    return createManualActualRow({
      rowKey: dispatch.id,
      existingReportId: report?.id || '',
      dispatchId: dispatch.id,
      productId: dispatch.productId || '',
      productNameInput: productShortLabel || product?.name || dispatch.productNameSnapshot || 'Hàng hóa',
      productNameSnapshot: product?.name || dispatch.productNameSnapshot || productShortLabel || 'Hàng hóa',
      expectedWeightKg: expectedWeight,
      expectedQuantity: expectedQty,
      expectedQuantityUnit: expectedUnit,
      actualWeight: report ? report.actualWeightKg : expectedWeight,
      actualQuantity: report ? report.actualQuantity : expectedQty,
      actualPackageCount: report?.actualPackageCount || '',
      actualQuantityUnit: report?.actualQuantityUnit || expectedUnit || 'Con',
      actualPackageUnit: report?.actualPackageUnit || 'Bọc',
      configurationId: frozenSnapshot?.configurationId || report?.configurationId || dispatch.configurationId || '',
      pricingUnit: frozenSnapshot?.billingUnit || priceInfo?.pricingUnit || report?.pricingUnit || dispatch.pricingUnit || expectedUnit,
      billingUnit: frozenSnapshot?.billingUnit || priceInfo?.pricingUnit || report?.pricingUnit || dispatch.pricingUnit || expectedUnit,
      unitPrice: frozenSnapshot?.unitPrice || priceInfo?.unitPrice || report?.unitPrice || 0,
      pricingQuantity: frozenSnapshot?.billingQuantity || report?.pricingQuantity || dispatch.pricingQuantity || 0,
      billingQuantity: frozenSnapshot?.billingQuantity || report?.billingQuantity || dispatch.billingQuantity || 0,
      amount: frozenSnapshot?.amount || report?.amount || report?.pricingAmount || dispatch.amount || dispatch.pricingAmount || 0,
      billingSnapshotVersion: frozenSnapshot?.billingSnapshotVersion || report?.billingSnapshotVersion || dispatch.billingSnapshotVersion || 0,
      billingSnapshotSource: frozenSnapshot?.billingSnapshotSource || report?.billingSnapshotSource || dispatch.billingSnapshotSource || '',
      pricingPendingActual: report?.pricingPendingActual,
    });
  };

  const buildActualRowsForCustomer = (customerId) => {
    const rows = dayDispatches
      .filter(dispatch => dispatch.customerId === customerId && !latestReportByDispatch.has(dispatch.id) && !optimisticallyReportedDispatchIds.has(dispatch.id))
      .map(dispatch => buildActualRowFromDispatch(dispatch));
    return rows.length > 0 ? rows : [createManualActualRow()];
  };

  const updateActualRow = (rowKey, patch) => {
    setActualRows(prev => prev.map(row => row.rowKey === rowKey ? { ...row, ...patch } : row));
  };

  const findProductForActualRow = (row = {}) => {
    if (row.productId && productLookup.has(row.productId)) return productLookup.get(row.productId);
    const keyword = normalizeLookupText(row.productNameInput || row.productNameSnapshot || '');
    if (!keyword) return null;
    return products.find(product => {
      const shortName = getProductShortName(product);
      return normalizeLookupText(product.name) === keyword
        || normalizeLookupText(shortName) === keyword
        || normalizeLookupText(product.name).includes(keyword)
        || normalizeLookupText(shortName).includes(keyword);
    }) || null;
  };

  const resolveActualRowPricingMeta = (row = {}, productOverride = null) => {
    const product = productOverride || findProductForActualRow(row);
    const frozenRowSnapshot = resolveTransactionBillingSnapshot({ record: row, product });
    if (frozenRowSnapshot.hasFrozenPricing) {
      return {
        configurationId: frozenRowSnapshot.configurationId,
        pricingUnit: frozenRowSnapshot.billingUnit,
        unitPrice: frozenRowSnapshot.unitPrice,
        usesWeightPricing: isSameBillingUnit(frozenRowSnapshot.billingUnit, 'Kg'),
        source: 'report_snapshot',
      };
    }
    const dispatch = row.dispatchId
      ? dayDispatches.find(item => item.id === row.dispatchId)
      : null;
    const customer = customerLookup.get(dispatch?.customerId || selectedCustomerId) || selectedCustomer;
    const configSource = getCustomerBranchProductConfigSource(
      customer,
      dispatch?.branchId || dispatch?.customerBranchId || '',
      products
    );
    const productLabel = getProductShortName(product)
      || row.productNameInput
      || row.productNameSnapshot
      || dispatch?.productNameSnapshot
      || '';
    const priceInfo = dispatch
      ? resolveDispatchOrderRequestPrice(dispatch, product, customer, productLabel)
      : null;
    const pricingUnit = normalizeProductPricingUnit(
      priceInfo?.pricingUnit
      || row.pricingUnit
      || getCustomerProductPricingUnit(
        configSource,
        product,
        row.actualQuantityUnit || row.expectedQuantityUnit || product?.unit || 'Con'
      )
    );
    const unitPrice = parseLooseMoneyValue(row.unitPrice)
      || parseLooseMoneyValue(priceInfo?.unitPrice)
      || getCustomerProductPrice(configSource, product, pricingUnit)
      || 0;
    return {
      configurationId: priceInfo?.configurationId || '',
      pricingUnit,
      unitPrice,
      usesWeightPricing: isSameBillingUnit(pricingUnit, 'Kg'),
      source: priceInfo?.source || 'legacy_fallback',
    };
  };

  const selectedCustomerCollectionHint = useMemo(() => {
    if (!selectedCustomerId || actualRows.length === 0) return 0;
    const billingRows = actualRows.map((row) => {
      const product = findProductForActualRow(row);
      const pricingMeta = resolveActualRowPricingMeta(row, product);
      const actualWeightKg = row.actualWeight
        ? parseLooseQuantityValue(row.actualWeight)
        : parseLooseQuantityValue(row.expectedWeightKg);
      const actualQuantity = row.actualQuantity
        ? parseLooseQuantityValue(row.actualQuantity)
        : parseLooseQuantityValue(row.expectedQuantity);
      return {
        pricingUnit: pricingMeta.pricingUnit,
        billingUnit: pricingMeta.pricingUnit,
        unitPrice: pricingMeta.unitPrice,
        actualWeightKg,
        actualQuantity,
        actualQuantityUnit: pricingMeta.usesWeightPricing
          ? (row.actualQuantityUnit || row.expectedQuantityUnit || product?.unit || 'Con')
          : pricingMeta.pricingUnit,
      };
    });
    return calculateDeliveryActualCollectionTotal(billingRows);
  }, [
    actualRows,
    customerLookup,
    dayDispatches,
    productLookup,
    products,
    resolveDispatchOrderRequestPrice,
    selectedCustomer,
    selectedCustomerId,
  ]);

  const priorDebtAmount = editingReportId
    ? parseLooseMoneyValue(dayReports.find(report => report.id === editingReportId)?.deliveryPriorDebtAmount)
    : getPriorDebt(selectedCustomerId, actualRows.map(row => row.dispatchId));
  const deliveryFeeTotal = showExpenseReportSection && canRecordDeliveryExpense
    ? parseInputCurrency(deliveryExpenseAmount) + parseInputCurrency(shippingFee) : 0;
  const amountToCollect = selectedCustomerCollectionHint + priorDebtAmount + (chargeFeesToCustomer ? deliveryFeeTotal : 0);
  const collectAsDebt = collectedMethod === 'Ghi nợ';
  const outstandingDeliveryAmount = Math.max(0, amountToCollect - parseInputCurrency(collectedAmount));

  useEffect(() => {
    if (!canRecordDeliveryIncome || collectAsDebt || !deliveryComposerOpen) return;
    setCollectedAmount(currentAmount => resolveDeliveryCollectionDraftAmount({
      suggestedAmount: amountToCollect, currentAmount, incomePanelOpen: true, manuallyEdited: collectedAmountManuallyEdited,
    }));
  }, [amountToCollect, canRecordDeliveryIncome, collectAsDebt, collectedAmountManuallyEdited, deliveryComposerOpen]);

  const normalizeActualRowsForSave = () => actualRows
    .map((row) => {
      const product = findProductForActualRow(row);
      const actualWeightKg = row.actualWeight ? parseLooseQuantityValue(row.actualWeight) : parseLooseQuantityValue(row.expectedWeightKg);
      const actualQuantityValue = row.actualQuantity ? parseLooseQuantityValue(row.actualQuantity) : parseLooseQuantityValue(row.expectedQuantity);
      const actualPackageCountValue = row.actualPackageCount ? parseLooseQuantityValue(row.actualPackageCount) : 0;
      const productNameSnapshot = product?.name || row.productNameSnapshot || row.productNameInput || '';
      const pricingMeta = resolveActualRowPricingMeta(row, product);
      const actualQuantityUnit = normalizeLeadingLabel(
        pricingMeta.usesWeightPricing
          ? (row.actualQuantityUnit || row.expectedQuantityUnit || product?.unit || 'Con')
          : pricingMeta.pricingUnit
      );
      const billingSnapshot = buildCustomerProductBillingSnapshot({
        configuration: {
          productId: product?.id || row.productId || '',
          productName: productNameSnapshot,
          configurationId: pricingMeta.configurationId || row.configurationId || '',
          billingUnit: pricingMeta.pricingUnit,
          pricingUnit: pricingMeta.pricingUnit,
          unitPrice: pricingMeta.unitPrice,
          source: pricingMeta.source || 'delivery_report',
        },
        product,
        productId: product?.id || row.productId || '',
        productName: productNameSnapshot,
        actualUnit: actualQuantityUnit,
        actualQuantity: actualQuantityValue,
        actualWeightKg,
      });
      return {
        ...row,
        ...billingSnapshot,
        productId: product?.id || row.productId || '',
        productNameSnapshot,
        actualWeightKg,
        actualQuantityValue,
        actualPackageCountValue,
        actualQuantityUnit,
        actualPackageUnit: normalizeLeadingLabel(row.actualPackageUnit || 'Bọc'),
        pricingUnit: billingSnapshot.billingUnit,
        pricingQuantity: billingSnapshot.billingQuantity,
        pricingPendingActual: billingSnapshot.pricingPendingActual,
        unitPrice: billingSnapshot.unitPrice,
        pricingAmount: billingSnapshot.amount,
      };
    })
    .filter(row => row.dispatchId || row.productNameSnapshot || row.actualWeightKg > 0 || row.actualQuantityValue > 0 || row.actualPackageCountValue > 0);

  useEffect(() => {
    if (!selectedCustomerId && !editingReportId) {
      setSelectedDispatchId('');
      setActualRows([]);
    }
  }, [editingReportId, selectedCustomerId]);

  useEffect(() => {
    if (!selectedCustomerId || editingReportId) return;
    const rows = buildActualRowsForCustomer(selectedCustomerId);
    setActualRows(rows);
    const firstDispatchId = rows.find(row => row.dispatchId)?.dispatchId || '';
    if (!firstDispatchId) {
      setSelectedDispatchId('');
      return;
    }
    if (!customerDispatches.some(dispatch => dispatch.id === selectedDispatchId)) {
      setSelectedDispatchId(firstDispatchId);
    }
  }, [customerDispatches, editingReportId, latestReportByDispatch, selectedCustomerId, selectedDispatchId]);

  useEffect(() => {
    if (!expectedQuantityUnit) return;
    if (!actualQuantity) setActualQuantityUnit(expectedQuantityUnit);
    if (!returnQuantity && normalizeProductPricingUnit(expectedQuantityUnit).toLowerCase() !== 'kg') setReturnQuantityUnit(expectedQuantityUnit);
  }, [actualQuantity, expectedQuantityUnit, returnQuantity, selectedDispatchId]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleScreenBack = (event) => {
      if (selectedReportCustomerKey) {
        setSelectedReportCustomerKey('');
        markAppBackHandled(event);
        return;
      }
      if (showCustomerList) {
        setShowCustomerList(false);
        markAppBackHandled(event);
        return;
      }
      if (cashflowEditor) {
        if (!deliverySaveInFlightRef.current && !isReadingCashflowPhoto) setCashflowEditor(null);
        markAppBackHandled(event);
        return;
      }
      if (deliveryComposerOpen) {
        if (!deliverySaveInFlightRef.current) closeDeliveryComposer();
        markAppBackHandled(event);
        return;
      }
      if (reportScreen !== 'overview') {
        setReportScreen(reportScreen === 'completed' ? 'report' : reportScreen === 'report' ? 'overview' : cashflowReturnScreen);
        markAppBackHandled(event);
      }
    };
    window.addEventListener(APP_SCREEN_BACK_EVENT, handleScreenBack);
    return () => window.removeEventListener(APP_SCREEN_BACK_EVENT, handleScreenBack);
  }, [cashflowEditor, cashflowReturnScreen, closeDeliveryComposer, deliveryComposerOpen, isReadingCashflowPhoto, reportScreen, selectedReportCustomerKey, showCustomerList]);

  const handleSelectCustomer = (customer) => {
    setSelectedCustomerId(customer.id);
    setCustomerSearch(customer.name || '');
    setShowCustomerList(false);
    setCollectedAmount('');
    setCollectedAmountManuallyEdited(false);
    const rows = buildActualRowsForCustomer(customer.id);
    setActualRows(rows);
    setSelectedDispatchId(rows.find(row => row.dispatchId)?.dispatchId || '');
  };
  openPendingReconciliationGroupRef.current = (groupKey) => {
    const group = basePendingReconciliationGroups.find(item => item.key === groupKey);
    const primaryRow = group?.rows?.[0];
    if (!primaryRow) return;
    const customer = primaryRow.customer || customerLookup.get(group.customerId);
    if (!customer) return;
    resetReportForm();
    handleSelectCustomer(customer);
    if (primaryRow.dispatch?.id) setSelectedDispatchId(primaryRow.dispatch.id);
    scrollToDeliveryReportForm();
  };

  const handlePhotoChange = async (file) => {
    if (!file) return;
    setIsReadingPhoto(true);
    setStatusMessage('');
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 900, 0.72);
      setPhotoUrl(dataUrl);
    } catch (error) {
      setStatusTone('red');
      setStatusMessage(getFriendlyFirebaseErrorMessage(error, 'Không đọc được ảnh cân lại.'));
    } finally {
      setIsReadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const handleReturnPhotoChange = async (file) => {
    if (!file) return;
    setIsReadingReturnPhoto(true);
    setStatusMessage('');
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 900, 0.72);
      setReturnPhotoUrl(dataUrl);
    } catch (error) {
      setStatusTone('red');
      setStatusMessage(getFriendlyFirebaseErrorMessage(error, 'Không đọc được ảnh trả hàng.'));
    } finally {
      setIsReadingReturnPhoto(false);
      if (returnPhotoInputRef.current) returnPhotoInputRef.current.value = '';
    }
  };

  const updateCashflowDraft = (field, value) => setCashflowEditor(current => current
    ? { ...current, draft: { ...current.draft, [field]: value } } : current);

  const handleCashflowPhotoChange = async (file) => {
    if (!file) return;
    setIsReadingCashflowPhoto(true);
    setStatusMessage('');
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 900, 0.72);
      updateCashflowDraft('photoUrl', dataUrl);
    } catch (error) {
      setStatusTone('red');
      setStatusMessage(getFriendlyFirebaseErrorMessage(error, 'Không đọc được ảnh chi phí.'));
    } finally {
      setIsReadingCashflowPhoto(false);
    }
  };

  const getDeliveryPhotoAgeDays = (report = {}) => {
    const rawDate = report.photoCapturedAt || report.createdAt || report.date;
    const parsedDate = rawDate ? new Date(rawDate) : null;
    const fallbackDate = parseDateInputValue(report.date || '');
    const baseDate = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : fallbackDate;
    if (!baseDate) return 0;
    return Math.floor((Date.now() - baseDate.getTime()) / (24 * 60 * 60 * 1000));
  };

  const canDeleteReportPhoto = (report = {}) => (
    Boolean(canDeleteOldDeliveryPhotos && report?.photoUrl && getDeliveryPhotoAgeDays(report) >= 5)
  );

  const handleDeleteReportPhoto = async (report = {}) => {
    if (!report?.id || !onUpdateDeliveryReport) return;
    if (!canDeleteReportPhoto(report)) {
      setStatusTone('amber');
      setStatusMessage('Ảnh báo cáo chỉ được xóa khi đã lưu tối thiểu 5 ngày và tài khoản có quyền xóa ảnh.');
      return;
    }
    if (!window.confirm('Xóa ảnh báo cáo giao hàng này? Dữ liệu báo cáo vẫn được giữ lại.')) return;

    try {
      await onUpdateDeliveryReport(report.id, {
        photoUrl: '',
        photoDeletedAt: new Date().toISOString(),
        photoDeletedByEmpId: employee?.id || ''
      });
      setStatusTone('emerald');
      setStatusMessage('Đã xóa ảnh báo cáo để giảm dung lượng lưu trữ.');
    } catch (error) {
      setStatusTone('red');
      setStatusMessage(getFriendlyFirebaseErrorMessage(error, 'Không xóa được ảnh báo cáo. Hãy thử lại.'));
    }
  };

  const resetReportForm = () => {
    deliveryCommandIdRef.current = '';
    setEditingReportId('');
    setActualWeight('');
    setActualQuantity('');
    setActualPackageCount('');
    setActualQuantityUnit('Con');
    setNote('');
    setPhotoUrl('');
    setCollectedAmount('');
    setCollectedAmountManuallyEdited(false);
    setDeliveryExpenseAmount('');
    setDeliveryExpenseCategory('');
    setDeliveryExpenseAssetTouched(false);
    setDeliveryExpenseAssetId(defaultDeliveryAssetId || '');
    setDeliveryExpenseKmAt('');
    setDeliveryExpenseLiters('');
    setDeliveryExpenseUnitPrice('');
    setStandaloneExpenseNote('');
    setCollectedMethod('Tiền mặt');
    setChargeFeesToCustomer(false);
    setShippingFee('');
    setReturnNote('');
    setShowExpenseReportSection(false);
    setShowReturnReportSection(false);
    setReturnWeight('');
    setReturnQuantity('');
    setReturnQuantityUnit('Con');
    setReturnPhotoUrl('');
    setShowShippingReportSection(false);
    setShippingAmount('');
    setShippingNote('');
    setActualRows(selectedCustomerId ? buildActualRowsForCustomer(selectedCustomerId) : []);
  };

  const handleStartEditReport = (report = {}) => {
    if (!report?.id) return;
    const customer = customerLookup.get(report.customerId);
    setEditingReportId(report.id);
    setSelectedCustomerId(report.customerId || '');
    setCustomerSearch(customer?.name || report.customerNameSnapshot || '');
    setSelectedDispatchId(report.dispatchId || '');
    setActualWeight(report.actualWeightKg ? String(report.actualWeightKg).replace('.', ',') : '');
    setActualQuantity(report.actualQuantity ? String(report.actualQuantity).replace('.', ',') : '');
    setActualPackageCount(report.actualPackageCount ? String(report.actualPackageCount).replace('.', ',') : '');
    setActualQuantityUnit(report.actualQuantityUnit || 'Con');
    setNote(report.note || '');
    setPhotoUrl(report.photoUrl || '');
    setCollectedAmount(report.collectedAmount || '');
    setCollectedAmountManuallyEdited(true);
    setCollectedMethod(report.collectedMethod || 'Tiền mặt');
    const linkedAssetCostLog = assetCostLogs.find(log => log.id === report.assetCostLogId || log.relatedDeliveryReportId === report.id);
    const linkedExpense = expenses.find(expense => expense.id === report.expenseId || expense.relatedDeliveryReportId === report.id);
    setStandaloneExpenseNote(report.deliveryExpenseNote ?? linkedExpense?.note ?? '');
    const existingExpenseAssetId = report.deliveryExpenseAssetId || linkedAssetCostLog?.assetId || '';
    setShippingFee(report.deliveryShippingExpenseAmount || '');
    setDeliveryExpenseAmount(Math.max(0, parseInputCurrency(report.deliveryExpenseAmount) - parseInputCurrency(report.deliveryShippingExpenseAmount)) || '');
    setChargeFeesToCustomer(Boolean(report.deliveryChargeCustomer));
    setReturnNote(report.returnNote || '');
    setDeliveryExpenseCategory(report.deliveryExpenseCategory || '');
    setDeliveryExpenseAssetTouched(Boolean(existingExpenseAssetId));
    setDeliveryExpenseAssetId(existingExpenseAssetId || defaultDeliveryAssetId || '');
    setDeliveryExpenseKmAt(report.deliveryExpenseKmAt ?? linkedAssetCostLog?.kmAt ?? '');
    setDeliveryExpenseLiters(report.deliveryExpenseLiters ?? linkedAssetCostLog?.liters ?? '');
    setDeliveryExpenseUnitPrice(report.deliveryExpenseUnitPrice ?? linkedAssetCostLog?.unitPrice ?? '');
    setShowExpenseReportSection(Boolean(report.deliveryExpenseAmount || report.deliveryExpenseCategory));
    setShowReturnReportSection(Boolean(report.returnWeightKg || report.returnQuantity || report.returnPhotoUrl || report.returnNote));
    setShowShippingReportSection(Boolean(report.shippingAmount || report.shippingNote));
    setReturnWeight(report.returnWeightKg ? String(report.returnWeightKg).replace('.', ',') : '');
    setReturnQuantity(report.returnQuantity ? String(report.returnQuantity).replace('.', ',') : '');
    setReturnQuantityUnit(report.returnQuantityUnit || 'Con');
    setReturnPhotoUrl(report.returnPhotoUrl || '');
    setShippingAmount(report.shippingAmount ? parseInputCurrency(report.shippingAmount) : '');
    setShippingNote(report.shippingNote || '');
    setActualRows([createManualActualRow({
      rowKey: report.dispatchId || report.id,
      existingReportId: report.id,
      dispatchId: report.dispatchId || '',
      productId: report.productId || '',
      productNameInput: getProductShortName(productLookup.get(report.productId)) || report.productNameSnapshot || 'Hàng hóa',
      productNameSnapshot: productLookup.get(report.productId)?.name || report.productNameSnapshot || '',
      expectedWeightKg: report.expectedWeightKg,
      expectedQuantity: report.expectedQuantity,
      expectedQuantityUnit: report.expectedQuantityUnit,
      actualWeight: report.actualWeightKg,
      actualQuantity: report.actualQuantity,
      actualPackageCount: report.actualPackageCount,
      actualQuantityUnit: report.actualQuantityUnit || report.expectedQuantityUnit || 'Con',
      actualPackageUnit: report.actualPackageUnit || 'Bọc',
      configurationId: report.configurationId || '',
      pricingUnit: report.pricingUnit || report.billingUnit || '',
      billingUnit: report.billingUnit || report.pricingUnit || '',
      unitPrice: report.unitPrice || 0,
      billingQuantity: report.billingQuantity || report.pricingQuantity || 0,
      amount: report.amount || report.pricingAmount || 0,
      pricingAmount: report.pricingAmount || report.amount || 0,
      billingSnapshotVersion: report.billingSnapshotVersion || '',
      pricingConfigVersion: report.pricingConfigVersion || ''
    })]);
    setShowCustomerList(false);
    setStatusTone('emerald');
    setStatusMessage('Đang sửa báo cáo giao hàng. Kiểm tra lại rồi bấm cập nhật hoặc xóa nếu nhập sai.');
    scrollToDeliveryReportForm();
  };

  const archiveDeliveryReport = async (reportId) => {
    if (!reportId || !onUpdateDeliveryReport || !canDeleteDeliveryReport) return false;
    if (!window.confirm('Xóa báo cáo giao hàng này?')) return;
    setIsSaving(true);
    try {
      const report = deliveryReports.find(row => row.id === reportId);
      if (!report) throw new Error('Không tìm thấy báo cáo cần xóa.');
      const plan = createDeliverySavePlan(crypto.randomUUID());
      const archivedAt = new Date().toISOString();
      const archive = { isArchived: true, archivedAt, archivedByEmpId: employee?.id || '' };
      for (const [records, permitted, label, edit] of [
        [payments, canRecordDeliveryIncome, 'Khoản thu', plan.editPayment],
        [expenses, canRecordDeliveryExpense, 'Khoản chi', plan.editExpense]
      ]) {
        const linked = records.filter(row => !row.isArchived && row.relatedDeliveryReportId === reportId);
        for (const record of linked) {
          const change = planDeliveryCashflowChange({ records: [record], reportId, amount: 0,
            customerId: record.customerId, method: record.method, date: record.date, permitted, label });
          if (change.type === 'archive') edit(record.id, archive);
        }
      }
      for (const cost of assetCostLogs.filter(row => !row.isArchived && row.relatedDeliveryReportId === reportId)) {
        if (!canEditAssetCostLog) throw new Error('Cần quyền sửa chi phí xe để xóa báo cáo có chi phí liên kết.');
        plan.editCost(cost.id, { ...cost, ...archive });
      }
      plan.editReport(reportId, {
        isArchived: true,
        archivedAt,
        archivedByEmpId: employee?.id || ''
      });
      const result = await onSaveDeliveryCommand(plan);
      if (!result?.success) throw new Error(result?.message || 'Không xóa được báo cáo và chứng từ liên quan.');
      if (editingReportId === reportId) resetReportForm();
      setSelectedReportCustomerKey('');
      setStatusTone('emerald');
      setStatusMessage(result.queued ? 'Đã lưu yêu cầu xóa báo cáo và chứng từ chờ duyệt, đang đồng bộ.' : 'Đã xóa báo cáo giao hàng và chứng từ chờ duyệt liên quan.');
    } catch (error) {
      setStatusTone('red');
      setStatusMessage(getFriendlyFirebaseErrorMessage(error, 'Không xóa được báo cáo giao hàng.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteDeliveryReport = async () => {
    if (!editingReportId) return;
    await archiveDeliveryReport(editingReportId);
  };

  const handleShareDeliveryReport = async (report = {}) => {
    const customer = customerLookup.get(report.customerId);
    const product = productLookup.get(report.productId);
    const customerName = customer?.name || report.customerNameSnapshot || 'Khách hàng';
    const productLabel = getCompactProductName(product || { name: report.productNameSnapshot }) || report.productNameSnapshot || 'Hàng hóa';
    const quantityUnit = report.actualQuantityUnit || report.expectedQuantityUnit || 'đv';
    const lines = [
      `BÁO CÁO GIAO HÀNG - ${formatCompactDateLabel(report.date || workingDate)}`,
      `Khách: ${customerName}`,
      `Loại SP: ${productLabel}`,
      `Số kg: ${formatNumber(parseLooseQuantityValue(report.actualWeightKg))} kg`,
      `Số con: ${formatNumber(parseLooseQuantityValue(report.actualQuantity))} ${quantityUnit}`,
      parseLooseQuantityValue(report.actualPackageCount) > 0 ? `Số lượng đóng gói: ${formatNumber(report.actualPackageCount)} ${report.actualPackageUnit || 'Bọc'}` : '',
      parseInputCurrency(report.collectedAmount) > 0 ? `Tiền thu: ${formatCurrency(report.collectedAmount)} đ` : '',
      parseInputCurrency(report.deliveryExpenseAmount) > 0 ? `Tiền chi: ${formatCurrency(report.deliveryExpenseAmount)} đ` : '',
      employee?.name ? `Người báo: ${employee.name}` : ''
    ].filter(Boolean);
    try {
      const result = await shareTextContent({
        title: 'Báo cáo giao hàng',
        text: lines.join('\n'),
        dialogTitle: 'Chia sẻ báo cáo giao hàng'
      });
      setStatusTone('emerald');
      setStatusMessage(result.status === 'shared' ? 'Đã mở chia sẻ báo cáo giao hàng.' : 'Đã chuẩn bị nội dung báo cáo để chia sẻ.');
    } catch (error) {
      setStatusTone('red');
      setStatusMessage(getFriendlyFirebaseErrorMessage(error, 'Không chia sẻ được báo cáo giao hàng.'));
    }
  };

  const handleShareDeliveryReportTable = async () => {
    if (!reportCustomerGroups.length && !dayStandaloneDeliveryExpenses.length && !dayStandaloneDeliveryIncome.length) {
      setStatusTone('amber');
      setStatusMessage('Ngày này chưa có báo cáo giao hàng để chia sẻ.');
      return;
    }
    const tableRows = reportCustomerGroups.flatMap((group, index) => group.reports.map((report, lineIndex) => {
      const line = group.reportLines.get(report.id);
      return {
        stt: lineIndex === 0 ? String(index + 1) : '',
        customerName: group.customerName,
        productSummary: line.productLabel,
        weightKg: formatNumber(line.reportWeight) + ' kg',
        quantity: (formatNumber(line.reportQuantity) + ' ' + line.quantityUnit).trim(),
        collected: line.collected > 0 ? formatCurrency(line.collected) + ' đ' : '—',
        expense: line.expense > 0 ? formatCurrency(line.expense) + ' đ' : '—',
      };
    }));
    const sections = [
      {
        title: 'KHOẢN THU RIÊNG', color: '#047857', bg: '#ecfdf5', border: '#a7f3d0',
        rows: dayStandaloneDeliveryIncome.map(record => ({
          label: [customerLookup.get(record.customerId)?.name || 'Khách hàng', record.note].filter(Boolean).join(' · '),
          amount: record.amount,
        })),
      },
      {
        title: 'CHI PHÍ CHUYẾN GIAO', color: '#9a3412', bg: '#fff7ed', border: '#fed7aa',
        rows: dayStandaloneDeliveryExpenses.map(record => ({
          label: [record.category || record.note || 'Chi phí',
            record.assetName || record.deliveryExpenseAssetNameSnapshot, record.assetPlate || record.deliveryExpenseAssetPlateSnapshot]
            .filter(Boolean).join(' · '),
          amount: record.amount,
        })),
      },
    ].filter(section => section.rows.length > 0);
    try {
      if (typeof document === 'undefined') {
        setStatusTone('amber');
        setStatusMessage('Thiết bị này chưa hỗ trợ tạo ảnh bảng báo cáo để chia sẻ.');
        return;
      }

      const canvasWidth = 1320;
      const pageX = 42;
      const tableX = 76;
      const tableWidth = canvasWidth - tableX * 2;
      const headerHeight = 70;
      const lineHeight = 29;
      const columns = [
        { title: 'STT', key: 'stt', width: 62, align: 'center' },
        { title: 'Tên khách', key: 'customerName', width: 260, align: 'center' },
        { title: 'Loại hàng', key: 'productSummary', width: 235, align: 'left' },
        { title: 'Kg', key: 'weightKg', width: 125, align: 'center' },
        { title: 'Số lượng', key: 'quantity', width: 125, align: 'center' },
        { title: 'Thu', key: 'collected', width: 200, align: 'right', color: '#047857' },
        { title: 'Chi', key: 'expense', width: 161, align: 'right', color: '#c2410c' }
      ];
      const remainingWidth = tableWidth - columns.reduce((sum, column) => sum + column.width, 0);
      columns[columns.length - 1].width += Math.max(0, remainingWidth);

      const measureCanvas = document.createElement('canvas');
      const measureCtx = measureCanvas.getContext('2d');
      if (!measureCtx) throw new Error('Không thể tạo ảnh bảng báo cáo.');
      measureCtx.font = "800 24px 'Segoe UI', Arial, sans-serif";
      const rowHeights = tableRows.map((row) => {
        const maxLines = Math.max(
          wrapCanvasText(measureCtx, row.customerName, columns[1].width - 22).length,
          wrapCanvasText(measureCtx, row.productSummary, columns[2].width - 22).length,
          1
        );
        return Math.max(74, maxLines * lineHeight + 34);
      });
      const sectionHeight = section => 62 + section.rows.length * 42;
      const sectionsHeight = sections.reduce((sum, section) => sum + sectionHeight(section) + 24, 0);
      const tableHeight = headerHeight + rowHeights.reduce((sum, height) => sum + height, 0);
      const canvasHeight = Math.max(600, 344 + tableHeight + sectionsHeight);
      const imageScale = Math.min(1, 8192 / canvasHeight);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(canvasWidth * imageScale);
      canvas.height = Math.round(canvasHeight * imageScale);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Không thể tạo ảnh bảng báo cáo.');
      ctx.scale(imageScale, imageScale);

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, pageX, 34, canvasWidth - pageX * 2, canvasHeight - 68, 34);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = "900 42px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText('BẢNG BÁO CÁO GIAO HÀNG', canvasWidth / 2, 98);
      ctx.fillStyle = '#64748b';
      ctx.font = "800 23px 'Segoe UI', Arial, sans-serif";
      ctx.fillText(`${formatCompactDateLabel(workingDate)}${employee?.name ? ` • Người báo: ${employee.name}` : ''}`, canvasWidth / 2, 138);

      const summaryCards = [
        { label: 'Đơn giao', value: `${reportCustomerGroups.length}`, color: '#0369a1', bg: '#ecfeff' },
        { label: 'Tổng thu', value: `${formatCurrency(groupedDeliveryCollectedTotal)} đ`, color: '#047857', bg: '#ecfdf5' },
        { label: 'Tổng chi', value: `${formatCurrency(groupedDeliveryExpenseTotal)} đ`, color: '#c2410c', bg: '#fff7ed' }
      ];
      const cardGap = 24;
      const cardWidth = (tableWidth - cardGap * 2) / 3;
      summaryCards.forEach((card, index) => {
        const x = tableX + index * (cardWidth + cardGap);
        ctx.fillStyle = card.bg;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, x, 172, cardWidth, 82, 22);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#64748b';
        ctx.font = "800 18px 'Segoe UI', Arial, sans-serif";
        ctx.textAlign = 'center';
        ctx.fillText(card.label.toUpperCase(), x + cardWidth / 2, 202);
        ctx.fillStyle = card.color;
        ctx.font = "900 28px 'Segoe UI', Arial, sans-serif";
        ctx.fillText(card.value, x + cardWidth / 2, 236);
      });

      const drawCellText = (value, column, x, y, width, height, options = {}) => {
        ctx.fillStyle = options.color || column.color || '#0f172a';
        ctx.font = options.font || "800 23px 'Segoe UI', Arial, sans-serif";
        ctx.textAlign = column.align || 'left';
        ctx.textBaseline = 'alphabetic';
        const linesToDraw = wrapCanvasText(ctx, value, width - 22);
        const textX = column.align === 'right'
          ? x + width - 12
          : column.align === 'center'
            ? x + width / 2
            : x + 12;
        let textY = y + (height - linesToDraw.length * lineHeight) / 2 + 22;
        linesToDraw.forEach((line) => {
          ctx.fillText(line, textX, textY);
          textY += lineHeight;
        });
      };

      const tableY = 286;
      ctx.fillStyle = '#ecfdf5';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      drawRoundedRect(ctx, tableX, tableY, tableWidth, tableHeight, 24);
      ctx.fill();
      ctx.stroke();

      let currentX = tableX;
      columns.forEach((column) => {
        drawCellText(column.title, { ...column, align: 'center' }, currentX, tableY, column.width, headerHeight, {
          color: '#0f172a',
          font: "900 22px 'Segoe UI', Arial, sans-serif"
        });
        if (currentX > tableX) {
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(currentX, tableY);
          ctx.lineTo(currentX, tableY + tableHeight);
          ctx.stroke();
        }
        currentX += column.width;
      });
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tableX, tableY + headerHeight);
      ctx.lineTo(tableX + tableWidth, tableY + headerHeight);
      ctx.stroke();

      let rowY = tableY + headerHeight;
      tableRows.forEach((row, rowIndex) => {
        const rowHeight = rowHeights[rowIndex];
        if (rowIndex % 2 === 0) {
          ctx.fillStyle = '#ffffff';
        } else {
          ctx.fillStyle = '#f8fafc';
        }
        ctx.fillRect(tableX + 2, rowY, tableWidth - 4, rowHeight);
        currentX = tableX;
        columns.forEach((column) => {
          drawCellText(row[column.key], column, currentX, rowY, column.width, rowHeight);
          currentX += column.width;
        });
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tableX, rowY + rowHeight);
        ctx.lineTo(tableX + tableWidth, rowY + rowHeight);
        ctx.stroke();
        rowY += rowHeight;
      });

      let footerY = tableY + tableHeight + 24;
      for (const section of sections) {
        const height = sectionHeight(section);
        ctx.fillStyle = section.bg;
        ctx.strokeStyle = section.border;
        ctx.lineWidth = 1.6;
        drawRoundedRect(ctx, tableX, footerY, tableWidth, height, 22);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = section.color;
        ctx.font = "900 24px 'Segoe UI', Arial, sans-serif";
        ctx.textAlign = 'left';
        ctx.fillText(section.title, tableX + 24, footerY + 36);
        section.rows.forEach((row, index) => {
          const y = footerY + 76 + index * 42;
          ctx.fillStyle = '#334155';
          ctx.font = "800 22px 'Segoe UI', Arial, sans-serif";
          ctx.textAlign = 'left';
          ctx.fillText(String(index + 1) + '. ' + row.label, tableX + 28, y, tableWidth - 245);
          ctx.fillStyle = section.color;
          ctx.textAlign = 'right';
          ctx.fillText(formatCurrency(row.amount) + ' đ', tableX + tableWidth - 28, y);
        });
        footerY += height + 24;
      }

      const blob = await canvasToBlob(canvas, 'image/png');
      const result = await shareBlobFile({
        filename: `bao-cao-giao-hang-${workingDate}.png`,
        blob,
        title: 'Bảng báo cáo giao hàng',
        text: '',
        dialogTitle: 'Chia sẻ bảng báo cáo giao hàng',
        direct: true
      });
      if (result.status === 'cancelled' || result.status === 'busy') return;
      setStatusTone('emerald');
      if (result.status === 'shared') {
        setStatusMessage('Đã mở chia sẻ ảnh bảng báo cáo giao hàng.');
      } else if (result.status === 'downloaded' || result.status === 'saved') {
        setStatusMessage('Đã lưu ảnh bảng báo cáo giao hàng để chia sẻ.');
      } else {
        setStatusTone('amber');
        setStatusMessage('Thiết bị chưa chia sẻ được ảnh bảng báo cáo. App chỉ dùng ảnh, không gửi nội dung chữ.');
      }
    } catch (error) {
      setStatusTone('red');
      setStatusMessage(getFriendlyFirebaseErrorMessage(error, 'Không tạo được ảnh bảng báo cáo giao hàng để chia sẻ.'));
    }
  };

  const openCashflowEditor = (kind, row = null) => {
    const record = row?.record;
    cashflowCommandIdRef.current = '';
    setStatusMessage('');
    setCashflowEditor({
      kind, row,
      draft: {
        amount: record ? formatInputCurrency(record.amount) : '',
        customerId: record?.customerId || row?.report?.customerId || '',
        method: record?.method === 'Chuyển khoản' ? 'Chuyển khoản' : 'Tiền mặt',
        category: record?.category || '',
        assetId: record ? record.assetId || record.deliveryExpenseAssetId || '' : defaultDeliveryAssetId || '',
        note: record?.note || '',
        photoUrl: record?.receiptImageUrl || record?.photoUrl || '',
        shipping: row?.report?.deliveryShippingExpenseAmount ? formatInputCurrency(row.report.deliveryShippingExpenseAmount) : '',
      },
    });
  };

  const saveDeliveryCashflow = async ({ kind, row, draft }, deleting = false) => {
    if (deliverySaveInFlightRef.current || isReadingCashflowPhoto) return;
    const income = kind === 'income';
    const label = income ? 'khoản thu' : 'khoản chi';
    const archive = { isArchived: true, archivedAt: new Date().toISOString(), archivedByEmpId: employee?.id || '' };
    try {
      if (!(income ? canRecordDeliveryIncome : canRecordDeliveryExpense) || (row && !row.editable)) {
        throw new Error('Tài khoản chưa có quyền thay đổi chứng từ này.');
      }
      let patch = archive;
      if (!deleting) {
        const amount = parseInputCurrency(draft.amount);
        if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Nhập số tiền lớn hơn 0.');
        if (income) {
          const customerId = row?.report ? row.record.customerId : draft.customerId;
          if (!customerId || (!row?.report && !customerLookup.has(customerId))) throw new Error('Chọn khách hàng để ghi khoản thu.');
          patch = { amount, customerId, method: draft.method, note: draft.note.trim(), bankContent: draft.note.trim() };
        } else {
          const asset = assetLookup.get(draft.assetId);
          const assetName = asset?.name || asset?.vehicleName || row?.record?.assetName || '';
          const assetPlate = asset?.plateNumber || asset?.licensePlate || asset?.plate || row?.record?.assetPlate || '';
          const category = normalizeExpenseCategoryLabel(draft.category || 'Chi phí giao hàng');
          if (parseInputCurrency(draft.shipping) > amount) throw new Error('Phí gửi xe phải nhỏ hơn hoặc bằng số tiền chi.');
          patch = {
            amount, category, note: draft.note.trim() || category, assetId: draft.assetId,
            assetName: draft.assetId ? assetName : '', assetPlate: draft.assetId ? assetPlate : '',
            deliveryExpenseAssetId: draft.assetId, deliveryExpenseAssetNameSnapshot: draft.assetId ? assetName : '',
            deliveryExpenseAssetPlateSnapshot: draft.assetId ? assetPlate : '',
            receiptImageUrl: draft.photoUrl, photoUrl: draft.photoUrl,
          };
        }
      }

      deliverySaveInFlightRef.current = true;
      setIsSaving(true);
      setStatusMessage('');
      if (!deleting) cashflowCommandIdRef.current ||= crypto.randomUUID();
      const plan = createDeliverySavePlan(deleting ? crypto.randomUUID() : cashflowCommandIdRef.current);
      if (row) {
        const records = income ? payments : expenses;
        const latest = records.find(record => record.id === row.record.id);
        const originalRevision = assertDeliveryCashflowWrite(row.record, patch);
        if (JSON.stringify(assertDeliveryCashflowWrite(latest, patch)) !== JSON.stringify(originalRevision)) {
          throw new Error('Chứng từ vừa thay đổi. Hãy mở lại để kiểm tra.');
        }
        if (income) plan.editPayment(latest.id, patch);
        else plan.editExpense(latest.id, patch);

        if (row.report) {
          const amountField = income ? 'collectedAmount' : 'deliveryExpenseAmount';
          const paymentKey = deliveryCashflowKey(row.report, kind);
          for (const report of dayReports) {
            if (report.id !== row.report.id && (
              report.customerId !== row.report.customerId || deliveryCashflowKey(report, kind) !== paymentKey
              || parseInputCurrency(report[amountField]) <= 0
            )) continue;
            const updatedAmount = deleting ? 0 : patch.amount;
            let reportPatch = { [amountField]: updatedAmount };
            if (income && !deleting) reportPatch.collectedMethod = patch.method;
            if (!income) {
              reportPatch.deliveryShippingExpenseAmount = deleting ? 0 : parseInputCurrency(draft.shipping);
              reportPatch.deliveryChargeCustomer = !deleting && Boolean(report.deliveryChargeCustomer);
              if (!deleting) Object.assign(reportPatch, {
                deliveryExpenseCategory: patch.category,
                deliveryExpenseNote: patch.note,
                deliveryExpenseAssetId: patch.assetId,
                deliveryExpenseAssetNameSnapshot: patch.assetName,
                deliveryExpenseAssetPlateSnapshot: patch.assetPlate,
              });
            }
            plan.editReport(report.id, reportPatch);
          }
        }
        if (!income && row.report) {
          const cost = assetCostLogs.find(log => !log.isArchived && (
            log.expenseId === latest.id || (log.id === row.report.assetCostLogId && log.relatedDeliveryReportId === row.report.id)
          ));
          if (cost) {
            if (!canEditAssetCostLog) throw new Error('Cần quyền sửa chi phí xe để cập nhật khoản chi này.');
            plan.editCost(cost.id, deleting ? archive : {
              amount: patch.amount, category: patch.category, note: patch.note,
              receiptImageUrl: patch.receiptImageUrl, photoUrl: patch.photoUrl,
            });
          }
        }
      } else {
        const source = {
          date: workingDate, requiresApproval: true, approvalStatus: CASHFLOW_APPROVAL_STATUS.pending, handoverStatus: 'pending',
          createdByRole: 'driver', createdByEmployeeId: employee?.id || '', createdByName: employee?.name || '',
        };
        if (income) plan.addPayment({
          ...patch, ...source, sourceType: DELIVERY_STANDALONE_INCOME_SOURCE, sourceLabel: 'Thu chuyến giao', empId: employee?.id || '',
        });
        else plan.addExpense({ ...patch, ...source, sourceType: DELIVERY_STANDALONE_EXPENSE_SOURCE, sourceLabel: 'Chi phí chuyến giao' });
      }

      if (typeof onSaveDeliveryCommand !== 'function') throw new Error('Chưa kết nối chức năng lưu giao hàng.');
      const result = await onSaveDeliveryCommand(plan);
      if (!result?.success) throw new Error(result?.message || 'Không lưu được ' + label + '.');
      if (!deleting && !income) {
        setCustomStandaloneExpenseCategories(previous => {
          const next = [...new Set([...previous, patch.category])].slice(-30);
          try { window.localStorage.setItem('hd_delivery_standalone_expense_categories', JSON.stringify(next)); } catch {}
          return next;
        });
      }
      cashflowCommandIdRef.current = '';
      setCashflowEditor(null);
      setStatusTone('emerald');
      setStatusMessage('Đã ' + (deleting ? 'xóa ' : row ? 'cập nhật ' : 'thêm ') + label + (result.queued ? ', đang đồng bộ.' : '.'));
    } catch (error) {
      setStatusTone('red');
      setStatusMessage(getFriendlyFirebaseErrorMessage(error, 'Không thể cập nhật ' + label + '.'));
    } finally {
      deliverySaveInFlightRef.current = false;
      setIsSaving(false);
    }
  };

  const deleteDeliveryCashflow = (kind, row) => {
    if (!row.editable || deliverySaveInFlightRef.current) return;
    if (window.confirm(kind === 'income' ? 'Xóa khoản thu này?' : 'Xóa khoản chi này?')) {
      void saveDeliveryCashflow({ kind, row }, true);
    }
  };

  const handleSubmitReport = async (event) => {
    event.preventDefault();
    if (deliverySaveInFlightRef.current) return false;
    const isEditingReport = Boolean(editingReportId);
    if (!isEditingReport && !canCreateDeliveryReport) {
      setStatusTone('red');
      setStatusMessage('Tài khoản này chưa được cấp quyền tạo báo cáo giao hàng.');
      return false;
    }
    if (isEditingReport && !canEditDeliveryReport) {
      setStatusTone('red');
      setStatusMessage('Tài khoản này chưa được cấp quyền sửa báo cáo giao hàng.');
      return false;
    }
    if (!selectedCustomerId) {
      setStatusTone('red');
      setStatusMessage('Bạn hãy chọn khách hàng trước khi lưu báo cáo.');
      return false;
    }
    deliverySaveInFlightRef.current = true;
    setIsSaving(true);
    setStatusMessage('');
    try {
      deliveryCommandIdRef.current ||= crypto.randomUUID();
      const plan = createDeliverySavePlan(deliveryCommandIdRef.current);
      const onAddDeliveryReport = plan.addReport;
      const onUpdateDeliveryReport = plan.editReport;
      const onEditOrder = plan.editOrder;
      const onAddPayment = plan.addPayment;
      const onEditPayment = plan.editPayment;
      const onAddExpense = plan.addExpense;
      const onEditExpense = plan.editExpense;
      const onAddAssetCostLog = plan.addCost;
      const onEditAssetCostLog = plan.editCost;
      const rowsToSave = normalizeActualRowsForSave();
      if (rowsToSave.length === 0) {
        setStatusTone('red');
        setStatusMessage('Bạn hãy nhập ít nhất một mặt hàng thực tế giao hàng.');
        return false;
      }
      const firstRow = rowsToSave[0];
      const mismatchRows = rowsToSave.filter(row => getDeliveryReportWeightStatus({
        expectedWeightKg: row.expectedWeightKg,
        actualWeightKg: row.actualWeightKg
      }).isMismatch);
      const collectedAmountValue = canRecordDeliveryIncome && !collectAsDebt ? parseInputCurrency(collectedAmount) : 0;
      const deliveryExpenseAmountValue = deliveryFeeTotal;
      const shippingAmountValue = showShippingReportSection ? parseInputCurrency(shippingAmount) : 0;
      const shippingNoteValue = showShippingReportSection ? capitalizeFirst(shippingNote || '') : '';
      const deliveryExpenseCategoryValue = normalizeExpenseCategoryLabel(deliveryExpenseCategory
        || (parseInputCurrency(deliveryExpenseAmount) > 0 ? 'Phí vào bãi' : parseInputCurrency(shippingFee) > 0 ? 'Phí gửi xe khách' : 'Chi phí giao hàng'));
      const deliveryExpenseKmAtValue = parseLooseQuantityValue(deliveryExpenseKmAt);
      const deliveryExpenseLitersValue = parseLooseQuantityValue(deliveryExpenseLiters);
      const deliveryExpenseUnitPriceValue = parseInputCurrency(deliveryExpenseUnitPrice);
      const effectiveDeliveryExpenseAssetId = deliveryExpenseAssetId || (!deliveryExpenseAssetTouched ? defaultDeliveryAssetId : '');
      const selectedExpenseAsset = effectiveDeliveryExpenseAssetId ? assetLookup.get(effectiveDeliveryExpenseAssetId) : null;
      const currentEditingReport = editingReportId ? deliveryReports.find(report => report.id === editingReportId) : null;
      const paymentChange = editingReportId ? planDeliveryCashflowChange({
        records: payments, reportId: editingReportId, amount: collectedAmountValue,
        customerId: selectedCustomerId, method: collectedMethod, date: workingDate,
        permitted: canRecordDeliveryIncome, label: 'Khoản thu'
      }) : { type: 'create' };
      const expenseChange = editingReportId ? planDeliveryCashflowChange({
        records: expenses, reportId: editingReportId, recordId: currentEditingReport?.expenseId,
        amount: deliveryExpenseAmountValue, customerId: undefined, date: workingDate,
        details: {
          category: deliveryExpenseCategoryValue,
          note: standaloneExpenseNote || deliveryExpenseCategory || 'Chi phí giao hàng',
          assetId: effectiveDeliveryExpenseAssetId || ''
        },
        permitted: canRecordDeliveryExpense, label: 'Khoản chi'
      }) : { type: 'create' };
      const linkedAssetCostLog = editingReportId
        ? assetCostLogs.find(log => log.id === currentEditingReport?.assetCostLogId || log.relatedDeliveryReportId === editingReportId)
        : null;
      const linkedExpense = editingReportId
        ? expenses.find(expense => !expense.isArchived && (
          expense.id === currentEditingReport?.expenseId || expense.relatedDeliveryReportId === editingReportId
        ))
        : null;
      let reportExpenseId = linkedExpense?.id || '';
      const shouldSyncAssetCostLog = deliveryExpenseAmountValue > 0 && effectiveDeliveryExpenseAssetId && (canCreateAssetCostLog || canEditAssetCostLog);
      const returnWeightKgValue = showReturnReportSection ? parseLooseQuantityValue(returnWeight) : 0;
      const returnQuantityValue = showReturnReportSection ? parseLooseQuantityValue(returnQuantity) : 0;
      const returnPhoto = showReturnReportSection ? returnPhotoUrl : '';
      const wasEditing = Boolean(editingReportId);
      const buildReportPayload = (row) => ({
        date: workingDate,
        dispatchId: row.dispatchId || '',
        customerId: selectedCustomerId,
        productId: row.productId || '',
        customerNameSnapshot: selectedCustomer?.name || '',
        productNameSnapshot: row.productNameSnapshot || row.productNameInput || 'Hàng hóa',
        expectedWeightKg: row.expectedWeightKg,
        expectedQuantity: row.expectedQuantity,
        expectedQuantityUnit: row.expectedQuantityUnit,
        actualWeightKg: row.actualWeightKg,
        actualQuantity: row.actualQuantityValue,
        actualPackageCount: row.actualPackageCountValue,
        actualQuantityUnit: normalizeLeadingLabel(row.actualQuantityUnit || row.expectedQuantityUnit || 'Con'),
        actualPackageUnit: normalizeLeadingLabel(row.actualPackageUnit || 'Bọc'),
        actualUnit: normalizeLeadingLabel(row.actualQuantityUnit || row.expectedQuantityUnit || 'Con'),
        configurationId: `${row.configurationId || ''}`.trim(),
        billingUnit: normalizeProductPricingUnit(row.billingUnit || row.pricingUnit || row.actualQuantityUnit || 'Con'),
        billingQuantity: parseLooseQuantityValue(row.billingQuantity ?? row.pricingQuantity),
        amount: parseLooseMoneyValue(row.amount ?? row.pricingAmount),
        billingSnapshotVersion: parseLooseQuantityValue(row.billingSnapshotVersion) || 1,
        billingSnapshotSource: row.billingSnapshotSource || 'delivery_report',
        billingSnapshotValid: row.billingSnapshotValid !== false,
        billingSnapshotError: row.billingSnapshotError || '',
        pricingUnit: normalizeProductPricingUnit(row.pricingUnit || row.actualQuantityUnit || 'Con'),
        pricingQuantity: parseLooseQuantityValue(row.pricingQuantity),
        pricingPendingActual: Boolean(row.pricingPendingActual),
        unitPrice: parseLooseMoneyValue(row.unitPrice),
        pricingAmount: parseLooseMoneyValue(row.pricingAmount),
        // One compound report has one receipt/expense, owned by its first row.
        collectedAmount: row === firstRow ? collectedAmountValue : 0,
        collectedMethod,
        deliveryExpenseAmount: row === firstRow ? deliveryExpenseAmountValue : 0,
        deliveryShippingExpenseAmount: row === firstRow && showExpenseReportSection && canRecordDeliveryExpense ? parseInputCurrency(shippingFee) : 0,
        deliveryChargeCustomer: row === firstRow && chargeFeesToCustomer && deliveryExpenseAmountValue > 0,
        deliveryPriorDebtAmount: row === firstRow ? priorDebtAmount : 0,
        deliveryExpenseCategory: deliveryExpenseCategoryValue,
        deliveryExpenseNote: standaloneExpenseNote || deliveryExpenseCategory || 'Chi phí giao hàng',
        deliveryExpenseAssetId: effectiveDeliveryExpenseAssetId || '',
        deliveryExpenseAssetNameSnapshot: selectedExpenseAsset?.name || '',
        deliveryExpenseAssetPlateSnapshot: selectedExpenseAsset?.plateNumber || selectedExpenseAsset?.licensePlate || selectedExpenseAsset?.plate || '',
        deliveryExpenseKmAt: deliveryExpenseKmAtValue,
        deliveryExpenseLiters: deliveryExpenseLitersValue,
        deliveryExpenseUnitPrice: deliveryExpenseUnitPriceValue,
        assetCostLogId: linkedAssetCostLog?.id || currentEditingReport?.assetCostLogId || '',
        note: capitalizeFirst(note || ''),
        photoUrl,
        photoCapturedAt: photoUrl ? new Date().toISOString() : '',
        returnWeightKg: returnWeightKgValue,
        returnQuantity: returnQuantityValue,
        returnQuantityUnit: normalizeLeadingLabel(returnQuantityUnit || firstRow.expectedQuantityUnit || 'Con'),
        returnNote: showReturnReportSection ? capitalizeFirst(returnNote) : '',
        returnPhotoUrl: returnPhoto,
        returnPhotoCapturedAt: returnPhoto ? new Date().toISOString() : '',
        shippingAmount: shippingAmountValue,
        shippingNote: shippingNoteValue,
        shippingMethod: 'Gửi xe'
      });
      const savedReportRefs = [];
      let reportId = editingReportId;
      if (wasEditing && onUpdateDeliveryReport) {
        await onUpdateDeliveryReport(editingReportId, buildReportPayload(firstRow));
        savedReportRefs.push({ row: firstRow, reportId: editingReportId });
      } else {
        const savedIds = [];
        for (const row of rowsToSave) {
          const payload = buildReportPayload(row);
          if (row.existingReportId && onUpdateDeliveryReport && canEditDeliveryReport) {
            await onUpdateDeliveryReport(row.existingReportId, payload);
            savedIds.push(row.existingReportId);
            savedReportRefs.push({ row, reportId: row.existingReportId });
          } else {
            const newId = await onAddDeliveryReport?.(payload);
            if (newId) {
              savedIds.push(newId);
              savedReportRefs.push({ row, reportId: newId });
            }
          }
        }
        reportId = savedIds[0] || '';
      }
      const hasReturnGoods = returnWeightKgValue > 0 || returnQuantityValue > 0 || Boolean(returnPhoto);
      if (hasReturnGoods && typeof onEditOrder === 'function') {
        const nowIso = new Date().toISOString();
        const touchedOrderIds = new Set();
        for (const savedRef of savedReportRefs) {
          const row = savedRef.row || {};
          const dispatchId = `${row.dispatchId || ''}`.trim();
          if (!dispatchId) continue;
          const dispatch = warehouseDispatches.find(item => item?.id === dispatchId) || {};
          const linkedOrder = orders.find(order => {
            if (!order || order.isArchived) return false;
            const sourceDispatchIds = Array.isArray(order.sourceDispatchIds)
              ? order.sourceDispatchIds.map(String)
              : [];
            return sourceDispatchIds.includes(dispatchId)
              || `${order.sourceDispatchId || order.dispatchId || ''}` === dispatchId;
          });
          if (!linkedOrder?.id || touchedOrderIds.has(linkedOrder.id)) continue;
          touchedOrderIds.add(linkedOrder.id);
          const returnRecordId = `delivery_return_${savedRef.reportId || dispatchId}`;
          const existingReturnGoods = getOrderReturnGoodsRecords(linkedOrder);
          const returnRecord = {
            id: returnRecordId,
            sourceType: 'delivery_report',
            deliveryReportId: savedRef.reportId || '',
            dispatchId,
            pieces: returnQuantityValue,
            quantity: returnQuantityValue,
            quantityUnit: normalizeLeadingLabel(returnQuantityUnit || row.expectedQuantityUnit || 'Con'),
            weightKg: returnWeightKgValue,
            returnWeightKg: returnWeightKgValue,
            reason: capitalizeFirst(returnNote || 'Tài xế báo trả hàng'),
            status: 'pending_pickup',
            statusLabel: RETURN_GOODS_STATUS_LABELS.pending_pickup,
            isRetrievedToWarehouse: false,
            pendingPickup: true,
            discountedSale: false,
            discountAmount: 0,
            productSummary: row.productNameSnapshot || row.productNameInput || dispatch.productNameSnapshot || getOrderReturnProductSummary(linkedOrder),
            productId: row.productId || dispatch.productId || '',
            orderId: linkedOrder.id,
            orderCode: formatOrderCode(linkedOrder.id),
            customerId: selectedCustomerId || linkedOrder.customerId || '',
            customerName: selectedCustomer?.name || linkedOrder.customer?.name || linkedOrder.customerNameSnapshot || '',
            photoUrl: returnPhotoUrl || '',
            createdAt: nowIso,
            createdByEmpId: employee?.id || '',
            createdByName: employee?.name || ''
          };
          const nextReturnGoods = existingReturnGoods.some(item => (
            item?.id === returnRecordId || (savedRef.reportId && item?.deliveryReportId === savedRef.reportId)
          ))
            ? existingReturnGoods.map(item => (
              item?.id === returnRecordId || (savedRef.reportId && item?.deliveryReportId === savedRef.reportId)
                ? { ...item, ...returnRecord, createdAt: item.createdAt || nowIso, updatedAt: nowIso }
                : item
            ))
            : [...existingReturnGoods, returnRecord];
          const returnSummary = summarizeOrderReturnGoods({ returnGoods: nextReturnGoods });
          await onEditOrder(linkedOrder.id, {
            customerId: linkedOrder.customerId || selectedCustomerId || '',
            salesEmpId: linkedOrder.salesEmpId || linkedOrder.empId || '',
            empId: linkedOrder.empId || '',
            createdByEmpId: linkedOrder.createdByEmpId || '',
            date: linkedOrder.date || workingDate,
            sellerExtraExpense: linkedOrder.sellerExtraExpense || 0,
            extraExpenseName: linkedOrder.extraExpenseName || '',
            returnGoods: nextReturnGoods,
            returnGoodsUpdatedAt: nowIso,
            returnDiscountAmount: returnSummary.discountAmount,
            returnPendingPickupPieces: returnSummary.pendingPieces,
            returnPendingPickupWeightKg: returnSummary.pendingWeightKg,
            reviewStatus: linkedOrder.reviewStatus === 'approved' ? 'need_review' : (linkedOrder.reviewStatus || 'draft'),
            reviewStatusLabel: 'Có hàng trả chưa lấy về kho'
          });
        }
      }
      if (collectedAmountValue > 0 && canRecordDeliveryIncome && paymentChange.type !== 'none') {
        const paymentPayload = {
          clientMutationId: `p_delivery_${reportId}`,
          customerId: selectedCustomerId,
          amount: collectedAmountValue,
          method: collectedMethod,
          date: workingDate,
          note: `Tài xế thu khi giao hàng${selectedCustomer?.name ? ` - ${selectedCustomer.name}` : ''}`,
          sourceType: collectedMethod === 'Chuyển khoản' ? 'customer_transfer' : 'driver_cash',
          sourceLabel: 'Thu từ báo cáo giao hàng',
          requiresApproval: true,
          approvalStatus: CASHFLOW_APPROVAL_STATUS.pending,
          handoverStatus: 'pending',
          createdByRole: 'driver',
          relatedDeliveryReportId: reportId || '',
          dispatchId: firstRow.dispatchId || '',
          empId: employee?.id || ''
        };
        if (paymentChange.type === 'edit') await onEditPayment(paymentChange.previous.id, paymentPayload);
        else await onAddPayment(paymentPayload);
      } else if (paymentChange.type === 'archive') {
        await onEditPayment(paymentChange.previous.id, { isArchived: true, archivedAt: new Date().toISOString() });
      }
      if (deliveryExpenseAmountValue > 0 && canRecordDeliveryExpense && expenseChange.type !== 'none') {
        const expensePayload = {
          amount: deliveryExpenseAmountValue,
          category: deliveryExpenseCategoryValue,
          note: standaloneExpenseNote || deliveryExpenseCategory || 'Chi phí giao hàng',
          date: workingDate,
          assetId: effectiveDeliveryExpenseAssetId || '',
          assetName: selectedExpenseAsset?.name || selectedExpenseAsset?.vehicleName || selectedExpenseAsset?.vehicleModel || '',
          assetPlate: selectedExpenseAsset?.plateNumber || selectedExpenseAsset?.licensePlate || selectedExpenseAsset?.plate || '',
          deliveryExpenseAssetId: effectiveDeliveryExpenseAssetId || '',
          deliveryExpenseAssetNameSnapshot: selectedExpenseAsset?.name || selectedExpenseAsset?.vehicleName || selectedExpenseAsset?.vehicleModel || '',
          deliveryExpenseAssetPlateSnapshot: selectedExpenseAsset?.plateNumber || selectedExpenseAsset?.licensePlate || selectedExpenseAsset?.plate || '',
          sourceType: 'driver_delivery_expense',
          sourceLabel: 'Chi từ báo cáo giao hàng',
          requiresApproval: true,
          approvalStatus: CASHFLOW_APPROVAL_STATUS.pending,
          handoverStatus: 'pending',
          createdByRole: 'driver',
          relatedDeliveryReportId: reportId || '',
          dispatchId: firstRow.dispatchId || ''
        };
        if (linkedExpense) await onEditExpense(linkedExpense.id, expensePayload);
        else reportExpenseId = await onAddExpense(expensePayload);
        if (reportId) await onUpdateDeliveryReport(reportId, { expenseId: reportExpenseId });
      } else if (linkedExpense && canRecordDeliveryExpense && expenseChange.type === 'archive') {
        await onEditExpense(linkedExpense.id, { isArchived: true, archivedAt: new Date().toISOString() });
        if (linkedAssetCostLog && canEditAssetCostLog) {
          await onEditAssetCostLog(linkedAssetCostLog.id, { ...linkedAssetCostLog, isArchived: true, archivedAt: new Date().toISOString() });
        }
      }
      const assetCostDetailsChanged = linkedAssetCostLog && [
        ['kmAt', deliveryExpenseKmAtValue], ['liters', deliveryExpenseLitersValue],
        ['unitPrice', deliveryExpenseUnitPriceValue], ['assetId', effectiveDeliveryExpenseAssetId]
      ].some(([field, value]) => String(linkedAssetCostLog[field] ?? '') !== String(value ?? ''));
      if (shouldSyncAssetCostLog && (expenseChange.type !== 'none' || assetCostDetailsChanged)) {
        const normalizedCategory = deliveryExpenseCategoryValue;
        const normalizedCategoryKey = normalizeLookupText(normalizedCategory);
        const isFuelCost = ['xang', 'dau', 'nhien lieu', 'fuel'].some(keyword => normalizedCategoryKey.includes(keyword));
        const assetCostPayload = {
          assetId: effectiveDeliveryExpenseAssetId,
          driverId: employee?.id || getPrimaryDeliveryAssignmentId(selectedExpenseAsset) || '',
          type: isFuelCost ? 'fuel' : 'expense',
          costType: isFuelCost ? 'fuel' : normalizedCategory,
          category: normalizedCategory,
          amount: deliveryExpenseAmountValue,
          kmAt: deliveryExpenseKmAtValue,
          liters: deliveryExpenseLitersValue,
          unitPrice: deliveryExpenseUnitPriceValue,
          date: workingDate,
          note: `${normalizedCategory}${selectedCustomer?.name ? ` - ${selectedCustomer.name}` : ''}`,
          sourceType: 'delivery_report_expense',
          sourceLabel: 'Tự động từ báo cáo giao hàng',
          relatedDeliveryReportId: reportId || '',
          expenseId: reportExpenseId,
          dispatchId: firstRow.dispatchId || ''
        };
        if (linkedAssetCostLog?.id && canEditAssetCostLog) {
          await onEditAssetCostLog?.(linkedAssetCostLog.id, assetCostPayload);
        } else if (canCreateAssetCostLog) {
          const assetCostLogId = await onAddAssetCostLog?.(assetCostPayload);
          if (assetCostLogId && reportId && onUpdateDeliveryReport) {
            await onUpdateDeliveryReport(reportId, { assetCostLogId });
          }
        }
      }
      if (typeof onSaveDeliveryCommand !== 'function') throw new Error('Chưa kết nối chức năng lưu giao hàng.');
      const result = await onSaveDeliveryCommand({ commandId: plan.commandId, operations: plan.operations });
      if (!result?.success) throw new Error(result?.message || 'Không lưu được báo cáo giao hàng.');
      if (!wasEditing) {
        stageReportedReconciliationRows(rowsToSave.map(row => row.dispatchId));
      }
      setStatusTone(mismatchRows.length > 0 ? 'amber' : 'emerald');
      setStatusMessage(result.queued ? 'Đã lưu tạm báo cáo và các chứng từ liên quan, đang đồng bộ.' : wasEditing
        ? 'Đã cập nhật báo cáo giao hàng.'
        : !firstRow.dispatchId
        ? 'Đã lưu báo cáo giao hàng trước. Khi có phiếu xuất kho, kế toán/chủ doanh nghiệp có thể đối chiếu lại sau.'
        : mismatchRows.length > 0
          ? `Đã lưu báo cáo. Có ${mismatchRows.length} mặt hàng lệch kg so với phiếu xuất kho.`
          : `Đã lưu báo cáo giao hàng cho ${rowsToSave.length} mặt hàng.`);
      resetReportForm();
      closeDeliveryComposer();
      return true;
    } catch (error) {
      setStatusTone('red');
      setStatusMessage(getFriendlyFirebaseErrorMessage(error, 'Không lưu được báo cáo giao hàng.'));
      return false;
    } finally {
      deliverySaveInFlightRef.current = false;
      setIsSaving(false);
    }
  };

  const handleDeliveryEnterNext = (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const form = event.currentTarget.closest('form');
    const fields = Array.from(form?.querySelectorAll('[data-delivery-enter="true"]') || [])
      .filter(field => !field.disabled && field.offsetParent !== null);
    const currentIndex = fields.indexOf(event.currentTarget);
    const nextField = fields[currentIndex + 1];
    if (nextField) {
      nextField.focus();
      if (typeof nextField.select === 'function') nextField.select();
    }
  };


  if (!canViewDeliveryReports && !canCreateDeliveryReport) {
    return <div className="rounded-3xl border border-dashed border-slate-200 bg-white px-4 py-8 text-center">
      <Lock size={26} className="mx-auto" />
      <p className="mt-3 text-sm font-bold">Bạn chưa được cấp quyền báo cáo giao hàng.</p>
    </div>;
  }
  if (deliveryProjection.pending || deliveryProjection.error) {
    return <p className="p-4" data-hd-module-loading role={deliveryProjection.error ? 'alert' : 'status'} aria-busy={deliveryProjection.pending}>
      {deliveryProjection.error ? 'Không thể tổng hợp giao hàng. Vui lòng mở lại.' : 'Đang tải danh sách giao hàng…'}
    </p>;
  }

  const openScreen = (next, returnTo = 'overview') => {
    setStatusMessage('');
    setCashflowReturnScreen(returnTo);
    setReportScreen(next);
    deliveryOverviewRef.current?.scrollIntoView({ block: 'start' });
  };
  const startManualReport = () => {
    resetReportForm();
    setSelectedCustomerId('');
    setSelectedDispatchId('');
    setCustomerSearch('');
    setStatusMessage('');
    scrollToDeliveryReportForm();
  };
  const changeCollectionMethod = (method) => {
    setCollectedMethod(method);
    if (method === 'Ghi nợ') setCollectedAmount('');
    if (collectAsDebt && method !== 'Ghi nợ') setCollectedAmountManuallyEdited(false);
  };
  const updateCollectionAmount = (event) => {
    setCollectedAmountManuallyEdited(true);
    setCollectedAmount(parseInputCurrency(event.target.value));
  };
  const attachPhoto = (label, current, busy, onChange) => canUploadDeliveryPhoto && (
    <label>{busy ? 'Đang đọc ảnh…' : current ? label + ' · Đã đính kèm' : label}
      <input type="file" accept="image/*" onChange={event => void onChange(event.target.files?.[0])} />
    </label>
  );
  const amountField = (label, value, setValue) => (
    <label>{label}<input className="hd-driver-input" type="text" inputMode="numeric" value={formatInputCurrency(value)}
      onChange={event => setValue(parseInputCurrency(event.target.value))} placeholder="0 đ" /></label>
  );
  const status = statusMessage && <p className="hd-driver-note" data-tone={statusTone} role={statusTone === 'red' ? 'alert' : 'status'}>{statusMessage}</p>;
  const editCustomer = key => setSelectedReportCustomerKey(key);
  const cashflowIncome = cashflowEditor?.kind === 'income';
  const cashflowDraft = cashflowEditor?.draft;
  const cashflowBusy = isSaving || isReadingCashflowPhoto;
  const closeCashflowEditor = () => {
    if (cashflowBusy) return;
    setCashflowEditor(null);
    setStatusMessage('');
  };

  const visibleScreen = deliveryComposerOpen ? 'compose' : reportScreen;
  const anyOptionOpen = showShippingReportSection || showReturnReportSection || showExpenseReportSection;
  const returnSummary = [
    parseLooseQuantityValue(returnQuantity) > 0 && formatNumber(returnQuantity) + ' ' + returnQuantityUnit.toLocaleLowerCase('vi-VN'),
    parseLooseQuantityValue(returnWeight) > 0 && formatNumber(returnWeight) + ' kg',
  ].filter(Boolean).join(' · ');

  return <section ref={deliveryOverviewRef} className="hd-driver-workspace" data-screen={visibleScreen}>
    {!deliveryComposerOpen && reportScreen === 'overview' && <DeliveryOverview
      rows={overviewRows} pendingCount={basePendingReconciliationGroups.length}
      collected={groupedDeliveryCollectedTotal} expense={groupedDeliveryExpenseTotal} expanded={isReconciliationExpanded}
      format={formatCurrency} openScreen={openScreen} onOpen={handleOpenPendingReconciliationGroup}
      onExpand={toggleReconciliationExpanded} canCreate={canCreateDeliveryReport} onCreate={startManualReport}
      onBack={onGoBack} onFocusList={() => deliveryOverviewRef.current?.scrollIntoView({ block: 'start' })} />}

    {!deliveryComposerOpen && reportScreen === 'report' && <DeliveryReportScreen
      summary={reportScreenData} date={workingDate} onDateChange={event => setWorkingDate(event.target.value || getTodayString())}
      title={workingDate === getTodayString() ? 'Báo cáo hôm nay' : 'Báo cáo trong ngày'} format={formatCurrency}
      onBack={() => openScreen('overview')} openScreen={openScreen} onShare={handleShareDeliveryReportTable} />}

    {!deliveryComposerOpen && reportScreen === 'completed' && <DeliveryCompletedScreen
      rows={reportScreenData.completedGroups} dateLabel={formatCompactDateLabel(workingDate)}
      onBack={() => openScreen('report')} onOpen={editCustomer} />}

    {!deliveryComposerOpen && reportScreen === 'income' && <DeliveryIncomeScreen
      rows={reportScreenData.income} summary={reportScreenData} format={formatCurrency}
      onBack={() => openScreen(cashflowReturnScreen)} onOpen={editCustomer}
      onAdd={canRecordDeliveryIncome ? () => openCashflowEditor('income') : undefined}
      onEdit={row => openCashflowEditor('income', row)} onDelete={row => deleteDeliveryCashflow('income', row)} disabled={isSaving} />}

    {!deliveryComposerOpen && reportScreen === 'expense' && <DeliveryExpenseScreen
      rows={reportScreenData.expenses} summary={reportScreenData} format={formatCurrency}
      onBack={() => openScreen(cashflowReturnScreen)} onOpen={editCustomer}
      onAdd={canRecordDeliveryExpense ? () => openCashflowEditor('expense') : undefined}
      onEdit={row => openCashflowEditor('expense', row)} onDelete={row => deleteDeliveryCashflow('expense', row)} disabled={isSaving} />}

    {deliveryComposerOpen && <>
      <header className="hd-driver-banner">
        <DeliveryScreenHeader title={selectedCustomer?.name || 'Tạo báo cáo giao hàng'} onBack={isSaving ? undefined : closeDeliveryComposer}>
          {selectedCustomer && <>
            {selectedCustomerPhoneHref ? <a className="hd-driver-contact" href={selectedCustomerPhoneHref} aria-label={'Gọi ' + selectedCustomerPhone}><Phone size={21} /></a>
              : <span className="hd-driver-contact" aria-disabled="true" title="Chưa có số điện thoại"><Phone size={21} /></span>}
            {selectedCustomerLocationUrl ? <a className="hd-driver-contact" href={selectedCustomerLocationUrl} target="_blank" rel="noopener noreferrer"
              aria-label={'Mở vị trí ' + selectedCustomerLocationLabel}><MapPin size={21} /></a>
              : <span className="hd-driver-contact" aria-disabled="true" title="Chưa có vị trí"><MapPin size={21} /></span>}
          </>}
        </DeliveryScreenHeader>
      </header>

      <form ref={deliveryReportFormRef} onSubmit={handleSubmitReport} className="hd-driver-form">
        <div className="hd-driver-form-content">
          {!selectedCustomerId && <div className="hd-driver-card relative" data-search-zone="true">
            <label htmlFor="delivery-report-customer" className="sr-only">Họ tên khách hàng</label>
            <input id="delivery-report-customer" className="hd-driver-input" type="search" value={customerSearch}
              data-hd-search-input="true" onFocus={() => setShowCustomerList(true)}
              onChange={event => { setCustomerSearch(event.target.value); setShowCustomerList(true); }}
              placeholder="Chọn hoặc tìm khách hàng" />
            {showCustomerList && <div className="hd-driver-search-results">
              {filteredCustomerOptions.map(customer => <button key={customer.id} type="button" onClick={() => handleSelectCustomer(customer)}>
                <strong>{customer.name}</strong>
                <small className="block">{[customer.phone, customer.address].filter(Boolean).join(' · ')}</small>
              </button>)}
              {filteredCustomerOptions.length === 0 && <p className="hd-driver-empty">Không tìm thấy khách phù hợp.</p>}
            </div>}
          </div>}

          {selectedCustomerId && <>
            <section className="hd-driver-card hd-driver-lines" data-expanded={anyOptionOpen} aria-label="Sản phẩm giao">
              <datalist id="delivery-report-product-options">
                {products.filter(product => !product.isArchived).map(product => <option key={product.id} value={getProductShortName(product) || product.name} />)}
              </datalist>
              <div className="hd-driver-line hd-driver-line-head"><span>Sản phẩm</span>
                <span>{actualRows.some(row => !resolveActualRowPricingMeta(row).usesWeightPricing) ? 'SL thực tế' : anyOptionOpen ? 'SL (kg)' : 'Kg cân'}</span>
                <span>Giá</span><span>Thành tiền</span>
              </div>
              {actualRows.map(row => {
                const pricing = resolveActualRowPricingMeta(row);
                const label = row.productNameInput || 'Sản phẩm';
                const weight = row.actualWeight || row.expectedWeightKg || '';
                const quantity = row.actualQuantity || row.expectedQuantity || '';
                const amount = calculateDeliveryActualCollectionTotal([{
                  ...pricing, actualWeightKg: parseLooseQuantityValue(weight), actualQuantity: parseLooseQuantityValue(quantity),
                  actualQuantityUnit: pricing.usesWeightPricing ? row.actualQuantityUnit : pricing.pricingUnit,
                }]);
                return <div className="hd-driver-line" key={row.rowKey}>
                  {row.dispatchId ? <span className="hd-driver-product">{label}</span>
                    : <input className="hd-driver-input" list="delivery-report-product-options" value={row.productNameInput}
                      aria-label="Sản phẩm" placeholder="Loại hàng" data-delivery-enter="true" onKeyDown={handleDeliveryEnterNext}
                      onChange={event => {
                        const name = capitalizeFirst(event.target.value);
                        updateActualRow(row.rowKey, { productNameInput: name, productNameSnapshot: name });
                      }} />}
                  <input className="hd-driver-input hd-driver-quantity" type="text" inputMode="decimal"
                    aria-label={label + (pricing.usesWeightPricing ? ' · kg cân' : ' · số lượng ' + pricing.pricingUnit)}
                    placeholder={pricing.usesWeightPricing ? 'Kg' : pricing.pricingUnit} data-delivery-enter="true"
                    value={String(pricing.usesWeightPricing ? weight : quantity).replace('.', ',')}
                    onKeyDown={handleDeliveryEnterNext}
                    onChange={event => {
                      const value = event.target.value.replaceAll(',', '.');
                      updateActualRow(row.rowKey, pricing.usesWeightPricing ? { actualWeight: value }
                        : { actualQuantity: value, actualQuantityUnit: pricing.pricingUnit });
                    }} />
                  <span className="hd-driver-rate" title={'Giá theo ' + pricing.pricingUnit}>{pricing.unitPrice > 0 ? formatCurrency(pricing.unitPrice) : '–'}</span>
                  <strong>{formatCurrency(amount)}</strong>
                </div>;
              })}
              <div className="hd-driver-total"><span>Tiền hàng</span><strong>{formatCurrency(selectedCustomerCollectionHint)} đ</strong></div>
            </section>

            <section className="hd-driver-card" aria-label="Gửi xe, hàng trả và chi phí">
              <DeliveryOption id="hd-driver-shipping" label="Gửi xe khách" summary={showShippingReportSection ? shippingNote || 'Gửi nhà xe' : 'Giao tận nơi'}
                icon={Truck} active={showShippingReportSection} onChange={() => setShowShippingReportSection(value => !value)}>
                <label>Nhà xe / biển số<input className="hd-driver-input" value={shippingNote} placeholder="Tên nhà xe – biển số"
                  onChange={event => setShippingNote(event.target.value)} /></label>
                {(!canRecordDeliveryExpense || parseInputCurrency(shippingAmount) > 0) && amountField('Phí gửi xe đã ghi', shippingAmount, setShippingAmount)}
              </DeliveryOption>
              <DeliveryOption id="hd-driver-returns" label="Khách trả hàng" summary={showReturnReportSection ? returnSummary || 'Nhập hàng trả' : 'Không có'}
                icon={Undo2} active={showReturnReportSection} onChange={() => setShowReturnReportSection(value => !value)}>
                <div className="hd-driver-field-grid">
                  <label>{returnQuantityUnit.toLowerCase() === 'kg' ? 'Số lượng (kg)' : 'Số ' + returnQuantityUnit.toLocaleLowerCase('vi-VN')}<input className="hd-driver-input" inputMode="decimal"
                    value={String(returnQuantity).replace('.', ',')} onChange={event => setReturnQuantity(event.target.value.replace(',', '.'))} /></label>
                  <label>Số kg<input className="hd-driver-input" inputMode="decimal" value={String(returnWeight).replace('.', ',')}
                    onChange={event => setReturnWeight(event.target.value.replace(',', '.'))} /></label>
                </div>
                <label>Ghi chú<input className="hd-driver-input" value={returnNote} onChange={event => setReturnNote(event.target.value)} /></label>
                <details className="hd-driver-quantity-details"><summary>Đơn vị và ảnh hàng trả</summary>
                  <div className="hd-driver-fields"><label>Đơn vị<select className="hd-driver-input" value={returnQuantityUnit}
                    onChange={event => setReturnQuantityUnit(event.target.value)}>
                    {deliveryQuantityUnitOptions.map(unit => <option key={unit}>{unit}</option>)}
                  </select></label>{attachPhoto('Ảnh hàng trả', returnPhotoUrl, isReadingReturnPhoto, handleReturnPhotoChange)}</div>
                </details>
              </DeliveryOption>
              {canRecordDeliveryExpense && <DeliveryOption id="hd-driver-expenses" label={showExpenseReportSection ? 'Chi phí' : 'Phí vào bãi'}
                summary={deliveryFeeTotal > 0 ? formatCurrency(deliveryFeeTotal) + ' đ' + (chargeFeesToCustomer ? ' · khách chịu' : '') : 'Không có'}
                icon={Wallet} active={showExpenseReportSection} onChange={() => setShowExpenseReportSection(value => !value)}>
                <div className="hd-driver-field-grid">
                  {amountField(deliveryExpenseCategory || 'Phí vào bãi', deliveryExpenseAmount, setDeliveryExpenseAmount)}
                  {amountField('Phí gửi xe', shippingFee, setShippingFee)}
                </div>
                <button type="button" className="hd-driver-switch-row" role="switch" aria-checked={chargeFeesToCustomer} onClick={() => setChargeFeesToCustomer(value => !value)}>
                  <span>Tính vào tiền khách</span><span className="hd-driver-switch" aria-hidden="true" />
                </button>
                <small>Cộng vào tổng phải thu của khách.</small>
              </DeliveryOption>}
            </section>

            {canRecordDeliveryIncome && <section className="hd-driver-card" aria-label="Thu tiền">
              {anyOptionOpen && <strong className="mb-2 block">Thu tiền</strong>}
              <div className="hd-driver-amounts">
                <div><span>Tiền hàng</span><b>{formatCurrency(selectedCustomerCollectionHint)}</b></div>
                {priorDebtAmount > 0 && <div><span>Nợ cũ</span><b className="hd-driver-amber">+ {formatCurrency(priorDebtAmount)}</b></div>}
                {showReturnReportSection && returnSummary && <div><span>Hàng trả</span><b>Chờ đối chiếu</b></div>}
                {chargeFeesToCustomer && deliveryFeeTotal > 0 && <div><span>Chi phí khách chịu</span><b>+ {formatCurrency(deliveryFeeTotal)}</b></div>}
                <div className="hd-driver-total"><b>{anyOptionOpen ? 'Tổng phải thu' : 'Phải thu'}</b><strong>{formatCurrency(amountToCollect)} đ</strong></div>
              </div>
              <div className="hd-driver-methods" role="group" aria-label="Hình thức thu">
                {['Tiền mặt', 'Chuyển khoản', 'Ghi nợ'].map(method => <button key={method} type="button"
                  aria-pressed={collectedMethod === method} onClick={() => changeCollectionMethod(method)}>{method}</button>)}
              </div>
              {!collectAsDebt && <div className="hd-driver-collection-input">
                <label htmlFor="hd-driver-collected">{anyOptionOpen ? 'Thực thu' : 'Khách trả'}</label>
                <input id="hd-driver-collected" className="hd-driver-input" inputMode="numeric" value={formatInputCurrency(collectedAmount)}
                  onChange={updateCollectionAmount} placeholder="0" /><span>đ</span>
              </div>}
              {outstandingDeliveryAmount > 0 && <div className="hd-driver-balance">
                <span>{collectAsDebt ? 'Ghi nợ' : parseInputCurrency(collectedAmount) > 0 ? 'Trả 1 phần · còn nợ lại' : 'Chưa thu'}</span><strong>{formatCurrency(outstandingDeliveryAmount)} đ</strong>
              </div>}
            </section>}

            <details className="hd-driver-quantity-details">
              <summary>Số lượng và ghi chú giao hàng</summary>
              <div className="hd-driver-fields hd-driver-card">
                {actualRows.map(row => <div className="hd-driver-field-grid" key={row.rowKey}>
                  <label>{(row.productNameInput || 'Mặt hàng') + ' · Số lượng'}
                    <input className="hd-driver-input" inputMode="decimal" value={String(row.actualQuantity ?? '').replace('.', ',')}
                      onChange={event => updateActualRow(row.rowKey, { actualQuantity: event.target.value.replace(',', '.') })} /></label>
                  <label>Số bọc / kiện<input className="hd-driver-input" inputMode="decimal" value={String(row.actualPackageCount ?? '').replace('.', ',')}
                    onChange={event => updateActualRow(row.rowKey, { actualPackageCount: event.target.value.replace(',', '.') })} /></label>
                </div>)}
                <label>Ghi chú giao hàng<input className="hd-driver-input" value={note} onChange={event => setNote(event.target.value)} /></label>
                {attachPhoto('Ảnh giao hàng', photoUrl, isReadingPhoto, handlePhotoChange)}
              </div>
            </details>
          </>}
        </div>
        {status}
        <footer className="hd-driver-form-footer">
          {editingReportId && canDeleteDeliveryReport && <button className="hd-driver-secondary" type="button" disabled={isSaving} onClick={handleDeleteDeliveryReport}>Xóa báo cáo</button>}
          <button className="hd-driver-primary" type="submit" disabled={isSaving || (editingReportId ? !canEditDeliveryReport : !canCreateDeliveryReport)}>
            <Check size={21} />{isSaving ? 'Đang lưu…' : editingReportId ? 'Cập nhật báo cáo' : 'Xác nhận đã giao'}
          </button>
        </footer>
      </form>
    </>}

    {!deliveryComposerOpen && !cashflowEditor && status}

    {cashflowEditor && <div className="hd-driver-overlay" onClick={closeCashflowEditor}>
      <form className="hd-driver-expense-dialog" role="dialog" aria-modal="true" aria-labelledby="hd-driver-cashflow-title"
        onClick={event => event.stopPropagation()} onSubmit={event => {
          event.preventDefault();
          void saveDeliveryCashflow(cashflowEditor);
        }}>
        <div className="flex justify-between items-center gap-2">
          <h2 id="hd-driver-cashflow-title">{cashflowEditor.row ? 'Sửa khoản ' : 'Thêm khoản '}{cashflowIncome ? 'thu' : 'chi'}</h2>
          <button type="button" aria-label="Đóng" disabled={cashflowBusy} onClick={closeCashflowEditor}><X size={22} /></button>
        </div>
        <fieldset className="hd-driver-fields" disabled={cashflowBusy}>
          {cashflowIncome && <label>Khách hàng
            <select required aria-label="Khách hàng" className="hd-driver-input" value={cashflowDraft.customerId}
              disabled={Boolean(cashflowEditor.row?.report)} onChange={event => updateCashflowDraft('customerId', event.target.value)}>
              <option value="">Chọn khách hàng</option>
              {customers.filter(customer => !customer.isArchived || customer.id === cashflowDraft.customerId).map(customer => (
                <option key={customer.id} value={customer.id}>{customer.name}</option>
              ))}
            </select>
          </label>}
          {amountField('Số tiền', cashflowDraft.amount, value => updateCashflowDraft('amount', value))}
          {cashflowIncome ? <label>Hình thức thu
            <select aria-label="Hình thức thu" className="hd-driver-input" value={cashflowDraft.method} onChange={event => updateCashflowDraft('method', event.target.value)}>
              <option>Tiền mặt</option><option>Chuyển khoản</option>
            </select>
          </label> : <>
            <datalist id="hd-driver-expense-categories">
              {deliveryStandaloneExpenseOptions.map(option => <option key={option} value={option} />)}
            </datalist>
            <label>Loại chi<input className="hd-driver-input" list="hd-driver-expense-categories" value={cashflowDraft.category}
              onChange={event => updateCashflowDraft('category', event.target.value)} placeholder="Ví dụ Xăng dầu" /></label>
            {Boolean(cashflowEditor.row?.report?.deliveryShippingExpenseAmount) && amountField('Phí gửi xe trong khoản chi',
              cashflowDraft.shipping, value => updateCashflowDraft('shipping', value))}
            {deliveryAssetOptions.length > 0 && !cashflowEditor.row?.report && <label>Xe / tài sản
              <select className="hd-driver-input" value={cashflowDraft.assetId}
                onChange={event => updateCashflowDraft('assetId', event.target.value)}>
                <option value="">Không gắn xe / tài sản</option>
                {deliveryAssetOptions.map(asset => <option value={asset.id} key={asset.id}>{formatDeliveryAssetOptionLabel(asset)}</option>)}
              </select>
            </label>}
          </>}
          <label>Ghi chú<input className="hd-driver-input" value={cashflowDraft.note} onChange={event => updateCashflowDraft('note', event.target.value)} /></label>
          {!cashflowIncome && attachPhoto('Ảnh chứng từ', cashflowDraft.photoUrl, isReadingCashflowPhoto, handleCashflowPhotoChange)}
        </fieldset>
        {status}
        <button type="submit" className="hd-driver-primary" disabled={cashflowBusy}>
          {isSaving ? 'Đang lưu…' : cashflowEditor.row ? 'Cập nhật' : 'Lưu khoản ' + (cashflowIncome ? 'thu' : 'chi')}
        </button>
      </form>
    </div>}

    {selectedReportCustomerGroup && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/45 px-4 py-6 backdrop-blur-sm"
          onClick={() => setSelectedReportCustomerKey('')}
        >
          <div
            role="dialog" aria-modal="true" aria-label="Chi tiết báo cáo" className="max-h-[86vh] w-full max-w-md overflow-y-auto rounded-[28px] bg-white p-4 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-emerald-600">Chi tiết báo cáo</p>
                <h3 className="mt-1 truncate text-xl font-black text-slate-900">{selectedReportCustomerGroup.customerName}</h3>
                <p className="mt-1 text-xs font-semibold text-slate-400">{formatCompactDateLabel(workingDate)} • {selectedReportCustomerGroup.reports.length} phiếu</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReportCustomerKey('')}
                aria-label="Đóng chi tiết báo cáo"
                className="shrink-0 rounded-full bg-slate-100 p-2 text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {selectedReportCustomerGroup.reports.map(report => {
                const product = productLookup.get(report.productId);
                const status = getDeliveryReportWeightStatus(report);
                const productLabel = getCompactProductName(product || { name: report.productNameSnapshot }) || report.productNameSnapshot || 'Hàng hóa';
                const returnPieces = [
                  parseLooseQuantityValue(report.returnWeightKg) > 0 ? `${formatNumber(report.returnWeightKg)} kg trả` : '',
                  parseLooseQuantityValue(report.returnQuantity) > 0 ? `${formatNumber(report.returnQuantity)} ${report.returnQuantityUnit || 'đv'} trả` : ''
                ].filter(Boolean);
                return (
                  <div key={report.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-black text-slate-900">{productLabel}</p>
                        <p className="mt-1 text-xs font-semibold text-slate-500">
                          {parseLooseQuantityValue(report.actualWeightKg) > 0 ? `${formatNumber(report.actualWeightKg)} kg` : 'Chưa nhập kg'}
                          {parseLooseQuantityValue(report.actualQuantity) > 0 ? ` • ${formatNumber(report.actualQuantity)} ${report.actualQuantityUnit || report.expectedQuantityUnit || 'đv'}` : ''}
                          {parseLooseQuantityValue(report.actualPackageCount) > 0 ? ` • ${formatNumber(report.actualPackageCount)} ${report.actualPackageUnit || 'Bọc'}` : ''}
                        </p>
                        {report.returnNote && <p className="mt-1 text-xs text-slate-600">{report.returnNote}</p>}
                        {returnPieces.length > 0 && <p className="mt-1 text-xs font-bold text-orange-600">{returnPieces.join(' • ')}</p>}
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-black ${status.isMismatch ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        {status.isMismatch ? `Lệch ${formatNumber(Math.abs(status.diff))} kg` : 'Khớp'}
                      </span>
                    </div>
                    <div className={`mt-3 grid gap-2 ${canDeleteDeliveryReport ? 'grid-cols-2' : 'grid-cols-1'}`}>
                      {canEditDeliveryReport && <button
                        type="button"
                        onClick={() => {
                          setSelectedReportCustomerKey('');
                          handleStartEditReport(report);
                        }}
                        className="rounded-xl bg-emerald-500 px-3 py-2.5 text-xs font-black text-white"
                      >
                        Sửa báo cáo
                      </button>}
                      {canDeleteDeliveryReport && (
                        <button
                          type="button"
                          onClick={() => archiveDeliveryReport(report.id)}
                          disabled={isSaving}
                          className="rounded-xl bg-red-50 px-3 py-2.5 text-xs font-black text-red-600 disabled:opacity-60"
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
  </section>;
}
  return DeliveryReportView;
}
