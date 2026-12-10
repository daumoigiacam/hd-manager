import React from 'react';
import { HDScreen } from '../../development/hd-manager/application/src/design-system/HDScreen.jsx';
import { HDButton, HDCard, HDIconButton } from '../../development/hd-manager/application/src/design-system/components.jsx';
import { ChevronLeft } from 'lucide-react';

export default function Screen({ onBack, navigation, onSave, children }) {
  return <HDScreen
    header={<div className="hd-standard-header-row">
      {onBack && <HDIconButton label="Quay lại" onClick={onBack}><ChevronLeft /></HDIconButton>}
      <h1>Màn mới</h1>
    </div>}
    footer={navigation}
    action={onSave && <HDButton onClick={onSave}>Lưu</HDButton>}
  >
    <HDCard>{children}</HDCard>
  </HDScreen>;
}
