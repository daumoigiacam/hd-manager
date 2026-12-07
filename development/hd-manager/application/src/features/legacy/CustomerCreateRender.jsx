import { useId, useMemo, useRef, useState } from 'react';
import './customer-create-reference.css';

const preferredCategories = ['Gà', 'Vịt', 'Lòng'];
const categoryOf = product => String(product.category || '').trim();

export default function CustomerCreateRender({ context }) {
  const {
    AlertCircle, CUSTOMER_HONORIFIC_OPTIONS, Check, ChevronDown, ChevronLeft, ChevronRight, Loader2, MapPin, Phone, Search, X,
    activeProductsForPricing, assignedEmployeeName, canAddCustomerLocationFields, canManageCustomerDebtLimit, canPickCustomerContact,
    canSeeCustomerDebt, closeAddCustomerModal, customerContactStatus, customerGroupOptions, customerRegionOptions,
    formatCustomerLocationForDisplay, formatCustomerNameDraft, formatInputCurrency, getCustomerContactPickerUnavailableMessage,
    getDuplicateCustomerDisplayName, handleAddCustomerSubmit, handleApplyNewCustomerLocationInput, handleCaptureNewCustomerLocation,
    handlePickCustomerContact, inferCustomerHonorificFromName, isCapturingNewCustomerLocation, isPickingCustomerContact, isSales,
    isSavingNewCustomer, localCustomerSource, newCus, newCustomerPhoneDuplicate, newCustomerProductIds, newCustomerProductOptions,
    newCustomerProductSearch, newCustomerProductSuggestionLimit, parseInputCurrency, salesEmployees,
    selectedNewCustomerProductIdSet, setNewCus, setNewCustomerProductSearch, toTitleCase, toggleNewCustomerProduct
  } = context;
  const formId = useId();
  const regionListId = useId();
  const groupListId = useId();
  const productSearchRef = useRef(null);
  const [mapsOpen, setMapsOpen] = useState(false);
  const [productSearchOpen, setProductSearchOpen] = useState(false);
  const [productCategory, setProductCategory] = useState('');
  const [shownProducts, setShownProducts] = useState(newCustomerProductSuggestionLimit);
  const isPayable = newCus.openingBalanceType === 'payable';
  const debtAmountField = isPayable ? 'openingPayableAmount' : 'openingDebtAmount';
  const debtNoteField = isPayable ? 'openingPayableNote' : 'openingDebtNote';
  const saveDisabled = isSavingNewCustomer || Boolean(newCustomerPhoneDuplicate);
  const categories = useMemo(() => {
    const values = [...new Set(activeProductsForPricing.map(categoryOf).filter(Boolean))];
    return [...preferredCategories.filter(category => values.includes(category)),
      ...values.filter(category => !preferredCategories.includes(category)).sort((a, b) => a.localeCompare(b, 'vi'))];
  }, [activeProductsForPricing]);
  const visibleProducts = useMemo(() => {
    if (productCategory) return newCustomerProductOptions.filter(product => categoryOf(product) === productCategory);
    const order = new Map(categories.map((category, index) => [category, index]));
    return [...newCustomerProductOptions].sort((a, b) => (order.get(categoryOf(a)) ?? categories.length)
      - (order.get(categoryOf(b)) ?? categories.length));
  }, [categories, newCustomerProductOptions, productCategory]);

  const updateCustomer = patch => setNewCus(previous => ({ ...previous, ...patch }));
  const setField = (field, value) => updateCustomer({ [field]: value });
  const readMoney = event => parseInputCurrency(event.target.value);
  const changeSearch = value => {
    setNewCustomerProductSearch(value);
    setShownProducts(newCustomerProductSuggestionLimit);
  };

  return (
    <div className="hd-customer-create-view hd-child-view" aria-label="Tạo khách hàng">
      <div className="hd-customer-create-page hd-child-view__surface">
        <header className="hd-customer-create-banner">
          <button type="button" onClick={closeAddCustomerModal} disabled={isSavingNewCustomer} aria-label="Quay lại danh sách khách hàng">
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <div>
            <h3>Khách hàng mới</h3>
            <p>Khách hàng · thêm vào danh sách</p>
          </div>
          <button type="submit" form={formId} disabled={saveDisabled} aria-label="Lưu khách hàng ở đầu trang">
            {isSavingNewCustomer ? <Loader2 size={20} className="animate-spin" aria-hidden="true" /> : <Check size={21} aria-hidden="true" />}
          </button>
        </header>
        <form id={formId} onSubmit={handleAddCustomerSubmit} aria-busy={isSavingNewCustomer} className="hd-child-view__form">
          <div className="hd-customer-create-view__form hd-customer-create-body hd-child-view__body">
            <section aria-labelledby={formId + '-information'}>
              <h4 id={formId + '-information'} className="hd-customer-create-caption">Thông tin khách</h4>
              <div className="hd-customer-create-card">
                <div className="hd-customer-create-row hd-customer-create-identity">
                  <span className="hd-customer-create-honorific">
                    <select aria-label="Xưng hô khách hàng" value={newCus.customerHonorific || ''}
                      onChange={event => setField('customerHonorific', event.target.value)}>
                      {CUSTOMER_HONORIFIC_OPTIONS.map(option => <option key={option.value || 'empty'} value={option.value}>
                        {option.value ? option.label : 'Xưng hô'}
                      </option>)}
                    </select>
                    <ChevronDown size={14} aria-hidden="true" />
                  </span>
                  <input aria-label="Tên khách hoặc công ty" required value={newCus.name}
                    onChange={event => {
                      const name = event.target.value;
                      setNewCus(previous => ({
                        ...previous, name: formatCustomerNameDraft(name),
                        customerHonorific: previous.customerHonorific || inferCustomerHonorificFromName(name)
                      }));
                    }} placeholder="Tên khách / Công ty" />
                </div>
                <div className="hd-customer-create-row">
                  <label htmlFor={formId + '-phone'}>Điện thoại</label>
                  <span className="hd-customer-create-inline">
                    <input id={formId + '-phone'} aria-label="Số điện thoại khách hàng" required type="tel" value={newCus.phone}
                      onChange={event => setField('phone', event.target.value)} placeholder="09xx xxx xxx" />
                    <button type="button" className="hd-customer-create-accent" onClick={handlePickCustomerContact}
                      disabled={isPickingCustomerContact}
                      title={canPickCustomerContact ? undefined : getCustomerContactPickerUnavailableMessage()}
                      aria-label="Lấy từ danh bạ điện thoại">
                      <Phone size={14} aria-hidden="true" /><span>{isPickingCustomerContact ? 'Đang mở' : 'Danh bạ'}</span>
                    </button>
                  </span>
                </div>
                {newCustomerPhoneDuplicate && (
                  <p className="hd-customer-create-message hd-customer-create-message--duplicate" role="alert">
                    <AlertCircle size={15} aria-hidden="true" />
                    Số điện thoại này đã có ở {getDuplicateCustomerDisplayName(newCustomerPhoneDuplicate)}.
                  </p>
                )}
                <div className="hd-customer-create-row">
                  <label htmlFor={formId + '-address'}>Địa chỉ</label>
                  <span className="hd-customer-create-inline">
                    <input id={formId + '-address'} aria-label="Địa chỉ giao hàng" value={newCus.address}
                      onChange={event => setField('address', toTitleCase(event.target.value))} placeholder="Địa chỉ giao hàng" />
                    {canAddCustomerLocationFields && <button type="button" className="hd-customer-create-accent hd-customer-create-icon"
                      aria-label="Vị trí giao hàng" aria-expanded={mapsOpen} onClick={() => setMapsOpen(value => !value)}>
                      <MapPin size={16} aria-hidden="true" />
                    </button>}
                  </span>
                </div>
                {canAddCustomerLocationFields && mapsOpen && <div className="hd-customer-create-map" aria-label="Vị trí giao hàng">
                  <div className="hd-customer-create-inline">
                    <input aria-label="Vị trí Maps" value={newCus.locationInput || ''}
                      onChange={event => setField('locationInput', event.target.value)} placeholder="Link Maps hoặc tọa độ" />
                    <button type="button" className="hd-customer-create-accent hd-customer-create-icon" onClick={handleApplyNewCustomerLocationInput}
                      aria-label="Lưu vị trí Maps"><Check size={16} aria-hidden="true" /></button>
                    <button type="button" className="hd-customer-create-accent hd-customer-create-icon" onClick={handleCaptureNewCustomerLocation}
                      disabled={isCapturingNewCustomerLocation} aria-label="Lấy GPS hiện tại">
                      {isCapturingNewCustomerLocation ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <MapPin size={16} aria-hidden="true" />}
                    </button>
                  </div>
                  {newCus.location && <small>{formatCustomerLocationForDisplay(newCus.location)}</small>}
                </div>}
                {!localCustomerSource?.queryManaged && <label className="hd-customer-create-row">
                  <span>Khu vực</span>
                  <span className="hd-customer-create-inline">
                    <input aria-label="Khu vực" list={customerRegionOptions.length ? regionListId : undefined}
                      value={newCus.region || ''} onChange={event => setField('region', event.target.value)}
                      placeholder="Đồng Xoài, TPHCM..." />
                    <ChevronRight size={16} aria-hidden="true" />
                    <datalist id={regionListId}>{customerRegionOptions.map(option => <option value={option} key={option} />)}</datalist>
                  </span>
                </label>}
                <label className="hd-customer-create-row">
                  <span>Nhóm KH</span>
                  <span className="hd-customer-create-inline">
                    <input aria-label="Nhóm khách hàng" list={customerGroupOptions.length ? groupListId : undefined}
                      value={newCus.customerGroup} onChange={event => setField('customerGroup', toTitleCase(event.target.value))}
                      placeholder="Chọn nhóm" />
                    <ChevronRight size={16} aria-hidden="true" />
                    <datalist id={groupListId}>{customerGroupOptions.map(option => <option value={option} key={option} />)}</datalist>
                  </span>
                </label>
                <label className="hd-customer-create-row">
                  <span>NV phụ trách</span>
                  {isSales ? <strong>{assignedEmployeeName || 'Nhân viên hiện tại'}</strong> : <span className="hd-customer-create-inline">
                    <select aria-label="Nhân viên phụ trách" required value={newCus.empId}
                      onChange={event => setField('empId', event.target.value)}>
                      <option value="" disabled>Chọn nhân viên</option>
                      {salesEmployees.map(person => <option key={person.id} value={person.id}>{person.name || person.displayName || person.id}</option>)}
                    </select>
                    <ChevronRight size={16} aria-hidden="true" />
                  </span>}
                </label>
              </div>
            </section>
            {customerContactStatus && <p className="hd-customer-create-message" role="status">{customerContactStatus}</p>}

            {(canSeeCustomerDebt || canManageCustomerDebtLimit) && <section aria-labelledby={formId + '-debt'}>
              <h4 id={formId + '-debt'} className="hd-customer-create-caption">Công nợ</h4>
              <div className="hd-customer-create-card">
                {canSeeCustomerDebt && <>
                  <div className="hd-customer-create-balance-tabs">
                    <div role="group" aria-label="Loại nợ cũ">
                      <button type="button" aria-pressed={!isPayable} onClick={() => setField('openingBalanceType', 'receivable')}>Khách nợ mình</button>
                      <button type="button" aria-pressed={isPayable} onClick={() => setField('openingBalanceType', 'payable')}>Mình nợ khách</button>
                    </div>
                  </div>
                  <label className="hd-customer-create-row">
                    <span>Nợ cũ</span>
                    <span className="hd-customer-create-inline hd-customer-create-money">
                      <input aria-label={isPayable ? 'Số tiền công ty nợ khách' : 'Số tiền khách nợ công ty'}
                        inputMode="numeric" value={formatInputCurrency(newCus[debtAmountField])}
                        onChange={event => setField(debtAmountField, readMoney(event))} placeholder="0" />
                      <span aria-hidden="true">đ</span>
                    </span>
                  </label>
                  <label className="hd-customer-create-row">
                    <span>Ghi chú</span>
                    <input aria-label={isPayable ? 'Ghi chú công ty nợ khách' : 'Ghi chú khách nợ công ty'}
                      value={newCus[debtNoteField] || ''} onChange={event => setField(debtNoteField, event.target.value)}
                      placeholder="Nếu cần" />
                  </label>
                </>}
                {canManageCustomerDebtLimit && <label className="hd-customer-create-row">
                  <span>Hạn mức nợ</span>
                  <span className="hd-customer-create-inline">
                    <select aria-label="Hạn mức nợ" value={newCus.debtLimitMode || 'no_debt'}
                      onChange={event => {
                        const debtLimitMode = event.target.value;
                        setNewCus(previous => ({ ...previous, debtLimitMode, debtLimitAmount: debtLimitMode === 'limited' ? previous.debtLimitAmount : '' }));
                      }}>
                      <option value="no_debt">Không cho nợ</option>
                      <option value="unlimited">Không giới hạn</option>
                      <option value="limited">Cho nợ tối đa</option>
                    </select>
                    {(newCus.debtLimitMode || 'no_debt') === 'no_debt' && <span className="hd-customer-create-debt-badge">Thu đủ</span>}
                    <ChevronRight size={16} aria-hidden="true" />
                  </span>
                </label>}
                {canManageCustomerDebtLimit && newCus.debtLimitMode === 'limited' && <label className="hd-customer-create-row">
                  <span>Số tiền tối đa</span>
                  <span className="hd-customer-create-inline hd-customer-create-money">
                    <input aria-label="Số tiền cho nợ tối đa" inputMode="numeric"
                      value={formatInputCurrency(newCus.debtLimitAmount)} onChange={event => setField('debtLimitAmount', readMoney(event))}
                      placeholder="0" /><span aria-hidden="true">đ</span>
                  </span>
                </label>}
              </div>
            </section>}

            <section aria-labelledby={formId + '-products'}>
              <div className="hd-customer-create-products-header">
                <h4 id={formId + '-products'} className="hd-customer-create-caption">
                  Sản phẩm khách lấy{newCustomerProductIds.length > 0 && <> · <strong>{newCustomerProductIds.length} đã chọn</strong></>}
                </h4>
                <button type="button" className="hd-customer-create-product-search-button"
                  aria-label="Tìm sản phẩm" aria-expanded={productSearchOpen}
                  onClick={() => {
                    if (productSearchOpen) changeSearch('');
                    else requestAnimationFrame(() => productSearchRef.current?.focus());
                    setProductSearchOpen(value => !value);
                  }}>
                  {productSearchOpen ? <X size={18} aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}
                </button>
              </div>
              {productSearchOpen && <input ref={productSearchRef} className="hd-customer-create-product-search"
                type="search" data-hd-search-input="true" aria-label="Tìm SP khách lấy" placeholder="Tìm sản phẩm"
                value={newCustomerProductSearch} onChange={event => changeSearch(event.target.value)} />}
              {categories.length > 0 && <div className="hd-customer-create-categories" role="group" aria-label="Nhóm sản phẩm">
                {['', ...categories].map(category => <button type="button" key={category} aria-pressed={category === productCategory}
                  onClick={() => { setProductCategory(category); setShownProducts(newCustomerProductSuggestionLimit); }}>
                  {category || 'Tất cả'}
                </button>)}
              </div>}
              <div className="hd-customer-create-card hd-customer-create-products">
                {visibleProducts.slice(0, shownProducts).map(product => {
                  const isSelected = selectedNewCustomerProductIdSet.has(product.id);
                  return <button key={product.id} type="button" aria-pressed={isSelected} onClick={() => toggleNewCustomerProduct(product.id)}>
                    <span><strong>{product.name}</strong><small>{categoryOf(product) || product.unit || 'Sản phẩm'}</small></span>
                    <span className="hd-customer-create-product-check">{isSelected && <Check size={14} aria-hidden="true" />}</span>
                  </button>;
                })}
                {visibleProducts.length === 0 && <p className="hd-customer-create-empty">
                  {activeProductsForPricing.length > 0 ? 'Không tìm thấy sản phẩm phù hợp.'
                    : localCustomerSource?.queryManaged ? 'Chưa tải danh mục sản phẩm trên thiết bị.' : 'Chưa có sản phẩm trong danh mục.'}
                </p>}
                {visibleProducts.length > shownProducts && <button type="button" className="hd-customer-create-more"
                  onClick={() => setShownProducts(count => count + newCustomerProductSuggestionLimit)}>Xem thêm sản phẩm</button>}
              </div>
            </section>
            <button className="hd-customer-create-save" type="submit" disabled={saveDisabled}>
              {isSavingNewCustomer ? 'Đang lưu…' : 'Lưu khách hàng'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
