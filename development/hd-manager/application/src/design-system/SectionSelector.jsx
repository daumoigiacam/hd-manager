import React from 'react';

export default function SectionSelector({label, items, value, onChange}) {
  return <div className="hd-template-selector" role="group" aria-label={label}>
    {items.map(([key, text]) => <button type="button" key={key}
      aria-pressed={value === key} onClick={() => onChange(key)}>{text}</button>)}
  </div>;
}
