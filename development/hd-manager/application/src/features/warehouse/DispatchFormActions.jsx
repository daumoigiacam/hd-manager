import React from 'react';
import './dispatch-form-actions.css';

/**
 * @typedef {Object} DispatchFormActionsProps
 * @property {import('react').ReactNode} [children]
 * @property {boolean} canAssignDriver
 * @property {string} driverId
 * @property {ReadonlyArray<{id: string, name?: string}>} drivers
 * @property {(id: string) => void} onDriverChange
 * @property {() => void} onReset
 * @property {boolean} saving
 * @property {boolean} [preparing]
 * @property {string} [suggestion]
 * @property {string} [error]
 */
/** @param {DispatchFormActionsProps} props */
export default function DispatchFormActions({ children, canAssignDriver, driverId, drivers, onDriverChange,
  onReset, saving, preparing = false, suggestion = '', error = '' }) {
  return <>
    <div className="hd-dispatch-entry-card">
      {children}
      {canAssignDriver && (
        <label className="hd-dispatch-driver-field">
          <span className="hd-dispatch-field-caption">Người giao <span>(không bắt buộc)</span></span>
          <select value={driverId} onChange={event => onDriverChange(event.target.value)} aria-label="Chọn nhân sự giao hàng">
            <option value="">Chưa chọn nhân sự</option>
            {drivers.map(driver => <option key={driver.id} value={driver.id}>{driver.name}</option>)}
          </select>
        </label>
      )}
      {suggestion && <p className="hd-dispatch-form-suggestion">Gợi ý theo khách: {suggestion}</p>}
      {error && <div role="alert" className="hd-dispatch-form-error">{error}</div>}
    </div>
    <div className="hd-dispatch-form-actions">
      <button type="button" className="hd-dispatch-form-reset" onClick={onReset} disabled={saving}>Làm mới</button>
      <button type="submit" disabled={saving || preparing} aria-busy={saving || preparing} className="hd-dispatch-form-save">
        {saving ? 'Đang lưu...' : preparing ? 'Đang đối chiếu...' : 'Lưu lại'}
      </button>
    </div>
  </>;
}
