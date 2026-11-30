import React from 'react';

export default function OrderRequestWeek({value, today, onChange}) {
  // Anchor past dates on the selected week. Today's strip ends on today,
  // as in the mobile design. An ISO day is a civil date, independent of TZ.
  const end = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(end.getTime())) return null;
  const todayTime = Date.parse(`${today}T12:00:00Z`);
  const ageInDays = (todayTime - end.getTime()) / 86400000;
  if (ageInDays >= 0 && ageInDays < 7) end.setTime(todayTime);
  else end.setUTCDate(end.getUTCDate() + (7 - end.getUTCDay()) % 7);
  const days = Array.from({length: 7}, (_, index) => {
    const date = new Date(end);
    date.setUTCDate(date.getUTCDate() + index - 6);
    return date;
  });
  return <div className="hd-request-week" role="group" aria-label="Chọn ngày trong tuần">
    {days.map(date => {
      const key = date.toISOString().slice(0, 10);
      const weekday = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][date.getUTCDay()];
      return <button key={key} type="button" onClick={() => onChange(key)} aria-pressed={key === value}
        aria-label={key.split('-').reverse().join('/')}><span>{weekday}</span><strong>{date.getUTCDate()}</strong></button>;
    })}
  </div>;
}
