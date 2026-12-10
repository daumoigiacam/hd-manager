import React from 'react';
import { AppShell, HDHeader, HDNavigation } from '../layout/AppShell.jsx';

export function HDScreen({ header, children, footer, action, className = '', ...props }) {
  return <AppShell {...props} data-hd-screen="standard" className={`hd-app hd-standard-screen ${className}`.trim()}>
    <HDHeader className="hd-header">{header}</HDHeader>
    <main className="hd-content">{children}</main>
    {action && <div className="hd-action">{action}</div>}
    {footer && <HDNavigation className="hd-footer">{footer}</HDNavigation>}
  </AppShell>;
}
