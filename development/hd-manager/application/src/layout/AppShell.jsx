import React from 'react';
import { useHDTheme } from '../design-system/ThemeProvider.jsx';

export const AppShell = React.forwardRef(function AppShell({
  children,
  className = '',
  theme: themeOverride,
  onPointerDownCapture,
  onKeyDownCapture,
  ...props
}, ref) {
  const { theme: preferredTheme } = useHDTheme();
  const theme = themeOverride || preferredTheme;

  return (
    <div
      ref={ref}
      data-hd-shell="enterprise"
      data-hd-frame="standard"
      data-hd-theme={theme}
      className={`hd-enterprise-app-shell hd-theme-${theme} ${className}`.trim()}
      onPointerDownCapture={event => {
        if (event.currentTarget.dataset.hdInputFocusMode !== 'pointer') {
          event.currentTarget.dataset.hdInputFocusMode = 'pointer';
        }
        onPointerDownCapture?.(event);
      }}
      onKeyDownCapture={event => {
        if (event.key === 'Tab' && event.currentTarget.dataset.hdInputFocusMode !== 'keyboard') {
          event.currentTarget.dataset.hdInputFocusMode = 'keyboard';
        }
        onKeyDownCapture?.(event);
      }}
      {...props}
    >
      {children}
    </div>
  );
});

export function HDHeader({ children, className = '', ...props }) {
  return <header data-hd-region="header" className={`hd-enterprise-header ${className}`.trim()} {...props}>{children}</header>;
}
export function HDNavigation({ children, className = '', ...props }) {
  return <nav data-hd-region="navigation" className={`hd-enterprise-navigation ${className}`.trim()} {...props}>{children}</nav>;
}

export function HDBottomNavigation({ children, className = '', ...props }) {
  return <div data-hd-navigation="bottom" className={`hd-enterprise-bottom-navigation ${className}`.trim()} {...props}>{children}</div>;
}

export function HDNavigationRail({ children, className = '', ...props }) {
  return <div data-hd-navigation="rail" className={`hd-navigation-rail ${className}`.trim()} {...props}>{children}</div>;
}

export function HDSidebar({ children, className = '', ...props }) {
  return <div data-hd-navigation="sidebar" className={`hd-enterprise-sidebar ${className}`.trim()} {...props}>{children}</div>;
}
