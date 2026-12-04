import { HDButton, HDDialog } from '../../design-system/index.js';
import { useDispatchDialogFocus } from './useDispatchDialogFocus.js';

export default function DispatchDeleteDialog({ context, canDelete, busy, error, onDelete, onClose }) {
  const dialogRef = useDispatchDialogFocus(onClose);
  return (
    <HDDialog ref={dialogRef} tabIndex={-1} title="Xóa phiếu xuất"
      description={context} onClose={busy ? undefined : onClose}
      footer={<>
        <HDButton variant="secondary" onClick={onClose} disabled={busy}>Hủy</HDButton>
        <HDButton variant="danger" loading={busy} disabled={!canDelete} onClick={onDelete}>{busy ? 'Đang xóa…' : 'Xóa phiếu'}</HDButton>
      </>}>
      {error && <p role="alert" className="mb-3 text-sm font-semibold text-red-700">{error}</p>}
      <p className="text-sm">Phiếu này sẽ được xóa khỏi danh sách và tổng hợp xuất kho.</p>
    </HDDialog>
  );
}
