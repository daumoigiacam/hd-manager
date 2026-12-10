import { useLayoutEffect, useRef } from 'react';
import './role-fonts.css';
import './role-reference.css';

const groupPaths = {
  overview: <><path d="M4 18a8 8 0 1 1 16 0" /><path d="M12 18l4-5" /><circle cx="12" cy="18" r="1.5" /></>,
  sales: <><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M3 4h2l2.4 11h11.2L21 8H6.3" /></>,
  warehouse: <><path d="M2 6h12v10H2zM14 10h4l3 3v3h-7" /><circle cx="6" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></>,
  finance: <><path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /><path d="M14 9h7v6h-7a3 3 0 0 1 0-6z" /></>,
  people: <><rect x="4" y="3" width="16" height="18" rx="2.5" /><circle cx="12" cy="10" r="3" /><path d="M7.5 17a4.5 4.5 0 0 1 9 0M10 3v2h4V3" /></>,
  system: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
};

const compactActionLabels = {
  view_dashboard: 'Xem màn quản lý',
  view_dashboard_revenue_drilldown: 'Xem thu theo sản phẩm',
  view_dashboard_expense_drilldown: 'Xem chi theo loại',
  change_dashboard_date: 'Đổi ngày xem',
  open_message_center: 'Mở hộp thư',
  scan_codes: 'Quét QR / mã vạch',
  use_quick_actions: 'Dùng phím tắt',
  customize_quick_actions_by_role: 'Dùng phím tắt theo vai trò',
  change_company_logo: 'Đổi logo công ty',
  open_profile_from_header: 'Mở hồ sơ cá nhân',
  select_order_request_customer: 'Chọn khách khi lên đơn',
  select_order_request_product: 'Chọn sản phẩm khi lên đơn',
  show_order_request_note_in_product_cell: 'Hiện ghi chú loại hàng',
  use_product_short_name_in_order_request: 'Dùng tên viết tắt sản phẩm',
  view_own_notifications: 'Xem thông báo của mình',
};

export function roleActionLabel(action) {
  return compactActionLabels[action.id] || action.label.replace(/^Xem chi tiết /, 'Xem ');
}

function RoleIcon({ size = 20, stroke = 2, children }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
}

function RoleChevron({ direction = 'down', size = 18 }) {
  const path = direction === 'left' ? 'M15 18l-6-6 6-6' : direction === 'up' ? 'M18 15l-6-6-6 6' : 'M6 9l6 6 6-6';
  return <RoleIcon size={size} stroke={2.2}><path d={path} /></RoleIcon>;
}

function RoleCount({ count, total }) {
  return <span className="rp-count" data-complete={count === total}>{count}/{total}</span>;
}

function RoleScopeSelect({ name, label, selected, options, onChange, disabled }) {
  return <label className="rp-scope-row">
    <span className="rp-scope-label">{label}</span>
    <span className="rp-scope-value" aria-hidden="true">{options.find(option => option.id === selected)?.label || '—'}</span>
    <span className="rp-arrow"><RoleChevron size={20} /></span>
    <select id={'role-permission-' + name} aria-label={label} value={selected} onChange={event => onChange(event.target.value)} disabled={disabled}>
      {options.map(option => <option key={option.id} value={option.id}>{option.optionLabel || option.label}</option>)}
    </select>
  </label>;
}

function RoleActionCheckbox({ label, checked, onChange, readOnly }) {
  return <label className="rp-action" data-readonly={readOnly}>
    <input type="checkbox" className="rp-action-input" checked={checked} onChange={onChange} disabled={readOnly} />
    <span className="rp-check">
      <RoleIcon size={14} stroke={3}><path d="M20 6L9 17l-5-5" /></RoleIcon>
    </span>
    <span>{label}</span>
  </label>;
}

function RoleModule({ module, expanded, onExpand, onAction, onModuleAccess, readOnly }) {
  const checkedCount = module.actions.filter(action => action.checked).length;
  return <div className="rp-module" data-role-module={module.id} data-role-granted={module.enabled}>
    <button type="button" className="rp-module-row" aria-expanded={expanded} onClick={() => onExpand(module.id)}>
      <span className="rp-module-name">{module.label}</span>
      <RoleCount count={checkedCount} total={module.actions.length} />
      <span className="rp-arrow"><RoleChevron direction={expanded ? 'up' : 'down'} /></span>
    </button>
    {expanded && <div className="rp-actions">
      <div className="rp-action-list">
        {module.showAccessCheckbox && <RoleActionCheckbox label="Truy cập mục này" checked={module.enabled} readOnly={readOnly}
          onChange={() => onModuleAccess(module.id)} />}
        {module.actions.map(action => <RoleActionCheckbox key={action.id} label={action.label}
          checked={action.checked} readOnly={readOnly || action.blocked} onChange={() => onAction(module.id, action.id)} />)}
      </div>
    </div>}
  </div>;
}

function RoleGroupButton({ group, open, onToggle }) {
  return <button type="button" className="rp-group-row" data-group-button={group.id} aria-expanded={open}
    onClick={event => onToggle(group.id, event.detail === 0)}>
    <span className="rp-group-icon">
      <RoleIcon size={21}>{groupPaths[group.id] || groupPaths.system}</RoleIcon>
    </span>
    <span className="rp-group-name">{group.label}</span>
    <RoleCount count={group.modules.filter(module => module.enabled).length} total={group.modules.length} />
    {open && <RoleChevron direction="up" />}
  </button>;
}

function RoleGroupPanel({ groups, onGroup }) {
  if (!groups.length) return null;
  return <section className="rp-group-panel">
    {groups.map(group => <RoleGroupButton key={group.id} group={group} open={false} onToggle={onGroup} />)}
  </section>;
}

function RoleNavigation({ onHome, onReport, onSettings }) {
  return <nav className="rp-nav" aria-label="Điều hướng chính">
    <button type="button" onClick={onHome} aria-label="Trang chủ">
      <RoleIcon><path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /></RoleIcon>
      Trang chủ
    </button>
    {onReport && <button type="button" onClick={onReport} aria-label="Báo cáo">
      <RoleIcon><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></RoleIcon>
    </button>}
    {onSettings && <button type="button" onClick={onSettings} aria-label="Cài đặt">
      <RoleIcon><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" /></RoleIcon>
    </button>}
  </nav>;
}

export default function RolePermissionLayout({
  departments, departmentId, employees, employeeId, groups, openedGroupId, openedModuleId,
  canEdit, owner, isSaving, changeCount, status, scopeMessage,
  onDepartment, onEmployee, onGroup, onModule, onAction, onModuleAccess, onSetAll, onReset, onSave,
  onBack, onHome, onReport, onSettings,
}) {
  const groupIndex = groups.findIndex(group => group.id === openedGroupId);
  const openedGroup = groups[groupIndex];
  const contentRef = useRef(null);
  const keyboardGroupId = useRef('');
  useLayoutEffect(() => {
    if (!keyboardGroupId.current) return;
    contentRef.current?.querySelector(`[data-group-button="${CSS.escape(keyboardGroupId.current)}"]`)?.focus();
    keyboardGroupId.current = '';
  }, [openedGroupId]);
  const toggleGroup = (id, viaKeyboard) => {
    keyboardGroupId.current = viaKeyboard ? id : '';
    onGroup(id);
  };
  return <div className="hd-role-reference" data-has-status={Boolean(status)}>
    <div className="rp-scroll">
      <div className="rp-content" ref={contentRef}>
        <header className="rp-header">
          <button type="button" className="rp-back" aria-label="Quay lại" onClick={onBack}><RoleChevron direction="left" size={20} /></button>
          <h1>Vai trò &amp; phân quyền</h1>
        </header>
        <fieldset disabled={isSaving}>
          <div className="rp-scope">
            <RoleScopeSelect name="department" label="Bộ phận" selected={departmentId} options={departments} onChange={onDepartment} />
            <RoleScopeSelect name="employee" label="Nhân sự" selected={employeeId} options={employees} onChange={onEmployee} disabled={owner} />
          </div>
          {scopeMessage && <p className="rp-message" role="status">{scopeMessage}</p>}
          <div className="rp-group-toolbar">
            <h2>Nhóm quyền</h2>
            {!openedGroup && !owner && <div className="rp-bulk">
              <button type="button" disabled={!canEdit} onClick={() => onSetAll(true)}>Bật hết</button>
              <button type="button" disabled={!canEdit} onClick={onReset}>Mặc định</button>
              <button type="button" disabled={!canEdit} onClick={() => onSetAll(false)}>Tắt hết</button>
            </div>}
          </div>
          <RoleGroupPanel groups={openedGroup ? groups.slice(0, groupIndex) : groups} onGroup={toggleGroup} />
          {openedGroup && <>
            <section className="rp-group-panel" data-open="true" data-role-group={openedGroup.id}>
              <RoleGroupButton group={openedGroup} open onToggle={toggleGroup} />
              <div className="rp-modules">
                {openedGroup.modules.map(module => <RoleModule key={module.id} module={module}
                  expanded={openedModuleId === module.id} onExpand={onModule} onAction={onAction}
                  onModuleAccess={onModuleAccess} readOnly={!canEdit} />)}
              </div>
            </section>
            <RoleGroupPanel groups={groups.slice(groupIndex + 1)} onGroup={toggleGroup} />
          </>}
        </fieldset>
      </div>
    </div>
    <div className="rp-footer-wash" aria-hidden="true" />
    {status && <p className="rp-save-feedback" role="status">{status}</p>}
    <div className="rp-save" data-dirty={changeCount > 0}>
      <span className="rp-save-state" aria-live="polite">{changeCount ? changeCount + ' thay đổi' : 'Chưa có thay đổi'}</span>
      <button type="button" disabled={isSaving || !changeCount} aria-busy={isSaving} onClick={onSave}>{isSaving ? 'Đang lưu…' : 'Lưu'}</button>
    </div>
    {onHome && <RoleNavigation onHome={onHome} onReport={onReport} onSettings={onSettings} />}
  </div>;
}
