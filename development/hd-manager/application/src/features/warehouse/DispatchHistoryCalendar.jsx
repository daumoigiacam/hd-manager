import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import './dispatch-overview.css';

const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

/**
 * @param {{month: string, year: string, years: readonly string[], selectedDate?: string,
 * cells: readonly {dateKey: string, dayNumber: number, isCurrentMonth: boolean, isWorkingDate: boolean, group: {totalLines: number} | null}[],
 * onMonthChange: (month: string) => void, onSelect: (date: string) => void}} props
 */
export default function DispatchHistoryCalendar({month, year, years, cells, selectedDate, onMonthChange, onSelect}) {
  const moveMonth = offset => {
    const target = new Date(Number(year), Number(month) - 1 + offset, 1);
    onMonthChange(`${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`);
  };

  return <section className="hd-dispatch-calendar" aria-label="Lịch sử xuất kho">
    <header className="hd-dispatch-calendar-header">
      <button type="button" onClick={() => moveMonth(-1)} aria-label="Tháng trước"><ChevronLeft size={20} /></button>
      <details className="hd-dispatch-calendar-jump">
        <summary aria-label={`Tháng ${Number(month)}, ${year}. Chọn tháng và năm`}>Tháng {Number(month)}, {year}</summary>
        <div className="hd-dispatch-calendar-controls">
          <select aria-label="Tháng lịch sử" value={month} onChange={event => onMonthChange(`${year}-${event.target.value}`)}>
            {Array.from({length: 12}, (_, index) => String(index + 1).padStart(2, '0')).map(value => (
              <option key={value} value={value}>Tháng {Number(value)}</option>
            ))}
          </select>
          <select aria-label="Năm lịch sử" value={year} onChange={event => onMonthChange(`${event.target.value}-${month}`)}>
            {years.map(value => <option key={value} value={value}>Năm {value}</option>)}
          </select>
        </div>
      </details>
      <button type="button" onClick={() => moveMonth(1)} aria-label="Tháng sau"><ChevronRight size={20} /></button>
    </header>
    <div className="hd-dispatch-calendar-grid">
      {weekdays.map(day => <span key={day}>{day}</span>)}
      {cells.map(cell => <button key={cell.dateKey} type="button" disabled={!cell.group}
        aria-current={cell.isWorkingDate ? 'date' : undefined}
        aria-pressed={cell.group ? selectedDate === cell.dateKey : undefined}
        data-outside={cell.isCurrentMonth ? undefined : true}
        aria-label={`${cell.dateKey}${cell.group ? `: ${cell.group.totalLines} đơn xuất kho` : ''}`}
        onClick={() => onSelect(cell.dateKey)}>
        <span>{cell.dayNumber}</span>
        {cell.group && <strong>{cell.group.totalLines}<small>phiếu</small></strong>}
      </button>)}
    </div>
  </section>;
}
