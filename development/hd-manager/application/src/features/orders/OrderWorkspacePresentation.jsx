import {useState} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import {HDFilterSheet} from '../../design-system/index.js';

const periodLabels = {
  today: 'Hôm nay', yesterday: 'Hôm qua', week: '7 ngày', month: 'Tháng này', all: 'Tất cả ngày',
};

export function shiftOrderDay(day, offset) {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function getOrderPeriodRange(period, date, today) {
  if (period === 'all') return {from: '', through: ''};
  if (period === 'week') return {from: shiftOrderDay(today, -6), through: today};
  if (period === 'month') return {from: today.slice(0, 7) + '-01', through: today};
  const day = period === 'yesterday' ? shiftOrderDay(today, -1) : period === 'date' ? date || today : today;
  return {from: day, through: day};
}

const dateLabel = day => day.split('-').reverse().join('/');

export function OrderDateNavigator({period, range, today, onDate, onOpenFilter}) {
  const anchor = range.through || today;
  const caption = range.from && range.from !== range.through
    ? dateLabel(range.from) + ' – ' + dateLabel(range.through)
    : range.from ? dateLabel(range.from) : '';
  return (
    <div className="hd-order-date-nav">
      <button type="button" aria-label="Ngày trước" onClick={() => onDate(shiftOrderDay(anchor, -1))}><ChevronLeft size={19} aria-hidden="true" /></button>
      <button type="button" className="hd-order-date-label" aria-label="Chọn thời gian xem đơn hàng" onClick={onOpenFilter}>
        <strong>{periodLabels[period] || 'Đơn theo ngày'}</strong>
        {caption && <small>{caption}</small>}
      </button>
      <button type="button" aria-label="Ngày sau" disabled={anchor >= today} onClick={() => onDate(shiftOrderDay(anchor, 1))}><ChevronRight size={19} aria-hidden="true" /></button>
    </div>
  );
}

export function OrderSummaryMetrics({summary, available, payment, onPayment, formatCurrency}) {
  const metrics = [
    {value: '', label: 'Doanh thu', amount: summary.totalRevenue},
    {value: 'paid', label: 'Đã thu', amount: summary.paidRevenue},
    {value: 'unpaid', label: 'Còn nợ', amount: summary.outstandingRevenue},
  ];
  return (
    <div className="hd-order-summary-metrics" role="group" aria-label="Tổng hợp theo thời gian">
      {metrics.map(({value, label, amount}) => (
        <button type="button" key={label} className="hd-order-metric" data-payment={value} aria-pressed={payment === value} onClick={() => onPayment(payment === value ? '' : value)}>
          <span><i aria-hidden="true" />{label}</span>
          <strong>{available ? formatCurrency(amount) : '—'}</strong>
        </button>
      ))}
    </div>
  );
}

function OrderFilterChoices({label, choices, selected, onChange, children, className = ''}) {
  return (
    <fieldset className={'hd-directory-filter-group ' + className}>
      <legend>{label}</legend>
      <div className="hd-directory-filter-options">
        {choices.map(({value, label: text}) => (
          <button type="button" key={value} className="hd-customer-filter-chip" aria-pressed={selected === value} onClick={() => onChange(value)}>{text}</button>
        ))}
        {children}
      </div>
    </fieldset>
  );
}

const allOption = {value: '', label: 'Tất cả'};
const sortOptions = [{value: 'newest', label: 'Mới nhất'}, {value: 'amount', label: 'Giá trị lớn nhất'}];
const timeOptions = ['today', 'yesterday', 'week', 'month'].map(value => ({value, label: periodLabels[value]}));

export function OrderFilterPanel({
  count, pending, period, onPeriod, day, today, onDate, product, commonProducts, otherProducts, onProduct,
  employee, employees, onEmployee, sort, onSort, onClose, onReset, allTimeSearch = false,
}) {
  const [showDate, setShowDate] = useState(period === 'date' || period === 'all');
  return (
    <HDFilterSheet open title="Lọc đơn hàng" onClose={onClose} keepSearchFocus id="hd-order-filter-sheet"
      layerClassName="hd-directory-filter-layer hd-order-filter-layer" className="hd-directory-filter-sheet hd-order-filter-sheet"
      headerAction={<button type="button" className="hd-directory-filter-reset" onClick={() => {onReset(); setShowDate(false);}}>Đặt lại</button>}
      footer={<button type="button" className="hd-directory-filter-done" onClick={onClose}>{pending ? 'Xem đơn' : 'Xem ' + count + ' đơn'}</button>}>
      <div className="hd-directory-filter-fields">
        {allTimeSearch ? <p className="hd-order-result-count">Tìm kiếm trong tất cả ngày</p> : <div>
          <OrderFilterChoices label="Thời gian" choices={timeOptions} selected={period} onChange={value => {onPeriod(value); setShowDate(false);}}>
            <button type="button" className="hd-customer-filter-chip" aria-expanded={showDate} aria-pressed={period === 'date' || period === 'all'} onClick={() => setShowDate(value => !value)}>Chọn ngày…</button>
          </OrderFilterChoices>
          {showDate && (
            <div className="hd-order-filter-date-options">
              <input type="date" aria-label="Ngày đơn hàng" value={day || today} onChange={event => {if (event.target.value) onDate(event.target.value);}} />
              <button type="button" className="hd-customer-filter-chip" aria-pressed={period === 'all'} onClick={() => onPeriod('all')}>Tất cả ngày</button>
            </div>
          )}
        </div>}
        <OrderFilterChoices label="Loại hàng" className="hd-order-product-group" choices={[allOption, ...commonProducts]} selected={product} onChange={onProduct}>
          {otherProducts.length > 0 && <details className="hd-order-more-products">
            <summary aria-label="Xem thêm loại hàng">Thêm</summary>
            <select aria-label="Chọn loại hàng khác" value={otherProducts.some(option => option.value === product) ? product : ''} onChange={event => onProduct(event.target.value)}>
              <option value="">Chọn loại hàng</option>
              {otherProducts.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </details>}
        </OrderFilterChoices>
        <OrderFilterChoices label="Nhân viên kinh doanh" choices={[allOption, ...employees]} selected={employee} onChange={onEmployee} />
        <OrderFilterChoices label="Sắp xếp" choices={sortOptions} selected={sort} onChange={onSort} />
      </div>
    </HDFilterSheet>
  );
}
