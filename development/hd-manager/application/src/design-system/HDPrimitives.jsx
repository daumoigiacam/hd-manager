import React from 'react';

function primitive(name, tag) {
  const Primitive = React.forwardRef(function HDPrimitive({ as: Tag = tag, ...props }, ref) {
    return <Tag {...props} ref={ref} data-hd-ui={name} />;
  });
  Primitive.displayName = 'HD' + name[0].toUpperCase() + name.slice(1);
  return Primitive;
}

// These primitives preserve the DOM and native interaction of migrated screens.
// The richer HD components remain available to forms and newly built screens.
export const HDUI = Object.freeze({
  Header: primitive('header', 'header'),
  Footer: primitive('footer', 'footer'),
  Navigation: primitive('navigation', 'nav'),
  Main: primitive('main', 'main'),
  Button: primitive('button', 'button'),
  Input: primitive('input', 'input'),
  Select: primitive('select', 'select'),
  Textarea: primitive('textarea', 'textarea'),
  Surface: primitive('surface', 'div'),
  Dialog: primitive('dialog', 'div'),
  Status: primitive('status', 'span'),
  Chip: primitive('chip', 'button'),
  Tab: primitive('tab', 'button'),
});
