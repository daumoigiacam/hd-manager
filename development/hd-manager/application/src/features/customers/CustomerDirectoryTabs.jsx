export default function CustomerDirectoryTabs({ mode, onChange, compact = false }) {
  return (
    <div className={compact ? 'hd-directory-header-tabs' : 'hd-customer-directory-tabs'} role="tablist" aria-label="Danh bạ đối tác">
      <button type="button" role="tab" aria-selected={mode === 'customers'} onClick={() => onChange('customers')}>Khách hàng</button>
      <button type="button" role="tab" aria-label="Nhà cung cấp" aria-selected={mode === 'suppliers'} onClick={() => onChange('suppliers')}>
        {compact ? 'Nhà CC' : 'Nhà cung cấp'}
      </button>
    </div>
  );
}
