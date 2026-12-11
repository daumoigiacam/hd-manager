import {useAppScreenBack} from '../../hooks/useAppScreenBack.js';
import {createHomePerformanceProbe} from '../../services/homePerformanceProbe.js';
import { useId, useMemo, useState, useRef, useCallback, useLayoutEffect, useEffect } from 'react';
import {
  AlertCircle, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, BarChart3,
  Bell, CalendarDays, ChevronDown, ChevronRight, CircleDollarSign, Filter,
  Package, PieChart, Sparkles, TrendingUp, Wallet,
} from 'lucide-react';
import {
  REPORT_PERIODS, formatCompactVnd, formatPercent, formatShortDate, formatVnd, formatReportQuantity,
  aggregateReportRows, getCashExpenseFinance, getChangePercent, getExpenseSourceRows, getNonPayrollExpenseItems, getPayrollPeriodSummary, getPeriodGuidance, getProductImage, getReportPeriod, getRevenueGroups, getTopSalesEmployees,
} from './reportViewModel.js';
import { buildProductDailyReportSeries } from '../../services/executiveDashboardService.js';
import './business-report.css';
import AccountGreeting from '../../layout/AccountGreeting.jsx';
import WorkingHome from '../../layout/WorkingHome.jsx';
import RevenueDetail from './RevenueDetail.jsx';
import { getOperatingExpenseItems } from './reportViewModel.js';

const SEGMENT_COLORS = ['var(--hd-report-action)', 'var(--hd-report-income)', 'var(--hd-amber)', 'var(--hd-report-chart-violet)', 'var(--hd-report-chart-pink)', 'var(--hd-report-chart-cyan)'];
const routeTitles = { report: 'Báo cáo chi tiết', products: 'Sản phẩm', product: 'Chi tiết sản phẩm', employee: 'Doanh thu nhân viên', customer: 'Doanh thu khách hàng' };
const iconByMetric = { revenue: BarChart3, profit: TrendingUp, expense: Wallet, receivables: CircleDollarSign };

function EmptyState({ title = 'Chưa có dữ liệu trong khoảng thời gian này', detail = 'Điều chỉnh thời gian để xem thêm.' }) {
  return <div className="business-report-empty"><PieChart size={25} aria-hidden="true" /><strong>{title}</strong><span>{detail}</span></div>;
}

function Section({ title, action, children, className = '' }) {
  return <section className={`business-report-section ${className}`}>
    <div className="business-report-section__heading"><h2>{title}</h2>{action}</div>
    {children}
  </section>;
}

function Change({ value, inverse = false, label = 'so với kỳ trước' }) {
  if (value === null || value === undefined) return null;
  const isGood = inverse ? value <= 0 : value >= 0;
  const Icon = value >= 0 ? ArrowUpRight : ArrowDownRight;
  return <span className={`business-report-change ${isGood ? 'is-good' : 'is-bad'}`}><Icon size={14} aria-hidden="true" />{value > 0 ? '+' : ''}{formatPercent(value)} <small>{label}</small></span>;
}

function KpiCard({ metric, value, change, label, onClick, compact = false }) {
  const Icon = iconByMetric[metric] || PieChart;
  const formattedValue = compact ? formatCompactVnd(value) : formatVnd(value);
  return <button type="button" className={`business-report-kpi business-report-kpi--${metric}`} onClick={onClick} title={`${label}: ${formatVnd(value)}`}>
    <span className="business-report-kpi__top"><span className="business-report-kpi__icon"><Icon size={17} aria-hidden="true" /></span><span className="business-report-kpi__label">{label}</span></span>
    <span className="business-report-kpi__metric-row"><strong className="business-report-kpi__value">{formattedValue}</strong>{change !== null && change !== undefined ? <Change value={change} inverse={metric === 'expense'} /> : <span className="business-report-kpi__comparison" title={metric === 'receivables' ? 'Số dư công nợ tại thời điểm hiện tại' : 'Chưa có dữ liệu kỳ trước'}>{metric === 'receivables' ? 'Hiện tại' : '—'}</span>}</span>
  </button>;
}

function KpiGrid({ report, period, finance, onNavigate }) {
  const previous = report.previous || {};
  const metrics = [
    { metric: 'revenue', label: 'Doanh thu', value: report.revenue, section: 'revenue' },
    { metric: 'profit', label: 'Lợi nhuận', value: report.profit, section: 'profit' },
    { metric: 'expense', label: 'Tổng chi', value: report.expense, section: 'costs' },
    { metric: 'receivables', label: 'Công nợ phải thu', value: finance?.receivables, section: 'debt' },
  ];
  return <div className="business-report-kpi-grid">{metrics.map((item) => <KpiCard
    key={item.metric} {...item} compact
    change={period === 'today' || period === 'month' ? getChangePercent(item.value, previous[item.metric]) : null}
    onClick={() => onNavigate(item.section)}
  />)}</div>;
}

function Chart({ rows = [], type = 'line', fields = ['revenue', 'profit'], title = '' }) {
  const [selectedIndex, setSelectedIndex] = useState(null);
  const visible = rows.length <= 8 ? rows : Array.from({ length: 8 }, (_, index) => rows[Math.round(index * (rows.length - 1) / 7)]);
  if (!visible.length || visible.every((row) => fields.every((field) => !Number(row?.[field])))) return <EmptyState />;
  const values = visible.flatMap((row) => fields.map((field) => Number(row?.[field]) || 0));
  const high = Math.max(...values, 1);
  const low = Math.min(...values, 0);
  const span = Math.max(1, high - low);
  const y = (value) => 139 - ((Number(value || 0) - low) / span) * 111;
  const x = (index) => 24 + index * (302 / Math.max(1, visible.length - 1));
  const active = selectedIndex === null ? null : visible[selectedIndex];
  return <div className="business-report-chart" aria-label={title}>
    {active && <div className="business-report-chart__tooltip" role="status"><strong>{formatShortDate(active.date || `${active.month}-01`)}</strong>{fields.map((field) => <span key={field}>{field === 'profit' ? 'Lợi nhuận' : field === 'expense' ? 'Chi phí' : 'Doanh thu'}: {formatVnd(active[field])}</span>)}</div>}
    <svg viewBox="0 0 350 176" role="img" aria-label={title || 'Biểu đồ kinh doanh'} preserveAspectRatio="none">
      {[28, 83, 139].map((line) => <line key={line} x1="20" x2="330" y1={line} y2={line} className="business-report-chart__grid" />)}
      {type === 'bars' ? <>
        {visible.map((row, index) => <rect key={row.date || row.month || index} x={x(index) - 10} y={Math.min(y(row[fields[0]]), y(0))} width="20" height={Math.max(3, Math.abs(y(row[fields[0]]) - y(0)))} rx="4" className={Number(row[fields[0]]) < 0 ? 'business-report-chart__bar is-negative' : 'business-report-chart__bar'} />)}
      </> : fields.map((field, fieldIndex) => <g key={field}>
        <polyline points={visible.map((row, index) => `${x(index)},${y(row[field])}`).join(' ')} className={`business-report-chart__line business-report-chart__line--${fieldIndex}`} />
        {visible.map((row, index) => <circle key={row.date || row.month || index} cx={x(index)} cy={y(row[field])} r="3.5" className={`business-report-chart__point business-report-chart__point--${fieldIndex}`} />)}
      </g>)}
      {visible.map((row, index) => <g key={row.date || row.month || index} onClick={() => setSelectedIndex(index)} tabIndex={0} role="button" aria-label={`${formatShortDate(row.date || `${row.month}-01`)}: ${fields.map((field) => `${field} ${formatVnd(row[field])}`).join(', ')}`} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setSelectedIndex(index); }}>
        <rect x={x(index) - 18} y="20" width="36" height="124" fill="transparent" />
        <text x={x(index)} y="166" textAnchor="middle" className="business-report-chart__axis">{formatShortDate(row.date || `${row.month}-01`)}</text>
      </g>)}
    </svg>
  </div>;
}

function RevenueProfitChart({ report, finance }) {
  const [range, setRange] = useState('auto');
  const rows = range === 'seven' ? finance?.series7Days || [] : range === 'thirty' ? finance?.series30Days || [] : report.chartRows;
  return <Section title="Doanh thu & lợi nhuận" className="business-report-panel" action={<select aria-label="Kỳ biểu đồ" value={range} onChange={(event) => setRange(event.target.value)}><option value="auto">{report.chartLabel}</option><option value="seven">7 ngày</option><option value="thirty">30 ngày</option></select>}>
    <div className="business-report-legend"><span><i className="is-revenue" />Doanh thu</span><span><i className="is-profit" />Lợi nhuận</span></div>
    <Chart rows={rows} title="Doanh thu và lợi nhuận theo thời gian" />
  </Section>;
}

function DonutBreakdown({ title, rows, center, caption }) {
  const positive = rows.filter((row) => Number(row.value) > 0);
  const total = positive.reduce((sum, row) => sum + Number(row.value), 0);
  if (!total) return <Section title={title} className="business-report-panel"><EmptyState /></Section>;
  let angle = 0;
  const segments = positive.map((row, index) => {
    const start = angle;
    angle += Number(row.value) / total * 360;
    return `${SEGMENT_COLORS[index % SEGMENT_COLORS.length]} ${start}deg ${angle}deg`;
  });
  return <Section title={title} className="business-report-panel"><div className="business-report-breakdown">
    <div className="business-report-donut" role="img" aria-label={positive.map((row) => `${row.name} ${formatPercent(row.share ?? row.value / total * 100)}`).join(', ')} style={{ background: `conic-gradient(${segments.join(',')})` }}><span><strong>{formatCompactVnd(center ?? total)}</strong><small>{caption}</small></span></div>
    <div className="business-report-breakdown__legend">{positive.map((row, index) => <div key={row.name}><i style={{ background: SEGMENT_COLORS[index % SEGMENT_COLORS.length] }} /><span>{row.name}</span><strong>{formatPercent(row.share ?? row.value / total * 100)}</strong></div>)}</div>
  </div></Section>;
}

function ProductRows({ rows = [], products = [], valueField = 'revenue', onSelect, limit = 5 }) {
  const visible = rows.slice(0, limit);
  const total = rows.reduce((sum, row) => sum + Math.max(0, Number(row[valueField]) || 0), 0);
  if (!visible.length) return <EmptyState />;
  return <div className="business-report-ranked-list">{visible.map((row, index) => {
    const image = getProductImage(row, products);
    const share = total > 0 ? Math.max(0, Number(row[valueField]) || 0) / total * 100 : 0;
    return <button type="button" className="business-report-ranked-row" key={`${row.id}-${index}`} onClick={() => onSelect?.(row)}>
      <span className="business-report-rank">{index + 1}</span>
      <span className="business-report-product-image"><Package size={20} aria-hidden="true" />{image && <img src={image} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}</span>
      <span className="business-report-ranked-row__body"><strong>{row.name}</strong><b>{valueField === 'stock' ? `${formatReportQuantity(Number(row.stock || 0))} ${row.unit || 'đơn vị'}` : valueField === 'quantity' ? `${formatReportQuantity(Number(row.quantity || 0))} sản phẩm` : formatVnd(row[valueField])}</b><small>{valueField === 'stock' ? 'Theo hồ sơ sản phẩm' : row.quantity > 0 && valueField !== 'quantity' ? `${formatReportQuantity(Number(row.quantity))} sản phẩm` : 'Theo đơn hàng'}</small></span>
      <span className="business-report-ranked-row__share"><span className="business-report-progress"><i style={{ width: `${share}%` }} /></span><small>{formatPercent(share)}</small></span>
      <ChevronRight size={16} aria-hidden="true" />
    </button>;
  })}</div>;
}

function CustomerRows({ rows = [], onSelect, valueField = 'revenue', limit = 4 }) {
  if (!rows.length) return <EmptyState />;
  return <div className="business-report-ranked-list">{rows.slice(0, limit).map((row, index) => <button type="button" className="business-report-customer-row" key={`${row.id}-${index}`} onClick={() => onSelect?.(row)}>
    <span className="business-report-rank">{index + 1}</span>
    <span className="business-report-customer-avatar">{String(row.name || '?').trim().slice(0, 1)}</span>
    <span className="business-report-customer-row__text"><strong>{row.name}</strong><small>{valueField === 'debt' ? 'Số dư công nợ hiện tại' : `${row.orders || 0} đơn • Kỳ đang chọn`}</small></span>
    <span className="business-report-customer-row__value">{formatCompactVnd(row[valueField])}</span><ChevronRight size={15} aria-hidden="true" />
  </button>)}</div>;
}

function SalesEmployeeRows({ rows = [], onSelect }) {
  if (!rows.length) return <EmptyState title="Chưa có doanh số nhân viên" detail="Kỳ này chưa có đơn hàng gắn với nhân viên kinh doanh." />;
  return <div className="business-report-ranked-list">{rows.map((row, index) => <button type="button" className="business-report-sales-row" key={row.id} onClick={() => onSelect(row)}>
    <span className="business-report-rank">{index + 1}</span>
    <span className="business-report-customer-avatar">{String(row.name || '?').trim().slice(0, 1)}</span>
    <span className="business-report-customer-row__text"><strong>{row.name}</strong><small>{row.orders} đơn hàng</small></span>
    <strong className="business-report-sales-row__value">{formatCompactVnd(row.revenue)}</strong>
    <ChevronRight size={15} aria-hidden="true" />
  </button>)}</div>;
}

function AlertsSection({ alerts = [], onNavigate }) {
  return <Section title="Cảnh báo cần chú ý" className="business-report-panel">{alerts.length ? <div className="business-report-alerts">{alerts.slice(0, 4).map((alert) => <button type="button" key={alert.id} className="business-report-alert" onClick={() => alert.targetTab && onNavigate(alert.targetTab)}><AlertCircle size={17} aria-hidden="true" /><span><strong>{alert.title}</strong><small>{alert.message}</small></span><ChevronRight size={16} aria-hidden="true" /></button>)}</div> : <EmptyState title="Chưa có cảnh báo cần xử lý" detail="Các chỉ số chính đang trong trạng thái ổn định." />}</Section>;
}

function InsightSection({ recommendations = [], onNavigate, onOpenAll }) {
  return <Section title="Nhận định & gợi ý" className="business-report-panel" action={recommendations.length > 3 ? <button type="button" className="business-report-text-action" onClick={onOpenAll}>Xem thêm <ArrowRight size={15} /></button> : null}>
    {recommendations.length ? <div className="business-report-insights">{recommendations.slice(0, 3).map((item) => <button type="button" key={item.id} className="business-report-insight" onClick={() => item.targetTab && onNavigate(item.targetTab)}><Sparkles size={17} aria-hidden="true" /><span><strong>{item.title}</strong><small>{item.impact}</small></span><ChevronRight size={16} aria-hidden="true" /></button>)}</div> : <EmptyState title="Chưa có gợi ý mới" detail="Gợi ý sẽ xuất hiện khi có thay đổi đáng chú ý." />}
  </Section>;
}

function ReportDateFilter({ finance, period, setPeriod, customRange, setCustomRange,report }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => ({ start: customRange?.start || finance.todayKey, end: customRange?.end || finance.todayKey }));
  const firstDate = finance.series30Days?.[0]?.date || finance.todayKey;
  const selectedPeriod = report||getReportPeriod(finance, period, customRange);
  const monthKey = finance.currentMonthKey || String(finance.todayKey || '').slice(0, 7);
  const label = period === 'month' ? `Tháng ${monthKey.slice(5, 7)}/${monthKey.slice(0, 4)}`
    : period === 'quarter' ? `${selectedPeriod.label}/${String(finance.todayKey || '').slice(0, 4)}`
    : selectedPeriod.label;
  return <div className="business-report-date-area"><button type="button" className="business-report-date-button" onClick={() => setOpen((value) => !value)} aria-expanded={open}><CalendarDays size={18} aria-hidden="true" /><span>{label}</span><ChevronDown size={16} aria-hidden="true" /></button><button type="button" className="business-report-filter-button" onClick={() => setOpen((value) => !value)} aria-label="Lọc thời gian" title="Lọc thời gian"><Filter size={18} /></button>
    {open && <div className="business-report-date-popover" role="dialog" aria-label="Chọn thời gian báo cáo"><div className="business-report-date-presets">{REPORT_PERIODS.map((item) => <button key={item.id} type="button" data-active={period === item.id} onClick={() => { setPeriod(item.id); setOpen(false); }}>{item.label}</button>)}</div><div className="business-report-date-inputs"><label>Từ ngày<input type="date" min={firstDate} max={finance.todayKey} value={draft.start || ''} onChange={(event) => setDraft((current) => ({ ...current, start: event.target.value }))} /></label><label>Đến ngày<input type="date" min={firstDate} max={finance.todayKey} value={draft.end || ''} onChange={(event) => setDraft((current) => ({ ...current, end: event.target.value }))} /></label></div><button type="button" className="business-report-date-apply" disabled={!draft.start || !draft.end || draft.start > draft.end} onClick={() => { setCustomRange(draft); setPeriod('custom'); setOpen(false); }}>Áp dụng</button><p>Khoảng tùy chọn dùng dữ liệu 30 ngày gần nhất.</p></div>}
  </div>;
}

function ReportHeader({ route, accountName, companyName, companyLogoUrl, notificationUnreadCount, onBack, onNotifications, onProfile }) {
  if (route !== 'home') return <header className="business-report-subheader"><button type="button" onClick={onBack} aria-label="Quay lại"><ArrowLeft size={22} /></button><h1>{routeTitles[route]}</h1><span aria-hidden="true" /></header>;
  return <header className="business-report-header"><button type="button" className="business-report-header__identity" onClick={onProfile} aria-label={`Mở thông tin tài khoản ${accountName || companyName}`}><AccountGreeting name={accountName || companyName} companyName={companyName} logoUrl={companyLogoUrl} /></button><button type="button" className="business-report-header__bell" onClick={onNotifications} aria-label="Mở thông báo"><Bell size={20} />{notificationUnreadCount > 0 && <i>{notificationUnreadCount > 9 ? '9+' : notificationUnreadCount}</i>}</button></header>;
}

export default function BusinessReportWorkspace({ snapshot, dateSource=null,productDetailSource=null,onRequestProductDetail=()=>{},workingHomeProps=null, sourcePending=false,detailsPending=false,detailsError='',onRequestDetails=()=>{},onCloseDetails=()=>{}, employee, accountName, companyName = 'Doanh nghiệp', companyLogoUrl = '', products = [], orders = [], notificationUnreadCount = 0, setActiveTab, onOpenOrder, onOpenAssistant = () => {} }) {
  const primaryOnly=snapshot?.kind==='home-primary-v1';
  const [route, setRoute] = useState('home');
  const probe=useRef(null);if(!probe.current)probe.current=createHomePerformanceProbe('report-ui');
  useEffect(()=>()=>probe.current.close(),[]);
  const [localPeriod, setPeriodState] = useState('today');
  const period=dateSource?.period??localPeriod;
  const setPeriod=useCallback(value=>{if(value!==period)probe.current.start('filter');(dateSource?.onPeriodChange||setPeriodState)(value);},[period,dateSource?.onPeriodChange]);
  const [localCustomRange, setCustomRangeState] = useState(null);
  const customRange=dateSource?dateSource.customRange:localCustomRange;
  const setCustomRange=useCallback(value=>{if(value!==customRange)probe.current.start('filter');(dateSource?.onCustomRangeChange||setCustomRangeState)(value);},[customRange,dateSource?.onCustomRangeChange]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [detailLimit,setDetailLimit]=useState(50);
  const [productTab, setProductTab] = useState('revenue');
  const [reportTab, setReportTab] = useState('revenue');
  const [showAllInsights, setShowAllInsights] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [revenueSelection, setRevenueSelection] = useState(null);
  const [revenueView, setRevenueView] = useState('period');
  const freshnessLabel=useMemo(()=>{
    if(dateSource?.freshnessLabel)return dateSource.freshnessLabel;
    const stamp=new Date(snapshot?.generatedAt||'');
    if(!Number.isFinite(stamp.getTime()))return 'Chưa có mốc đối chiếu';
    return `Số liệu tại ${stamp.toLocaleString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})}`;
  },[snapshot?.generatedAt,dateSource?.freshnessLabel]);
  const finance = useMemo(() => dateSource?.calendar || getCashExpenseFinance(snapshot?.finance), [snapshot?.finance,dateSource?.calendar]);
  const business = snapshot?.business || {};
  const report = useMemo(() => dateSource?.report || getReportPeriod(finance, period, customRange), [finance, period, customRange,dateSource?.report]);
  useLayoutEffect(()=>{if(snapshot){probe.current.once('report-first-commit');probe.current.end('filter',{period});}},[snapshot,period,customRange,report]);
  const reportSalesEmployees = useMemo(() => getTopSalesEmployees(business, finance, period, customRange), [business, finance, period, customRange]);
  const stockRows = useMemo(() => products
    .filter((item) => item && !item.archived && !item.isArchived && item.stock !== undefined && item.stock !== null && item.stock !== '')
    .map((item) => ({ id: item.id, name: item.name || item.shortName || 'Sản phẩm', stock: Number(String(item.stock).replace(',', '.')), unit: item.unit || item.stockUnit || '' }))
    .filter((item) => Number.isFinite(item.stock))
    .sort((left, right) => right.stock - left.stock), [products]);
  const customerDebt = business.topCustomersByDebt || [];
  const periodProductRows = useMemo(() => aggregateReportRows(business.productPerformanceRows || [], report, { groupBy: 'id', valueFields: ['revenue', 'profit', 'quantity'], limit: 100 }), [business.productPerformanceRows, report]);
  const periodProfitProducts = useMemo(() => [...periodProductRows].sort((left, right) => right.profit - left.profit), [periodProductRows]);
  const productRevenue = periodProductRows;
  const productProfit = periodProfitProducts;
  const periodCustomerRows = useMemo(() => aggregateReportRows(business.customerPerformanceRows || [], report, { groupBy: 'id', valueFields: ['revenue', 'profit', 'orders'], limit: 100 }), [business.customerPerformanceRows, report]);
  const revenueGroups = useMemo(() => getRevenueGroups(periodProductRows, 7), [periodProductRows]);
  const costGroups = useMemo(() => aggregateReportRows(finance.expenseCategoryRows || [], report, { groupBy: 'category', valueFields: ['value'], limit: 30 }).filter((row) => row.value > 0), [finance.expenseCategoryRows, report]);
  const guidance = useMemo(() => getPeriodGuidance(snapshot || {}, report, periodCustomerRows, costGroups), [snapshot, report, periodCustomerRows, costGroups]);
  const expenseItems = useMemo(() => getNonPayrollExpenseItems(finance.expenseDetailRows || [], report), [finance.expenseDetailRows, report]);
  const payrollSummary = useMemo(() => getPayrollPeriodSummary(finance, report), [finance, report]);
  const salaryEmployees = payrollSummary.employees;
  const navigate = (next) => {if(next==='home')onCloseDetails();else {workingHomeProps?.onRequestReport?.();if(primaryOnly)onRequestDetails();}setRoute(next); setShowAllInsights(false); };
  const openReportSection = (section) => { setReportTab(section); navigate('report'); };
  const selectProduct = (row) => { setSelectedProduct(row);setDetailLimit(50);onRequestProductDetail(row); navigate('product'); };
  const selectRevenue = (kind, row) => { setRevenueView('period'); setRevenueSelection({ kind, id: row.id, name: row.name }); navigate(kind); };
  const goBack = () => navigate(route === 'product' ? 'products' : 'home');
  useAppScreenBack(()=>{if(selectedExpense){setSelectedExpense(null);return true;}if(route!=='home'){goBack();return true;}return false;});
  const debtNavigate = () => setActiveTab?.('debt');
  const selectedProfit = productProfit.find((row) => row.id === selectedProduct?.id || row.name === selectedProduct?.name);
  const selectedRevenue = productRevenue.find((row) => row.id === selectedProduct?.id || row.name === selectedProduct?.name);
  const productDailyRows = useMemo(() => productDetailSource?.dailyRows?productDetailSource.dailyRows.filter(row=>row.date>=report.startDate&&row.date<=report.endDate):selectedProduct ? buildProductDailyReportSeries({
    orders, products, profitability: snapshot?.profitability,
    product: selectedProduct,
    dateKeys: (finance.series30Days || []).filter(row => row.date >= report.startDate && row.date <= report.endDate).map((row) => row.date),
  }) : [], [productDetailSource?.dailyRows,orders, products, snapshot?.profitability, selectedProduct, finance.series30Days, report.startDate, report.endDate]);

  const detailLines=useMemo(()=>(productDetailSource?.lines||[]).filter(line=>line.date>=report.startDate&&line.date<=report.endDate),[productDetailSource?.lines,report.startDate,report.endDate]);
  const detailQuantities=useMemo(()=>Object.entries(detailLines.reduce((result,line)=>{result[line.unit]=(result[line.unit]||0)+line.quantity;return result;},{})),[detailLines]);

  if (!snapshot&&workingHomeProps) return <div className="business-report-workspace">
    <ReportHeader route="home" accountName={accountName||companyName||employee?.name} companyName={companyName} companyLogoUrl={companyLogoUrl} notificationUnreadCount={notificationUnreadCount} onProfile={()=>setActiveTab?.('profile')} onNotifications={()=>setActiveTab?.('messages')}/>
    <WorkingHome {...workingHomeProps}/>
    <div className="business-report-content"><p className="business-report-freshness" role="status">{workingHomeProps.reportRequested?'Đang cập nhật báo cáo ở nền. Bạn vẫn có thể làm việc.':'Chưa có báo cáo đã xác minh trên thiết bị này.'}</p></div>
  </div>;
  if (!snapshot) return <div className="business-report-workspace"><div className="business-report-skeleton" aria-label="Đang tải báo cáo"><i /><i /><i /><i /></div></div>;
  if (!snapshot.finance) return <div className="business-report-workspace"><div className="business-report-error"><AlertCircle size={22} /><strong>Không thể tải báo cáo</strong><button type="button" onClick={() => window.location.reload()}>Thử lại</button></div></div>;

  return <div className="business-report-workspace" data-business-report-route={route}>
    <ReportHeader route={route} accountName={accountName || companyName || employee?.name} companyName={companyName} companyLogoUrl={companyLogoUrl} notificationUnreadCount={notificationUnreadCount} onBack={goBack} onNotifications={() => setActiveTab?.('messages')} onProfile={() => setActiveTab?.('profile')} />
    {workingHomeProps&&<WorkingHome {...workingHomeProps}/>}
    <div className="business-report-content">
      <div className="business-report-period-hero">
        {!(route === 'employee' && revenueView === 'annual') && <ReportDateFilter finance={finance} report={report} period={period} setPeriod={setPeriod} customRange={customRange} setCustomRange={setCustomRange} />}
        <div className="business-report-freshness" role="status" aria-live="polite" title={`${sourcePending?(workingHomeProps&&!workingHomeProps.reportRequested?'Dữ liệu đã lưu, chưa xác minh mới nhất. ':'Đang đối chiếu; đang giữ kết quả trước. '):''}${freshnessLabel}`}>
          {sourcePending?(workingHomeProps&&!workingHomeProps.reportRequested?'Dữ liệu đã lưu, chưa xác minh mới nhất · ':'Đang đối chiếu · '):''}{freshnessLabel}
        </div>
      </div>
      {route === 'home' && <>
        <KpiGrid report={report} period={period} finance={finance} onNavigate={openReportSection} />
        <RevenueProfitChart key={`${period}-${report.startDate}-${report.endDate}`} report={report} finance={finance} />
        {primaryOnly?<Section title="Phân tích chi tiết" className="business-report-panel"><p>Biểu đồ cơ cấu và danh sách chi tiết được tải khi bạn mở.</p><button type="button" className="business-report-text-action" onClick={()=>openReportSection('revenue')}>Xem phân tích <ArrowRight size={15}/></button></Section>:<>
        <DonutBreakdown title="Cơ cấu doanh thu" rows={revenueGroups} caption={report.label} />
        <Section title="Top nhân viên kinh doanh" className="business-report-panel" action={<span className="business-report-scope">{report.label}</span>}><SalesEmployeeRows rows={reportSalesEmployees} onSelect={row => selectRevenue('employee', row)} /></Section>
        <Section title="Khách hàng nổi bật" className="business-report-panel" action={<span className="business-report-scope">{report.label}</span>}><CustomerRows rows={periodCustomerRows} onSelect={row => selectRevenue('customer', row)} /></Section>
        <Section title="Top sản phẩm" className="business-report-panel" action={<button type="button" className="business-report-text-action" onClick={() => navigate('products')}>Xem tất cả <ArrowRight size={15} /></button>}><ProductRows rows={productRevenue} products={products} onSelect={selectProduct} limit={3} /></Section>
        <AlertsSection alerts={guidance.alerts} onNavigate={setActiveTab} />
        <InsightSection recommendations={guidance.recommendations} onNavigate={setActiveTab} onOpenAll={() => setShowAllInsights(true)} />
        </>}
      </>}
      {primaryOnly&&route!=='home'&&<Section title="Phân tích chi tiết" className="business-report-panel"><p role={detailsError?'alert':'status'} aria-busy={detailsPending}>{detailsError||'Đang lấy dữ liệu chi tiết theo yêu cầu…'}</p>{detailsError&&<button type="button" onClick={onRequestDetails}>Thử lại</button>}</Section>}
      {(route === 'employee' || route === 'customer') && revenueSelection && <RevenueDetail key={`${route}-${report.startDate}-${report.endDate}`} business={business} selection={revenueSelection} report={report} onOpenOrder={onOpenOrder} view={revenueView} onViewChange={setRevenueView} onEmployeeChange={setRevenueSelection} asOfDate={finance.todayKey || report.endDate} />}
      {route === 'report' && !primaryOnly && <>
        <div className="business-report-view-tabs" role="tablist" aria-label="Loại báo cáo">{[['revenue', 'Doanh thu'], ['costs', 'Chi phí'], ['profit', 'Lợi nhuận'], ['debt', 'Công nợ']].map(([id, label]) => <button key={id} type="button" role="tab" data-active={reportTab === id} aria-selected={reportTab === id} onClick={() => setReportTab(id)}>{label}</button>)}</div>
        {reportTab === 'revenue' && <><div className="business-report-mini-grid"><div><span>Doanh thu {report.label.toLowerCase()}</span><strong>{formatVnd(report.revenue)}</strong></div><div><span>So với kỳ trước</span><strong>{getChangePercent(report.revenue, report.previous?.revenue) === null ? 'Chưa đủ dữ liệu' : formatPercent(getChangePercent(report.revenue, report.previous?.revenue))}</strong></div></div><RevenueProfitChart report={report} finance={finance} /><DonutBreakdown title={`Cơ cấu doanh thu • ${report.label}`} rows={revenueGroups} center={report.revenue} caption="Doanh thu kỳ" /><Section title="Doanh thu theo sản phẩm" className="business-report-panel" action={<span className="business-report-scope">{report.label} • {periodProductRows.length} mặt hàng</span>}><ProductRows rows={periodProductRows} products={products} onSelect={selectProduct} limit={30} /></Section></>}
        {reportTab === 'costs' && <CostReport report={report} finance={finance} costGroups={costGroups} expenseItems={expenseItems} salaryEmployees={salaryEmployees} onOpenExpense={setSelectedExpense} onOpenFinance={() => setActiveTab?.('finance')} />}
        {reportTab === 'profit' && <ProfitReport report={report} finance={finance} products={products} productRows={periodProfitProducts} customerRows={periodCustomerRows} onProduct={selectProduct} />}
        {reportTab === 'debt' && <DebtReport report={report} customers={customerDebt} customerCount={business.debtCustomerCount || customerDebt.length} onOpenDebt={debtNavigate} />}
      </>}
      {route === 'products' && <>
        <div className="business-report-view-tabs" role="tablist" aria-label="Xếp hạng sản phẩm">{[['revenue', 'Doanh thu'], ['profit', 'Lợi nhuận'], ['quantity', 'Sản lượng'], ['stock', 'Tồn kho']].map(([id, label]) => <button key={id} type="button" role="tab" data-active={productTab === id} aria-selected={productTab === id} onClick={() => setProductTab(id)}>{label}</button>)}</div>
        <Section title={productTab === 'stock' ? 'Tồn theo hồ sơ sản phẩm' : `Xếp hạng • ${report.label}`} className="business-report-panel">{productTab === 'stock' ? <>{stockRows.length ? <ProductRows rows={stockRows} valueField="stock" products={products} onSelect={selectProduct} limit={30} /> : <EmptyState title="Hồ sơ chưa lưu tồn kho" detail="Mở kho để xem số lượng thực tế." />}<button type="button" className="business-report-link-row" onClick={() => setActiveTab?.('products')}>Mở kho sản phẩm <ArrowRight size={17} /></button></> : <ProductRows rows={productTab === 'profit' ? productProfit : productTab === 'quantity' ? [...productRevenue].sort((a, b) => Number(b.quantity) - Number(a.quantity)) : productRevenue} valueField={productTab === 'profit' ? 'profit' : productTab === 'quantity' ? 'quantity' : 'revenue'} products={products} onSelect={selectProduct} limit={30} />}</Section>
        <Section title="Xu hướng kinh doanh" className="business-report-panel"><Chart rows={report.chartRows} fields={['revenue']} type="bars" title="Doanh thu theo thời gian" /></Section>
      </>}
      {route === 'product' && <>
        <section className="business-report-product-detail"><span className="business-report-product-detail__image"><Package size={34} aria-hidden="true" />{getProductImage(selectedProduct, products) && <img src={getProductImage(selectedProduct, products)} alt="" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}</span><h2>{selectedProduct?.name || 'Sản phẩm'}</h2><p>{report.label}</p></section>
        <div className="business-report-mini-grid"><div><span>Doanh thu</span><strong>{formatVnd(selectedRevenue?.revenue)}</strong></div><div><span>Lợi nhuận</span><strong>{formatVnd(selectedProfit?.profit)}</strong></div><div><span>Sản lượng</span><strong>{productDetailSource?(productDetailSource.pending?'Đang đọc…':productDetailSource.error?'Chưa đối chiếu được':detailQuantities.map(([unit,value])=>`${formatReportQuantity(value)} ${unit}`).join(' · ')||'Không phát sinh'):formatReportQuantity(Number(selectedRevenue?.quantity || 0))}</strong></div><div><span>Biên lợi nhuận</span><strong>{formatPercent(Number(selectedRevenue?.revenue) > 0 ? Number(selectedProfit?.profit || 0) / Number(selectedRevenue.revenue) * 100 : 0)}</strong></div></div>
        {productDetailSource?<Section title="Chứng từ sản phẩm trên thiết bị" className="business-report-panel">{productDetailSource.pending?<p role="status">Đang đọc chi tiết từ SQLite…</p>:productDetailSource.error?<p role="alert">{productDetailSource.error}</p>:<div data-sqlite-product-detail>{detailLines.slice(0,detailLimit).map(line=><article key={line.lineId}><strong>{line.orderId} · {line.date}</strong><p>{formatReportQuantity(line.quantity)} {line.unit} · Tính giá {formatReportQuantity(line.billingQuantity)} {line.billingUnit} · {formatVnd(line.amount)}</p><small data-unit-evidence={line.unitEvidence?.status}>ĐVT đặt: {line.orderedUnit} · ĐVT giá: {line.pricingUnit}{line.unitEvidence?.status==='CONFLICT'?' · Cần đối chiếu xung đột':line.unitEvidence?.status==='EXACT_LINKED_DOCUMENT'?' · Có chứng từ đặt hàng liên kết':''}</small>{line.unitEvidence?.evidence?.length>0&&<details><summary>Nguồn xác minh ĐVT</summary>{line.unitEvidence.evidence.map((ref,i)=><small key={i}>Đơn đặt {ref.documentId} · dòng {ref.itemIndex+1} · phiếu xuất {ref.viaDispatchId}</small>)}</details>}{line.unitStatus==='NOT_RECORDED'&&<small>Chứng từ cũ chưa lưu ĐVT; không suy diễn từ giá hiện tại.</small>}{line.sourceDispatchIds?.length>0&&<small>Phiếu xuất nguồn: {line.sourceDispatchIds.join(', ')}</small>}</article>)}{detailLines.length>detailLimit&&<button type="button" onClick={()=>setDetailLimit(n=>n+50)}>Xem thêm chứng từ</button>}</div>}</Section>:null}
        <Section title="Doanh thu & lợi nhuận" className="business-report-panel"><p className="business-report-scope">Sản phẩm này • 30 ngày gần nhất</p><div className="business-report-legend"><span><i className="is-revenue" />Doanh thu</span><span><i className="is-profit" />Lợi nhuận</span></div><Chart rows={productDailyRows} title={`Doanh thu và lợi nhuận sản phẩm ${selectedProduct?.name || ''}`} /></Section>
      </>}
    </div>
    {showAllInsights && <div className="business-report-dialog-backdrop" onClick={() => setShowAllInsights(false)}><div className="business-report-dialog" role="dialog" aria-modal="true" aria-label="Nhận định và gợi ý" onClick={(event) => event.stopPropagation()}><div><h2>Nhận định & gợi ý</h2><button type="button" onClick={() => setShowAllInsights(false)} aria-label="Đóng">×</button></div>{guidance.recommendations.map((item) => <button type="button" key={item.id} onClick={() => { setShowAllInsights(false); item.targetTab && setActiveTab?.(item.targetTab); }}><Sparkles size={17} /><span><strong>{item.title}</strong><small>{item.impact}</small></span><ChevronRight size={16} /></button>)}</div></div>}
    {selectedExpense && <div className="business-report-dialog-backdrop" onClick={() => setSelectedExpense(null)}><div className="business-report-dialog" role="dialog" aria-modal="true" aria-label="Chi tiết khoản chi" onClick={event => event.stopPropagation()}><div><h2>{selectedExpense.name}</h2><button type="button" autoFocus onClick={() => setSelectedExpense(null)} aria-label="Đóng chi tiết khoản chi">×</button></div><p>{report.label} • {formatVnd(selectedExpense.value)}</p>{getExpenseSourceRows(finance.expenseDetailRows, report, selectedExpense).map((row, index) => <section key={`${row.sourceId || row.date}-${index}`}><h3>{row.name}</h3><p>{row.date} • {row.category}</p>{row.sourceId && <p>Mã phiếu: {row.sourceId}</p>}{row.employeeId && <p>Mã nhân viên: {row.employeeId}</p>}{row.recipient && <p>Người nhận: {row.recipient}</p>}<p>{row.detail}</p><p>Chi phí ghi nhận: <strong>{formatVnd(row.value)}</strong></p>{row.sourceType === 'expense' && <p>Số tiền trên phiếu: {formatVnd(row.originalAmount)}</p>}</section>)}</div></div>}
    {route !== 'home' && <button type="button" className="business-report-assistant-fab" onClick={onOpenAssistant} aria-label="Mở Trợ lý AI"><Sparkles size={17} aria-hidden="true" /><span>Trợ lý AI</span></button>}
  </div>;
}

function ProfitReport({ report, finance, products, productRows, customerRows, onProduct }) {
  const margin = report.revenue > 0 ? report.profit / report.revenue * 100 : 0;
  const activeDays = Math.max(1, report.rows?.length || 1);
  return <><div className="business-report-mini-grid"><div><span>Lợi nhuận ròng • {report.label}</span><strong>{formatVnd(report.profit)}</strong></div><div><span>Biên lợi nhuận ròng</span><strong>{formatPercent(margin)}</strong></div><div><span>Bình quân/ngày</span><strong>{formatCompactVnd(report.profit / activeDays)}</strong></div><div><span>Doanh thu kỳ</span><strong>{formatCompactVnd(report.revenue)}</strong></div></div>
    <Section title="Cầu nối lợi nhuận" className="business-report-panel"><div className="business-report-profit-bridge"><div><span>Doanh thu</span><strong>{formatVnd(report.revenue)}</strong></div><div><span>Tổng chi được ghi nhận</span><strong>− {formatVnd(report.expense)}</strong></div><div className="is-total"><span>Lợi nhuận ròng</span><strong>{formatVnd(report.profit)}</strong></div></div></Section>
    <RevenueProfitChart report={report} finance={finance} />
    <Section title="Lợi nhuận theo sản phẩm" className="business-report-panel" action={<span className="business-report-scope">Sau giá vốn mặt hàng • {report.label}</span>}><ProductRows rows={productRows} valueField="profit" products={products} onSelect={onProduct} limit={30} /></Section>
    <Section title="Lợi nhuận theo khách hàng" className="business-report-panel" action={<span className="business-report-scope">{report.label}</span>}><CustomerRows rows={customerRows} valueField="profit" limit={20} /></Section>
  </>;
}

function CostReport({ report, finance, costGroups, expenseItems, salaryEmployees, onOpenFinance, onOpenExpense }) {
  const [showOperating, setShowOperating] = useState(false);
  const operatingId = useId();
  const costRatio = report.revenue > 0 ? report.expense / report.revenue * 100 : 0;
  const payrollTotal = salaryEmployees.reduce((total, row) => total + Number(row.value || 0), 0);
  const costOfGoods = costGroups.find((row) => row.category === (finance.expenseBasis === 'cash-vouchers' ? 'Chi mua hàng' : 'Giá vốn'))?.value || 0;
  const operatingCosts = Math.max(0, report.expense - payrollTotal - costOfGoods);
  const costBreakdown = [
    { key: 'goods', label: finance.expenseBasis === 'cash-vouchers' ? 'Mua hàng' : 'Giá vốn', value: costOfGoods },
    { key: 'payroll', label: 'Lương', value: payrollTotal },
    { key: 'operating', label: 'Khác', value: operatingCosts },
  ].filter(item => item.value > 0);
  const positiveCost = costBreakdown.reduce((sum, item) => sum + item.value, 0);
  return <><div className="business-report-cost-hero">
    <span>Tổng chi {report.label.toLowerCase()}</span>
    <strong>{formatVnd(report.expense)}</strong>
    <Change value={getChangePercent(report.expense, report.previous?.expense)} inverse />
    {positiveCost > 0 && (
      <div className="business-report-cost-allocation" aria-label="Phân bổ chi phí">
        <div className="business-report-cost-track" aria-hidden="true">
          {costBreakdown.map(item => <span key={item.key} data-cost-group={item.key} style={{ flexBasis: (item.value / positiveCost * 100) + '%' }} />)}
        </div>
        <ul className="business-report-cost-legend">
          {costBreakdown.map(item => <li key={item.key} data-cost-group={item.key}>{item.label} {formatPercent(item.value / positiveCost * 100)}</li>)}
        </ul>
      </div>
    )}
  </div>
    <div className="business-report-mini-grid business-report-cost-metrics"><div><span>{finance.expenseBasis === 'cash-vouchers' ? 'Chi lương' : 'Chi phí lương'}</span><strong>{formatVnd(payrollTotal)}</strong></div><div><span>{finance.expenseBasis === 'cash-vouchers' ? 'Chi mua hàng' : 'Giá vốn đã dùng'}</span><strong>{formatVnd(costOfGoods)}</strong></div><button type="button" className="business-report-operating-toggle" aria-expanded={showOperating} aria-controls={operatingId} onClick={() => setShowOperating(value => !value)}><span>Chi phí vận hành khác <ChevronDown size={16} aria-hidden="true" /></span><strong>{formatVnd(operatingCosts)}</strong></button><div><span>Chi phí / doanh thu</span><strong>{formatPercent(costRatio)}</strong></div></div>
    {showOperating && <OperatingExpenseDetails key={`${report.startDate}-${report.endDate}`} id={operatingId} rows={finance.expenseDetailRows || []} report={report} total={operatingCosts} onOpenExpense={onOpenExpense} />}
    <Section title="Chi phí theo thời gian" className="business-report-panel"><Chart rows={report.chartRows} fields={['expense']} type="bars" title={`Chi phí theo thời gian • ${report.label}`} /></Section>
    <DonutBreakdown title={`Cơ cấu chi phí • ${report.label}`} rows={costGroups} center={report.expense} caption="Tổng chi kỳ" />
    <Section title={`Các khoản chi lớn • ${report.label}`} className="business-report-panel"><CostRows rows={expenseItems} total={report.expense} onOpenExpense={onOpenExpense} /></Section>
    <Section title={`Chi phí lương • ${formatVnd(payrollTotal)}`} className="business-report-panel" action={<span className="business-report-scope">{report.label}</span>}><SalaryEmployeeRows rows={salaryEmployees} total={payrollTotal} onOpenFinance={onOpenFinance} /></Section>
    <button type="button" className="business-report-primary-action" onClick={onOpenFinance}>Mở thu chi <ArrowRight size={17} /></button>
  </>;
}

function OperatingExpenseDetails({ id, rows, report, total, onOpenExpense }) {
  const [limit, setLimit] = useState(20);
  const items = useMemo(() => getOperatingExpenseItems(rows, report), [rows, report]);
  const detailTotal = items.reduce((sum, item) => sum + item.value, 0);
  return <section id={id} className="business-report-operating-details">
    <div className="business-report-section__heading"><h2>Chi phí vận hành khác</h2><span className="business-report-scope">{report.label}</span></div>
    <p className="business-report-scope">Không gồm lương và giá vốn • {items.length} loại chi • {formatVnd(detailTotal)}</p>
    {Math.abs(detailTotal - total) > 1 && <p role="status">Chi tiết đang lệch {formatVnd(Math.abs(detailTotal - total))} so với tổng báo cáo. Cần đối chiếu dữ liệu.</p>}
    <CostRows rows={items.slice(0, limit)} total={total} onOpenExpense={onOpenExpense} />
    {items.length > limit && <button type="button" className="business-report-link-row" onClick={() => setLimit(value => value + 20)}>Xem thêm ({items.length - limit}) <ChevronDown size={16} /></button>}
  </section>;
}

function CostRows({ rows, total, onOpenExpense }) {
  if (!rows.length) return <EmptyState />;
  return <div className="business-report-cost-list">{rows.map((row, index) => {
    const share = total > 0 ? row.value / total * 100 : 0;
    return <button type="button" key={`${row.name}-${index}`} onClick={() => onOpenExpense(row)}><span className="business-report-rank">{index + 1}</span><span><strong>{row.name}</strong><small>{row.category || row.detail || 'Chi phí'} • {formatVnd(row.value)}</small><i><b style={{ width: `${Math.min(100, share)}%` }} /></i></span><em>{formatPercent(share)}</em><ChevronRight size={16} /></button>;
  })}</div>;
}

function SalaryEmployeeRows({ rows, total }) {
  if (!rows.length) return <EmptyState title="Chưa có dòng chi phí lương trong kỳ" detail="Chưa có dữ liệu lương theo nhân sự để đối chiếu trong khoảng thời gian đang chọn." />;
  return <div className="business-report-cost-list">{rows.map((row, index) => {
    const share = total > 0 ? row.value / total * 100 : 0;
    return <button type="button" key={`${row.id}-${row.name}`} onClick={() => window.dispatchEvent(new CustomEvent('hd-open-employee-payroll', { detail: { employeeId: row.employeeId || row.id, monthKey: String(row.date || '').slice(0, 7) } }))}><span className="business-report-rank">{index + 1}</span><span><strong>{row.name}</strong><small>{row.department || 'Chưa phân bộ phận'} • {formatVnd(row.value)}</small><i><b style={{ width: `${Math.min(100, share)}%` }} /></i></span><em>{formatPercent(share)}</em><ChevronRight size={16} /></button>;
  })}</div>;
}

function DebtReport({ report, customers, customerCount, onOpenDebt }) {
  const overdue = Math.min(report.receivables, Math.max(0, report.overdueReceivables));
  const current = Math.max(0, report.receivables - overdue);
  const overdueShare = report.receivables > 0 ? overdue / report.receivables * 100 : 0;
  return <><div className="business-report-mini-grid business-report-debt-summary"><div><span>Tổng phải thu • Sổ nợ hiện tại</span><strong>{formatVnd(report.receivables)}</strong></div><div><span>Quá hạn theo đơn</span><strong>{formatVnd(overdue)}</strong></div><div><span>Chưa quá hạn / chưa có ngày hạn</span><strong>{formatVnd(current)}</strong></div><div><span>Khách còn dư nợ</span><strong>{customerCount.toLocaleString('vi-VN')} khách</strong></div></div>
    <DonutBreakdown title="Cơ cấu dư nợ hiện tại" rows={[{ name: 'Quá hạn theo đơn', value: overdue }, { name: 'Chưa quá hạn / chưa có ngày hạn', value: current }]} center={report.receivables} caption={`${formatPercent(overdueShare)} quá hạn theo đơn`} />
    <Section title={`Khách hàng còn công nợ • ${customerCount} khách`} className="business-report-panel" action={<span className="business-report-scope">Số dư hiện tại, không phụ thuộc kỳ doanh thu</span>}><CustomerRows rows={customers} valueField="debt" limit={30} onSelect={onOpenDebt} /></Section>
    <button type="button" className="business-report-primary-action" onClick={onOpenDebt}>Mở sổ nợ <ArrowRight size={17} /></button>
  </>;
}
