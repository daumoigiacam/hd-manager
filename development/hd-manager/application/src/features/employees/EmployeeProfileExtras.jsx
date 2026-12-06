import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Capacitor } from '@capacitor/core';
import { Camera, Check, ChevronDown, Download, FileText, Pencil, Plus, Signature, Trash2, X } from 'lucide-react';
import { contractLabels, daysUntilProfileDate, employeeCommitments, employmentLabels, estimateAttendanceBonus, estimateEmployeeDeductions, licenseExpiryLabel, profileDate, profileMoney, profileNumber, profileTenure } from './employeeProfileDetails.js';

export function ProfileAccordion({ title, summary, children, initiallyOpen = false }) {
  const [open, setOpen] = useState(initiallyOpen);
  return <section className="personnel-card personnel-accordion">
    <button type="button" className="personnel-summary" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <span><strong>{title}</strong>{summary && <small>{summary}</small>}</span><ChevronDown size={16} aria-hidden="true" />
    </button>
    {open && <div className="personnel-accordion-body">{children}</div>}
  </section>;
}

export function ProfileInput({ label, suffix, children, ...props }) {
  return <label className="personnel-field">
    <span>{label}</span>
    <span className={suffix ? 'personnel-affix' : undefined}>
      {children || <input {...props} />}{suffix && <small>{suffix}</small>}
    </span>
  </label>;
}

function ProfileMoneyInput({ label, value, onChange, disabled, placeholder }) {
  return <ProfileInput label={label} inputMode="numeric" suffix="đ" disabled={disabled} placeholder={placeholder}
    value={value === '' ? '' : profileNumber(Number(value) || 0)}
    onChange={event => onChange(event.target.value.replace(/\D/g, '').slice(0, 10))} />;
}

export function ProfileSwitch({ label, hint, checked, onChange, disabled }) {
  return <label className="personnel-switch">
    <span><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
    <input type="checkbox" role="switch" checked={Boolean(checked)} onChange={onChange} disabled={disabled} />
  </label>;
}

function Choice({ label, value, options, onChange }) {
  return <div className="personnel-field"><span>{label}</span>
    <div className="personnel-choice" role="group" aria-label={label}>
      {Object.entries(options).map(([key, name]) =>
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>{name}</button>)}
    </div>
  </div>;
}

function useProfileRows(details, change, field) {
  const rows = details[field];
  return {
    rows,
    add: defaults => change(field, [...rows, { id: crypto.randomUUID(), ...defaults }]),
    edit: (id, patch) => change(field, rows.map(row => row.id === id ? { ...row, ...patch } : row)),
    remove: id => change(field, rows.filter(row => row.id !== id)),
  };
}

function RemoveRow({ label, onClick, disabled }) {
  return <button className="personnel-remove" type="button" aria-label={label} onClick={onClick} disabled={disabled}><Trash2 size={16} /></button>;
}

function ViolationList({ details, change }) {
  const { rows, add, edit, remove } = useProfileRows(details, change, 'violations');
  return <div className="personnel-stack">
    <div className="personnel-between"><strong>Vi phạm &amp; kỷ luật</strong>
      <button type="button" className="personnel-outline personnel-compact" onClick={() => add({ title: '', occurredAt: '' })} disabled={rows.length >= 24}><Plus size={14} />Lập biên bản</button>
    </div>
    {!rows.length && <p className="personnel-soft personnel-empty-violations">Chưa có vi phạm nào</p>}
    {rows.map((row, index) => <div className="personnel-record" key={row.id}>
      <div className="personnel-between">
        <ProfileInput label={`Biên bản ${index + 1}`} value={row.title} onChange={event => edit(row.id, { title: event.target.value })} maxLength={200} />
        <RemoveRow label={`Xóa biên bản ${index + 1}`} onClick={() => remove(row.id)} />
      </div>
      <ProfileInput label="Ngày lập biên bản" type="date" value={row.occurredAt} onChange={event => edit(row.id, { occurredAt: event.target.value })} />
    </div>)}
    <small>Ghi ngày và nội dung vụ việc trong từng biên bản để tiện đối chiếu hồ sơ.</small>
  </div>;
}

function ProfileAttachment({ id, label, attachments, addAttachment, removeAttachment, download, imageOnly }) {
  const file = attachments.find(item => item.type === id);
  return <div className="personnel-file">
    {file && <div className="personnel-between">
      <button type="button" className="personnel-download" onClick={() => download(file)} title={file.fileName}><Download size={15} />{file.fileName}</button>
      <RemoveRow label={`Bỏ tệp ${label}`} onClick={() => removeAttachment(id)} />
    </div>}
    <label className="personnel-upload">
      {imageOnly ? <Camera size={15} /> : <FileText size={16} />}{file ? `Đổi ảnh hoặc tệp ${label}` : label}
      <input type="file" accept={imageOnly ? 'image/jpeg,image/png,image/webp' : 'application/pdf,image/jpeg,image/png,image/webp'} onChange={event => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) void addAttachment(id, file);
      }} />
    </label>
  </div>;
}

function ProfileFilePreview({ file, onClose, attachmentProps }) {
  const [documentUrl, setDocumentUrl] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    setError('');
    setDocumentUrl(null);
    const match = /^data:(application\/pdf|image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/u.exec(file.dataUrl);
    if (!match) { setError('Không mở được định dạng tệp này.'); return; }
    try {
      const bytes = Uint8Array.from(atob(match[2]), character => character.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type:match[1] }));
      setDocumentUrl({ url, image:match[1].startsWith('image/') });
      return () => URL.revokeObjectURL(url);
    } catch { setError('Không đọc được tệp này.'); }
  }, [file]);
  return createPortal(<div className="personnel-file-overlay" onClick={onClose} onKeyDown={event => {
    event.stopPropagation();
    if (event.key === 'Escape') onClose();
  }}>
    <section role="dialog" aria-modal="true" aria-label={file.fileName} onClick={event => event.stopPropagation()}>
      <div className="personnel-between"><strong>{file.fileName}</strong><button type="button" autoFocus aria-label="Đóng xem tệp" onClick={onClose}><X size={21} /></button></div>
      {error && <p role="alert">{error}</p>}
      {documentUrl?.image ? <img src={documentUrl.url} alt={file.fileName} /> : documentUrl && <iframe title={`Xem ${file.fileName}`} src={documentUrl.url} />}
      {documentUrl && <button type="button" className="personnel-outline" onClick={() => attachmentProps.download(file)}><Download size={16} />Tải tệp</button>}
      {file.type !== 'commitment' && <details className="personnel-file-options"><summary>Quản lý tệp</summary>
        <ProfileAttachment id={file.type} label="tài liệu" {...attachmentProps} />
      </details>}
    </section>
  </div>, document.body);
}

function CommitmentList({ rows, department, onChange }) {
  const [editing, setEditing] = useState(null);
  const update = (id, patch) => onChange(rows.map(row => row.id === id ? { ...row, ...patch } : row));
  const save = () => {
    const title = editing.title.trim();
    if (!title) return;
    const existing = rows.some(item => item.id === editing.id);
    const row = { ...editing, title };
    onChange(existing ? rows.map(item => item.id === row.id ? row : item) : [...rows, row]);
    setEditing(null);
  };
  return <div className="personnel-commitments">
    <div className="personnel-between">
      <small>{department ? `Mẫu theo bộ phận ${department}` : 'Cam kết theo hồ sơ'}</small>
      <button type="button" className="personnel-outline personnel-compact" disabled={rows.length >= 24}
        onClick={() => setEditing({ id:crypto.randomUUID(), title:'', description:'', duration:'', unit:'days', enabled:true, signedAt:'' })}><Plus size={14} />Thêm</button>
    </div>
    {editing && <div className="personnel-record">
      <ProfileInput label="Tên cam kết" value={editing.title} maxLength={200} onChange={event => setEditing({ ...editing, title:event.target.value })} />
      <ProfileInput label="Nội dung cam kết" value={editing.description} maxLength={400} onChange={event => setEditing({ ...editing, description:event.target.value })} />
      <div className="personnel-grid">
        <ProfileInput label="Thời hạn cam kết" type="number" min="0" max="3650" value={editing.duration} onChange={event => setEditing({ ...editing, duration:event.target.value })} />
        <ProfileInput label="Đơn vị thời hạn"><select value={editing.unit} onChange={event => setEditing({ ...editing, unit:event.target.value })}><option value="days">Ngày</option><option value="hours">Giờ</option></select></ProfileInput>
      </div>
      <div className="personnel-between">
        <button type="button" className="personnel-outline personnel-compact" onClick={() => setEditing(null)}>Hủy</button>
        <button type="button" className="personnel-primary personnel-compact" disabled={!editing.title.trim()} onClick={save}>Lưu cam kết</button>
      </div>
    </div>}
    <ul aria-label="Danh sách cam kết">
      {rows.map(row => <li key={row.id} className="personnel-commitment">
        <label className="personnel-commitment-label">
          <span className="personnel-checkmark">
            <input type="checkbox" checked={row.enabled !== false} aria-label={row.title} onChange={event => update(row.id, { enabled:event.target.checked })} />
            <span aria-hidden="true"><Check size={13} strokeWidth={2.8} /></span>
          </span>
          <span><strong>{row.title}</strong>{row.description && <small>{row.description}</small>}</span>
        </label>
        {row.id === 'notice' && <small className="personnel-notice-term">Theo luật</small>}
        {row.id !== 'notice' && (row.duration !== '' || row.id === 'cash') && <label className="personnel-duration">
          <input type="number" min="0" max="3650" inputMode="numeric" aria-label={`Thời hạn ${row.title}`} value={row.duration}
            onChange={event => update(row.id, { duration:event.target.value })} />
          <span>{row.unit === 'hours' ? 'giờ' : 'ngày'}</span>
        </label>}
        {!row.template && <div className="personnel-commitment-actions">
          <button type="button" aria-label={`Sửa cam kết ${row.title}`} onClick={() => setEditing(row)}><Pencil size={14} /></button>
          <RemoveRow label={`Xóa cam kết ${row.title}`} onClick={() => { onChange(rows.filter(item => item.id !== row.id)); if (editing?.id === row.id) setEditing(null); }} />
        </div>}
      </li>)}
    </ul>
  </div>;
}

export function ProfilePersonalFields({ details, change, attachmentProps, children }) {
  return <>
    <div className="personnel-grid">
      <ProfileInput label="Ngày sinh" type="date" value={details.birthDate} onChange={event => change('birthDate', event.target.value)} />
      <Choice label="Giới tính" options={{ male: 'Nam', female: 'Nữ' }} value={details.gender} onChange={value => change('gender', details.gender === value ? '' : value)} />
      <ProfileInput label="Số CCCD" placeholder="12 số" inputMode="numeric" maxLength={12} value={details.citizenId} onChange={event => change('citizenId', event.target.value.replace(/\D/g, ''))} />
      <ProfileInput label="Ngày cấp" type="date" value={details.citizenIssuedAt} onChange={event => change('citizenIssuedAt', event.target.value)} />
      <ProfileAttachment id="citizen-front" label="Mặt trước" imageOnly {...attachmentProps} />
      <ProfileAttachment id="citizen-back" label="Mặt sau" imageOnly {...attachmentProps} />
      {children}
      <ProfileInput label="Người thân" placeholder="Tên – SĐT" value={details.emergencyContact} maxLength={200} onChange={event => change('emergencyContact', event.target.value)} />
    </div>
    <ProfileInput label="Địa chỉ thường trú" placeholder="Số nhà, xã/phường, tỉnh" maxLength={400} value={details.address} onChange={event => change('address', event.target.value)} />
  </>;
}

export function ProfileDocumentSections({ details, change, attachmentProps, onContract, today, department, isDriver, saveFile }) {
  const [filePreviewId, setFilePreviewId] = useState('');
  const filePreview = attachmentProps.attachments.find(file => file.type === filePreviewId);
  const [showCommitmentProof, setShowCommitmentProof] = useState(false);
  const [showRulesProof, setShowRulesProof] = useState(false);
  const [templateFeedback, setTemplateFeedback] = useState('');
  const contractSummary = [employmentLabels[details.employmentStatus], details.contractType === 'fixed' && details.contractEndsAt && `hết hạn ${profileDate(details.contractEndsAt)}`].filter(Boolean).join(' · ');
  const licenseExpiry = licenseExpiryLabel(details.driverLicenseExpiresAt, today);
  const commitmentRows = employeeCommitments(details.commitments, isDriver);
  const activeRows = commitmentRows.filter(row => row.enabled !== false);
  const oldDates = new Set(activeRows.map(row => row.signedAt));
  const signedAt = details.commitmentSignedAt || (oldDates.size === 1 ? [...oldDates][0] : '');
  const hasCurrentSignature = Boolean(signedAt && !details.commitmentReviewPending);
  const contract = attachmentProps.attachments.find(file => file.type === 'labor-contract');
  const signedFile = attachmentProps.attachments.find(file => file.type === 'commitment');
  const days = details.contractType === 'indefinite' ? null : daysUntilProfileDate(details.contractEndsAt, today);
  const duration = details.contractSignedAt && details.contractEndsAt >= details.contractSignedAt
    ? profileTenure(details.contractSignedAt, new Date(Date.parse(details.contractEndsAt) + 86400000).toISOString().slice(0, 10)).months : 0;
  const expiryText = days == null ? '' : days > 0 ? `Còn ${days} ngày` : days === 0 ? 'Hết hạn hôm nay' : 'Đã hết hạn';
  const templateUrl = (name) => `${import.meta.env.BASE_URL}templates/nhan-su/${name}.docx`;
  const downloadTemplate = async (event, name) => {
    if (!Capacitor.isNativePlatform()) return;
    event.preventDefault();
    setTemplateFeedback('');
    try {
      const response = await fetch(templateUrl(name));
      if (!response.ok || response.headers.get('content-type')?.includes('text/html')) throw new Error('Template is unavailable.');
      const result = await saveFile(`${name}.docx`, await response.blob());
      if (result?.status !== 'saved') throw new Error('Template could not be saved.');
      setTemplateFeedback(`Đã lưu ${name}.docx trong thư mục HDManager.`);
    } catch {
      setTemplateFeedback('Chưa lưu được mẫu Word. Kiểm tra quyền lưu tệp và thử lại.');
    }
  };
  return <>
    <ProfileAccordion title="Hợp đồng lao động" summary={contractSummary || 'Chưa khai báo'} initiallyOpen>
      <Choice label="Trạng thái" options={employmentLabels} value={details.employmentStatus} onChange={value => change('employmentStatus', value)} />
      <ProfileInput label="Loại hợp đồng"><select value={details.contractType} onChange={event => change('contractType', event.target.value)}>
        {Object.entries(contractLabels).map(([value, label]) => <option key={value} value={value}>
          {value === 'fixed' ? `Xác định thời hạn${details.contractType === 'fixed' && duration ? ` · ${duration} tháng` : ''}` : label}
        </option>)}
      </select></ProfileInput>
      <div className="personnel-grid">
        <ProfileInput label="Ngày ký" type="date" value={details.contractSignedAt} onChange={event => change('contractSignedAt', event.target.value)} />
        {details.contractType !== 'indefinite' && <ProfileInput label="Hết hạn" type="date" min={details.contractSignedAt || undefined} value={details.contractEndsAt} onChange={event => change('contractEndsAt', event.target.value)} />}
      </div>
      {contract ?
        <button type="button" className="personnel-document-strip" onClick={() => setFilePreviewId(contract.type)}>
          <FileText size={16} /><span>{contract.fileName}</span>{expiryText && <strong data-expired={days < 0}>{expiryText}</strong>}
        </button>
        : <ProfileAttachment id="labor-contract" label="Tải tệp hợp đồng đã ký" {...attachmentProps} />}
      <button type="button" className="personnel-primary" onClick={onContract}><FileText size={16} />Tạo hợp đồng từ hồ sơ</button>
    </ProfileAccordion>
    <ProfileAccordion title="Cam kết của nhân viên" summary={`${activeRows.length} cam kết${hasCurrentSignature ? ` · đã ký ${profileDate(signedAt)}` : details.commitmentReviewPending ? ' · chờ xác nhận' : ''}`} initiallyOpen>
      <CommitmentList rows={commitmentRows} department={department} onChange={rows => {
        change('commitments', rows);
        if (signedAt || signedFile) change('commitmentReviewPending', true);
      }} />
      <a className="personnel-outline personnel-template-link" href={templateUrl('cam-ket-nhan-vien')} download onClick={event => void downloadTemplate(event, 'cam-ket-nhan-vien')}><Download size={15} />Tải mẫu cam kết Word</a>
      <div className="personnel-document-strip">
        <Signature size={16} />
        <button type="button" className="personnel-signature-summary" aria-expanded={showCommitmentProof} onClick={() => setShowCommitmentProof(value => !value)}>
          {hasCurrentSignature ? `Đã ký xác nhận · ${profileDate(signedAt)}` : signedAt ? `Bản ký trước thay đổi · ${profileDate(signedAt)}` : 'Ghi nhận bản cam kết đã ký'}
        </button>
        {signedFile && <button type="button" className="personnel-document-link" onClick={() => setFilePreviewId(signedFile.type)}>Xem bản ký</button>}
      </div>
      {showCommitmentProof && <div className="personnel-record">
        <ProfileInput label="Ngày ký cam kết" type="date" value={details.commitmentSignedAt || signedAt} onChange={event => {
          change('commitmentSignedAt', event.target.value);
          change('commitmentReviewPending', !event.target.value && Boolean(signedAt || signedFile));
        }} />
        <ProfileAttachment id="commitment" label={signedFile ? 'bản cam kết đã ký' : 'Tải bản cam kết đã ký'} {...attachmentProps} />
      </div>}
    </ProfileAccordion>
    <ProfileAccordion title="Nội quy & kỷ luật" summary={`${details.rulesSignedAt ? 'Đã ký xác nhận' : 'Chưa ký xác nhận'} · ${details.violations.length} vi phạm`} initiallyOpen>
      {[['work-rules','Nội quy lao động','noi-quy-lao-dong'], ['conduct-rules','Quy chế lương thưởng','quy-che-luong-thuong']].map(([type, label, template]) => {
        const file = attachmentProps.attachments.find(item => item.type === type);
        return <div key={type} className="personnel-policy">
          <div className="personnel-policy-row">
            <span className="personnel-document-icon"><FileText size={17} /></span>
            <span><strong>{label}</strong><small>{file?.fileName || 'Chưa đính kèm'}</small></span>
            {file && <button type="button" className="personnel-document-link" aria-label={`Xem ${label}`} onClick={() => setFilePreviewId(file.type)}>Xem</button>}
          </div>
          <a className="personnel-document-link personnel-template-link" href={templateUrl(template)} download aria-label={`Tải mẫu ${label.toLocaleLowerCase('vi')} Word`} onClick={event => void downloadTemplate(event, template)}><Download size={14} />Tải mẫu Word</a>
          {!file && <ProfileAttachment id={type} label={`Đính kèm ${label.toLocaleLowerCase('vi')}`} {...attachmentProps} />}
        </div>;
      })}
      <button type="button" className="personnel-document-strip" aria-expanded={showRulesProof} onClick={() => setShowRulesProof(value => !value)}>
        {details.rulesSignedAt ? <span className="personnel-status-check" aria-hidden="true"><Check size={12} /></span> : <Signature size={16} />}
        <span>{details.rulesSignedAt ? `Đã đọc và ký xác nhận · ${profileDate(details.rulesSignedAt)}` : 'Ghi nhận đã đọc và ký xác nhận'}</span>
      </button>
      {showRulesProof && <ProfileInput label="Ngày ký xác nhận nội quy" type="date" value={details.rulesSignedAt} onChange={event => change('rulesSignedAt', event.target.value)} />}
      <ViolationList details={details} change={change} />
    </ProfileAccordion>
    {templateFeedback && <p className="personnel-soft" role="status">{templateFeedback}</p>}
    {(isDriver || details.driverLicenseClass || details.driverLicenseExpiresAt) && <ProfileAccordion title="Giấy phép lái xe" summary={[details.driverLicenseClass, licenseExpiry].filter(Boolean).join(' · ') || 'Chưa nhập hạng bằng'} initiallyOpen>
      {licenseExpiry && <p className="personnel-soft" role="status">{licenseExpiry}</p>}
      <small>Hồ sơ hiển thị nhắc hạn trong 30 ngày trước khi giấy phép hết hạn.</small>
      <div className="personnel-grid">
        <ProfileInput label="Hạng bằng" placeholder="VD: C" value={details.driverLicenseClass} maxLength={30} onChange={event => change('driverLicenseClass', event.target.value.toUpperCase())} />
        <ProfileInput label="Hết hạn giấy phép" type="date" value={details.driverLicenseExpiresAt} onChange={event => change('driverLicenseExpiresAt', event.target.value)} />
      </div>
      <details className="personnel-file-options"><summary>Ảnh giấy phép</summary><ProfileAttachment id="driver-license" label="Tải ảnh giấy phép lái xe" {...attachmentProps} /></details>
    </ProfileAccordion>}
    {filePreview && <ProfileFilePreview key={filePreview.type} file={filePreview} onClose={() => setFilePreviewId('')} attachmentProps={{
      ...attachmentProps, removeAttachment:type => { attachmentProps.removeAttachment(type); setFilePreviewId(''); },
    }} />}
  </>;
}

export function ProfileLeaveCard({ details, change, today, startDate, tenure, used }) {
  const year = today.slice(0, 4);
  const firstMonth = startDate > `${year}-01-01` ? Number(startDate.slice(5, 7)) : 1;
  const eligibleMonths = startDate > today ? 0 : Math.max(0, Number(today.slice(5, 7)) - firstMonth + 1);
  const entitlement = Number(details.leaveDays === '' ? 12 : details.leaveDays) + Math.floor(tenure.months / 60) * Number(details.leaveSeniorityDays === '' ? 1 : details.leaveSeniorityDays);
  const accrued = details.leaveAccrual === 'monthly' ? Math.round(entitlement * eligibleMonths / 12 * 100) / 100 : (eligibleMonths > 0 ? entitlement : 0);
  return <section className="personnel-card">
    <div className="personnel-between"><h4>Phép năm {year}</h4><span className="personnel-badge">{details.leaveDays === '' ? 'Mặc định' : 'Theo hồ sơ'}</span></div>
    <div className="personnel-grid">
      <ProfileInput label="Số ngày phép" type="number" min="0" max="366" suffix="ngày/năm" value={details.leaveDays} placeholder="12" onChange={event => change('leaveDays', event.target.value)} />
      <ProfileInput label="Cách cộng phép"><select value={details.leaveAccrual} onChange={event => change('leaveAccrual', event.target.value)}><option value="monthly">Mỗi tháng</option><option value="yearly">Đầu năm</option></select></ProfileInput>
      <ProfileInput label="Cộng theo thâm niên" type="number" min="0" max="30" suffix="ngày / 5 năm" value={details.leaveSeniorityDays} placeholder="1" onChange={event => change('leaveSeniorityDays', event.target.value)} />
      <ProfileInput label="Phép thừa cuối năm"><select value={String(details.carryOverLeave)} onChange={event => change('carryOverLeave', event.target.value === 'true')}><option value="false">Kết thúc năm</option><option value="true">Chuyển tiếp</option></select></ProfileInput>
    </div>
    <div className="personnel-stats">{[[accrued, 'Đã tích lũy'], [used, 'Đã nghỉ'], [used == null ? null : Math.max(0, accrued - used), 'Còn lại']].map(([value, label]) => <div key={label}><strong>{value == null ? '—' : profileNumber(value)}</strong><small>{label}</small></div>)}</div>
    <small>Ước tính trong năm từ ngày vào làm và dữ liệu chấm công hiện có.</small>
  </section>;
}

export function ProfileBonusCards({ details, change, disabled, lateMinutes }) {
  const { rows, add, edit, remove } = useProfileRows(details, change, 'bonusReductions');
  return <>
    <section className="personnel-card"><h4>Thưởng chuyên cần</h4>
      <ProfileMoneyInput label="Mức thưởng mỗi tháng" value={details.attendanceBonus} disabled={disabled} onChange={value => change('attendanceBonus', value)} />
      <ProfileInput label="Số công tối thiểu để thưởng" type="number" min="0" max="31" value={details.attendanceRequiredDays} disabled={disabled} onChange={event => change('attendanceRequiredDays', event.target.value)} />
      {lateMinutes && <p className="personnel-between personnel-soft">Tạm tính tháng này<strong>{profileMoney(estimateAttendanceBonus(details, lateMinutes))}</strong></p>}
      <small>Đi muộn giảm thưởng theo mốc lớn nhất mỗi ngày công chính. Chọn kỳ áp dụng ở tab BH·Thuế để tự động đưa thưởng vào lương.</small>
    </section>
    <section className="personnel-card"><div className="personnel-between"><h4>Mốc giảm khi đi muộn</h4><button type="button" className="personnel-outline" disabled={disabled || rows.length >= 24} onClick={() => add({ minutes: '', amount: '' })}><Plus size={15} />Thêm mốc</button></div>
      {rows.map((row, index) => <div className="personnel-grid personnel-grid-remove" key={row.id}>
        <ProfileInput label="Muộn từ" type="number" min="1" max="1440" suffix="phút" value={row.minutes} disabled={disabled} onChange={event => edit(row.id, { minutes: event.target.value })} />
        <ProfileMoneyInput label="Giảm thưởng" value={row.amount} disabled={disabled} onChange={value => edit(row.id, { amount: value })} />
        <RemoveRow label={`Xóa mốc giảm thưởng ${index + 1}`} onClick={() => remove(row.id)} disabled={disabled} />
      </div>)}
      {!rows.length && <small>Chưa thiết lập mốc giảm thưởng.</small>}
    </section>
  </>;
}

export function ProfileInsurance({ details, change, salary, today, citizenId, disabled, firstPayrollMonth }) {
  const { rows, add, edit, remove } = useProfileRows(details, change, 'dependents');
  const estimate = estimateEmployeeDeductions(details, salary.total, today.slice(0, 7));
  return <>
    <section className="personnel-card"><h4>Tự động tính vào Bảng lương</h4>
      <ProfileInput label="Kỳ áp dụng chính sách" type="month" min="2026-07" value={details.payrollEffectiveMonth} disabled={disabled} onChange={event => change('payrollEffectiveMonth', event.target.value)} />
      <small>{firstPayrollMonth ? 'Đã áp dụng từ ' + firstPayrollMonth + '. Khi thay đổi chính sách, chọn kỳ chưa chốt.' : 'Chọn kỳ bắt đầu rồi lưu hồ sơ để ghi bảo hiểm, thuế và thưởng chuyên cần vào thực nhận.'}</small>
    </section>
    <section className="personnel-card">
      <ProfileSwitch label="Bảo hiểm bắt buộc" hint="BHXH · BHYT · BHTN" checked={details.insuranceEnabled} disabled={disabled} onChange={event => change('insuranceEnabled', event.target.checked)} />
      {details.insuranceEnabled && <>
        <div className="personnel-grid">
          <ProfileInput label="Sổ số BHXH" placeholder="10 số" inputMode="numeric" maxLength={10} value={details.insuranceNumber} disabled={disabled} onChange={event => change('insuranceNumber', event.target.value.replace(/\D/g, ''))} />
          <ProfileMoneyInput label="Lương đóng BH" value={details.insuranceBase} placeholder={profileNumber(salary.total)} disabled={disabled} onChange={value => change('insuranceBase', value)} />
          <ProfileInput label="Vùng đóng BHTN"><select value={details.insuranceRegion} disabled={disabled} onChange={event => change('insuranceRegion', event.target.value)}><option value="">Chọn vùng</option><option value="1">Vùng I</option><option value="2">Vùng II</option><option value="3">Vùng III</option><option value="4">Vùng IV</option></select></ProfileInput>
          <ProfileInput label="Kỳ không phát sinh cả ba khoản BH" type="month" value={details.insurancePauseMonth} disabled={disabled} onChange={event => change('insurancePauseMonth', event.target.value)} />
        </div>
        <small>Nhập mức làm căn cứ đóng đã xác nhận. Chỉ chọn kỳ tạm dừng khi kỳ đó không phát sinh cả BHXH, BHYT và BHTN.</small>
        <div className="personnel-tags">{['Lương', 'Phụ cấp', 'Trách nhiệm', 'Kinh nghiệm'].map((label, index) => <span className="personnel-badge" key={label}><Check size={13} />{label} {profileMoney(salary.components[index])}</span>)}</div>
        <table className="personnel-table"><thead><tr><th>Khoản</th><th>Nhân viên</th><th>Công ty</th></tr></thead><tbody>
          {estimate.contributions.map(row => <tr key={row.label}><td>{row.label}</td><td>{profileMoney(row.employee)}<small>{profileNumber(row.employeeRate)}%</small></td><td>{profileMoney(row.company)}<small>{profileNumber(row.companyRate)}%</small></td></tr>)}
          <tr><th>Mỗi tháng</th><td>{profileMoney(estimate.employeeTotal)}</td><td>{profileMoney(estimate.companyTotal)}</td></tr>
        </tbody></table>
      </>}
    </section>
    <section className="personnel-card"><h4>Thuế thu nhập cá nhân</h4>
      <ProfileInput label="Mã số thuế cá nhân" inputMode="numeric" maxLength={13} placeholder={citizenId ? 'Mặc định dùng số CCCD' : 'Nhập mã số thuế'} value={details.taxNumber} disabled={disabled} onChange={event => change('taxNumber', event.target.value.replace(/\D/g, ''))} />
      <ProfileInput label="Cách khấu trừ"><select value={details.taxMethod} disabled={disabled} onChange={event => change('taxMethod', event.target.value)}><option value="progressive">Biểu lũy tiến</option><option value="flat10">Khấu trừ 10%</option><option value="exempt">Tạm không khấu trừ</option></select></ProfileInput>
      {details.taxMethod === 'progressive' && <ProfileSwitch label="Tính giảm trừ bản thân tại doanh nghiệp này" checked={details.payrollPersonalDeduction} disabled={disabled} onChange={event => change('payrollPersonalDeduction', event.target.checked)} />}
      {details.taxMethod === 'flat10' && <ProfileSwitch label="Mỗi kỳ chi trả một lần" checked={details.payrollSinglePayment} disabled={disabled} onChange={event => change('payrollSinglePayment', event.target.checked)} />}
      {details.taxMethod === 'exempt' && <ProfileSwitch label="Đã xác nhận điều kiện tạm không khấu trừ" checked={details.payrollExemptConfirmed} disabled={disabled} onChange={event => change('payrollExemptConfirmed', event.target.checked)} />}
      <div className="personnel-record">
        <div className="personnel-between"><strong>Người phụ thuộc</strong><button type="button" className="personnel-outline" disabled={disabled || rows.length >= 24} onClick={() => add({ name: '', from: today, to: '' })}><Plus size={15} />Thêm</button></div>
      {!rows.length && <small>Chưa ghi nhận người phụ thuộc.</small>}
      {rows.length > 0 && <small>Dùng thời hạn giảm trừ đã đăng ký tại doanh nghiệp này.</small>}
        {rows.map((row, index) => <div className="personnel-stack" key={row.id}>
          <div className="personnel-between"><ProfileInput label={`Họ tên người phụ thuộc ${index + 1}`} value={row.name} maxLength={200} disabled={disabled} onChange={event => edit(row.id, { name: event.target.value })} /><RemoveRow label={`Xóa người phụ thuộc ${index + 1}`} onClick={() => remove(row.id)} disabled={disabled} /></div>
          <div className="personnel-grid"><ProfileInput label="Từ ngày" type="date" value={row.from} disabled={disabled} onChange={event => edit(row.id, { from: event.target.value })} /><ProfileInput label="Đến ngày" type="date" min={row.from || undefined} value={row.to} disabled={disabled} onChange={event => edit(row.id, { to: event.target.value })} /></div>
        </div>)}
      </div>
    </section>
    <section className="personnel-card"><h4>Ước tính thuế tháng này</h4>
      <dl className="personnel-summary-lines">
        {[['Thu nhập cố định', salary.total], ['Trừ bảo hiểm', -estimate.employeeTotal], ['Giảm trừ bản thân', -estimate.personalDeduction], [`Người phụ thuộc (${estimate.dependentCount})`, -estimate.dependentDeduction], ['Thuế ước tính', estimate.tax]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{profileMoney(value)}</dd></div>)}
      </dl>
      <small>{details.taxMethod === 'flat10' ? 'Tạm tính theo một lần chi trả từ 5 triệu đồng. ' : ''}Kế toán đối chiếu thu nhập và mức đóng thực tế trước khi chốt lương.</small>
    </section>
  </>;
}
