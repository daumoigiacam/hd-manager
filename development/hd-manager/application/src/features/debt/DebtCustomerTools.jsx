import { useMemo, useRef, useState } from 'react';
import { CalendarDays, Download, Link as LinkIcon, MessageCircle, Printer, Send } from 'lucide-react';
import { DebtScreenHeader, DebtSegments, formatDebtMoney } from './DebtReferenceScreens.jsx';

const shareRanges = [['open', 'Đơn còn nợ'], ['month', 'Tháng này'], ['custom', 'Tùy chọn']];
const reminderChannels = [['zalo', 'Zalo'], ['sms', 'SMS'], ['phone', 'Gọi điện']];
const reminderTemplates = [['gentle', 'Nhẹ nhàng'], ['formal', 'Trang trọng'], ['urgent', 'Khẩn – vượt hạn mức']];
const historyFilters = [['all', 'Tất cả'], ['cash', 'Tiền mặt'], ['transfer', 'Chuyển khoản']];
const PAGE_SIZE = 24;

function StatementCard({ data }) {
  const [expanded, setExpanded] = useState(false);
  return <section className="hd-ledger-statement" aria-label="Bản xem trước sao kê">
    <header><div><strong>{data.companyName}</strong><span>Sao kê công nợ · {data.date}</span></div>
      {data.hotline && <div><span>Hotline</span><strong>{data.hotline}</strong></div>}</header>
    <div className="hd-ledger-statement-body">
      <p>Khách hàng: <strong>{data.customerName}</strong></p>
      <table>
        <thead><tr><th scope="col">Đơn / Ngày</th><th scope="col">Đã thu</th><th scope="col">Còn nợ</th></tr></thead>
        <tbody>{(expanded ? data.rows.slice(0, PAGE_SIZE) : data.rows.slice(0, 4)).map(row => (
          <tr key={row.id}><th scope="row">{row.code}<small>{row.dateLabel}</small></th>
            <td>{formatDebtMoney(row.paid)}</td><td>{formatDebtMoney(row.outstanding)}</td></tr>
        ))}</tbody>
      </table>
      {!data.rows.length && <p className="hd-ledger-empty">Không có đơn trong kỳ đã chọn.</p>}
      {data.rows.length > 4 && <button type="button" className="hd-ledger-text-action" onClick={() => setExpanded(value => !value)}>
        {expanded ? 'Thu gọn bản xem trước' : 'Xem thêm đơn hàng'}
      </button>}
      <div className="hd-ledger-statement-footer">
        {data.qrUrl && <img width="68" height="68" src={data.qrUrl} alt="Mã QR chuyển khoản" />}
        <div><span>{data.totalLabel}</span><strong>{formatDebtMoney(data.balance)}</strong></div>
      </div>
    </div>
  </section>;
}

export function DebtShareView({ customer, onBack, getStatement, exportStatement, copyLink, openChannel, today }) {
  const [range, setRange] = useState('open');
  const [start, setStart] = useState(today.slice(0, 7) + '-01');
  const [end, setEnd] = useState(today);
  const [format, setFormat] = useState('image');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const inFlight = useRef(false);
  const data = useMemo(() => getStatement(range, start, end), [getStatement, range, start, end]);
  const handleAction = async (action) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setStatus('');
    try {
      if (action === 'copy' || (format === 'link' && action === 'download')) {
        setStatus(await copyLink());
      } else if (format === 'link' && (action === 'zalo' || action === 'sms')) {
        setStatus(await openChannel(action, data.customerName + ' · Xem công nợ: ' + data.portalUrl));
      } else {
        setStatus(await exportStatement(data, action === 'print' ? 'pdf' : format, action));
      }
    } catch (error) {
      setStatus(error.message || 'Không thể tạo sao kê. Hãy thử lại.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  return <>
    <DebtScreenHeader title="Chia sẻ công nợ" subtitle={customer.name} onBack={onBack} />
    <div className="hd-ledger-body hd-ledger-tool-body">
      <DebtSegments label="Phạm vi sao kê" options={shareRanges} value={range} onChange={setRange} />
      {range === 'custom' && <div className="hd-ledger-date-fields">
        <label>Từ ngày<input type="date" className="hd-ledger-field" value={start} max={end} onChange={event => setStart(event.target.value || today)} /></label>
        <label>Đến ngày<input type="date" className="hd-ledger-field" value={end} min={start} onChange={event => setEnd(event.target.value || today)} /></label>
      </div>}
      <StatementCard key={range + start + end} data={data} />
      <div>
        <span className="hd-ledger-caption">Định dạng</span>
        <DebtSegments label="Định dạng sao kê" options={[[ 'image', 'Ảnh' ], [ 'pdf', 'PDF' ], [ 'link', 'Link xem' ]]} value={format} onChange={setFormat} />
        {format === 'link' && <p className="hd-ledger-muted">Khách đăng nhập vào HD Manager để xem công nợ của mình.</p>}
      </div>
      <section className="hd-ledger-share-actions hd-ledger-panel" aria-label="Thao tác chia sẻ">
        {[[ 'zalo', 'Zalo', MessageCircle ], [ 'sms', 'SMS', Send ], [ 'copy', 'Sao chép link', LinkIcon ],
          [ 'download', 'Tải về', Download ], [ 'print', 'In', Printer ]].map(([action, label, Icon]) => (
          <button key={action} type="button" onClick={() => handleAction(action)} disabled={busy}>
            <span><Icon size={21} /></span>{label}
          </button>
        ))}
      </section>
      {(status || busy) && <p className="hd-ledger-muted" role="status">{status || 'Đang chuẩn bị sao kê…'}</p>}
    </div>
  </>;
}

export function DebtReminderView({ customer, onBack, buildReminder, openChannel, scheduleReminder, validQr, portalUrl }) {
  const [channel, setChannel] = useState('zalo');
  const [template, setTemplate] = useState('gentle');
  const [attach, setAttach] = useState(true);
  const [includeQr, setIncludeQr] = useState(true);
  const [message, setMessage] = useState(null);
  const [scheduledFor, setScheduledFor] = useState('');
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const messageField = useRef(null);
  const draft = message ?? buildReminder(template, attach);
  const fieldValues = [
    ['{tên khách}', customer.name],
    ['{số tiền nợ}', formatDebtMoney(customer.ledger.currentDebt)],
    ['{số đơn}', String(customer.ledger.orders.filter(order => order.outstandingAmount > 0).length)],
    ['{link sao kê}', portalUrl],
  ];
  const insertField = value => {
    const input = messageField.current;
    const start = input?.selectionStart ?? draft.length;
    const end = input?.selectionEnd ?? start;
    setMessage(draft.slice(0, start) + value + draft.slice(end));
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(start + value.length, start + value.length);
    });
  };
  const submit = async (scheduling) => {
    if (busy || !draft.trim()) return;
    setBusy(true);
    setStatus('');
    try {
      setStatus(scheduling
        ? await scheduleReminder({ at: scheduledFor, channel })
        : await openChannel(channel, draft, { attach, includeQr: includeQr && validQr }));
      if (scheduling) setScheduleOpen(false);
    } catch (error) {
      setStatus(error.message || 'Không mở được thao tác nhắc nợ.');
    } finally {
      setBusy(false);
    }
  };
  return <>
    <DebtScreenHeader title="Nhắc nợ" subtitle={customer.name + ' · còn nợ ' + formatDebtMoney(customer.ledger.currentDebt)} onBack={onBack} />
    <div className="hd-ledger-body hd-ledger-tool-body">
      <section className="hd-ledger-panel">
        <span className="hd-ledger-caption">Gửi qua</span>
        <DebtSegments label="Kênh nhắc nợ" options={reminderChannels} value={channel} onChange={setChannel} />
      </section>
      <section className="hd-ledger-panel">
        <span className="hd-ledger-caption">Mẫu tin nhắn</span>
        <div className="hd-ledger-pills" aria-label="Mẫu tin nhắn">
          {reminderTemplates.map(([key, label]) => <button className="hd-ledger-pill" type="button" key={key} aria-pressed={template === key}
            onClick={() => { setTemplate(key); setMessage(null); }}>{label}</button>)}
        </div>
        <label className="hd-ledger-message">Nội dung (sửa được trước khi gửi)
          <textarea ref={messageField} className="hd-ledger-field" value={draft} onChange={event => setMessage(event.target.value)} rows={10} />
        </label>
        <div className="hd-ledger-reminder-tokens" aria-label="Chèn thông tin vào tin nhắn">
          {fieldValues.map(([label, value]) => <button type="button" key={label} onClick={() => insertField(value)}>{label}</button>)}
        </div>
      </section>
      <section className="hd-ledger-panel">
        <label className="hd-ledger-flag">Đính kèm sao kê công nợ<input type="checkbox" checked={attach} onChange={event => setAttach(event.target.checked)} /></label>
        <label className="hd-ledger-flag">Kèm mã QR chuyển khoản<input type="checkbox" checked={includeQr && validQr} disabled={!validQr}
          onChange={event => setIncludeQr(event.target.checked)} /></label>
      </section>
      {scheduleOpen && <section className="hd-ledger-panel">
        <label>Giờ nhắc bạn liên hệ<input className="hd-ledger-field" type="datetime-local" value={scheduledFor} onChange={event => setScheduledFor(event.target.value)} /></label>
        <button type="button" className="hd-ledger-outline" disabled={busy || !scheduledFor} onClick={() => submit(true)}>Lưu lịch nhắc</button>
      </section>}
      {status && <p className="hd-ledger-muted" role="status">{status}</p>}
    </div>
    <footer className="hd-ledger-sticky">
      <button className="hd-ledger-outline" type="button" aria-expanded={scheduleOpen} onClick={() => setScheduleOpen(open => !open)}>Hẹn giờ</button>
      <button className="hd-ledger-primary" type="button" disabled={busy || !draft.trim()} onClick={() => submit(false)}>
        {channel === 'phone' ? 'Gọi điện nhắc nợ' : 'Gửi nhắc nợ qua ' + (channel === 'sms' ? 'SMS' : 'Zalo')}
      </button>
    </footer>
  </>;
}

export function DebtHistoryView({ customer, onBack, rows, today, onDownload, onCancel, canCancel }) {
  const [method, setMethod] = useState('all');
  const [dateOpen, setDateOpen] = useState(false);
  const [date, setDate] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [detail, setDetail] = useState(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const inFlight = useRef(false);
  const shown = useMemo(() => rows.filter(row => (method === 'all' || row.kind === method) && (!date || row.date === date)), [rows, method, date]);
  const groups = useMemo(() => {
    const indexed = new Map();
    for (const row of shown) {
      const group = indexed.get(row.date) || { date: row.date, label: row.dateLabel, shownRows: [], total: 0 };
      indexed.set(row.date, group);
      group.total += row.amount;
    }
    for (const row of shown.slice(0, limit)) indexed.get(row.date).shownRows.push(row);
    return [...indexed.values()].filter(group => group.shownRows.length);
  }, [shown, limit]);
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const cancel = async (row) => {
    if (!canCancel(row) || inFlight.current || !window.confirm('Hủy phiếu thu này và đối chiếu lại công nợ của khách?')) return;
    inFlight.current = true;
    setSaving(true);
    setStatus('');
    try {
      await onCancel(row);
      setStatus('Đã hủy phiếu thu.');
    } catch (error) {
      setStatus(error.message || 'Không hủy được phiếu thu.');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };
  return <>
    <DebtScreenHeader title="Lịch sử thu" subtitle={customer.name} onBack={onBack} action={
      <button className="hd-ledger-icon hd-ledger-back" type="button" aria-label="Tải lịch sử thu" onClick={async () => {
        try { setStatus(await onDownload(shown)); } catch (error) { setStatus(error.message); }
      }}><Download size={20} /></button>
    }>
      <div className="hd-ledger-hero-balance"><span>Tổng đã thu</span><strong>{formatDebtMoney(total)}</strong></div>
    </DebtScreenHeader>
    <div className="hd-ledger-body">
      <div className="hd-ledger-history-filter">
        <div className="hd-ledger-pills">{historyFilters.map(([key, label]) => (
          <button className="hd-ledger-pill" type="button" key={key} aria-pressed={method === key}
            onClick={() => { setMethod(key); setLimit(PAGE_SIZE); }}>{label}</button>
        ))}</div>
        <button className="hd-ledger-icon hd-ledger-filter" type="button" aria-label="Lọc ngày thu" aria-expanded={dateOpen} onClick={() => setDateOpen(open => !open)}>
          <CalendarDays size={19} />
        </button>
      </div>
      {dateOpen && <label className="hd-ledger-message">Ngày thu<input className="hd-ledger-field" type="date" value={date} onChange={event => {
        setDate(event.target.value); setLimit(PAGE_SIZE);
      }} /></label>}
      {status && <p className="hd-ledger-muted" role="status">{status}</p>}
      {!groups.length && <p className="hd-ledger-empty">Chưa có phiếu thu theo bộ lọc này.</p>}
      {groups.map(group => <section key={group.date} className="hd-ledger-history-day">
        <div className="hd-ledger-heading-line"><span>{group.date === today ? 'Hôm nay · ' : ''}{group.label}</span><span>{formatDebtMoney(group.total)}</span></div>
        {group.shownRows.map(row => <article key={row.id} className="hd-ledger-panel hd-ledger-history-row">
          <span className="hd-ledger-payment-mark" data-kind={row.kind}>{row.kind === 'transfer' ? 'CK' : row.kind === 'cash' ? 'TM' : 'TH'}</span>
          <div>
            <div className="hd-ledger-heading-line"><strong>+{formatDebtMoney(row.amount)}</strong><span>{row.time}</span></div>
            <p>{row.method}{row.collector && ' · Thu bởi ' + row.collector}</p>
            {row.orders && <p className="hd-ledger-muted">Trừ vào: {row.orders}</p>}
            <div className="hd-ledger-history-actions">
              <button type="button" onClick={() => setDetail({ row })}>Xem phiếu thu</button>
              {row.imageUrl && <button type="button" onClick={() => setDetail({ row, image: true })}>Ảnh chuyển khoản</button>}
              {canCancel(row) && <button className="hd-ledger-danger" type="button" disabled={saving} onClick={() => cancel(row)}>Hủy phiếu</button>}
            </div>
          </div>
        </article>)}
      </section>)}
      {shown.length > limit && <button type="button" className="hd-ledger-outline" onClick={() => setLimit(count => count + PAGE_SIZE)}>Xem thêm phiếu thu</button>}
    </div>
    {detail && <div className="hd-ledger-sheet-backdrop" onClick={() => setDetail(null)}>
      <section role="dialog" aria-modal="true" aria-label={detail.image ? 'Ảnh chuyển khoản' : 'Phiếu thu'} className="hd-ledger-sheet"
        onClick={event => event.stopPropagation()}>
        <div className="hd-ledger-heading-line"><h3>{detail.image ? 'Ảnh chuyển khoản' : 'Phiếu thu'}</h3><button type="button" onClick={() => setDetail(null)}>Đóng</button></div>
        {detail.image ? <img className="hd-ledger-receipt-photo" src={detail.row.imageUrl} alt="Chứng từ chuyển khoản" /> : <>
          <p>{customer.name} · {detail.row.dateLabel}</p><strong>+{formatDebtMoney(detail.row.amount)}</strong>
          <p>{detail.row.method}{detail.row.collector && ' · ' + detail.row.collector}</p>
          {detail.row.orders && <p>Trừ vào: {detail.row.orders}</p>}
          {detail.row.note && <p>{detail.row.note}</p>}
        </>}
      </section>
    </div>}
  </>;
}
