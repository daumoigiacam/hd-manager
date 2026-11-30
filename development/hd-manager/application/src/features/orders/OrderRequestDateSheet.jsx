import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import TemplateSheet from '../../design-system/TemplateSheet.jsx';

const formatter = new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dateKey = date => date.toISOString().slice(0, 10);
const civilDate = value => new Date(value + 'T12:00:00Z');

export default function OrderRequestDateSheet({ value, today, onClose, onSelect }) {
  const [selected, setSelected] = useState(value || today);
  const [visibleMonth, setVisibleMonth] = useState(() => civilDate((value || today).slice(0, 7) + '-01'));
  const leadingDays = (visibleMonth.getUTCDay() + 6) % 7;
  const days = Array.from({ length: 42 }, (_, index) => {
    const day = new Date(visibleMonth);
    day.setUTCDate(index - leadingDays + 1);
    return day;
  });

  function changeMonth(step) {
    setVisibleMonth(current => {
      const next = new Date(current);
      next.setUTCMonth(next.getUTCMonth() + step);
      return next;
    });
  }

  function selectToday() {
    setSelected(today);
    setVisibleMonth(civilDate(today.slice(0, 7) + '-01'));
  }

  return <TemplateSheet title={formatter.format(visibleMonth)} onClose={onClose}>
    <div className="hd-request-calendar-controls">
      <button type="button" aria-label="Tháng trước" onClick={() => changeMonth(-1)}><ChevronLeft size={20} /></button>
      <button type="button" aria-label="Tháng sau" onClick={() => changeMonth(1)}><ChevronRight size={20} /></button>
    </div>
    <div className="hd-request-calendar-grid" role="group" aria-label="Ngày trong tháng">
      {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(day => <span key={day}>{day}</span>)}
      {days.map(day => {
        const key = dateKey(day);
        return <button key={key} type="button" aria-label={key.split('-').reverse().join('/')}
          aria-pressed={key === selected} aria-current={key === today ? 'date' : undefined}
          data-outside={day.getUTCMonth() !== visibleMonth.getUTCMonth() || undefined}
          onClick={() => setSelected(key)}>{day.getUTCDate()}</button>;
      })}
    </div>
    <div className="grid grid-cols-2 gap-2">
      <button type="button" className="rounded-xl bg-slate-100 font-bold" onClick={selectToday}>Hôm nay</button>
      <button type="button" className="hd-sheet-done" onClick={() => onSelect(selected)}>Chọn ngày</button>
    </div>
  </TemplateSheet>;
}
