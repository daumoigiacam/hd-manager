/** @typedef {{status: string, count?: number, savedCount?: number, expectedCount?: number}} ShareResult */
/** @typedef {{name: string, blob: Blob}} ShareEntry */
/**
 * @template T
 * @typedef {{splitDispatchSharePages: (rows: readonly T[]) => T[][],
 * renderDispatchSheetCanvas: (rows: T[], date: string) => Promise<HTMLCanvasElement>,
 * canvasToBlob: (canvas: HTMLCanvasElement, mime: string) => Promise<Blob>}} DispatchSheetRenderer
 */

const getDispatchSheetFilename = date => `phieu-xuat-kho-${date}`;

/**
 * @template T
 * @param {readonly T[]} sourceRows
 * @param {string} targetDate
 * @param {DispatchSheetRenderer<T>} renderer
 * @param {AbortSignal} [signal]
 */
export async function prepareDispatchSheetEntries(sourceRows, targetDate, {
  splitDispatchSharePages, renderDispatchSheetCanvas, canvasToBlob,
}, signal) {
  const pages = splitDispatchSharePages(sourceRows);
  const filename = getDispatchSheetFilename(targetDate);
  const entries = [];
  for (const [index, rows] of pages.entries()) {
    if (signal?.aborted) return [];
    const canvas = await renderDispatchSheetCanvas(rows, targetDate);
    try {
      const blob = await canvasToBlob(canvas, 'image/png');
      entries.push({ name: `${filename}-trang-${index + 1}.png`, blob });
    } finally {
      canvas.width = canvas.height = 0;
    }
    if (index < pages.length - 1) await new Promise(resolve => globalThis.setTimeout(resolve, 0));
  }
  return entries;
}

/**
 * @template T
 * @param {readonly T[]} sourceRows
 * @param {string} targetDate
 * @param {DispatchSheetRenderer<T> & {lock: {current: boolean}, canShare: boolean, direct?: boolean,
 * preparedEntries?: ShareEntry[], setDispatchActionError: (error: string) => void, setIsDispatchExporting: (busy: boolean) => void,
 * shareBlobFile: (args: {entries: ShareEntry[], title: string, dialogTitle: string, direct: boolean, orderImages: boolean, archiveFilename: string}) => Promise<ShareResult>,
 * isShareCancelled: (error: unknown) => boolean, getFriendlyFirebaseErrorMessage: (error: unknown, fallback: string) => string}} ports
 */
export async function shareDispatchSheet(sourceRows, targetDate, ports) {
  const { lock, canShare, direct = false, preparedEntries, setDispatchActionError, setIsDispatchExporting,
    shareBlobFile, isShareCancelled, getFriendlyFirebaseErrorMessage } = ports;
  if (lock.current) return;
  setDispatchActionError('');
  if (!canShare) {
    setDispatchActionError('Bạn chưa được cấp quyền chia sẻ phiếu xuất kho.');
    return;
  }
  if (!sourceRows.length) {
    setDispatchActionError('Chưa có phiếu xuất kho để chia sẻ.');
    return;
  }
  lock.current = true;
  setIsDispatchExporting(true);
  try {
    // The prepared list reaches Web Share in the original click, including on Safari.
    const entries = preparedEntries ?? await prepareDispatchSheetEntries(sourceRows, targetDate, ports);
    const result = await shareBlobFile({
      entries, direct, orderImages: direct,
      title: 'Xuất kho', dialogTitle: 'Chia sẻ xuất kho',
      archiveFilename: `${getDispatchSheetFilename(targetDate)}.zip`,
    });
    if (result?.status === 'partial') {
      setDispatchActionError(`Đã chuyển ${result.count}/${result.expectedCount} ảnh, đã yêu cầu tải ${result.savedCount || 0}/${result.expectedCount} ảnh. Bấm Chia sẻ để mở lại đủ bộ ảnh.`);
    } else if (!['shared', 'saved', 'downloaded', 'cancelled'].includes(result?.status || '')) {
      setDispatchActionError('Chưa thể chia sẻ hoặc lưu bộ ảnh. Vui lòng thử lại.');
    }
  } catch (error) {
    if (!isShareCancelled(error)) {
      setDispatchActionError(getFriendlyFirebaseErrorMessage(error, 'Không thể chia sẻ phiếu xuất kho.'));
    }
  } finally {
    lock.current = false;
    setIsDispatchExporting(false);
  }
}
