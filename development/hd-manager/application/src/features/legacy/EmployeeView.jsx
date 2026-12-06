import SectionSelector from '../../design-system/SectionSelector.jsx';
import { lazy, Suspense, useState, useEffect, useMemo, useRef } from "react";
import { withSalesRevenueIndex } from "../../utils/salesRevenuePeriod.js";
import { summarizeEmployeeSalesRevenueForMonth } from "../../utils/salesRevenuePeriod.js";
import { normalizeCompanyDepartments, removeCompanyDepartment, upsertCompanyDepartment } from "../../utils/companyDepartments.js";
import { buildEmployeePayrollPolicyUpdate, getEmployeePayrollPolicyHistory } from "../../utils/payrollPolicyHistory.js";
import { Plus, X, ChevronRight, ChevronLeft, ChevronDown, Edit3, Trash2, CalendarDays, Building, Save, Eye, EyeOff, Copy, Info, LockKeyhole, Check } from "lucide-react";
import EmployeeBankQr from "../employees/EmployeeBankQr.jsx";
import { ProfileAccordion, ProfileBonusCards, ProfileDocumentSections, ProfileInput, ProfileInsurance, ProfileLeaveCard, ProfilePersonalFields } from '../employees/EmployeeProfileExtras.jsx';
import { employeeCommitments, employmentLabels, normalizeEmployeeProfileDetails, profileDate, profileMoney, profileSalary, profileShiftMinutes } from '../employees/employeeProfileDetails.js';
import CommissionTierEditor from '../employees/CommissionTierEditor.jsx';
import CommissionPolicyEditor from '../employees/CommissionPolicyEditor.jsx';
import {commissionPolicyToDraft,commissionPolicySavePatch,createCommissionPolicyDraft,parseCommissionPercent} from '../../utils/commissionPolicy.js';
import {commissionTiersToDraft,commissionTiersFromDraft,preserveCommissionPolicyFields} from '../../utils/salesCommissionTiers.js';
import { createPortal } from "react-dom";
import { copyTextToClipboard } from '../customers/productCRMShared.jsx';
import { getWorkRoleMonthEntries, getWorkRoleRecord } from '../../utils/attendanceWorkRoles.js';
import '../employees/employee-profile.css';

const EmployeeContractDraft = lazy(() => import('../employees/EmployeeContractDraft.jsx'));
// Transitional bundle boundary. Only stable local module bindings are injected;
// all actor/company/business data continues to arrive through current props.
// Generated binding contract is checked against the real source AST.
export function createEmployeeView(runtime) {
  const {AccessDeniedView,BANK_ID_OPTIONS,DEFAULT_ATTENDANCE_LOCATION_RADIUS_METERS,DEFAULT_LATE_PENALTY_TIERS,DEPARTMENT_ACCOUNT_OPTIONS,EMPLOYEE_DOCUMENT_MAX_BYTES,EMPLOYEE_DOCUMENT_TOTAL_MAX_BYTES,EMPLOYEE_PEER_REVIEW_CRITERIA,HolidayConfigCard,buildCustomerLocationFromPosition,buildDefaultEmployeeReviewCriteriaScores,buildLocalPaymentQrDataUrl,buildVietQrEmvPayload,capitalizeFirst,clampEmployeeReviewStar,createEmployeeFormState,employeeRevenueProjectionCache,formatCommissionPercentInput,formatInputCurrency,formatShiftRangeLabel,getEmployeeAttendanceLocationSettings,getEmployeeAvatarUrl,getEmployeeDocumentTypeLabel,getEmployeeLatePenaltyTiers,getEmployeePositionLabel,getEmployeePositionSummary,getEmployeeReviewCriteriaAverage,getEntityTimestamp,getFriendlyFirebaseErrorMessage,getPositionShiftDefaults,getSalesLeaderId,getTodayString,isEmployeeSalesPosition,isOvernightShiftRange,isOwnerPosition,isSalesCollaboratorPosition,isSalesPosition,isSameLoginPhone,normalizeAttendanceFixedLocation,normalizeEmployeeDocuments,normalizeEmployeePosition,normalizeEmployeePositionList,normalizeEmployeeRoleSalaryComponents,normalizeLatePenaltyTiers,normalizeTimeInputValue,parseCommissionPercentInput,parseCustomerLocationInput,parseInputCurrency,parseLooseMoneyValue,parseMinutesInput,readFileAsDataUrl,readImageFileAsDataUrl,requestPreciseAttendanceLocation,resolveEmployeeShiftPolicy,saveBlobFile,shareBlobFile,toTitleCase} = runtime;
  function EmployeeView({
  showSettings = false,
  setShowSettings = () => {},
  isVpsMode = false,
  currentEmployee = null,
  currentCompany = {},
  employees,
  customers = [],
  attendance = {},
  complaints = null,
  attendanceLoaded = false,
  complaintsLoaded = false,
  orders = [],
  deliveryReports = [],
  employeeReviews = [],
  assets = [],
  assetCostLogs = [],
  holidays = [],
  onAddEmployee,
  onEditEmployee,
  onLoadEmployeePrivateDetails,
  calculateAttendanceTiming,
  onDeleteEmployee,
  onAddEmployeeReview,
  onAddHoliday,
  onDeleteHoliday,
  onUpdateCompanySettings,
  isSuperAdmin,
  canViewEmployees = false,
  canCreateEmployee = false,
  quickActionIntent = null,
  onQuickActionHandled = () => {},
  canEditEmployee = false,
  canDeleteEmployee = false,
  canEditEmployeeSalaryPolicy = false,
  canEditEmployeeShiftPolicy = false,
  canEditEmployeeLatePenaltyPolicy = false,
  canEditEmployeeEarlyOvertimePolicy = false,
  canManageEmployeeDocuments = false,
  canCreateSalesCollaborator = false,
  canAssignSalesLeader = false,
  canViewEmployeeReviews = false,
  canCreateEmployeeReview = false,
  canViewAllEmployeeReviews = false,
  canManageHolidayConfig = false,
  canResetEmployeePassword = false,
  showDepartmentFilter = false,
  onCloseDepartmentFilter,
  onResetEmployeePassword
}) {
  const employeeAvatarInputRef = useRef(null);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const employeeDocumentInputRef = useRef(null);
  const [showForm, setShowForm] = useState(false);
  const [editingEmp, setEditingEmp] = useState(null);
  const [empData, setEmpData] = useState(createEmployeeFormState());
  const employeeSaveInFlightRef = useRef(false);
  const employeeCreateRequestIdRef = useRef('');
  const [isSavingEmployee, setIsSavingEmployee] = useState(false);
  const [employeeStatus, setEmployeeStatus] = useState('');
  const [resettingEmployeeId, setResettingEmployeeId] = useState('');
  const [temporaryEmployeePassword, setTemporaryEmployeePassword] = useState('');
  const [showEmployeePassword, setShowEmployeePassword] = useState(false);
  const employeeCredentialSession = useRef(0);
  const employeeResetPending = useRef(false);
  useEffect(() => {
    employeeCredentialSession.current += 1;
    setTemporaryEmployeePassword('');
    setShowEmployeePassword(false);
    return () => { employeeCredentialSession.current += 1; };
  }, [editingEmp?.id, showForm, canResetEmployeePassword]);
  const [avatarUploadEmp, setAvatarUploadEmp] = useState(null);
  const [documentUploadEmp, setDocumentUploadEmp] = useState(null);
  const [documentUploadType, setDocumentUploadType] = useState('id_card');
  const [companyDepartmentNameDraft, setCompanyDepartmentNameDraft] = useState('');
  const [editingCompanyDepartmentId, setEditingCompanyDepartmentId] = useState('');
  const [companyDepartmentStatus, setCompanyDepartmentStatus] = useState('');
  const [isSavingCompanyDepartment, setIsSavingCompanyDepartment] = useState(false);
  const [profileSection, setProfileSection] = useState('identity');
  const [privateProfile, setPrivateProfile] = useState(null);
  const privateProfileTicket = useRef(0);
  const privateFileInFlight = useRef(null);
  const [showContractDraft, setShowContractDraft] = useState(false);
  const [showSalaryAdjustment, setShowSalaryAdjustment] = useState(false);
  const [bankCopyFeedback, setBankCopyFeedback] = useState('');
  const [employeeSettingsSection, setEmployeeSettingsSection] = useState('');
  const [reviewMonth, setReviewMonth] = useState(getTodayString().slice(0, 7));
  const salesRevenueMonth = getTodayString().slice(0, 7);
  const [reviewTargetEmp, setReviewTargetEmp] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewCriteriaScores, setReviewCriteriaScores] = useState(() => buildDefaultEmployeeReviewCriteriaScores(5));
  const [reviewReason, setReviewReason] = useState('');
  const [reviewStatus, setReviewStatus] = useState('');
  const isEditingOwner = Boolean(editingEmp) && (editingEmp.role === 'super_admin' || isOwnerPosition(editingEmp.position));
  const editingEmployeeId = editingEmp?.id || '';
  const salesManagerOptions = useMemo(
    () => (employees || [])
      .filter(emp => !emp?.isArchived && emp.id !== editingEmployeeId && isEmployeeSalesPosition(emp))
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'vi')),
    [employees, editingEmployeeId]
  );
  const employeeRevenueScope = JSON.stringify([currentEmployee?.companyId || '',currentEmployee?.id || '',isSuperAdmin,canViewEmployees,salesRevenueMonth]);
  const salesRevenueRows = useMemo(() => {
    const cached = Array.isArray(employees) && Array.isArray(orders) && Array.isArray(customers)
      ? employeeRevenueProjectionCache([employees,orders,customers],employeeRevenueScope) : {complete:false};
    if (cached.complete) return cached.value;
    const rows = withSalesRevenueIndex(() => (employees || [])
      .filter(emp => !emp?.isArchived && isEmployeeSalesPosition(emp))
      .map(emp => ({
        employee: emp,
        summary: summarizeEmployeeSalesRevenueForMonth({
          employeeId: emp.id,
          orders,
          customers,
          monthKey: salesRevenueMonth
        })
      })));
    cached.value = rows;
    cached.complete = true;
    return rows;
  }, [customers, employees, orders, salesRevenueMonth,employeeRevenueScope]);
  const salesRevenueByEmployeeId = useMemo(
    () => new Map(salesRevenueRows.map(row => [row.employee.id, row.summary])),
    [salesRevenueRows]
  );
  useEffect(() => {
    if (!showSettings) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setEmployeeSettingsSection('');
        setShowSettings(false);
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [setShowSettings, showSettings]);
  const selectedSecondaryPositions = normalizeEmployeePositionList(empData.secondaryPositions)
    .filter(position => position && position !== normalizeEmployeePosition(empData.position) && !isOwnerPosition(position));
  const profileIsDriver = normalizeEmployeePosition(empData.position) === 'Tài xế' || selectedSecondaryPositions.includes('Tài xế');
  const draftEmployeeShape = {
    position: empData.position,
    secondaryPositions: selectedSecondaryPositions,
    roleSalaryComponents: empData.roleSalaryComponents
  };
  const isSalesAccountDraft = isEmployeeSalesPosition(draftEmployeeShape);
  const isSalesCollaboratorDraft = isSalesCollaboratorPosition(empData.position);
  const commissionInProfile = isSalesAccountDraft && !isSalesPosition(empData.position) && !isSalesCollaboratorDraft;
  const canUsePrivateProfile = Boolean(editingEmp && canEditEmployee && canManageEmployeeDocuments && !isVpsMode && onLoadEmployeePrivateDetails);
  const activePrivateProfile = canUsePrivateProfile && privateProfile?.employeeId === editingEmp.id ? privateProfile : null;
  const profileDetails = activePrivateProfile?.draft;
  const profileSections = [
    ['identity', 'Hồ sơ'], ['shift', 'Ca làm'],
    ...(!isSalesCollaboratorDraft ? [['salary', 'Lương'], ['overtime', 'Thưởng phạt']] : []),
    ...(canUsePrivateProfile ? [['insurance', 'BH·Thuế']] : []), ['bank', 'NH'],
    ...(isSalesAccountDraft && (!commissionInProfile || profileSection === 'commission') ? [['commission', 'Hoa hồng']] : []),
  ];
  const selectedSection = profileSections.some(([key]) => key === profileSection) ? profileSection : 'identity';
  const sectionProps = key => ({'data-editor-section': key, hidden: Boolean(editingEmp) && selectedSection !== key});

  const canWriteCurrentEmployee = editingEmp ? canEditEmployee : canCreateEmployee;
  const canManageDocuments = canEditEmployee && canManageEmployeeDocuments;
  const canManageSalaryPolicy = canWriteCurrentEmployee && canEditEmployeeSalaryPolicy && !isSalesCollaboratorDraft;
  const canManageCommission = canWriteCurrentEmployee && canEditEmployeeSalaryPolicy;
  const canManageShiftPolicy = canWriteCurrentEmployee && canEditEmployeeShiftPolicy && !isSalesCollaboratorDraft;
  const canManageLatePenaltyPolicy = canWriteCurrentEmployee && canEditEmployeeLatePenaltyPolicy && !isSalesCollaboratorDraft;
  const canManageEarlyOvertimePolicy = canWriteCurrentEmployee && canEditEmployeeEarlyOvertimePolicy && !isSalesCollaboratorDraft;
  const today = getTodayString();
  const salaryPreview = editingEmp ? profileSalary(empData, today) : null;
  const shiftMinutes = profileShiftMinutes(empData.shiftStart, empData.shiftEnd);
  const salaryMonth = today.slice(0, 7);
  const salaryMonthDays = Number(empData.salaryMonthDays) || new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0).getDate();
  const salaryHistory = useMemo(() => selectedSection === 'salary' && editingEmp
    ? getEmployeePayrollPolicyHistory(editingEmp).filter(policy => !policy.supersededAt).slice(-5).reverse() : [], [editingEmp, selectedSection]);
  const daysOfLeave = useMemo(() => {
    if (!editingEmployeeId || !attendanceLoaded || selectedSection !== 'shift') return null;
    return Object.entries(attendance || {}).filter(([key, record]) => key.endsWith(`_${editingEmployeeId}`)
      && key.startsWith(today.slice(0, 4)) && key.slice(0, 10) <= today
      && getWorkRoleRecord(record, editingEmp.position)?.status === 'leave').length;
  }, [attendance, attendanceLoaded, editingEmployeeId, editingEmp, selectedSection, today]);
  const bonusLateMinutes = useMemo(() => {
    if (!editingEmp || !attendanceLoaded || !calculateAttendanceTiming || selectedSection !== 'overtime') return null;
    return getWorkRoleMonthEntries(attendance, editingEmp, editingEmp.position, salaryMonth, calculateAttendanceTiming)
      .filter(entry => entry.checkIn && entry.date <= today).map(entry => entry.lateMinutes);
  }, [attendance, attendanceLoaded, calculateAttendanceTiming, editingEmp, salaryMonth, selectedSection, today]);

  const loadPrivateProfile = async employeeId => {
    const ticket = ++privateProfileTicket.current;
    setPrivateProfile({ employeeId, loading: true });
    try {
      const saved = await onLoadEmployeePrivateDetails(employeeId);
      if (ticket !== privateProfileTicket.current) return;
      const draft = normalizeEmployeeProfileDetails(saved.details);
      const attachments = Array.isArray(saved.attachments) ? saved.attachments : [];
      setPrivateProfile({ employeeId, revision: saved.revision, original: JSON.stringify({ draft, attachments }), draft, attachments });
    } catch (error) {
      if (ticket === privateProfileTicket.current) setPrivateProfile({ employeeId, error: getFriendlyFirebaseErrorMessage(error, 'Không thể mở hồ sơ riêng tư.') });
    }
  };
  const changeProfileDetail = (field, value) => {
    setPrivateProfile(current => current?.draft ? { ...current, draft: { ...current.draft, [field]: value } } : current);
  };
  const addPrivateAttachment = async (type, file) => {
    if (!profileDetails || privateFileInFlight.current || employeeSaveInFlightRef.current) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type) || (type.startsWith('citizen-') && file.type === 'application/pdf')) {
      setEmployeeStatus('Chọn tệp PDF hoặc ảnh JPG, PNG, WebP phù hợp với mục giấy tờ.');
      return;
    }
    const remaining = activePrivateProfile.attachments.filter(item => item.type !== type).reduce((total, item) => total + item.size, 0);
    if (file.size > EMPLOYEE_DOCUMENT_MAX_BYTES || remaining + file.size > 550 * 1024) {
      setEmployeeStatus('Mỗi tệp tối đa 450 KB. Tổng dung lượng giấy tờ tối đa 550 KB.');
      return;
    }
    const ticket = privateProfileTicket.current;
    const pending = {};
    privateFileInFlight.current = pending;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (ticket !== privateProfileTicket.current) return;
      const attachment = { type, size: file.size, dataUrl, fileName: file.name.slice(0, 160) };
      setPrivateProfile(current => ({ ...current, attachments: [...current.attachments.filter(item => item.type !== type), attachment] }));
      setEmployeeStatus('Đã thêm tệp. Bấm Lưu thay đổi để lưu cùng hồ sơ.');
    } catch (error) {
      if (ticket === privateProfileTicket.current) setEmployeeStatus(getFriendlyFirebaseErrorMessage(error, 'Không thể đọc tệp giấy tờ.'));
    } finally {
      if (privateFileInFlight.current === pending) privateFileInFlight.current = null;
    }
  };
  const canUseEmployeeReviews = Boolean(canViewEmployeeReviews || canCreateEmployeeReview || canViewAllEmployeeReviews);
  const canOpenEmployeeModule = Boolean(
    isSuperAdmin ||
    canViewEmployees ||
    canCreateEmployee ||
    canEditEmployee ||
    canDeleteEmployee ||
    canEditEmployeeSalaryPolicy ||
    canEditEmployeeShiftPolicy ||
    canEditEmployeeLatePenaltyPolicy ||
    canEditEmployeeEarlyOvertimePolicy ||
    canManageEmployeeDocuments ||
    canCreateSalesCollaborator ||
    canAssignSalesLeader ||
    canManageHolidayConfig ||
    canUseEmployeeReviews
  );
  const employeeDepartmentOptions = useMemo(() => {
    const canKeepCurrentCollaborator = isSalesCollaboratorPosition(empData.position);
    const options = normalizeCompanyDepartments([
      ...DEPARTMENT_ACCOUNT_OPTIONS,
      ...normalizeCompanyDepartments(currentCompany?.employeeDepartments)
        .map(department => normalizeEmployeePosition(department.name)),
    ]).map(department => department.name).filter(option => !isOwnerPosition(option));
    if (canCreateSalesCollaborator || canKeepCurrentCollaborator) return options;
    return options.filter(option => !isSalesCollaboratorPosition(option));
  }, [canCreateSalesCollaborator, empData.position, currentCompany?.employeeDepartments]);
  const companyDepartments = useMemo(
    () => normalizeCompanyDepartments(currentCompany?.employeeDepartments),
    [currentCompany?.employeeDepartments],
  );
  const companyDepartmentById = useMemo(
    () => new Map(normalizeCompanyDepartments([
      ...companyDepartments,
      ...DEPARTMENT_ACCOUNT_OPTIONS,
    ]).map((department) => [department.id, department])),
    [companyDepartments],
  );
  const getEmployeeCompanyDepartment = (employee) => {
    const departmentId = `${employee?.companyDepartmentId || ''}`;
    const matchedById = companyDepartmentById.get(departmentId);
    if (matchedById) return matchedById;
    const legacyName = `${employee?.companyDepartmentName || employee?.companyDepartment || ''}`.trim();
    return companyDepartments.find(
      (department) => department.name.localeCompare(legacyName, 'vi', { sensitivity: 'base' }) === 0,
    );
  };
  const canManageCompanyDepartments = Boolean(isSuperAdmin || canEditEmployee);
  const handleSaveCompanyDepartment = async (event) => {
    event.preventDefault();
    if (!canManageCompanyDepartments || isSavingCompanyDepartment) return;
    const result = upsertCompanyDepartment(companyDepartments, {
      id: editingCompanyDepartmentId,
      name: companyDepartmentNameDraft,
      now: new Date().toISOString(),
      nextId: `department_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    });
    if (result.error) {
      setCompanyDepartmentStatus(result.error);
      return;
    }
    setIsSavingCompanyDepartment(true);
    setCompanyDepartmentStatus('');
    try {
      const saved = await onUpdateCompanySettings?.({ employeeDepartments: result.departments });
      if (!saved || saved.success === false)
        throw new Error(saved?.message || 'Không thể lưu bộ phận công ty.');
      setCompanyDepartmentNameDraft('');
      setEditingCompanyDepartmentId('');
      setCompanyDepartmentStatus('Đã lưu bộ phận công ty.');
    } catch (error) {
      setCompanyDepartmentStatus(
        getFriendlyFirebaseErrorMessage(error, 'Không thể lưu bộ phận công ty.'),
      );
    } finally {
      setIsSavingCompanyDepartment(false);
    }
  };
  const handleRemoveCompanyDepartment = async (departmentId) => {
    if (!canManageCompanyDepartments || isSavingCompanyDepartment) return;
    const assignedDepartmentIds = (employees || [])
      .filter((employee) => !employee?.isArchived)
      .map((employee) => getEmployeeCompanyDepartment(employee)?.id || '');
    const result = removeCompanyDepartment(companyDepartments, {
      id: departmentId,
      assignedDepartmentIds,
    });
    if (result.error) {
      setCompanyDepartmentStatus(result.error);
      return;
    }
    setIsSavingCompanyDepartment(true);
    setCompanyDepartmentStatus('');
    try {
      const saved = await onUpdateCompanySettings?.({ employeeDepartments: result.departments });
      if (!saved || saved.success === false)
        throw new Error(saved?.message || 'Không thể xóa bộ phận công ty.');
      if (editingCompanyDepartmentId === departmentId) {
        setEditingCompanyDepartmentId('');
        setCompanyDepartmentNameDraft('');
      }
      setCompanyDepartmentStatus('Đã xóa bộ phận công ty.');
    } catch (error) {
      setCompanyDepartmentStatus(
        getFriendlyFirebaseErrorMessage(error, 'Không thể xóa bộ phận công ty.'),
      );
    } finally {
      setIsSavingCompanyDepartment(false);
    }
  };
  const draftLatePenaltyTiers = normalizeLatePenaltyTiers(empData.latePenaltyTiers);
  const updateLatePenaltyTier = (index, patch) => {
    if (!canManageLatePenaltyPolicy) return;
    setEmpData(prev => {
      const tiers = normalizeLatePenaltyTiers(prev.latePenaltyTiers);
      tiers[index] = { ...tiers[index], ...patch };
      return { ...prev, latePenaltyTiers: tiers };
    });
  };

  const addLatePenaltyTier = () => {
    if (!canManageLatePenaltyPolicy) return;
    setEmpData(prev => {
      const tiers = normalizeLatePenaltyTiers(prev.latePenaltyTiers);
      const nextLateMinutes = (tiers[tiers.length - 1]?.lateMinutes || 0) + 30;
      return {
        ...prev,
        latePenaltyTiers: [
          ...tiers,
          { id: `late_${Date.now()}`, lateMinutes: nextLateMinutes, penaltyAmount: 0, action: 'fine' }
        ]
      };
    });
  };

  const removeLatePenaltyTier = (index) => {
    if (!canManageLatePenaltyPolicy) return;
    setEmpData(prev => {
      const tiers = normalizeLatePenaltyTiers(prev.latePenaltyTiers).filter((_, tierIndex) => tierIndex !== index);
      return { ...prev, latePenaltyTiers: tiers.length > 0 ? tiers : DEFAULT_LATE_PENALTY_TIERS };
    });
  };

  const getRoleSalaryInputValue = (position) => {
    const normalized = normalizeEmployeePosition(position);
    const row = (empData.roleSalaryComponents || []).find(item => normalizeEmployeePosition(item?.position) === normalized);
    return row?.amount ?? '';
  };

  const setRoleSalaryInputValue = (position, value) => {
    const normalized = normalizeEmployeePosition(position);
    if (!normalized || !canManageSalaryPolicy) return;
    setEmpData(prev => {
      const rows = normalizeEmployeeRoleSalaryComponents(prev.roleSalaryComponents, { keepEmpty: true })
        .filter(row => row.position !== normalized);
      return { ...prev, roleSalaryComponents: [...rows, { id: normalized, position: normalized, amount: value, note: '' }] };
    });
  };

  const toggleSecondaryPosition = (position) => {
    const normalized = normalizeEmployeePosition(position);
    if (!normalized || normalized === normalizeEmployeePosition(empData.position) || isOwnerPosition(normalized)) return;
    setEmpData(prev => {
      const current = normalizeEmployeePositionList(prev.secondaryPositions)
        .filter(item => item !== normalizeEmployeePosition(prev.position));
      const next = current.includes(normalized)
        ? current.filter(item => item !== normalized)
        : [...current, normalized];
      const nextRoleRows = normalizeEmployeeRoleSalaryComponents(prev.roleSalaryComponents, { keepEmpty: true })
        .filter(row => next.includes(row.position));
      const hasSalesWork = isSalesPosition(prev.position) || next.some(isSalesPosition);
      return {
        ...prev,
        secondaryPositions: next,
        roleSalaryComponents: nextRoleRows,
        salesLeaderId: hasSalesWork ? (prev.salesLeaderId || '') : '',
        salesLeaderCommissionPercent: hasSalesWork ? (prev.salesLeaderCommissionPercent || '') : ''
      };
    });
  };

  const visibleEmployeeReviews = useMemo(() => {
    const list = Array.isArray(employeeReviews) ? employeeReviews : [];
    if (isSuperAdmin || canViewAllEmployeeReviews || canViewEmployees) return list;
    const currentId = currentEmployee?.id || '';
    return list.filter(item => item.reviewerEmployeeId === currentId || item.targetEmployeeId === currentId);
  }, [employeeReviews, isSuperAdmin, canViewAllEmployeeReviews, canViewEmployees, currentEmployee?.id]);




  const employeeAssetLookup = useMemo(() => {
    const lookup = new Map();
    (assets || [])
      .filter(asset => asset && !asset.isArchived)
      .forEach(asset => {
        const assigneeIds = [
          asset.assignedDriverId,
          asset.driverId,
          asset.driverEmployeeId,
          asset.assignedEmployeeId,
          asset.employeeId,
          asset.managerId,
          asset.responsibleEmployeeId,
          ...(Array.isArray(asset.driverIds) ? asset.driverIds : []),
          ...(Array.isArray(asset.assignedDriverIds) ? asset.assignedDriverIds : []),
          ...(Array.isArray(asset.assignedEmployeeIds) ? asset.assignedEmployeeIds : [])
        ]
          .map(value => `${value || ''}`.trim())
          .filter(Boolean);
        [...new Set(assigneeIds)].forEach(employeeId => {
          if (!lookup.has(employeeId)) lookup.set(employeeId, []);
          lookup.get(employeeId).push(asset);
        });
      });
    lookup.forEach(list => list.sort((a, b) => (a.name || a.vehicleBrand || '').localeCompare(b.name || b.vehicleBrand || '', 'vi')));
    return lookup;
  }, [assets]);

  const employeeAssetCostLookup = useMemo(() => {
    const lookup = new Map();
    const monthKey = getTodayString().slice(0, 7);
    (assetCostLogs || [])
      .filter(log => log && !log.isArchived && log.assetId)
      .forEach(log => {
        const assetId = `${log.assetId || ''}`.trim();
        const amount = parseLooseMoneyValue(log.amount);
        const dateKey = `${log.date || log.createdAt || ''}`.slice(0, 7);
        const current = lookup.get(assetId) || { total: 0, monthTotal: 0, count: 0, latest: null };
        current.total += amount;
        current.count += 1;
        if (dateKey === monthKey) current.monthTotal += amount;
        const latestTime = getEntityTimestamp(log) || Date.parse(log.date || log.createdAt || '') || 0;
        const previousTime = current.latest ? (getEntityTimestamp(current.latest) || Date.parse(current.latest.date || current.latest.createdAt || '') || 0) : 0;
        if (!current.latest || latestTime >= previousTime) current.latest = log;
        lookup.set(assetId, current);
      });
    return lookup;
  }, [assetCostLogs]);

  const getAssignedAssetsForEmployee = (employeeId) => employeeAssetLookup.get(`${employeeId || ''}`.trim()) || [];
  const reviewCriteriaAverage = getEmployeeReviewCriteriaAverage(reviewCriteriaScores);
  const reviewFinalRating = Math.round(clampEmployeeReviewStar(reviewCriteriaAverage || reviewRating, 5));

  if (!canOpenEmployeeModule) {
    return <AccessDeniedView />;
  }

  const openEmployeeReview = (emp) => {
    if (!canCreateEmployeeReview || !emp) return;
    setReviewTargetEmp(emp);
    setReviewRating(5);
    setReviewCriteriaScores(buildDefaultEmployeeReviewCriteriaScores(5));
    setReviewReason('');
    setReviewStatus('');
  };

  const applyReviewRatingToAllCriteria = (rating) => {
    const nextRating = Math.round(clampEmployeeReviewStar(rating, 5));
    setReviewRating(nextRating);
    setReviewCriteriaScores(buildDefaultEmployeeReviewCriteriaScores(nextRating));
  };

  const updateReviewCriterionScore = (criteriaId, rating) => {
    const nextRating = Math.round(clampEmployeeReviewStar(rating, 5));
    setReviewCriteriaScores(prev => ({ ...buildDefaultEmployeeReviewCriteriaScores(reviewRating), ...(prev || {}), [criteriaId]: nextRating }));
  };

  const handleSubmitEmployeeReview = async (event) => {
    event.preventDefault();
    if (!reviewTargetEmp || !onAddEmployeeReview) return;
    setReviewStatus('Đang lưu đánh giá...');
    try {
      const result = await onAddEmployeeReview({
        targetEmployeeId: reviewTargetEmp.id,
        reviewerEmployeeId: currentEmployee?.id || '',
        reviewerName: currentEmployee?.name || '',
        source: 'peer',
        rating: reviewFinalRating,
        criteriaScores: reviewCriteriaScores,
        criteriaAverage: reviewCriteriaAverage,
        reason: reviewReason,
        monthKey: reviewMonth
      });
      setReviewStatus(result?.message || 'Đã lưu đánh giá.');
      if (result?.success !== false) {
        setReviewTargetEmp(null);
        setReviewReason('');
      }
    } catch (error) {
      setReviewStatus(`Lưu đánh giá bị lỗi: ${error.message}`);
    }
  };

  const openCreateEmployeeForm = () => {
    if (!canCreateEmployee) return;
    employeeCreateRequestIdRef.current = crypto.randomUUID();
    setEditingEmp(null);
    setEmpData(createEmployeeFormState('Kế toán & nhân sự', {
      createLogin: isVpsMode,
      loginPassword: '12345678',
      loginPasswordConfirm: '12345678',
    }));
    setEmployeeStatus('');
    setShowForm(true);
  };

  useEffect(() => {
    if (quickActionIntent?.type !== 'create_employee' || !canCreateEmployee) return;
    openCreateEmployeeForm();
    onQuickActionHandled?.();
  }, [quickActionIntent?.id, quickActionIntent?.requestedAt, quickActionIntent?.type, canCreateEmployee]);

  const handlePositionChange = (position) => {
    const shiftDefaults = getPositionShiftDefaults(position);
    const normalizedPosition = normalizeEmployeePosition(position);
    if (isSalesCollaboratorPosition(normalizedPosition) && !canCreateSalesCollaborator) {
      setEmployeeStatus('Tài khoản này chưa có quyền tạo cộng tác viên kinh doanh.');
      return;
    }
    const nextIsSales = isSalesPosition(normalizedPosition);
    const nextIsCollaborator = isSalesCollaboratorPosition(normalizedPosition);
    setEmpData(prev => {
      const secondaryPositions = normalizeEmployeePositionList(prev.secondaryPositions)
        .filter(item => item !== normalizedPosition);
      const hasSalesWork = nextIsSales || secondaryPositions.some(isSalesPosition);
      const roleSalaryComponents = normalizeEmployeeRoleSalaryComponents(prev.roleSalaryComponents, { keepEmpty: true })
        .filter(row => secondaryPositions.includes(row.position));
      return {
        ...prev,
        position: normalizedPosition,
        secondaryPositions,
        roleSalaryComponents,
        companyDepartmentId: [...companyDepartmentById.values()].find(department => normalizeEmployeePosition(department.name) === normalizedPosition)?.id || '',
        companyDepartmentName: [...companyDepartmentById.values()].find(department => normalizeEmployeePosition(department.name) === normalizedPosition)?.name || '',
        shiftName: shiftDefaults.shiftName,
        shiftStart: shiftDefaults.shiftStart,
        shiftEnd: shiftDefaults.shiftEnd,
        graceMinutes: shiftDefaults.graceMinutes,
        missingAlertMinutes: shiftDefaults.missingAlertMinutes,
        commissionBaseMode: nextIsCollaborator ? 'total_revenue' : (prev.commissionBaseMode || 'above_target'),
        salesLeaderId: hasSalesWork ? (prev.salesLeaderId || '') : '',
        salesLeaderCommissionPercent: hasSalesWork ? (prev.salesLeaderCommissionPercent || '') : ''
      };
    });
  };

  const handleOpenEdit = (emp) => {
    if (!canEditEmployee) return;
    setProfileSection('identity');
    setEditingEmp(emp);
    setShowContractDraft(false);
    setShowSalaryAdjustment(false);
    setBankCopyFeedback('');
    if (canManageDocuments && !isVpsMode && onLoadEmployeePrivateDetails) void loadPrivateProfile(emp.id);
    setEmployeeStatus('');
    const shiftPolicy = resolveEmployeeShiftPolicy(emp);
    const attendanceLocationSettings = getEmployeeAttendanceLocationSettings(emp);
    const primaryPosition = getEmployeePositionLabel(emp.position);
    const salaryRows = normalizeEmployeeRoleSalaryComponents(
      emp.roleSalaryComponents || emp.departmentSalaryComponents || emp.salaryByDepartment,
      { keepEmpty: true }
    );
    const secondaryPositions = normalizeEmployeePositionList([
      ...(Array.isArray(emp.secondaryPositions) ? emp.secondaryPositions : []),
      ...(Array.isArray(emp.additionalPositions) ? emp.additionalPositions : []),
      ...(Array.isArray(emp.departments) ? emp.departments : []),
      ...salaryRows.map(row => row.position)
    ]).filter(position => position && position !== primaryPosition && !isOwnerPosition(position));
    setEmpData({ 
      name: emp.name, phone: emp.phone, position: primaryPosition,
      companyDepartmentId: getEmployeeCompanyDepartment(emp)?.id || '',
      companyDepartmentName: getEmployeeCompanyDepartment(emp)?.name || '',
      createLogin: false,
      loginPassword: '',
      loginPasswordConfirm: '',
      secondaryPositions,
      roleSalaryComponents: salaryRows.map(row => ({ ...row, amount: row.amount ? `${row.amount}` : '' })),
      startDate: emp.startDate || getTodayString(), 
      probationDuration: emp.probationDuration || 0,
      probationUnit: emp.probationUnit || 'days',
      probationRate: emp.probationRate !== undefined ? emp.probationRate : 100,
      avatarUrl: getEmployeeAvatarUrl(emp),
      salaryBankId: emp.salaryBankId || emp.payrollBankId || emp.bankId || '',
      salaryBankName: emp.salaryBankName || emp.payrollBankName || emp.bankName || '',
      salaryBankAccountName: emp.salaryBankAccountName || emp.payrollBankAccountName || emp.bankAccountName || emp.accountName || '',
      salaryBankAccountNumber: emp.salaryBankAccountNumber || emp.payrollBankAccountNumber || emp.bankAccountNumber || emp.accountNumber || '',
      basicSalary: emp.basicSalary,
      salaryMonthDays: emp.salaryMonthDays ?? '',
      salaryPolicyEffectiveFrom: getTodayString(),
      commissionPolicyForm: commissionPolicyToDraft(emp.commissionPolicyDraft||emp.commissionPolicy),
      supportSalary: emp.supportSalary || 0, responsibilitySalary: emp.responsibilitySalary || 0, experienceSalary: emp.experienceSalary || 0, experienceSalaryPeriod: emp.experienceSalaryPeriod || 'months', commissionRate: formatCommissionPercentInput(emp.commissionRate), commissionTiers: commissionTiersToDraft(emp.commissionTiers), commissionBaseMode: emp.commissionBaseMode || (isSalesCollaboratorPosition(emp.position) ? 'total_revenue' : 'above_target'), targetRevenue: emp.targetRevenue || 0, salesLeaderId: getSalesLeaderId(emp), salesLeaderCommissionPercent: emp.salesLeaderCommissionPercent ?? emp.leaderCommissionPercent ?? emp.managerCommissionPercent ?? '', overtimeRate: emp.overtimeRate || 0, latePenaltyRate: emp.latePenaltyRate || 0, latePenaltyTiers: getEmployeeLatePenaltyTiers(emp), autoEarlyOvertimeEnabled: emp.autoEarlyOvertimeEnabled !== false, autoLateCheckoutOvertimeEnabled: emp.autoLateCheckoutOvertimeEnabled !== false,
      shiftName: shiftPolicy.shiftName,
      shiftStart: shiftPolicy.shiftStart,
      shiftEnd: shiftPolicy.shiftEnd,
      graceMinutes: shiftPolicy.graceMinutes,
      missingAlertMinutes: shiftPolicy.missingAlertMinutes,
      attendanceLocationEnabled: attendanceLocationSettings.enabled,
      attendanceLocationLabel: attendanceLocationSettings.label || '',
      attendanceLocationInput: attendanceLocationSettings.input || (attendanceLocationSettings.location ? `${attendanceLocationSettings.location.lat}, ${attendanceLocationSettings.location.lng}` : ''),
      attendanceLocationRadiusMeters: attendanceLocationSettings.radiusMeters,
      employeeDocuments: normalizeEmployeeDocuments(emp.employeeDocuments || emp.documents || emp.identityDocuments)
    });
    setShowForm(true);
  };

  const closeEmployeeEditor = () => {
    if (employeeSaveInFlightRef.current) return;
    privateProfileTicket.current++;
    privateFileInFlight.current = null;
    setPrivateProfile(null);
    setShowContractDraft(false);
    setShowForm(false);
    setEditingEmp(null);
  };

  useEffect(() => {
    if (quickActionIntent?.type !== 'open_employee_payroll_policy' || !canEditEmployee) return;
    const openInsurance = quickActionIntent.section === 'insurance';
    if (openInsurance ? !canManageEmployeeDocuments || isVpsMode || !onLoadEmployeePrivateDetails : !canEditEmployeeSalaryPolicy) return;
    const target = employees.find(emp => emp.id === quickActionIntent.employeeId && !emp.isArchived);
    if (!target) return;
    handleOpenEdit(target);
    setProfileSection(openInsurance ? 'insurance' : isSalesCollaboratorPosition(target.position) ? 'commission' : 'salary');
    onQuickActionHandled?.();
  }, [quickActionIntent, employees, canEditEmployee, canEditEmployeeSalaryPolicy, canManageEmployeeDocuments, isVpsMode, onLoadEmployeePrivateDetails, onQuickActionHandled]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingEmp && !canEditEmployee) return;
    if (!editingEmp && !canCreateEmployee) return;
    if (editingEmp && privateFileInFlight.current) {
      setEmployeeStatus('Tệp giấy tờ đang được đọc. Vui lòng chờ rồi lưu lại.');
      return;
    }
    const normalizedDetails = profileDetails && normalizeEmployeeProfileDetails(profileDetails);
    if (normalizedDetails && ((normalizedDetails.citizenId && normalizedDetails.citizenId.length !== 12)
      || (normalizedDetails.contractType !== 'indefinite' && normalizedDetails.contractSignedAt && normalizedDetails.contractEndsAt && normalizedDetails.contractSignedAt > normalizedDetails.contractEndsAt))) {
      setProfileSection('identity');
      setEmployeeStatus('Kiểm tra lại CCCD đủ 12 số và ngày hết hạn hợp đồng không sớm hơn ngày ký.');
      return;
    }
    const normalizedPosition = normalizeEmployeePosition(empData.position);
    const secondaryPositions = normalizeEmployeePositionList(empData.secondaryPositions)
      .filter(position => position && position !== normalizedPosition && !isOwnerPosition(position));
    const positionSet = normalizeEmployeePositionList([normalizedPosition, ...secondaryPositions]);
    const isSalesPayload = positionSet.some(isSalesPosition);
    const isCollaboratorPayload = isSalesCollaboratorPosition(normalizedPosition);
    let commissionRate = 0;
    if (isSalesPayload && canEditEmployeeSalaryPolicy) {
      try { commissionRate = parseCommissionPercent(empData.commissionRate || '0'); }
      catch (error) { setEmployeeStatus(error.message); return; }
    }
    let commissionTiers=empData.commissionPolicyForm?(editingEmp?.commissionTiers||[]):[];
    let commissionPolicyPatch={};
    if (canEditEmployeeSalaryPolicy && isSalesPayload && !isCollaboratorPayload && empData.commissionPolicyForm) {
      try {commissionPolicyPatch=commissionPolicySavePatch(editingEmp,empData.commissionPolicyForm);}
      catch(error){setEmployeeStatus(error.message);return;}
    }
    if (canEditEmployeeSalaryPolicy && isSalesPayload && !isCollaboratorPayload && !empData.commissionPolicyForm) {
      try {commissionTiers=commissionTiersFromDraft(empData.commissionTiers||[],commissionRate);}
      catch(error){setEmployeeStatus(error.message);return;}
    }
    const roleSalaryComponents = isCollaboratorPayload ? [] : normalizeEmployeeRoleSalaryComponents(empData.roleSalaryComponents, { keepEmpty: true })
      .filter(row => secondaryPositions.includes(row.position) && row.amount > 0);
    const salesLeaderId = isSalesPayload ? `${empData.salesLeaderId || ''}`.trim() : '';
    const salesLeaderCommissionPercent = isSalesPayload ? (parseFloat(empData.salesLeaderCommissionPercent) || 0) : 0;
    const attendanceLocationInput = `${empData.attendanceLocationInput || ''}`.trim();
    const attendanceLocation = normalizeAttendanceFixedLocation(parseCustomerLocationInput(attendanceLocationInput));
    const attendanceLocationEnabled = Boolean(empData.attendanceLocationEnabled);
    if (attendanceLocationEnabled && !attendanceLocation) {
      setEmployeeStatus('Vui lòng nhập tọa độ GPS hợp lệ cho vị trí chấm công cố định, ví dụ: 10.123456, 106.123456.');
      return;
    }
    if (isVpsMode && empData.createLogin) {
      if (`${empData.loginPassword || ''}`.length < 8) {
        setEmployeeStatus('Mật khẩu tạm cần ít nhất 8 ký tự.');
        return;
      }
      if (empData.loginPassword !== empData.loginPasswordConfirm) {
        setEmployeeStatus('Mật khẩu nhập lại chưa khớp.');
        return;
      }
      if (editingEmp?.userId) {
        setEmployeeStatus('Nhân sự này đã có tài khoản đăng nhập.');
        return;
      }
      if (editingEmp && !isSameLoginPhone(editingEmp.phone, empData.phone)) {
        setEmployeeStatus('Hãy lưu số điện thoại mới trước, sau đó mở lại hồ sơ để cấp quyền đăng nhập.');
        return;
      }
    }
    const shiftDefaults = getPositionShiftDefaults(normalizedPosition);
    const normalizedShiftStart = normalizeTimeInputValue(empData.shiftStart) || shiftDefaults.shiftStart;
    const normalizedShiftEnd = normalizeTimeInputValue(empData.shiftEnd) || shiftDefaults.shiftEnd;
    const assignedCompanyDepartment = companyDepartmentById.get(
      `${empData.companyDepartmentId || ''}`,
    );
    const pData = { 
      ...empData,
      position: normalizedPosition,
      primaryPosition: normalizedPosition,
      companyDepartmentId: assignedCompanyDepartment?.id || '',
      companyDepartmentName: assignedCompanyDepartment?.name || '',
      secondaryPositions,
      additionalPositions: secondaryPositions,
      departments: positionSet,
      roleSalaryComponents,
      probationDuration: isCollaboratorPayload ? 0 : (parseInt(empData.probationDuration)||0),
      probationRate: isCollaboratorPayload ? 100 : (parseInt(empData.probationRate)||100),
      basicSalary: isCollaboratorPayload ? 0 : (parseInt(empData.basicSalary)||0), 
      salaryMonthDays: isCollaboratorPayload
        ? ''
        : (parseInt(empData.salaryMonthDays, 10) > 0 ? parseInt(empData.salaryMonthDays, 10) : ''),
      supportSalary: isCollaboratorPayload ? 0 : (parseInt(empData.supportSalary)||0), 
      responsibilitySalary: isCollaboratorPayload ? 0 : (parseInt(empData.responsibilitySalary)||0),
      experienceSalary: isCollaboratorPayload ? 0 : (parseInt(empData.experienceSalary)||0), 
      commissionBaseMode: isCollaboratorPayload ? 'total_revenue' : (empData.commissionBaseMode || 'above_target'),
      commissionRate,
      ...(editingEmp?.commissionPolicy !== undefined ? { commissionPolicy: editingEmp.commissionPolicy } : {}),
      ...(commissionTiers.length || Object.hasOwn(editingEmp||{},'commissionTiers') ? {commissionTiers} : {}),
      targetRevenue: isCollaboratorPayload ? 0 : (parseInt(empData.targetRevenue)||0), 
      salesLeaderId,
      salesManagerId: salesLeaderId,
      salesLeaderCommissionPercent,
      leaderCommissionPercent: salesLeaderCommissionPercent,
      salaryBankId: `${empData.salaryBankId || ''}`.trim().toUpperCase(),
      salaryBankName: `${empData.salaryBankName || ''}`.trim(),
      salaryBankAccountName: `${empData.salaryBankAccountName || ''}`.trim().toUpperCase(),
      salaryBankAccountNumber: `${empData.salaryBankAccountNumber || ''}`.trim().replace(/\s+/g, ''),
      overtimeRate: isCollaboratorPayload ? 0 : (parseInt(empData.overtimeRate)||0),
      latePenaltyRate: isCollaboratorPayload ? 0 : (parseInt(empData.latePenaltyRate)||0),
      latePenaltyTiers: isCollaboratorPayload ? [] : normalizeLatePenaltyTiers(empData.latePenaltyTiers),
      autoEarlyOvertimeEnabled: isCollaboratorPayload ? false : Boolean(empData.autoEarlyOvertimeEnabled),
      autoLateCheckoutOvertimeEnabled: isCollaboratorPayload ? false : Boolean(empData.autoLateCheckoutOvertimeEnabled),
      shiftName: `${empData.shiftName || shiftDefaults.shiftName}`.trim() || shiftDefaults.shiftName,
      shiftStart: normalizedShiftStart,
      shiftEnd: normalizedShiftEnd,
      shiftIsOvernight: isOvernightShiftRange(normalizedShiftStart, normalizedShiftEnd),
      graceMinutes: parseMinutesInput(empData.graceMinutes, shiftDefaults.graceMinutes),
      missingAlertMinutes: parseMinutesInput(empData.missingAlertMinutes, shiftDefaults.missingAlertMinutes),
      attendanceLocationEnabled,
      attendanceLocationLabel: `${empData.attendanceLocationLabel || ''}`.trim(),
      attendanceLocationInput,
      attendanceLocation,
      attendanceLocationRadiusMeters: Math.max(1, parseInt(empData.attendanceLocationRadiusMeters, 10) || DEFAULT_ATTENDANCE_LOCATION_RADIUS_METERS),
      employeeDocuments: normalizeEmployeeDocuments(empData.employeeDocuments)
    };
    delete pData.commissionPolicyForm;
    if (normalizedDetails) {
      const profile = { draft: normalizedDetails, attachments: activePrivateProfile.attachments };
      if (JSON.stringify(profile) !== activePrivateProfile.original) {
        pData.privateProfilePatch = { revision: activePrivateProfile.revision, details: profile.draft, attachments: profile.attachments };
      }
    }
    Object.assign(pData,commissionPolicyPatch);
    if (editingEmp && canEditEmployeeSalaryPolicy) pData.commissionExpectedPolicyVersion=editingEmp.salaryPolicyVersion||'';
    if (isVpsMode && empData.createLogin) {
      pData.account = { password: empData.loginPassword };
    }
    if (editingEmp) {
      if (!canEditEmployeeSalaryPolicy) {
        Object.assign(pData, {
          basicSalary: editingEmp.basicSalary,
        salaryMonthDays: editingEmp.salaryMonthDays ?? '',
          supportSalary: editingEmp.supportSalary || 0,
          responsibilitySalary: editingEmp.responsibilitySalary || 0,
          experienceSalary: editingEmp.experienceSalary || 0,
          experienceSalaryPeriod: editingEmp.experienceSalaryPeriod || 'months',
          probationDuration: editingEmp.probationDuration || 0,
          probationUnit: editingEmp.probationUnit || 'days',
          probationRate: editingEmp.probationRate !== undefined ? editingEmp.probationRate : 100,
          commissionRate: editingEmp.commissionRate || 0,
          commissionBaseMode: editingEmp.commissionBaseMode || (isSalesCollaboratorPosition(editingEmp.position) ? 'total_revenue' : 'above_target'),
          targetRevenue: editingEmp.targetRevenue || 0,
          overtimeRate: editingEmp.overtimeRate || 0,
          roleSalaryComponents: normalizeEmployeeRoleSalaryComponents(editingEmp.roleSalaryComponents || editingEmp.departmentSalaryComponents || editingEmp.salaryByDepartment, { keepEmpty: true })
        });
      }
      if (!canEditEmployeeShiftPolicy) {
        const currentShiftPolicy = resolveEmployeeShiftPolicy(editingEmp);
        const currentAttendanceLocationSettings = getEmployeeAttendanceLocationSettings(editingEmp);
        Object.assign(pData, {
          shiftName: currentShiftPolicy.shiftName,
          shiftStart: currentShiftPolicy.shiftStart,
          shiftEnd: currentShiftPolicy.shiftEnd,
          graceMinutes: currentShiftPolicy.graceMinutes,
          missingAlertMinutes: currentShiftPolicy.missingAlertMinutes,
          attendanceLocationEnabled: currentAttendanceLocationSettings.enabled,
          attendanceLocationLabel: currentAttendanceLocationSettings.label || '',
          attendanceLocationInput: currentAttendanceLocationSettings.input || (currentAttendanceLocationSettings.location ? `${currentAttendanceLocationSettings.location.lat}, ${currentAttendanceLocationSettings.location.lng}` : ''),
          attendanceLocation: currentAttendanceLocationSettings.location,
          attendanceLocationRadiusMeters: currentAttendanceLocationSettings.radiusMeters
        });
      }
      if (!canAssignSalesLeader) {
        const currentLeaderId = getSalesLeaderId(editingEmp);
        const currentLeaderCommissionPercent = editingEmp.salesLeaderCommissionPercent ?? editingEmp.leaderCommissionPercent ?? editingEmp.managerCommissionPercent ?? 0;
        Object.assign(pData, {
          salesLeaderId: currentLeaderId,
          salesManagerId: currentLeaderId,
          salesLeaderCommissionPercent: currentLeaderCommissionPercent,
          leaderCommissionPercent: currentLeaderCommissionPercent
        });
      }
      if (!canEditEmployeeLatePenaltyPolicy) {
        Object.assign(pData, {
          latePenaltyRate: editingEmp.latePenaltyRate || 0,
          latePenaltyTiers: getEmployeeLatePenaltyTiers(editingEmp)
        });
      }
      if (!canEditEmployeeEarlyOvertimePolicy) {
        pData.autoEarlyOvertimeEnabled = editingEmp.autoEarlyOvertimeEnabled !== false;
        pData.autoLateCheckoutOvertimeEnabled = editingEmp.autoLateCheckoutOvertimeEnabled !== false;
      }
    }
    if (!commissionTiers.length && !Object.hasOwn(editingEmp||{},'commissionTiers')) delete pData.commissionTiers;
    if (canEditEmployeeSalaryPolicy || !editingEmp) {
      Object.assign(pData, buildEmployeePayrollPolicyUpdate({
        employee: editingEmp,
        nextEmployee: pData,
        effectiveFrom: pData.salaryPolicyEffectiveFrom,
        changedAt: new Date().toISOString(),
        changedByEmployeeId: currentEmployee?.id || '',
        changedByName: currentEmployee?.name || currentEmployee?.displayName || ''
      }));
    } else if (editingEmp) {
      Object.assign(pData, {
        payrollPolicies: editingEmp.payrollPolicies || editingEmp.salaryPolicyHistory || [],
        salaryPolicyHistory: editingEmp.salaryPolicyHistory || editingEmp.payrollPolicies || [],
        salaryPolicyVersion: editingEmp.salaryPolicyVersion || '',
        salaryPolicyEffectiveFrom: editingEmp.salaryPolicyEffectiveFrom || editingEmp.startDate || ''
      });
      preserveCommissionPolicyFields(pData,editingEmp);
    }
    if (employeeSaveInFlightRef.current) return;
    try {
      employeeSaveInFlightRef.current = true;
      setIsSavingEmployee(true);
      setEmployeeStatus('Đang xác nhận với máy chủ...');
      if (!employeeCreateRequestIdRef.current) employeeCreateRequestIdRef.current = crypto.randomUUID();
      const result = editingEmp ? await onEditEmployee(editingEmp.id, pData) : await onAddEmployee({ ...pData, clientMutationId: employeeCreateRequestIdRef.current });
      if (result && result.success === false) {
        setEmployeeStatus(result.message || 'Không thể lưu tài khoản nhân sự.');
        return;
      }
      setEmployeeStatus(result?.message || (editingEmp ? 'Đã lưu thay đổi tài khoản.' : 'Đã tạo tài khoản mới.'));
      privateProfileTicket.current++;
      setPrivateProfile(null);
      setShowContractDraft(false);
      setShowForm(false);
    } catch (error) {
      setEmployeeStatus(getFriendlyFirebaseErrorMessage(error, 'Không thể lưu tài khoản nhân sự.'));
    } finally {
      employeeSaveInFlightRef.current = false;
      setIsSavingEmployee(false);
    }
  };

  const handleUseCurrentAttendanceLocation = async () => {
    try {
      setEmployeeStatus('Đang lấy GPS hiện tại để cài vị trí chấm công...');
      const position = await requestPreciseAttendanceLocation();
      const location = buildCustomerLocationFromPosition(position);
      if (!location) {
        setEmployeeStatus('Không lấy được tọa độ GPS hiện tại. Hãy bật vị trí chính xác rồi thử lại.');
        return;
      }
      setEmpData(prev => ({
        ...prev,
        attendanceLocationEnabled: true,
        attendanceLocationInput: `${location.lat}, ${location.lng}`,
        attendanceLocationLabel: prev.attendanceLocationLabel || getEmployeePositionLabel(prev.position),
        attendanceLocationRadiusMeters: prev.attendanceLocationRadiusMeters || DEFAULT_ATTENDANCE_LOCATION_RADIUS_METERS
      }));
      setEmployeeStatus(`Đã lấy vị trí GPS hiện tại: ${location.lat}, ${location.lng}.`);
    } catch (error) {
      setEmployeeStatus(getFriendlyFirebaseErrorMessage(error, 'Không lấy được GPS hiện tại để cài vị trí chấm công.'));
    }
  };

  const handleDeleteEmployeeClick = async (emp) => {
    if (!emp?.id || !canDeleteEmployee) return false;
    if (emp.role === 'super_admin' || isOwnerPosition(emp.position)) {
      setEmployeeStatus('Không thể xóa tài khoản chủ doanh nghiệp.');
      return false;
    }
    const confirmed = window.confirm(`Xóa nhân sự "${emp.name || 'này'}"? Tài khoản này sẽ không đăng nhập được nữa.`);
    if (!confirmed) return false;

    try {
      const result = await onDeleteEmployee?.(emp.id);
      setEmployeeStatus(result?.message || (result?.success ? 'Đã xóa nhân sự.' : 'Không thể xóa nhân sự.'));
      return result?.success !== false;
    } catch (error) {
      setEmployeeStatus(getFriendlyFirebaseErrorMessage(error, 'Không thể xóa nhân sự.'));
      return false;
    }
  };

  const handleResetEmployeePassword = async (emp) => {
    if (!emp?.id || !canResetEmployeePassword || !onResetEmployeePassword || employeeResetPending.current) return;
    if (emp.role === 'super_admin' || isOwnerPosition(emp.position)) {
      setEmployeeStatus('Không thể đặt lại tài khoản chủ doanh nghiệp từ hồ sơ nhân sự.');
      return;
    }
    const confirmed = window.confirm(
      `Đặt lại đăng nhập của "${emp.name || 'nhân sự này'}" về mật khẩu mặc định 12345678?\n\n`
      + 'Toàn bộ phiên đăng nhập, PIN, sinh trắc học và thiết bị tin cậy cũ sẽ bị thu hồi. Nhân sự phải đổi mật khẩu và tạo PIN mới ở lần đăng nhập tiếp theo.'
    );
    if (!confirmed) return;

    employeeResetPending.current = true;
    const credentialSession = employeeCredentialSession.current;
    setTemporaryEmployeePassword('');
    setShowEmployeePassword(false);
    setResettingEmployeeId(emp.id);
    setEmployeeStatus('Đang đặt lại đăng nhập và thu hồi các phiên cũ...');
    try {
      const result = await onResetEmployeePassword(emp.id);
      if (credentialSession !== employeeCredentialSession.current) return;
      if (result?.success) setTemporaryEmployeePassword(result.temporaryPassword || '');
      setEmployeeStatus(result?.success
        ? 'Đã đặt lại tài khoản. Nhân sự phải đổi mật khẩu và PIN khi đăng nhập.'
        : (result?.message || 'Không thể đặt lại đăng nhập cho nhân sự.'));
    } catch (error) {
      if (credentialSession !== employeeCredentialSession.current) return;
      setEmployeeStatus(getFriendlyFirebaseErrorMessage(error, 'Không thể đặt lại đăng nhập cho nhân sự.'));
    } finally {
      employeeResetPending.current = false;
      setResettingEmployeeId('');
    }
  };

  const handleOpenAvatarPicker = (emp) => {
    if (!emp?.id || !canEditEmployee) return;
    setAvatarUploadEmp(emp);
    employeeAvatarInputRef.current?.click();
  };

  const handleEmployeeAvatarSelect = async (event) => {
    const file = event.target.files?.[0];
    const targetEmp = avatarUploadEmp;
    if (!file || !targetEmp?.id) {
      event.target.value = '';
      return;
    }

    try {
      const dataUrl = await readImageFileAsDataUrl(file, 512, 0.82);
      const result = await onEditEmployee?.(targetEmp.id, { avatarUrl: dataUrl });
      setEmployeeStatus(result?.success === false ? (result?.message || 'Không thể lưu ảnh đại diện.') : `Đã cập nhật ảnh đại diện cho ${targetEmp.name || 'nhân sự'}.`);
    } catch (error) {
      setEmployeeStatus(getFriendlyFirebaseErrorMessage(error, 'Không thể lưu ảnh đại diện.'));
    } finally {
      setAvatarUploadEmp(null);
      event.target.value = '';
    }
  };

  const handleOpenDocumentPicker = (emp, type = documentUploadType) => {
    if (!emp?.id || !canManageDocuments) return;
    setDocumentUploadEmp(emp);
    setDocumentUploadType(type || 'other');
    employeeDocumentInputRef.current?.click();
  };

  const handleEmployeeDocumentSelect = async (event) => {
    const file = event.target.files?.[0];
    const targetEmp = documentUploadEmp;
    if (!file || !targetEmp?.id) {
      event.target.value = '';
      return;
    }

    if (file.size > EMPLOYEE_DOCUMENT_MAX_BYTES) {
      setEmployeeStatus('File giay to qua lon. Hay chon file duoi 450 KB de luu an toan tren he thong.');
      setDocumentUploadEmp(null);
      event.target.value = '';
      return;
    }

    try {
      const existingDocuments = normalizeEmployeeDocuments(
        targetEmp.employeeDocuments || targetEmp.documents || empData.employeeDocuments
      );
      const totalSize = existingDocuments.reduce((sum, doc) => sum + Number(doc.size || 0), 0) + Number(file.size || 0);
      if (totalSize > EMPLOYEE_DOCUMENT_TOTAL_MAX_BYTES) {
        setEmployeeStatus('Ho so giay to da gan dat gioi han luu tru. Hay xoa bot file cu hoac chuyen sang Firebase Storage cho file lon.');
        return;
      }
      const dataUrl = await readFileAsDataUrl(file);
      const nextDocument = {
        id: `employee_doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        type: documentUploadType || 'other',
        typeLabel: getEmployeeDocumentTypeLabel(documentUploadType || 'other'),
        fileName: file.name || 'giay-to-nhan-su',
        mimeType: file.type || 'application/octet-stream',
        size: file.size || 0,
        dataUrl,
        uploadedAt: new Date().toISOString()
      };
      const nextDocuments = [nextDocument, ...existingDocuments];
      const result = await onEditEmployee?.(targetEmp.id, { employeeDocuments: nextDocuments });
      if (result?.success === false) {
        setEmployeeStatus(result?.message || 'Khong the luu giay to nhan su.');
        return;
      }
      setEditingEmp(prev => (prev?.id === targetEmp.id ? { ...prev, employeeDocuments: nextDocuments } : prev));
      setEmpData(prev => ({ ...prev, employeeDocuments: nextDocuments }));
      setEmployeeStatus(`Da tai len ${getEmployeeDocumentTypeLabel(documentUploadType || 'other')} cho ${targetEmp.name || 'nhan su'}.`);
    } catch (error) {
      setEmployeeStatus(getFriendlyFirebaseErrorMessage(error, 'Không thể đọc hoặc lưu file giấy tờ.'));
    } finally {
      setDocumentUploadEmp(null);
      event.target.value = '';
    }
  };

  const handleDeleteEmployeeDocument = async (emp, documentId) => {
    if (!emp?.id || !documentId || !canManageDocuments) return;
    const currentDocuments = normalizeEmployeeDocuments(emp.employeeDocuments || empData.employeeDocuments);
    const nextDocuments = currentDocuments.filter(doc => doc.id !== documentId);
    try {
      const result = await onEditEmployee?.(emp.id, { employeeDocuments: nextDocuments });
      if (result?.success === false) {
        setEmployeeStatus(result?.message || 'Khong the xoa giay to nhan su.');
        return;
      }
      setEditingEmp(prev => (prev?.id === emp.id ? { ...prev, employeeDocuments: nextDocuments } : prev));
      setEmpData(prev => ({ ...prev, employeeDocuments: nextDocuments }));
      setEmployeeStatus('Da xoa giay to nhan su.');
    } catch (error) {
      setEmployeeStatus(getFriendlyFirebaseErrorMessage(error, 'Không thể xóa giấy tờ nhân sự.'));
    }
  };

  const handleDownloadEmployeeDocument = (document) => {
    if (!document?.dataUrl) return;
    const link = window.document.createElement('a');
    link.href = document.dataUrl;
    link.download = document.fileName || 'giay-to-nhan-su';
    window.document.body.appendChild(link);
    link.click();
    window.document.body.removeChild(link);
  };

  const visibleEmployeeDocuments = normalizeEmployeeDocuments(
    empData.employeeDocuments || editingEmp?.employeeDocuments || editingEmp?.documents
  );
  const attachmentProps = profileDetails ? {
    attachments: activePrivateProfile.attachments,
    addAttachment: addPrivateAttachment,
    removeAttachment: type => setPrivateProfile(current => ({ ...current, attachments: current.attachments.filter(item => item.type !== type) })),
    download: file => {
      if (/^data:(?:image\/(?:jpeg|png|webp)|application\/pdf);base64,/i.test(file.dataUrl)) handleDownloadEmployeeDocument(file);
      else setEmployeeStatus('Không thể mở định dạng tệp giấy tờ này.');
    },
  } : null;
  const profilePhoneField = <ProfileInput label="Số điện thoại" required type="tel" placeholder="Số điện thoại" value={empData.phone} onChange={event => setEmpData({ ...empData, phone: event.target.value })} />;
  const profilePhoneSummary = String(editingEmp?.phone || '').replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3');
  const employmentStatus = employmentLabels[profileDetails?.employmentStatus];
  const savedBank = [
    editingEmp?.salaryBankId || editingEmp?.payrollBankId || editingEmp?.bankId || '',
    editingEmp?.salaryBankAccountNumber || editingEmp?.payrollBankAccountNumber || editingEmp?.bankAccountNumber || editingEmp?.accountNumber || '',
    editingEmp?.salaryBankAccountName || editingEmp?.payrollBankAccountName || editingEmp?.bankAccountName || editingEmp?.accountName || '',
  ];
  const bankNumber = String(empData.salaryBankAccountNumber || '').replace(/\s/g, '');
  const bankQrPayload = editingEmp && selectedSection === 'bank' && buildVietQrEmvPayload({
    bankCode: empData.salaryBankId, accountNumber: bankNumber, accountName: empData.salaryBankAccountName,
  });
  const isBankSaved = Boolean(bankNumber && [empData.salaryBankId, bankNumber, empData.salaryBankAccountName].every((value, index) => value === savedBank[index]));

  return (
    <div data-hd-employee-directory className="space-y-4 animate-in fade-in pb-16">
      {employeeStatus && (
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {employeeStatus}
        </div>
      )}
      {showSettings && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/45 p-3 pb-[calc(env(safe-area-inset-bottom)+12px)] sm:items-center"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setEmployeeSettingsSection('');
              setShowSettings(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="employee-settings-title"
            onMouseDown={(event) => event.stopPropagation()}
            className="flex max-h-[80dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <header className="flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-3">
              <h2 id="employee-settings-title" className="text-base font-black text-slate-900">Cài đặt nhân sự</h2>
              <button
                type="button"
                onClick={() => {
                  setEmployeeSettingsSection('');
                  setShowSettings(false);
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
                aria-label="Đóng cài đặt nhân sự"
                title="Đóng"
              ><X size={18} /></button>
            </header>
            <div className="min-h-0 space-y-2 overflow-y-auto overscroll-contain p-3">
              <button
                type="button"
                aria-expanded={employeeSettingsSection === 'departments'}
                aria-controls="employee-department-settings"
                onClick={() => setEmployeeSettingsSection(current => current === 'departments' ? '' : 'departments')}
                className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left hover:bg-slate-50"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><Building size={18} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-slate-900">Bộ phận công ty</span>
                  <span className="block text-xs text-slate-500">{companyDepartments.length} bộ phận</span>
                </span>
                {employeeSettingsSection === 'departments' ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
              </button>
              {employeeSettingsSection === 'departments' && (
                <section id="employee-department-settings" className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  {canManageCompanyDepartments && (
                    <form onSubmit={handleSaveCompanyDepartment} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                      <input
                        type="text"
                        value={companyDepartmentNameDraft}
                        onChange={(event) => setCompanyDepartmentNameDraft(event.target.value)}
                        placeholder="Tên bộ phận"
                        aria-label="Tên bộ phận công ty"
                        maxLength={60}
                        className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-400"
                      />
                      <div className="flex gap-2">
                        {editingCompanyDepartmentId && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCompanyDepartmentId('');
                              setCompanyDepartmentNameDraft('');
                              setCompanyDepartmentStatus('');
                            }}
                            className="rounded-xl bg-slate-200 px-3 py-2 text-xs font-bold text-slate-600"
                          >Hủy</button>
                        )}
                        <button
                          type="submit"
                          disabled={isSavingCompanyDepartment || !companyDepartmentNameDraft.trim()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50"
                        >
                          {editingCompanyDepartmentId ? <Save size={14} /> : <Plus size={14} />}
                          {editingCompanyDepartmentId ? 'Lưu' : 'Thêm'}
                        </button>
                      </div>
                    </form>
                  )}
                  {companyDepartmentStatus && (
                    <p role="status" className={`mt-2 text-xs font-semibold ${companyDepartmentStatus.startsWith('Đã') ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {companyDepartmentStatus}
                    </p>
                  )}
                  <div className="mt-3 space-y-2">
                    {companyDepartments.length ? companyDepartments.map((department) => {
                      const assignedCount = (employees || []).filter(
                        (employee) => !employee?.isArchived && getEmployeeCompanyDepartment(employee)?.id === department.id,
                      ).length;
                      return (
                        <div key={department.id} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2.5">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-800">{department.name}</p>
                            <p className="text-[11px] text-slate-500">{assignedCount} nhân sự</p>
                          </div>
                          {canManageCompanyDepartments && (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCompanyDepartmentId(department.id);
                                  setCompanyDepartmentNameDraft(department.name);
                                  setCompanyDepartmentStatus('');
                                }}
                                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                                aria-label={`Sửa bộ phận ${department.name}`}
                                title="Sửa"
                              ><Edit3 size={15} /></button>
                              <button
                                type="button"
                                onClick={() => handleRemoveCompanyDepartment(department.id)}
                                disabled={isSavingCompanyDepartment}
                                className="rounded-lg p-2 text-rose-500 hover:bg-slate-100 disabled:opacity-50"
                                aria-label={`Xóa bộ phận ${department.name}`}
                                title={assignedCount ? 'Chuyển nhân sự trước khi xóa' : 'Xóa'}
                              ><Trash2 size={15} /></button>
                            </div>
                          )}
                        </div>
                      );
                    }) : (
                      <p className="rounded-xl bg-white px-3 py-3 text-xs text-slate-500">
                        Chưa có bộ phận. Thêm bộ phận để phân loại hồ sơ nhân sự của công ty.
                      </p>
                    )}
                  </div>
                </section>
              )}
              {(canViewEmployees || canManageHolidayConfig || isSuperAdmin) && (
                <>
                  <button
                    type="button"
                    aria-expanded={employeeSettingsSection === 'holidays'}
                    aria-controls="employee-holiday-settings"
                    onClick={() => setEmployeeSettingsSection(current => current === 'holidays' ? '' : 'holidays')}
                    className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left hover:bg-slate-50"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-700"><CalendarDays size={18} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-slate-900">Ngày lễ</span>
                      <span className="block text-xs text-slate-500">{holidays.length} ngày đã cài</span>
                    </span>
                    {employeeSettingsSection === 'holidays' ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                  </button>
                  {employeeSettingsSection === 'holidays' && (
                    <div id="employee-holiday-settings">
                      <HolidayConfigCard
                        holidays={holidays}
                        onAddHoliday={onAddHoliday}
                        onDeleteHoliday={onDeleteHoliday}
                        canManage={Boolean(isSuperAdmin || canManageHolidayConfig)}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      )}
      <div className="hd-pdf-employee-directory space-y-3">
        <div className="hd-employee-directory-title">
          <h2 className="font-bold">Danh sách nhân sự</h2>
          {canCreateEmployee && <button type="button" onClick={openCreateEmployeeForm} aria-label="Thêm nhân viên"
            className="hd-directory-create"><Plus size={18} aria-hidden="true" /> Thêm</button>}
        </div>
        {showDepartmentFilter && (
          <div className="flex items-end gap-3 border-b pb-3">
            <label className="min-w-0 flex-1 text-sm font-semibold">Bộ phận
              <select aria-label="Lọc theo bộ phận" value={departmentFilter} onChange={event => setDepartmentFilter(event.target.value)} className="mt-2 w-full rounded-lg border bg-white p-3">
                <option value="">Tất cả bộ phận</option>
                {normalizeCompanyDepartments([...DEPARTMENT_ACCOUNT_OPTIONS, ...companyDepartments, ...employees.map(emp => emp.position).filter(Boolean)]).map(item => <option key={item.id} value={normalizeEmployeePosition(item.name)}>{item.name}</option>)}
              </select>
            </label>
            <button type="button" aria-label="Đóng bộ lọc nhân sự" onClick={onCloseDepartmentFilter} className="p-3"><X size={20} /></button>
          </div>
        )}
        {departmentFilter && <button type="button" onClick={() => setDepartmentFilter('')} className="text-sm underline">{departmentFilter} · Bỏ lọc</button>}
        {employees.filter(emp => !departmentFilter || [emp.position, emp.primaryPosition, ...(emp.secondaryPositions || []), ...(emp.additionalPositions || []), getEmployeeCompanyDepartment(emp)?.name].some(position => normalizeEmployeePosition(position) === departmentFilter)).map(emp => {
          const bankName = emp.salaryBankName || emp.payrollBankName || emp.bankName || '';
          const bankCode = emp.salaryBankId || emp.payrollBankId || emp.bankId || bankName;
          const accountNumber = emp.salaryBankAccountNumber || emp.payrollBankAccountNumber || emp.bankAccountNumber || emp.accountNumber || '';
          const accountName = emp.salaryBankAccountName || emp.payrollBankAccountName || emp.bankAccountName || emp.accountName || emp.name || '';
          const qrPayload = buildVietQrEmvPayload({ bankCode, accountNumber, accountName });
          const shift = resolveEmployeeShiftPolicy(emp);
          const departmentName = getEmployeeCompanyDepartment(emp)?.name || emp.companyDepartmentName || getEmployeePositionSummary(emp);
          const avatarUrl = getEmployeeAvatarUrl(emp);
          const initials = (emp.name || 'NV').trim().split(/\s+/).slice(-2).map(part => part.charAt(0)).join('').toUpperCase();
          return (
            <div key={emp.id} data-employee-list-row className="flex flex-nowrap items-center gap-2 border-b border-gray-300 bg-white py-3 sm:gap-3">
              <button type="button" onClick={() => handleOpenAvatarPicker(emp)} disabled={!canEditEmployee} aria-label={`Đổi ảnh đại diện ${emp.name}`} title="Đổi ảnh đại diện" className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gray-200 bg-gray-100 text-xs font-semibold text-gray-700 sm:h-12 sm:w-12">
                {avatarUrl ? <img src={avatarUrl} alt={`Ảnh đại diện ${emp.name}`} loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <span>{initials}</span>}
              </button>
              <button type="button" onClick={() => handleOpenEdit(emp)} className="min-w-0 flex-1 self-stretch text-left" aria-label={`Mở hồ sơ ${emp.name}`}>
                <h3 className="break-words text-sm font-semibold text-gray-800">{emp.name}</h3>
                <p className="mt-1 break-words text-xs text-gray-600">{departmentName}</p>
                <div className="hd-pdf-employee-row-shift">
                  <p className="mt-2 break-words text-xs text-gray-600">{shift.shiftName}</p>
                  <p className="mt-1 text-xs text-gray-600">{formatShiftRangeLabel(shift)}</p>
                </div>
              </button>
              <EmployeeBankQr payload={qrPayload} name={emp.name} bankName={bankName || bankCode} accountNumber={accountNumber} accountName={accountName} generateImage={buildLocalPaymentQrDataUrl} shareFile={shareBlobFile} />
            </div>
          );
        })}
      </div>
      <input ref={employeeAvatarInputRef} type="file" accept="image/*" onChange={handleEmployeeAvatarSelect} className="hidden" />
      <input ref={employeeDocumentInputRef} type="file" accept="image/*,.pdf,.doc,.docx" onChange={handleEmployeeDocumentSelect} className="hidden" />
      {reviewTargetEmp && canCreateEmployeeReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4">
          <form onSubmit={handleSubmitEmployeeReview} className="my-auto w-full max-w-md animate-in zoom-in-95 rounded-3xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-600">Chấm sao nhân sự</p>
                <h3 className="text-xl font-black text-gray-900">{reviewTargetEmp.name || 'Nhân sự'}</h3>
                <p className="mt-1 text-xs text-gray-500">Đánh giá tháng {reviewMonth}. Mục tiêu là góp ý xây dựng, khuyến khích hỗ trợ nhau, không dùng để công kích cá nhân.</p>
              </div>
              <button
                type="button"
                onClick={() => setReviewTargetEmp(null)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200"
                aria-label="Đóng đánh giá"
              >
                <X size={16} />
              </button>
            </div>

            <div className="rounded-2xl border border-amber-100 bg-amber-50 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-black uppercase tracking-[0.12em] text-amber-700">Chấm nhanh</p>
                <span className="rounded-full bg-white px-2 py-1 text-[11px] font-black text-amber-600">
                  Tổng hợp {reviewFinalRating}★
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => applyReviewRatingToAllCriteria(star)}
                    className={`rounded-2xl border px-2 py-3 text-lg font-black transition active:scale-95 ${
                      reviewFinalRating === star
                        ? 'border-amber-300 bg-white text-amber-500 shadow-sm'
                        : 'border-transparent bg-white/60 text-gray-300'
                    }`}
                  >
                    {star}★
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-3">
              <p className="text-xs font-black uppercase tracking-[0.12em] text-emerald-700">Tiêu chí công việc</p>
              <p className="mt-1 text-[11px] leading-relaxed text-emerald-700">
                Chấm đúng thực tế để tập thể biết điểm mạnh, điểm cần sửa và cùng làm việc hòa thuận hơn.
              </p>
              <div className="mt-3 space-y-2">
                {EMPLOYEE_PEER_REVIEW_CRITERIA.map(criteria => {
                  const currentScore = Math.round(clampEmployeeReviewStar(reviewCriteriaScores?.[criteria.id], reviewFinalRating));
                  return (
                    <div key={criteria.id} className="rounded-2xl border border-emerald-100 bg-white p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-black text-gray-900">{criteria.label}</p>
                          <p className="mt-0.5 text-[11px] leading-snug text-gray-500">{criteria.hint}</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-black text-emerald-700">
                          {currentScore}★
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-5 gap-1.5">
                        {[1, 2, 3, 4, 5].map(star => (
                          <button
                            key={`${criteria.id}_${star}`}
                            type="button"
                            onClick={() => updateReviewCriterionScore(criteria.id, star)}
                            className={`rounded-xl border px-1 py-2 text-sm font-black transition active:scale-95 ${
                              currentScore === star
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                : 'border-gray-100 bg-gray-50 text-gray-300'
                            }`}
                            aria-label={`${criteria.label} ${star} sao`}
                          >
                            {star}★
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <textarea
              value={reviewReason}
              onChange={event => setReviewReason(event.target.value)}
              rows={4}
              placeholder="Lý do đánh giá (không bắt buộc): đi làm đều, hỗ trợ đồng đội tốt, giao tiếp lịch sự..."
              className="mt-3 w-full resize-none rounded-2xl border border-gray-100 bg-gray-50 p-3 text-sm outline-none focus:border-amber-300 focus:bg-white focus:ring-2 focus:ring-amber-100"
            />

            {reviewStatus && (
              <div className="mt-3 rounded-2xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                {reviewStatus}
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setReviewTargetEmp(null)}
                className="rounded-2xl bg-gray-100 py-3 text-sm font-black text-gray-600 active:scale-[0.99]"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-2xl bg-gradient-to-r from-amber-500 to-emerald-500 py-3 text-sm font-black text-white shadow-lg shadow-amber-200 active:scale-[0.99]"
              >
                Lưu đánh giá
              </button>
            </div>
          </form>
        </div>
      )}

      {showForm && createPortal(
        <div
          className={editingEmp
            ? 'hd-modal-layer personnel-layer fixed inset-0 z-[80] flex flex-col pt-[env(safe-area-inset-top)]'
            : 'fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4'}
          data-hd-modal-root="true"
        >
          <div
            role={editingEmp ? 'dialog' : undefined}
            aria-modal={editingEmp ? 'true' : undefined}
            aria-label={editingEmp ? `Hồ sơ nhân sự ${editingEmp.name || ''}` : undefined}
            onKeyDown={event => {
              if (event.key !== 'Escape' || !editingEmp) return;
              event.stopPropagation();
              if (showContractDraft) setShowContractDraft(false);
              else closeEmployeeEditor();
            }}
            className={editingEmp
              ? 'personnel-profile hd-modal-surface flex min-h-0 w-full flex-1 flex-col'
              : 'my-auto w-full max-w-md animate-in zoom-in-95 rounded-2xl bg-white p-5'}
          >
            {editingEmp && showContractDraft && profileDetails ? <Suspense fallback={<p role="status" className="personnel-soft">Đang mở hợp đồng…</p>}>
              <EmployeeContractDraft draft={empData} details={{ ...profileDetails, commitments: employeeCommitments(profileDetails.commitments, profileIsDriver) }}
                company={currentCompany || {}} today={today} isDriver={profileIsDriver} onBack={() => setShowContractDraft(false)} shareFile={shareBlobFile} saveFile={saveBlobFile} />
            </Suspense> : <>
            <header className={editingEmp ? 'personnel-header' : 'mb-4 flex shrink-0 items-start justify-between gap-3'}>
              {editingEmp ? (
                <div className="personnel-header-id">
                  <button
                    type="button"
                    onClick={closeEmployeeEditor}
                    aria-label="Quay lại danh sách nhân sự"
                    title="Quay lại danh sách nhân sự"
                    className="personnel-icon"
                  ><ChevronLeft size={20} /></button>
                      <span className="personnel-avatar" aria-hidden="true">
                        {getEmployeeAvatarUrl(editingEmp)
                          ? <img src={getEmployeeAvatarUrl(editingEmp)} alt="" />
                          : String(editingEmp.name || '?').trim().split(/\s+/u).slice(-2).map(part => part.charAt(0)).join('').toLocaleUpperCase('vi')}
                      </span>
                      <span className="min-w-0">
                        <h3>{editingEmp.name}</h3>
                        <small>{[editingEmp.position, employmentStatus].filter(Boolean).join(' · ')}</small>
                      </span>
                </div>
              ) : (
                <h3 className="font-bold text-lg">Tạo tài khoản bộ phận</h3>
              )}
              <div className="hd-pdf-employee-header-actions flex items-center gap-2">
                {canDeleteEmployee && editingEmp && !(editingEmp.role === 'super_admin' || isOwnerPosition(editingEmp.position)) && (
                  <button
                    type="button"
                    onClick={async () => {
                      const deleted = await handleDeleteEmployeeClick(editingEmp);
                      if (deleted) {
                        closeEmployeeEditor();
                      }
                    }}
                    className="personnel-icon"
                    aria-label="Xóa nhân sự"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
                {!editingEmp && (
                  <button type="button" onClick={closeEmployeeEditor} className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200" aria-label="Đóng">
                    <X size={16} />
                  </button>
                )}
              </div>
            </header>
            {editingEmp && <nav className="personnel-tabs"><SectionSelector label="Nội dung hồ sơ nhân sự" items={profileSections} value={selectedSection} onChange={key => { setProfileSection(key); setBankCopyFeedback(''); }} /></nav>}
            <form onSubmit={handleSubmit} onInvalidCapture={event => {
              if (!editingEmp) return;
              const first = event.currentTarget.querySelector('input:invalid, select:invalid, textarea:invalid');
              const section = first?.closest('[data-editor-section]')?.dataset.editorSection;
              if (section && section !== selectedSection) {
                setProfileSection(section);
                window.requestAnimationFrame(() => first.focus());
              }
            }} className={editingEmp ? 'flex min-h-0 flex-1 flex-col' : ''}>
              <div className={editingEmp
                ? 'personnel-body'
                : 'max-h-[70vh] space-y-3 overflow-y-auto pr-2'}>
              {employeeStatus && (
                <div role="status" className="rounded-xl border border-amber-100 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
                  {employeeStatus}
                </div>
              )}
              <div {...sectionProps('identity')} className="space-y-3">
              {editingEmp ? <>
                <ProfileAccordion title="Thông tin nhân viên" summary={[editingEmp.position, profilePhoneSummary].filter(Boolean).join(' · ')} initiallyOpen>
                  <div className="personnel-grid">
                    <ProfileInput label="Họ và tên" type="text" required value={empData.name} onChange={event => setEmpData({ ...empData, name: toTitleCase(event.target.value) })} />
                    <ProfileInput label="Bộ phận">{isEditingOwner ? <input readOnly value="Chủ doanh nghiệp" /> :
                      <select aria-label="Bộ phận" value={empData.position} onChange={event => handlePositionChange(event.target.value)}>{employeeDepartmentOptions.map(option => <option key={option} value={option}>{option}</option>)}</select>}
                    </ProfileInput>
                  </div>
                  {profileDetails ? <ProfilePersonalFields details={profileDetails} change={changeProfileDetail} attachmentProps={attachmentProps}>{profilePhoneField}</ProfilePersonalFields> : profilePhoneField}
                  {activePrivateProfile?.loading && <small role="status">Đang tải hồ sơ riêng tư…</small>}
                  {activePrivateProfile?.error && <div className="personnel-record" role="alert">{activePrivateProfile.error}<button className="personnel-outline" type="button" onClick={() => void loadPrivateProfile(editingEmp.id)}>Thử lại</button></div>}
                </ProfileAccordion>
                {profileDetails && <ProfileDocumentSections details={profileDetails} today={today} department={empData.position} isDriver={profileIsDriver} change={changeProfileDetail} attachmentProps={attachmentProps} saveFile={saveBlobFile} onContract={() => setShowContractDraft(true)} />}
                {canManageDocuments && visibleEmployeeDocuments.length > 0 && <ProfileAccordion title="Giấy tờ đã lưu trước đây" summary={`${visibleEmployeeDocuments.length} tệp`}>
                  {visibleEmployeeDocuments.map(file => <button key={file.id} type="button" className="personnel-outline" onClick={() => handleDownloadEmployeeDocument(file)}>{file.fileName}</button>)}
                </ProfileAccordion>}
              </> : <>
              <div className="hd-pdf-employee-identity-fields grid grid-cols-2 gap-3">
                <label className="min-w-0">
                  <span className="hd-pdf-employee-field-label">Họ và tên</span>
                  <input required type="text" placeholder={isEditingOwner ? 'Tên chủ doanh nghiệp' : 'Tên nhân sự'} value={empData.name} onChange={e=>setEmpData({...empData, name: toTitleCase(e.target.value)})} className="min-w-0 w-full border p-3 rounded-xl text-sm outline-none focus:ring-2 focus:ring-emerald-500"/>
                </label>
                <label className="min-w-0">
                  <span className="hd-pdf-employee-field-label">Bộ phận</span>
                {isEditingOwner ? (
                  <div className="w-full border border-amber-200 bg-amber-50 px-3 py-3 rounded-xl text-sm font-bold text-amber-700 flex items-center">Chủ doanh nghiệp</div>
                ) : (
                  <select aria-label="Bộ phận" value={empData.position} onChange={e=>handlePositionChange(e.target.value)} className="min-w-0 w-full border p-3 rounded-xl text-sm bg-white outline-none focus:ring-2 focus:ring-emerald-500">
                    {employeeDepartmentOptions.map(option => <option key={option} value={option}>{option}</option>)}
                  </select>
                )}
                </label>
              </div>
              <div className="hd-pdf-employee-identity-fields grid grid-cols-2 gap-3 items-end">
                <label className="min-w-0 block">
                  <span className="hd-pdf-employee-field-label">Số điện thoại</span>
                  <input required aria-label="Số điện thoại" type="tel" placeholder="SĐT (Đăng nhập)" value={empData.phone} onChange={e=>setEmpData({...empData, phone: e.target.value})} className="min-w-0 w-full border p-3 rounded-xl text-sm outline-none focus:ring-2 focus:ring-emerald-500"/>
                </label>
              </div>
              </>}
                {!editingEmp && <div className="personnel-creation-password">
                  <input aria-label="Mật khẩu" type="text" value="12345678" readOnly autoComplete="off" className="min-w-0 w-full border border-slate-200 bg-slate-50 p-3 rounded-xl text-sm font-semibold text-slate-700" />
                </div>}
              {isVpsMode && editingEmp && !isEditingOwner && (
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-3">
                  {editingEmp?.userId ? (
                    <div>
                      <p className="text-sm font-black text-emerald-800">Đã liên kết tài khoản</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-emerald-700">Nhân sự có thể đăng nhập bằng số điện thoại trong hồ sơ và quyền được áp dụng theo bộ phận.</p>
                    </div>
                  ) : (
                    <>
                      <label className="flex cursor-pointer items-center justify-between gap-3">
                        <span>
                          <span className="block text-sm font-black text-slate-900">Cho phép đăng nhập bằng số điện thoại</span>
                          <span className="mt-1 block text-[11px] leading-relaxed text-slate-500">Tài khoản được gắn vào đúng hồ sơ này nên dữ liệu và vai trò vẫn được giữ nguyên.</span>
                        </span>
                        <input
                          type="checkbox"
                          checked={Boolean(empData.createLogin)}
                          onChange={(event) => setEmpData(prev => ({
                            ...prev,
                            createLogin: event.target.checked,
                            loginPassword: event.target.checked ? prev.loginPassword : '',
                            loginPasswordConfirm: event.target.checked ? prev.loginPasswordConfirm : '',
                          }))}
                          className="h-5 w-5 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500"
                        />
                      </label>
                      {empData.createLogin && (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          <input type="password" value={empData.loginPassword} onChange={(event) => setEmpData(prev => ({ ...prev, loginPassword: event.target.value }))} className="w-full rounded-xl border border-emerald-100 bg-white p-3 text-sm outline-none focus:ring-2 focus:ring-emerald-400" placeholder="Mật khẩu tạm" autoComplete="new-password" />
                          <input type="password" value={empData.loginPasswordConfirm} onChange={(event) => setEmpData(prev => ({ ...prev, loginPasswordConfirm: event.target.value }))} className="w-full rounded-xl border border-emerald-100 bg-white p-3 text-sm outline-none focus:ring-2 focus:ring-emerald-400" placeholder="Nhập lại mật khẩu" autoComplete="new-password" />
                          <p className="sm:col-span-2 text-[11px] leading-relaxed text-emerald-700">Người dùng phải đổi mật khẩu ở lần đăng nhập đầu tiên. Không cần SMS OTP.</p>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
              {isEditingOwner && <p className="text-[11px] text-gray-500 leading-relaxed">Tài khoản chủ doanh nghiệp là tài khoản gốc của công ty và không tạo thêm từ màn này.</p>}
              {editingEmp && !isEditingOwner && canResetEmployeePassword && (
                <ProfileAccordion title="Mật khẩu đăng nhập" summary="Đặt lại khi nhân viên quên" initiallyOpen>
                  <label htmlFor="employee-temporary-password" className="sr-only">Mật khẩu tạm</label>
                  <div className="mt-1.5 flex items-center gap-3">
                    <div className="personnel-password">
                      <LockKeyhole size={15} aria-hidden="true" />
                      <input id="employee-temporary-password" type={showEmployeePassword ? 'text' : 'password'} value={temporaryEmployeePassword} readOnly autoComplete="off" placeholder="••••••••" title="Mật khẩu mới chỉ hiện trong lần đặt lại" />
                      {temporaryEmployeePassword && <button type="button" onClick={() => setShowEmployeePassword(value => !value)} aria-label={showEmployeePassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={showEmployeePassword} title={showEmployeePassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} className="absolute right-0 top-0 flex h-full w-11 items-center justify-center text-slate-600">
                        {showEmployeePassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>}
                    </div>
                  <button
                    type="button"
                    onClick={() => handleResetEmployeePassword(editingEmp)}
                    disabled={resettingEmployeeId === editingEmp.id}
                    className="personnel-outline shrink-0"
                  >
                    {resettingEmployeeId === editingEmp.id ? 'Đang đặt lại...' : 'Đặt lại'}
                  </button>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">Chỉ xem được mật khẩu mới trong lần đặt lại này. Phiên đăng nhập cũ sẽ bị thu hồi.</p>
                </ProfileAccordion>
              )}
              {!isEditingOwner && (
                <ProfileAccordion title="Kiêm nhiệm bộ phận" summary={selectedSecondaryPositions.length ? `Đang kiêm: ${selectedSecondaryPositions.join(', ')}` : 'Chưa có bộ phận kiêm nhiệm'} initiallyOpen>
                  <small>Chạm để thêm bộ phận nhân viên làm thêm.</small>
                  <div className="personnel-department-chips">
                    {employeeDepartmentOptions
                      .filter(option => normalizeEmployeePosition(option) !== normalizeEmployeePosition(empData.position))
                      .sort((left, right) => Number(selectedSecondaryPositions.includes(normalizeEmployeePosition(right))) - Number(selectedSecondaryPositions.includes(normalizeEmployeePosition(left))))
                      .map(option => {
                        const normalized = normalizeEmployeePosition(option);
                        const checked = selectedSecondaryPositions.includes(normalized);
                        return (
                          <button
                            key={option}
                            type="button"
                            aria-pressed={checked}
                            onClick={() => toggleSecondaryPosition(option)}
                          >
                            {checked ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}{option}
                          </button>
                        );
                      })}
                  </div>
                  {selectedSecondaryPositions.length > 0 && (
                    <details className="personnel-file-options">
                      <summary>Lương kiêm nhiệm theo bộ phận</summary>
                      <div className="personnel-stack">
                      {selectedSecondaryPositions.map(position => (
                        <div key={position} className="grid grid-cols-[1fr_1.15fr] gap-2 items-center">
                          <span className="rounded-lg bg-slate-50 px-2 py-2 text-xs font-bold text-slate-700">{position}</span>
                          <input
                            type="tel"
                            placeholder="Lương/tháng"
                            value={formatInputCurrency(getRoleSalaryInputValue(position))}
                            disabled={!canManageSalaryPolicy}
                            onChange={e => setRoleSalaryInputValue(position, parseInputCurrency(e.target.value))}
                            className="w-full rounded-lg border border-emerald-100 px-2 py-2 text-right text-sm outline-none focus:ring-2 focus:ring-emerald-400 disabled:bg-slate-50 disabled:text-slate-400"
                          />
                        </div>
                      ))}
                      <p className="text-[10px] leading-relaxed text-slate-500">
                        Lương kiêm nhiệm được cộng theo ngày công thực tế trong tháng, phù hợp cho nhân sự vừa sản xuất, vừa giao hàng hoặc kiêm kinh doanh.
                      </p>
                      {editingEmp && commissionInProfile && <button type="button" className="personnel-outline" onClick={() => setProfileSection('commission')}>Hoa hồng kinh doanh</button>}
                      </div>
                    </details>
                  )}
                  {editingEmp && companyDepartmentById.size > 0 && <details className="personnel-file-options"><summary>Phân bộ phận</summary>
                    <ProfileInput label="Bộ phận công ty"><select value={empData.companyDepartmentId || ''} aria-label="Phân bộ phận" onChange={event => {
                      const department = companyDepartmentById.get(event.target.value);
                      setEmpData(previous => ({ ...previous, companyDepartmentId:department?.id || '', companyDepartmentName:department?.name || '' }));
                    }}>
                      <option value="">Chưa phân bộ phận</option>
                      {[...companyDepartmentById.values()].filter(department => !isOwnerPosition(department.name)).map(department => <option key={department.id} value={department.id}>{department.name}</option>)}
                    </select></ProfileInput>
                  </details>}
                </ProfileAccordion>
              )}


              </div>

              <div {...sectionProps('shift')} className="personnel-stack">
                {!isSalesCollaboratorDraft && <>
                  <section className="personnel-card">
                    <h4>Ca làm việc</h4>
                    <ProfileInput label="Tên ca" value={empData.shiftName} disabled={!canManageShiftPolicy} onChange={event => setEmpData({ ...empData, shiftName: capitalizeFirst(event.target.value) })} />
                    <div className="personnel-grid">
                      {[['Giờ vào', 'shiftStart'], ['Giờ ra', 'shiftEnd']].map(([label, field]) => <ProfileInput key={field} label={label}>
                        <span className="personnel-time">
                          <span aria-hidden="true">{empData[field] || '—:—'}</span>
                          <input type="time" step="60" value={empData[field]} disabled={!canManageShiftPolicy} onChange={event => setEmpData({ ...empData, [field]: event.target.value })}
                            onClick={event => { const input = event.currentTarget; try { input.showPicker?.(); } catch { /* Keep the browser's native time control usable. */ } }} />
                        </span>
                      </ProfileInput>)}
                    </div>
                    {editingEmp && <p className="personnel-between personnel-soft">Thời lượng ca<strong>{shiftMinutes ? [Math.floor(shiftMinutes / 60) + ' giờ', shiftMinutes % 60 ? shiftMinutes % 60 + ' phút' : ''].filter(Boolean).join(' ') : '—'}</strong></p>}
                    <small className="personnel-hint"><Info size={15} />Nhập giờ dạng 24h. Giờ ra nhỏ hơn giờ vào sẽ tự tính là ca qua đêm.</small>
                  </section>
                  <section className="personnel-card"><h4>Chấm công</h4><div className="personnel-grid">
                    {[['Cho phép trễ', 'graceMinutes'], ['Nhắc quên chấm', 'missingAlertMinutes']].map(([label, field]) => <ProfileInput key={field} label={label} suffix="phút" type="number" min="0" value={empData[field]} disabled={!canManageShiftPolicy} onChange={event => setEmpData({ ...empData, [field]: event.target.value })} />)}
                  </div></section>
                </>}
                {profileDetails && canEditEmployeeShiftPolicy && salaryPreview && <ProfileLeaveCard details={profileDetails} change={changeProfileDetail} today={today} startDate={empData.startDate} tenure={salaryPreview.tenure} used={daysOfLeave} />}
                {(!editingEmp || isSalesCollaboratorDraft) && <section className="personnel-card">
                  <ProfileInput label="Ngày vào làm" id="employee-start-date" required type="date" value={empData.startDate} onChange={event => setEmpData({ ...empData, startDate: event.target.value })} />
                </section>}
              </div>
              {!isSalesCollaboratorDraft && <div {...sectionProps('salary')} className="personnel-stack">
                {salaryPreview && <section className="personnel-card personnel-salary-total"><small>Thu nhập cố định / tháng</small><strong>{profileMoney(salaryPreview.total)}</strong>
                  <small>Lương {profileMoney(salaryPreview.components[0])} + phụ cấp {profileMoney(salaryPreview.components[1])} + trách nhiệm {profileMoney(salaryPreview.components[2])} + kinh nghiệm {profileMoney(salaryPreview.experience)}</small>
                </section>}
                <section className="personnel-card">
                  <h4>Lương cơ bản</h4>
                  {editingEmp && <div className="personnel-grid">
                    <ProfileInput label="Ngày vào làm" id="employee-start-date" required type="date" value={empData.startDate} onChange={event => setEmpData({ ...empData, startDate: event.target.value })} />
                    <div className="personnel-field"><span>Thâm niên</span><strong className="personnel-soft">{salaryPreview.tenure.months} tháng {salaryPreview.tenure.days} ngày</strong></div>
                  </div>}
                  <div className="personnel-grid">
                    <ProfileInput label="Mức lương" required suffix="đ" type="tel" placeholder="Lương cơ bản" value={formatInputCurrency(empData.basicSalary)} disabled={!canManageSalaryPolicy} onChange={event => setEmpData({ ...empData, basicSalary: parseInputCurrency(event.target.value) })} />
                    <ProfileInput label="Công chuẩn (ngày)"><input type="number" min="1" placeholder="Lịch tháng" value={empData.salaryMonthDays} disabled={!canManageSalaryPolicy} onChange={event => setEmpData({ ...empData, salaryMonthDays: event.target.value })} /></ProfileInput>
                  </div>
                  {editingEmp && <>
                    <table className="personnel-table"><thead><tr><th>Tháng</th><th>Công</th><th>1 công</th></tr></thead><tbody>
                      {[-1, 0, 1].map(offset => {
                        const month = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + offset, 1);
                        const days = Number(empData.salaryMonthDays) || new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
                        return <tr key={offset} data-current={offset === 0}><td>Tháng {month.getMonth() + 1}/{month.getFullYear()}</td><td>{days}</td><td>{profileMoney(Number(empData.basicSalary) / days)}</td></tr>;
                      })}
                    </tbody></table>
                    <p className="personnel-soft"><strong>Đủ công nhận đủ lương</strong><small className="block">Đơn giá một công tính theo mức lương và công chuẩn của tháng.</small></p>
                    <div className="personnel-between"><h5>Lịch sử lương</h5>
                      {canManageSalaryPolicy && <button className="personnel-outline" type="button" aria-expanded={showSalaryAdjustment} onClick={() => setShowSalaryAdjustment(value => !value)}><Plus size={15} />Điều chỉnh lương</button>}
                    </div>
                    {salaryHistory.map(policy => (
                      <div className="personnel-between personnel-soft" key={policy.id}><small>{profileDate(policy.effectiveFrom)} · {policy.version === 'UNVERSIONED_LIVE_PREVIEW' ? 'Lương hiện có' : 'Mức lương'}</small><strong>{profileMoney(policy.values?.basicSalary)}</strong></div>
                    ))}
                  </>}
                  {(!editingEmp || showSalaryAdjustment) && <ProfileInput label="Áp dụng chính sách từ ngày" type="date" value={empData.salaryPolicyEffectiveFrom || today} disabled={!canManageSalaryPolicy} onChange={event => setEmpData({ ...empData, salaryPolicyEffectiveFrom: event.target.value })} />}
                  <small>Kỳ đã khóa giữ mức lương đã chốt.</small>
                </section>
                <section className="personnel-card"><h4>Thử việc</h4><div className="personnel-grid">
                  <ProfileInput label="Thời gian"><span className="personnel-unit-pair">
                    <input aria-label="Thời gian thử việc" type="number" min="0" value={empData.probationDuration} disabled={!canManageSalaryPolicy} onChange={event => setEmpData({ ...empData, probationDuration: event.target.value })} />
                    <select aria-label="Đơn vị thời gian thử việc" value={empData.probationUnit} disabled={!canManageSalaryPolicy} onChange={event => setEmpData({ ...empData, probationUnit: event.target.value })}><option value="days">Ngày</option><option value="weeks">Tuần</option><option value="months">Tháng</option></select>
                  </span></ProfileInput>
                  <ProfileInput label="Hưởng lương" type="number" min="0" max="100" suffix="%" value={empData.probationRate} disabled={!canManageSalaryPolicy} onChange={event => setEmpData({ ...empData, probationRate: event.target.value })} />
                </div></section>
                <section className="personnel-card"><h4>Phụ cấp &amp; kinh nghiệm</h4><div className="personnel-grid">
                  {[['Phụ cấp cố định', 'supportSalary'], ['Lương trách nhiệm', 'responsibilitySalary'], ['Kinh nghiệm / chu kỳ', 'experienceSalary']].map(([label, field]) => <ProfileInput key={field} label={label} type="tel" suffix="đ" value={formatInputCurrency(empData[field])} disabled={!canManageSalaryPolicy} onChange={event => setEmpData({ ...empData, [field]: parseInputCurrency(event.target.value) })} />)}
                  <ProfileInput label="Cộng mỗi"><select value={empData.experienceSalaryPeriod} disabled={!canManageSalaryPolicy} onChange={event => setEmpData({ ...empData, experienceSalaryPeriod: event.target.value })}><option value="months">Tháng</option><option value="quarters">Quý</option><option value="years">Năm</option></select></ProfileInput>
                </div>{salaryPreview && <dl className="personnel-summary-lines personnel-soft">
                  <div><dt>Thâm niên</dt><dd>{salaryPreview.tenure.months} tháng</dd></div>
                  <div><dt>Cách tính</dt><dd>{salaryPreview.cycles} × {profileMoney(empData.experienceSalary)}</dd></div>
                  <div><dt>Lương kinh nghiệm hiện tại</dt><dd>{profileMoney(salaryPreview.experience)}</dd></div>
                </dl>}</section>
              </div>}

              {!isSalesCollaboratorDraft && (
                <div {...sectionProps('overtime')} className="personnel-stack">
                  {profileDetails && <ProfileBonusCards details={profileDetails} change={changeProfileDetail} disabled={!canManageLatePenaltyPolicy} lateMinutes={bonusLateMinutes} />}
                  <ProfileAccordion title="Mốc xử lý chấm công" summary="Chính sách đang dùng khi tính công" initiallyOpen={!editingEmp}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="min-w-0 text-[10px] font-black uppercase text-amber-700">Mốc phạt</p>
                    <button type="button" onClick={addLatePenaltyTier} disabled={!canManageLatePenaltyPolicy} className="shrink-0 whitespace-nowrap px-3 py-2 rounded-xl bg-white border border-amber-200 text-amber-700 text-xs font-bold disabled:opacity-50">
                      + Mốc
                    </button>
                  </div>
                  <div className="space-y-2">
                    {draftLatePenaltyTiers.map((tier, index) => (
                      <div key={tier.id || index} className="grid grid-cols-[0.9fr_1.2fr_auto] gap-2 items-end rounded-xl bg-white border border-amber-100 p-2">
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Muộn từ phút</label>
                          <input type="number" min="0" value={tier.lateMinutes} disabled={!canManageLatePenaltyPolicy} onChange={e => updateLatePenaltyTier(index, { lateMinutes: e.target.value })} className="w-full border border-gray-200 rounded-lg px-2 py-2 text-sm text-center outline-none focus:ring-2 focus:ring-amber-300 disabled:bg-gray-50" />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">Cách xử lý</label>
                          <div className="grid grid-cols-[0.9fr_1.1fr] gap-1">
                            <select value={tier.action || 'fine'} disabled={!canManageLatePenaltyPolicy} onChange={e => updateLatePenaltyTier(index, { action: e.target.value, penaltyAmount: e.target.value === 'no_salary' ? 0 : tier.penaltyAmount })} className="border border-gray-200 rounded-lg px-2 py-2 text-xs bg-white outline-none focus:ring-2 focus:ring-amber-300 disabled:bg-gray-50">
                              <option value="fine">Phạt tiền</option>
                              <option value="no_salary">Không lương</option>
                            </select>
                            <input type="tel" value={tier.action === 'no_salary' ? '' : formatInputCurrency(tier.penaltyAmount)} placeholder={tier.action === 'no_salary' ? 'Không tính lương' : 'Số tiền'} disabled={!canManageLatePenaltyPolicy || tier.action === 'no_salary'} onChange={e => updateLatePenaltyTier(index, { penaltyAmount: parseInputCurrency(e.target.value) })} className="w-full border border-gray-200 rounded-lg px-2 py-2 text-xs text-right outline-none focus:ring-2 focus:ring-amber-300 disabled:bg-gray-50" />
                          </div>
                        </div>
                        <button type="button" onClick={() => removeLatePenaltyTier(index)} disabled={!canManageLatePenaltyPolicy || draftLatePenaltyTiers.length <= 1} className="h-10 w-10 rounded-lg bg-red-50 text-red-500 border border-red-100 flex items-center justify-center disabled:opacity-40">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                  </ProfileAccordion>
                  <section className="personnel-card">
                  <label className="personnel-switch">
                    <span>
                      <strong>Đi sớm tính tăng ca</strong><small>Vào trước giờ ca được cộng giờ</small>
                    </span>
                    <input type="checkbox" role="switch" checked={empData.autoEarlyOvertimeEnabled !== false} disabled={!canManageEarlyOvertimePolicy} onChange={e => setEmpData(prev => ({ ...prev, autoEarlyOvertimeEnabled: e.target.checked }))} />
                  </label>
                  <label className="personnel-switch">
                    <span>
                      <strong>Về muộn tính tăng ca</strong><small>Ra sau giờ ca được cộng giờ</small>
                    </span>
                    <input type="checkbox" role="switch" checked={empData.autoLateCheckoutOvertimeEnabled !== false} disabled={!canManageEarlyOvertimePolicy} onChange={e => setEmpData(prev => ({ ...prev, autoLateCheckoutOvertimeEnabled: e.target.checked }))} />
                  </label>
                  {editingEmp && <div className="personnel-between personnel-soft"><span>Lương cơ bản 1 giờ<small className="block">Tháng {Number(salaryMonth.slice(5))} · {salaryMonthDays} công</small></span><strong>{shiftMinutes ? profileMoney(Number(empData.basicSalary) * 60 / (salaryMonthDays * shiftMinutes)) : '—'}</strong></div>}
                  <div>
                    <label htmlFor="employee-overtime-rate" className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Lương tăng ca / giờ</label>
                    <input id="employee-overtime-rate" type="text" inputMode="numeric" placeholder="Ví dụ: 50.000" value={formatInputCurrency(empData.overtimeRate)} disabled={!canManageSalaryPolicy} onChange={e=>setEmpData({...empData, overtimeRate: parseInputCurrency(e.target.value)})} className="w-full border p-2.5 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-gray-100 disabled:text-gray-500"/>
                  </div>
                  </section>
                </div>
              )}

              {isSalesAccountDraft && (
                <div {...sectionProps('commission')} className="hd-pdf-employee-commission bg-emerald-50 p-3 rounded-xl border border-emerald-100 space-y-3 mt-2">
                  <h4 className="text-xs font-bold text-emerald-800 border-b border-emerald-200 pb-1">Hoa hồng kinh doanh</h4>
                  {!empData.commissionPolicyForm && <>
                  <div className={`grid ${isSalesCollaboratorDraft ? 'grid-cols-1' : 'grid-cols-2'} gap-2`}>
                    <div>
                      <label className="block text-[10px] font-bold text-emerald-700 uppercase mb-1">% Hoa hồng</label>
                      <input aria-label="Tỷ lệ hoa hồng" type="text" inputMode="decimal" placeholder="Ví dụ: 0,3 = 0,3%" value={empData.commissionRate} disabled={!canManageCommission} onChange={e=>setEmpData({...empData, commissionRate: e.target.value})} className="w-full border border-emerald-200 p-2.5 rounded-lg text-sm disabled:bg-emerald-50/60 disabled:text-gray-500"/>
                    </div>
                    {!isSalesCollaboratorDraft && (
                      <div>
                        <label className="block text-[10px] font-bold text-emerald-700 uppercase mb-1">Chỉ tiêu doanh số</label>
                        <input type="tel" placeholder="Ví dụ: 50.000.000" value={formatInputCurrency(empData.targetRevenue)} disabled={!canManageSalaryPolicy || Boolean(empData.commissionPolicyForm)} onChange={e=>setEmpData({...empData, targetRevenue: parseInputCurrency(e.target.value)})} className="w-full border border-emerald-200 p-2.5 rounded-lg text-sm disabled:bg-emerald-50/60 disabled:text-gray-500"/>
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] text-emerald-700 leading-relaxed font-medium">
                    {isSalesCollaboratorDraft
                      ? 'Công thức CTV: Hoa hồng = tổng doanh thu khách hàng phụ trách x % hoa hồng. Nhập 0.3 nghĩa là 0.3%.'
                      : 'Công thức: Hoa hồng = (Doanh thu thực tế - Chỉ tiêu doanh số) x % hoa hồng. Nhập 1.55 nghĩa là 1.55%.'}
                  </p>
                  </>}
                  {!isSalesCollaboratorDraft && !empData.commissionPolicyForm && <CommissionTierEditor rows={empData.commissionTiers||[]} onChange={commissionTiers=>setEmpData(previous=>({...previous,commissionTiers}))} basePercent={empData.commissionRate} targetRevenue={empData.targetRevenue} disabled={!canManageSalaryPolicy}/>}
                  {!isSalesCollaboratorDraft && !empData.commissionPolicyForm && canManageCommission && <button type="button" className="personnel-outline" onClick={() => setEmpData(previous => ({ ...previous, commissionPolicyForm: createCommissionPolicyDraft(previous.targetRevenue, parseCommissionPercentInput(previous.commissionRate), previous.salaryPolicyEffectiveFrom || getTodayString()) }))}>Tạo chính sách hoa hồng</button>}
                  {!isSalesCollaboratorDraft && <CommissionPolicyEditor value={empData.commissionPolicyForm} onReset={()=>setEmpData(previous=>({...previous,commissionPolicyForm:commissionPolicyToDraft(editingEmp?.commissionPolicyDraft||editingEmp?.commissionPolicy)}))} onChange={commissionPolicyForm=>setEmpData(previous=>({...previous,commissionPolicyForm}))} targetRevenue={empData.targetRevenue} baseRate={parseCommissionPercentInput(empData.commissionRate)} effectiveFrom={empData.salaryPolicyEffectiveFrom||getTodayString()} disabled={!canManageSalaryPolicy} usedTierIds={[...new Set((editingEmp?.payrollPolicies||editingEmp?.salaryPolicyHistory||[]).flatMap(policy=>policy.values?.commissionPolicy?.tiers?.map(tier=>tier.id)||[]))]}/>}
                  {isSalesAccountDraft && !isEditingOwner && canAssignSalesLeader && (
                    <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-100 space-y-3">
                      <div className="employee-leader-row grid grid-cols-2 items-end gap-2">
                        <label htmlFor="employee-sales-leader" className="text-sm font-bold">Cấp trên</label>
                        <label htmlFor="employee-sales-leader-percent" className="text-sm font-bold">% cấp trên hưởng</label>
                        <div>
                          <select id="employee-sales-leader" aria-label="Cấp trên" value={empData.salesLeaderId || ''} onChange={e=>setEmpData({...empData, salesLeaderId: e.target.value})} className="w-full border border-emerald-200 p-2.5 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-emerald-500">
                            <option value="">Không có</option>
                            {salesManagerOptions.map(manager => (
                              <option key={manager.id} value={manager.id}>{manager.name}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <input id="employee-sales-leader-percent" type="number" min="0" step="0.01" placeholder="Ví dụ: 0.5" value={empData.salesLeaderCommissionPercent} onChange={e=>setEmpData({...empData, salesLeaderCommissionPercent: e.target.value})} className="w-full border border-emerald-200 p-2.5 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
                        </div>
                      </div>
                      {isSalesCollaboratorDraft && (
                        <p className="rounded-lg bg-white/80 border border-emerald-100 px-3 py-2 text-[10px] font-semibold text-emerald-700">
                          Cộng tác viên kinh doanh thường có lương chính theo % trên tổng doanh thu khách hàng phụ trách.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
              

              {canUsePrivateProfile && <div {...sectionProps('insurance')} className="personnel-stack">
                {profileDetails && salaryPreview ? <ProfileInsurance details={profileDetails} change={changeProfileDetail} salary={salaryPreview} today={today} citizenId={profileDetails.citizenId} disabled={!canEditEmployeeSalaryPolicy} firstPayrollMonth={editingEmp?.payrollSupplementStartMonth} />
                  : <p className="personnel-soft" role="status">{activePrivateProfile?.error || 'Đang tải hồ sơ bảo hiểm và thuế…'}</p>}
              </div>}
              <div {...sectionProps('bank')} className="personnel-stack">
                {editingEmp && <>
                  <section className="personnel-bank-card" aria-label="Tài khoản nhận lương">
                    <div><strong>{empData.salaryBankId || 'Ngân hàng'}</strong><small>Tài khoản nhận lương</small></div><span className="personnel-bank-chip" aria-hidden="true" />
                    <p>{bankNumber ? bankNumber.match(/.{1,4}/g).join(' ') : 'Chưa có số tài khoản'}</p>
                    <div className="personnel-between"><div><small>CHỦ TÀI KHOẢN</small><b>{empData.salaryBankAccountName || '—'}</b></div>
                      {bankNumber && <span className="personnel-badge">{isBankSaved ? '✓ Đã lưu' : 'Đang chỉnh sửa'}</span>}</div>
                  </section>
                  <div className="personnel-grid personnel-bank-actions">
                    <button className="personnel-outline" disabled={!bankNumber} type="button" onClick={async () => {
                      try { setBankCopyFeedback(await copyTextToClipboard(bankNumber) ? 'Đã sao chép số tài khoản.' : 'Không sao chép được số tài khoản.'); }
                      catch { setBankCopyFeedback('Không sao chép được số tài khoản.'); }
                    }}><Copy size={16} />Sao chép số TK</button>
                    <EmployeeBankQr triggerLabel="Mã QR" payload={bankQrPayload} name={editingEmp.name} bankName={empData.salaryBankName || empData.salaryBankId} accountNumber={bankNumber} accountName={empData.salaryBankAccountName} generateImage={buildLocalPaymentQrDataUrl} shareFile={shareBlobFile} />
                  </div>
                  {bankCopyFeedback && <p className="personnel-soft" role="status">{bankCopyFeedback}</p>}
                </>}
                <ProfileAccordion title={editingEmp ? 'Sửa thông tin tài khoản' : 'Tài khoản ngân hàng nhận lương'} initiallyOpen>
                  <ProfileInput label="Ngân hàng">
                    <select value={empData.salaryBankId || ''} onChange={event => {
                      const selectedBank = BANK_ID_OPTIONS.find(option => option.value === event.target.value);
                      setEmpData({ ...empData, salaryBankId: event.target.value, salaryBankName: selectedBank?.label || '' });
                    }}>
                      <option value="">Chọn ngân hàng</option>
                      {empData.salaryBankId && !BANK_ID_OPTIONS.some(option => option.value === empData.salaryBankId) && <option value={empData.salaryBankId}>{empData.salaryBankName || empData.salaryBankId}</option>}
                      {BANK_ID_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </ProfileInput>
                  <ProfileInput label="Số tài khoản" type="text" inputMode="numeric" placeholder="Số tài khoản" value={empData.salaryBankAccountNumber || ''} onChange={event => setEmpData({ ...empData, salaryBankAccountNumber: event.target.value.replace(/\s+/g, '') })} />
                  <ProfileInput label="Chủ tài khoản" type="text" placeholder="Tên chủ tài khoản nhận lương" value={empData.salaryBankAccountName || ''} onChange={event => setEmpData({ ...empData, salaryBankAccountName: event.target.value.toLocaleUpperCase('vi') })} />
                  <small>Tự viết hoa, ghi đúng như trên thẻ.</small>
                </ProfileAccordion>
              </div>

              </div>
              <div className={editingEmp ? 'personnel-footer' : 'mt-4 flex gap-2 pt-2'}>
                <button type="button" onClick={closeEmployeeEditor} disabled={isSavingEmployee} className="personnel-cancel">Hủy</button>
                <button type="submit" disabled={isSavingEmployee} className="personnel-primary">{isSavingEmployee ? 'Đang xác nhận...' : editingEmp ? 'Lưu thay đổi' : 'Lưu'}</button>
              </div>
            </form>
            </>}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
  return EmployeeView;
}
