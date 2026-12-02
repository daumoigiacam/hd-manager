
import {
  ArrowDown, ArrowUp, BarChart3, ChevronLeft, ChevronRight, CircleParking,
  Plus, Send, Truck, Wallet
} from 'lucide-react';
import './delivery-reference.css';

export function DeliveryScreenHeader({ title, onBack, children }) {
  return <div className="hd-driver-title">
    <button type="button" className="hd-driver-back" aria-label="Quay lại" disabled={!onBack} onClick={onBack}><ChevronLeft size={24} /></button>
    <h2>{title}</h2>
    {children}
  </div>;
}

export function DeliveryOption({ id, label, summary, icon: Icon, active, onChange, children }) {
  return <div className="hd-driver-option" data-open={active}>
    {active && Icon && <span className="hd-driver-option-icon"><Icon size={17} /></span>}
    <div className="hd-driver-option-content">
      <button type="button" className="hd-driver-switch-row" role="switch" aria-checked={active} aria-controls={id} aria-label={label} onClick={onChange}>
        <span className="hd-driver-labels"><strong>{label}</strong><small>{summary}</small></span>
        <span className="hd-driver-switch" aria-hidden="true" />
      </button>
      <div id={id} hidden={!active} className="hd-driver-option-fields">{children}</div>
    </div>
  </div>;
}

export function DeliveryMetric({ label, value, tone }) {
  return <div className="hd-driver-metric" data-tone={tone}><span>{label}</span><strong>{value}</strong></div>;
}

export function DeliveryOverview({ rows, pendingCount, collected, expense, expanded, format, openScreen, onOpen, onExpand, canCreate, onCreate, onBack }) {
  return <>
    <header className="hd-driver-banner hd-driver-overview-banner">
      <h1 className="sr-only">Giao hàng</h1>
      <div className="hd-driver-stats">
        <button type="button" aria-current="page" onClick={onBack}><span>Cần giao</span><strong>{pendingCount}</strong></button>
        <button type="button" onClick={() => openScreen('income', 'overview')}><span>Thu</span><strong>{format(collected)}</strong></button>
        <button type="button" onClick={() => openScreen('expense', 'overview')}><span>Chi</span><strong>{format(expense)}</strong></button>
        <button type="button" onClick={() => openScreen('report')}><span>Báo cáo</span><BarChart3 size={22} /></button>
      </div>
    </header>
    <div className="hd-driver-list">
      {rows.length === 0 && <p className="hd-driver-empty">Không còn khách cần giao trong ngày.</p>}
      {rows.map((row, index) => (
        <button type="button" className="hd-driver-customer" key={row.key} disabled={!canCreate || row.leaving}
          data-leaving={row.leaving} onClick={() => onOpen(row.key)}>
          <span className="hd-driver-avatar">{index + 1}</span>
          <span className="hd-driver-labels"><strong title={row.customerName}>{row.customerName}</strong><small>{row.description}</small></span>
          <span className="hd-driver-values"><strong>{format(row.paymentSummaryTotal)}</strong>{row.priorDebt > 0 && <small className="hd-driver-amber">Nợ cũ {format(row.priorDebt)}</small>}</span>
        </button>
      ))}
      {pendingCount > 3 && <button type="button" className="hd-driver-more" onClick={onExpand} aria-expanded={expanded}>
        {expanded ? 'Thu gọn' : '+ ' + (pendingCount - 3) + ' khách khác'}
      </button>}
      {canCreate && <button type="button" className="hd-driver-more hd-driver-manual" onClick={onCreate}><Plus size={16} /> Tạo báo cáo mới</button>}
    </div>
  </>;
}

function ReportHero({ title, label, amount, detail, onBack, action, format }) {
  return <header className="hd-driver-banner hd-driver-report-hero">
    <DeliveryScreenHeader title={title} onBack={onBack}>{action}</DeliveryScreenHeader>
    <div className="hd-driver-hero-value">
      <span>{label}</span><strong>{format(amount)} đ</strong>
      {detail && <small>{detail}</small>}
    </div>
  </header>;
}

function ReportRow({ icon, letter, label, detail, value, tone, onOpen, chevron = false, partial = false }) {
  const body = <>
    <span className="hd-driver-avatar" data-tone={tone}>{icon || letter}</span>
    <span className="hd-driver-labels">
      <strong title={label}>{label}</strong><small className={partial ? 'hd-driver-amber' : ''}>{detail}</small>
    </span>
    <strong className="hd-driver-report-value" data-tone={tone}>{value}</strong>
    {chevron && <ChevronRight size={18} className="hd-driver-chevron" />}
  </>;
  return onOpen ? <button type="button" className="hd-driver-report-row" onClick={onOpen}>{body}</button>
    : <div className="hd-driver-report-row">{body}</div>;
}

export function DeliveryReportScreen({ summary, date, onDateChange, title, format, onBack, openScreen, onShare }) {
  return <>
    <ReportHero title={title} label="Tiền mặt phải nộp" amount={summary.cash - summary.expense}
      format={format} onBack={onBack} action={<label className="hd-driver-date">
        <span>{date.slice(8)}/{date.slice(5, 7)}</span>
        <input type="date" value={date} aria-label="Chọn ngày báo cáo giao hàng" onChange={onDateChange} />
      </label>} />
    <div className="hd-driver-report-body">
      <div className="hd-driver-report-card">
        <ReportRow icon={<ArrowDown size={21} />} label="Thu tiền mặt" detail={summary.cashCustomers + ' khách'}
          value={format(summary.cash)} tone="green" onOpen={() => openScreen('income', 'report')} chevron />
        <ReportRow icon={<ArrowUp size={21} />} label="Chi" detail={summary.expenseCount + ' khoản'}
          value={(summary.expense > 0 ? '− ' : '') + format(summary.expense)} tone="red" onOpen={() => openScreen('expense', 'report')} chevron />
      </div>
      <div className="hd-driver-report-metrics">
        <DeliveryMetric label="Đã giao" value={summary.completed + '/' + summary.total} />
        <DeliveryMetric label="Nợ mới" value={format(summary.newDebt)} tone="amber" />
        <DeliveryMetric label="Hàng trả" value={summary.returnWeightLabel} />
      </div>
    </div>
    <div className="hd-driver-report-footer"><button type="button" className="hd-driver-primary" onClick={onShare}><Send size={21} /> Gửi báo cáo cho kế toán</button></div>
  </>;
}

export function DeliveryIncomeScreen({ rows, summary, format, onBack, onOpen }) {
  return <>
    <ReportHero title="Danh sách thu" label="Tổng thu" amount={summary.cash + summary.transfer} format={format}
      onBack={onBack} detail={'Tiền mặt ' + format(summary.cash) + ' · Chuyển khoản ' + format(summary.transfer)} />
    <div className="hd-driver-report-body">
      <div className="hd-driver-report-card">
        {rows.length === 0 && <p className="hd-driver-empty">Chưa có khoản thu.</p>}
        {rows.map(row => (
          <ReportRow key={row.key} label={row.customerName} letter={row.customerName.trim().charAt(0).toLocaleUpperCase('vi-VN')}
            tone="green" value={format(row.totalCollectedAmount)} onOpen={() => onOpen(row.key)} partial={row.balance > 0}
            detail={(row.cash > 0 && row.transfer > 0 ? 'Tiền mặt, chuyển khoản' : row.transfer > 0 ? 'Chuyển khoản' : 'Tiền mặt')
              + (row.balance > 0 ? ' · Trả 1 phần, nợ ' + format(row.balance) : ' · Đủ')} />
        ))}
      </div>
      {rows.length > 0 && <p className="hd-driver-instruction">Bấm vào khách để xem lại đơn</p>}
    </div>
  </>;
}

export function DeliveryExpenseScreen({ rows, summary, format, onBack, onAdd, onOpen }) {
  const icons = { parking: CircleParking, shipping: Truck };
  return <>
    <ReportHero title="Danh sách chi" label="Tổng chi" amount={summary.expense} format={format}
      onBack={onBack} detail={summary.expenseCount + ' khoản'} />
    <div className="hd-driver-report-body">
      <div className="hd-driver-report-card hd-driver-expenses-card">
        {rows.length === 0 && <p className="hd-driver-empty">Chưa có khoản chi.</p>}
        {rows.map(row => {
          const Icon = icons[row.type] || Wallet;
          return <ReportRow key={row.key} icon={<Icon size={21} />} label={row.label} detail={row.detail} tone="red"
            value={format(row.amount)} onOpen={row.customerKey ? () => onOpen(row.customerKey) : undefined} />;
        })}
      </div>
      {onAdd && <button type="button" className="hd-driver-add-expense" onClick={onAdd}><Plus size={20} /> Thêm khoản chi (xăng, ăn uống…)</button>}
    </div>
  </>;
}
