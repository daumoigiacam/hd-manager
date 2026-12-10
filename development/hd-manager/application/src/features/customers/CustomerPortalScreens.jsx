import { useEffect, useRef, useState } from 'react';
import { Bell, Bird, Check, ChevronLeft, ChevronRight, Home, Plus, ReceiptText, Star, UserRound } from 'lucide-react';

export const portalTabs = [
  ['home', 'Trang chủ', Home], ['orders', 'Đơn hàng', ReceiptText], ['order', 'Đặt hàng', Plus],
  ['points', 'Tích điểm', Star], ['account', 'Tài khoản', UserRound],
];

const compactAmount = new Intl.NumberFormat('vi', { notation: 'compact' });
export const formatPortalChartAmount = amount => compactAmount.format(amount);

export function PortalNavigation({ current, onNavigate, pendingOrders }) {
  return <nav className="cp-navigation" aria-label="Tài khoản khách hàng">
    {portalTabs.map(([id, label, Icon]) => <button key={id} type="button" aria-current={current === id ? 'page' : undefined}
      className={id === 'order' ? 'cp-nav-order' : undefined} onClick={() => onNavigate(id)}>
      <span className="cp-nav-icon"><Icon size={22} aria-hidden="true" />
        {id === 'orders' && pendingOrders > 0 && <small aria-label={pendingOrders + ' hóa đơn chưa thu'}>{pendingOrders}</small>}
      </span>
      <span>{label}</span>
    </button>)}
  </nav>;
}

export function PortalTitle({ title, subtitle, onBack, children }) {
  return <div className="cp-title">
    {onBack && <button type="button" className="cp-icon-button" onClick={onBack} aria-label="Quay lại"><ChevronLeft size={19} /></button>}
    <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{children}
  </div>;
}

export function PortalRow({ icon: Icon, title, note, value, tone, onClick }) {
  const className = 'cp-row';
  const content = <>
    {Icon && <span className="cp-row-icon" data-tone={tone}><Icon size={18} aria-hidden="true" /></span>}
    <span className="cp-row-main"><strong>{title}</strong>{note && <small>{note}</small>}</span>
    {value != null && <span className="cp-row-value">{value}</span>}
    {onClick && <ChevronRight size={15} className="cp-chevron" aria-hidden="true" />}
  </>;
  return onClick ? <button type="button" className={className} onClick={onClick}>{content}</button>
    : <div className={className}>{content}</div>;
}

export function PortalChips({ label, options, value, onChange }) {
  return <div className="cp-chips" role="group" aria-label={label}>
    {options.map(([id, name]) => <button type="button" key={id} aria-pressed={value === id}
      onClick={() => onChange(id)}>{name}</button>)}
  </div>;
}

export function PortalProduct({ product, price, meta, frequent, discount, onAdd, disabled }) {
  const name = product.name || product.shortName || 'Sản phẩm';
  const imageUrl = /^https:\/\//i.test(product.imageUrl || '') ? product.imageUrl : '';
  return <article className="cp-product">
    <span className="cp-product-icon" data-tone={/gà/i.test(name) ? 'orange' : 'blue'}>
      {imageUrl ? <img src={imageUrl} alt="" loading="lazy" /> : <Bird size={23} aria-hidden="true" />}
    </span>
    <div className="cp-product-main">
      <div><strong>{name}</strong>{frequent && <span className="cp-label">Hay đặt</span>}</div>
      <div className={discount ? 'cp-discount' : ''}>{price}</div>
      {meta && <small>{meta}</small>}
    </div>
    {onAdd && <button type="button" className="cp-icon-button cp-plus" aria-label={'Thêm ' + name} disabled={disabled}
      onClick={onAdd}><Plus size={18} aria-hidden="true" /></button>}
  </article>;
}

export function PortalTracking({ row, onDetail, onConfirm, onSupport, onDriver }) {
  const [selected, setSelected] = useState(null);
  const step = selected ?? row.stageIndex;
  const active = row.stageIndex;
  const titles = ['Đặt hàng', 'Lên đơn', 'Cân hàng', 'Giao hàng', 'Xác nhận'];
  const descriptions = [row.productSummary, row.orderCode, row.weightSummary, row.assignedDriverSummary, row.confirmedAt];
  return <section className="cp-card cp-tracking">
    <div className="cp-between"><div><small>{row.title || 'Đơn gần nhất'}</small><h2>{row.statusLabel}</h2></div>
      {onDetail && <button type="button" className="cp-icon-button cp-inline-icon" aria-label="Xem chi tiết đơn" onClick={onDetail}><ChevronRight size={18} /></button>}
    </div>
    <ol className="cp-steps">
      {titles.map((title, index) => <li key={title} data-complete={index < active || row.confirmed ? 'true' : undefined}>
        <button type="button" aria-pressed={step === index && selected !== null}
          aria-current={index === active ? 'step' : undefined} onClick={() => setSelected(value => value === index ? null : index)}>
          <span>{index < active || row.confirmed ? <Check size={12} aria-hidden="true" /> : index + 1}</span><small>{title}</small>
        </button>
      </li>)}
    </ol>
    {selected !== null && <div className="cp-step-detail">
      <div className="cp-between"><strong>{titles[step]}</strong><small>{step > active ? 'Đang chờ' : row.dateLabel}</small></div>
      {descriptions[step] && <p>{descriptions[step]}</p>}
      {step === 3 && (onSupport || onDriver) && <div className="cp-actions">
        {onSupport && <button className="cp-secondary" type="button" onClick={onSupport}>Nhắn</button>}
        {onDriver && <a className="cp-primary" href={onDriver}>Gọi</a>}
      </div>}
      {step === 4 && row.canConfirmReceived && onConfirm &&
        <button className="cp-primary cp-wide" type="button" onClick={onConfirm}>Ký nhận hàng</button>}
    </div>}
  </section>;
}

export function PortalSheet({ title, children, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} className="cp-sheet" aria-label={title} onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}>
    <div className="cp-sheet-grip" aria-hidden="true" />
    <div className="cp-between"><h2>{title}</h2><button type="button" className="cp-text" onClick={onClose}>Đóng</button></div>
    {children}
  </dialog>;
}

export function PortalInbox({ notifications, unread, formatDate, onRead, onReadAll, onMessages }) {
  return <>
    <button type="button" className="cp-secondary cp-wide" onClick={onMessages}>Hộp thư hỗ trợ</button>
    {unread.size > 0 && <button type="button" className="cp-text cp-end" onClick={onReadAll}>Đã đọc hết</button>}
    <div className="cp-inbox">
      {notifications.map(item => <PortalRow key={item.id} icon={Bell} title={item.title || 'Thông báo HD'}
        note={item.message || item.body || formatDate(item.createdAt || item.date)}
        value={unread.has(item.id) && <span className="cp-unread" aria-label="Chưa đọc" />} onClick={() => onRead(item)} />)}
      {notifications.length === 0 && <p className="cp-empty">Chưa có thông báo.</p>}
    </div>
  </>;
}

const notificationGroups = [
  ['orders', 'Đơn được lên', 'Khi HD nhận và lên đơn'],
  ['delivery', 'Đang giao', 'Khi đơn bắt đầu giao'],
  ['invoices', 'Có hóa đơn', 'Khi cân và lên hóa đơn'],
  ['promotions', 'Khuyến mãi & quà', 'Ưu đãi và quà đổi điểm'],
  ['prices', 'Bảng giá và báo giá giảm', 'Bảng giá và giá sản phẩm'],
];

export function portalNotificationGroup(item) {
  const type = String(item.type || item.kind || '').toLowerCase();
  if (/promot|reward|loyalty/.test(type)) return 'promotions';
  if (/price|pricing/.test(type)) return 'prices';
  if (/deliver|ship|dispatch/.test(type)) return 'delivery';
  if (/invoice|bill/.test(type)) return 'invoices';
  if (/order/.test(type)) return 'orders';
  return '';
}

export function usePortalPreferences(companyId, customerId) {
  const key = companyId && customerId ? 'hd-customer-display:' + JSON.stringify([companyId, customerId]) : '';
  const [saved, setSaved] = useState({ key: '', values: {} });
  useEffect(() => {
    let values = {};
    if (key) {
      try {
        const stored = JSON.parse(localStorage.getItem(key) || '{}');
        if (stored && typeof stored === 'object') values = stored;
      } catch { /* Keep the defaults if the browser blocks storage. */ }
    }
    setSaved({ key, values });
  }, [key]);
  const preferences = saved.key === key ? saved.values : {};
  const update = (field, value) => {
    if (!key) return;
    const values = { ...preferences, [field]: value };
    setSaved({ key, values });
    try { localStorage.setItem(key, JSON.stringify(values)); } catch { /* The preference still applies to this session. */ }
  };
  return [preferences, update];
}

export function PortalNotificationSettings({ preferences, onChange }) {
  return <>
    <section className="cp-card">
      {notificationGroups.map(([key, title, note]) => <label className="cp-pref-row" key={key}>
        <span>{title}<small className="block">{note}</small></span>
        <input type="checkbox" role="switch" checked={preferences[key] !== false}
          onChange={event => onChange(key, event.target.checked)} />
      </label>)}
    </section>
    <section className="cp-card"><small>NHẬN QUA</small><p>Trong ứng dụng</p><small>Cài đặt hiển thị được lưu trên thiết bị này.</small></section>
  </>;
}

export function PortalSignature({ name, onConfirm, busy }) {
  const canvas = useRef(null);
  const last = useRef(null);
  const [signed, setSigned] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [signedName, setSignedName] = useState(name);
  const point = event => {
    const area = event.currentTarget.getBoundingClientRect();
    return [(event.clientX - area.left) * 600 / area.width, (event.clientY - area.top) * 210 / area.height];
  };
  return <form className="cp-sign-form" onSubmit={event => {
    event.preventDefault();
    if (!acknowledged || busy || !signedName.trim()) return;
    onConfirm({ name: signedName.trim(), image: signed ? canvas.current.toDataURL('image/png') : '' });
  }}>
    <div className="cp-between"><strong>Ký tên</strong><button type="button" className="cp-text" onClick={() => {
      canvas.current.getContext('2d').clearRect(0, 0, 600, 210);
      setSigned(false);
    }}>Ký lại</button></div>
    <canvas ref={canvas} className="cp-signature" width="600" height="210" aria-label="Khung ký tên"
      onPointerDown={event => { last.current = point(event); event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerMove={event => {
        if (!last.current) return;
        const next = point(event);
        const brush = canvas.current.getContext('2d');
        brush.strokeStyle = '#142b54'; brush.lineWidth = 4; brush.lineCap = 'round';
        brush.beginPath(); brush.moveTo(...last.current); brush.lineTo(...next); brush.stroke();
        last.current = next;
        if (!signed) setSigned(true);
      }}
      onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }} />
    <input aria-label="Tên người nhận" value={signedName} maxLength={120} required onChange={event => setSignedName(event.target.value)} />
    <small>Tên người nhận, thời điểm xác nhận và chữ ký đã vẽ sẽ được lưu trên phiếu giao nhận.</small>
    <label><input type="checkbox" checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)} />
      Tôi đã nhận hàng và đối chiếu số lượng ghi trên đơn.</label>
    <button className="cp-primary cp-wide" type="submit" disabled={!acknowledged || !signedName.trim() || busy}>
      {busy ? 'Đang xác nhận…' : 'Ký & xác nhận'}
    </button>
  </form>;
}
