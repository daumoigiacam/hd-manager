import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import './dispatch-overview.css';

/** @typedef {{key: string, customerName: string, productLabels: readonly string[], requestDateLabels: readonly string[], totalMissingLines: number}} ShortageGroup */
/**
 * @template {ShortageGroup} T
 * @param {{groups: readonly T[], expanded: boolean, onToggle: () => void,
 * onSelect: (group: T) => void, requiredLines: number, dateLabel: string, employeeName?: string}} props
 */
export default function DispatchShortageList({groups, expanded, onToggle, onSelect, requiredLines, dateLabel, employeeName}) {
  const previewLimit = 4;
  const remaining = groups.length - previewLimit;
  return <section className="hd-dispatch-shortages" aria-label="Danh sách đơn thiếu">
    <div className="hd-dispatch-shortage-heading">
      <h2>Còn thiếu hôm nay · {groups.length} khách</h2>
      <span>{[employeeName, dateLabel].filter(Boolean).join(' · ')}</span>
    </div>
    {groups.length ? <div className="hd-dispatch-shortage-list">
      {(expanded ? groups : groups.slice(0, previewLimit)).map(group => <button type="button" key={group.key}
        title={group.requestDateLabels.join(', ')} className="hd-dispatch-shortage-customer" onClick={() => onSelect(group)}>
        <strong>{group.customerName}</strong>
        <span className="hd-dispatch-shortage-products">
          {group.productLabels.map((label, index) => <span key={label}>
            {label}{index < group.productLabels.length - 1 ? ', ' : ''}
          </span>)}
        </span>
      </button>)}
      {remaining > 0 && <button type="button" className="hd-dispatch-shortage-toggle" onClick={onToggle}
        aria-expanded={expanded} aria-label={expanded ? 'Thu gọn danh sách thiếu' : `Xem thêm ${remaining} khách còn thiếu`}>
        {expanded ? 'Thu gọn' : `Xem thêm ${remaining} khách`}
        {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>}
    </div> : <p>{requiredLines > 0 ? 'Các đơn đặt trong ngày đã có phiếu xuất kho.' : 'Chưa có đơn đặt cần xuất trong ngày.'}</p>}
  </section>;
}
