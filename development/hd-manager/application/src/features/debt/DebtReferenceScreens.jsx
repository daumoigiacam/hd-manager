import { ChevronLeft, ChevronRight, Filter, History, ListFilter, MapPin, MessageCircle, Phone, Share2, TriangleAlert, Wallet } from 'lucide-react';
import './debt-reference.css';

const moneyFormatter = new Intl.NumberFormat('vi-VN');
export const formatDebtMoney = amount => moneyFormatter.format(Math.round(Number(amount) || 0)) + ' đ';

export function DebtBackButton({ onBack }) {
  return <button type="button" className="hd-ledger-icon hd-ledger-back" onClick={onBack} aria-label="Quay lại">
    <ChevronLeft size={20} />
  </button>;
}

export function DebtScreenHeader({ title, subtitle, onBack, action, children }) {
  return <header className="hd-ledger-banner">
    <div className="hd-ledger-title-row">
      <DebtBackButton onBack={onBack} />
      <div className="hd-ledger-title-text"><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      {action}
    </div>
    {children}
  </header>;
}

export function DebtSegments({ label, options, value, onChange }) {
  return <div className="hd-ledger-segments" role="group" aria-label={label}>
    {options.map(([key, text]) => <button type="button" key={key} aria-pressed={value === key} onClick={() => onChange(key)}>
      {text}
    </button>)}
  </div>;
}

export function DebtFilterButton({ onClick, label = 'Bộ lọc', list = false }) {
  const Icon = list ? ListFilter : Filter;
  return <button type="button" className="hd-ledger-icon hd-ledger-filter" onClick={onClick} aria-label={label}>
    <Icon size={19} />
  </button>;
}

export function DebtDirectoryHeader({ summary, onBack, filter, onFilter, formatMoney = formatDebtMoney }) {
  return <header className="hd-ledger-banner hd-ledger-directory-banner">
    <DebtBackButton onBack={onBack} />
    <div className="hd-ledger-directory-balances" role="group" aria-label="Lọc theo công nợ">
      <button type="button" aria-pressed={filter === 'debt'} onClick={() => onFilter('debt')}>
        <span>Khách đang nợ</span><strong>{formatMoney(summary.totalDebt)}</strong>
      </button>
      <button type="button" aria-pressed={filter === 'credit'} onClick={() => onFilter('credit')}>
        <span>Công ty nợ khách</span><strong>{formatMoney(summary.totalCredit)}</strong>
      </button>
    </div>
  </header>;
}

export function DebtCustomerHeader({ customer, onBack, onOpenProfile, onOpenDebtLimit, onRemind, onShare, onHistory, directionsUrl, phone, formatMoney = formatDebtMoney }) {
  const { currentDebt, creditBalance } = customer.ledger;
  const limit = customer.debtLimitStatus;
  const title = onOpenProfile ? <button type="button" className="hd-ledger-title-link" onClick={onOpenProfile} data-hd-navigation-tab="customers">
    <span>{customer.name}</span><ChevronRight size={16} aria-hidden="true" />
  </button> : customer.name;
  const LimitNotice = onOpenDebtLimit ? 'button' : 'div';
  return <DebtScreenHeader title={title} subtitle={'NV phụ trách: ' + customer.managerName} onBack={onBack}
    action={directionsUrl && <a className="hd-ledger-icon" href={directionsUrl} target="_blank" rel="noreferrer" aria-label="Xem địa chỉ">
      <MapPin size={19} />
    </a>}>
    <div className="hd-ledger-hero-balance">
      <span>{creditBalance > 0 ? 'Công ty nợ khách' : 'Còn phải thu'}</span>
      <strong>{formatMoney(currentDebt || creditBalance)}</strong>
    </div>
    {limit?.enabled && limit.exceeded && <LimitNotice className="hd-ledger-limit"
      type={onOpenDebtLimit ? 'button' : undefined} role={onOpenDebtLimit ? undefined : 'status'}
      onClick={onOpenDebtLimit} data-hd-navigation-tab={onOpenDebtLimit ? 'customers' : undefined}>
      <TriangleAlert size={16} aria-hidden="true" />
      <span><strong>Vượt hạn mức nợ</strong> · Hạn mức {formatMoney(limit.limitAmount)}</span>
      {onOpenDebtLimit && <ChevronRight size={16} className="hd-ledger-limit-link-icon" aria-hidden="true" />}
    </LimitNotice>}
    <div className="hd-ledger-hero-actions">
      {phone ? <a href={'tel:' + phone} aria-label={'Gọi ' + phone}><Phone size={17} aria-hidden="true" />Gọi</a>
        : <button type="button" disabled><Phone size={17} />Gọi</button>}
      <button type="button" onClick={onRemind} disabled={!onRemind}><MessageCircle size={17} />Nhắc nợ</button>
      <button type="button" onClick={onShare}><Share2 size={17} />Chia sẻ</button>
      <button type="button" onClick={onHistory}><History size={17} />Lịch sử thu</button>
    </div>
  </DebtScreenHeader>;
}

export function DebtOrderCard({ order, code, dateLabel, canCollect, onCollect, formatMoney = formatDebtMoney }) {
  const outstanding = Math.max(0, Number(order.outstandingAmount) || 0);
  const paid = Math.max(0, Number(order.appliedAmount) || 0);
  const total = Math.max(paid + outstanding, Number(order.amount) || 0);
  const status = outstanding <= 0 ? 'paid' : paid > 0 ? 'partial' : 'unpaid';
  const paymentLabel = status === 'paid' ? 'Đã thu đủ' : paid > 0 ? 'Đã thu ' + formatMoney(paid) : 'Chưa thu';
  return <article className="hd-ledger-order" data-status={status}>
    <span className="hd-ledger-order-dot" aria-hidden="true" />
    <div className="hd-ledger-order-top">
      <div className="hd-ledger-order-identity">
        <h4>{code}</h4><span className="hd-ledger-order-date" title={dateLabel}>{dateLabel.replace(/\/\d{4}$/, '')}</span>
      </div>
      <p className="hd-ledger-order-total">Tổng <strong>{formatMoney(total)}</strong></p>
    </div>
    <div className="hd-ledger-order-bottom">
      <p className="hd-ledger-order-payment">{paymentLabel}</p>
      <div className="hd-ledger-order-settlement">
        <strong>{status === 'paid' ? formatMoney(paid) : 'Còn ' + formatMoney(outstanding)}</strong>
        {canCollect && outstanding > 0 && <button type="button" className="hd-ledger-primary" aria-label={'Thu đơn ' + code} onClick={() => onCollect(order)}>Thu</button>}
      </div>
    </div>
  </article>;
}

export function DebtTotalFooter({ balance, isRepayment, hideBalance, actionLabel, onAction, formatMoney = formatDebtMoney }) {
  return <footer className="hd-ledger-sticky">
    {!hideBalance && <div className="hd-ledger-sticky-balance">
      {isRepayment && <span>Công ty nợ khách</span>}
      <strong>{formatMoney(balance)}</strong>
    </div>}
    {onAction && <button type="button" className="hd-ledger-primary" onClick={onAction}><Wallet size={19} />{actionLabel}</button>}
  </footer>;
}
