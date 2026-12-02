import { ChevronDown } from 'lucide-react';
import { HDFilterSheet } from '../../design-system/index.js';

const sortLabels = {
  default: 'nợ nhiều nhất',
  name: 'tên A–Z',
  revenue: 'doanh thu giảm dần',
  revenue_desc: 'doanh thu giảm dần',
  revenue_asc: 'doanh thu tăng dần',
  date: 'ngày hoạt động',
};

export function CustomerDirectoryRows({ records, count, sort, canSeeAddress, canSeeDebt, canSeeStats, formatCurrency, getDisplayName, onOpen }) {
  const orderLabel = sort === 'default' && !canSeeDebt ? sortLabels.name : sortLabels[sort];
  return (
    <>
      <p className="hd-directory-count">{count} khách{orderLabel ? ` · ${orderLabel}` : ''}</p>
      {records.length > 0 && (
        <div className="hd-directory-rows">
          {records.map((customer, index) => (
            <div className="hd-directory-row" key={index} data-customer-card="true" data-customer-id={customer.id}
              data-customer-revenue={canSeeStats ? customer.totalRevenue || 0 : undefined}>
              <h3 className="hd-directory-row__identity">
                <button type="button" className="hd-directory-row__open" onClick={() => onOpen(customer.id)}>
                  {customer.displayName || getDisplayName(customer) || customer.name}
                </button>
              </h3>
              {canSeeAddress && <p className="hd-directory-row__address">{customer.address || 'Chưa có địa chỉ'}</p>}
              {canSeeDebt && (
                <div className={`hd-directory-row__balance ${customer.currentDebt > 0 ? 'is-in-debt' : ''}`}>
                  {customer.currentDebt > 0 ? (
                    <><strong>{formatCurrency(customer.currentDebt)}</strong><span>còn nợ</span></>
                  ) : <strong>Không nợ</strong>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function FilterOptions({ label, choices, active, onChange }) {
  return (
    <fieldset className="hd-directory-filter-group">
      <legend>{label}</legend>
      <div className="hd-directory-filter-options">
        {choices.map(({ value, label: optionLabel }) => (
          <button type="button" key={value} className="hd-customer-filter-chip" aria-pressed={active === value}
            onClick={() => onChange(value)}>{optionLabel}</button>
        ))}
      </div>
    </fieldset>
  );
}

const debtOptions = [
  {value: 'all', label: 'Tất cả'},
  {value: 'debt', label: 'Đang nợ'},
  {value: 'no_debt', label: 'Không nợ'},
];
const defaultDebtSort = { value: 'default', label: 'Nợ nhiều nhất' };
const nameSort = { value: 'name', label: 'Tên A–Z' };

export function CustomerDirectoryFilter({
  count, canSeeDebt, canSeeStats, local, status, sort, date, manager, managerOptions,
  onStatus, onSort, onDate, onManager, onReset, onClose,
}) {
  const additionalSorts = [
    ...(canSeeStats ? [{value: 'revenue_desc', label: 'Doanh thu giảm dần'}, {value: 'revenue_asc', label: 'Doanh thu tăng dần'}] : []),
    {value: 'date', label: 'Lọc theo ngày'},
  ];
  return (
    <HDFilterSheet open title="Lọc và sắp xếp" onClose={onClose} keepSearchFocus
      layerClassName="hd-directory-filter-layer" className="hd-directory-filter-sheet" id="hd-customer-filter-sheet"
      headerAction={<button type="button" className="hd-directory-filter-reset" onClick={onReset}>Đặt lại</button>}
      footer={<button type="button" className="hd-directory-filter-done" onClick={onClose}>Xem {count} khách</button>}>
      <div data-customer-filter-panel="true" className="hd-directory-filter-fields">
        {canSeeDebt && <FilterOptions label="Trạng thái nợ" choices={debtOptions} active={status} onChange={onStatus} />}
        <div className="hd-directory-sort-group">
          <FilterOptions label="Sắp xếp" choices={canSeeDebt ? [defaultDebtSort, nameSort] : [nameSort]}
            active={canSeeDebt || sort !== 'default' ? sort : 'name'} onChange={onSort} />
          {!local && (
            <details className="hd-directory-extra-sort" open={additionalSorts.some(option => option.value === sort) || undefined}>
              <summary aria-label="Tùy chọn sắp xếp khác" title="Tùy chọn sắp xếp khác"><ChevronDown size={15} aria-hidden="true" /></summary>
              <FilterOptions label="Sắp xếp khác" choices={additionalSorts} active={sort} onChange={onSort} />
              {sort === 'date' && <input type="date" aria-label="Ngày hoạt động" value={date} onChange={event => onDate(event.target.value)} />}
            </details>
          )}
        </div>
        <FilterOptions label="Nhân viên kinh doanh" choices={managerOptions} active={manager} onChange={onManager} />
      </div>
    </HDFilterSheet>
  );
}

export function SupplierDirectoryRows({ records, count, sort, canSeeImports, formatCurrency, onOpen }) {
  return (
    <>
      <p className="hd-directory-count">{count} nhà cung cấp · {sort === 'name' ? 'tên A–Z' : 'nhập kho gần nhất'}</p>
      {records.length > 0 && (
        <div className="hd-directory-rows">
          {records.map(supplier => (
            <div className="hd-directory-row hd-directory-row--supplier" key={supplier.id} data-supplier-card="true">
              <h3 className="hd-directory-row__identity">
                {supplier.customerId ? (
                  <button type="button" className="hd-directory-row__open" onClick={() => onOpen(supplier.customerId)}>{supplier.name}</button>
                ) : supplier.name}
              </h3>
              <p className="hd-directory-row__address" title={[supplier.address, supplier.phone].filter(Boolean).join(' · ') || undefined}>
                {[supplier.address, supplier.phone].filter(Boolean).join(' · ') || 'Chưa có địa chỉ'}
              </p>
              {canSeeImports && (
                <div className="hd-directory-row__balance">
                  <strong>{formatCurrency(supplier.totalAmount)} đ</strong>
                  <span>{supplier.importCount} phiếu nhập{supplier.lastImportTime ? ' · ' + new Date(supplier.lastImportTime).toLocaleDateString('vi-VN') : ''}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

const supplierSortOptions = [{ value: 'recent', label: 'Nhập kho gần nhất' }, nameSort];

export function SupplierDirectoryFilter({count, sort, onSort, onClose}) {
  return (
    <HDFilterSheet open title="Sắp xếp nhà cung cấp" onClose={onClose} keepSearchFocus
      layerClassName="hd-directory-filter-layer" className="hd-directory-filter-sheet" id="hd-customer-filter-sheet"
      headerAction={<button type="button" className="hd-directory-filter-reset" onClick={() => onSort('recent')}>Đặt lại</button>}
      footer={<button type="button" className="hd-directory-filter-done" onClick={onClose}>Xem {count} nhà cung cấp</button>}>
      <FilterOptions label="Sắp xếp" choices={supplierSortOptions} active={sort} onChange={onSort} />
    </HDFilterSheet>
  );
}
