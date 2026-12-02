export const isUsableOrderRequestShareBlob = (blob) => (
  Boolean(blob)
  && typeof blob.arrayBuffer === 'function'
  && Number(blob.size || 0) > 0
);

export const hasCompleteOrderRequestShareBlobSet = (blobs, expectedCount) => (
  Array.isArray(blobs)
  && Number.isInteger(expectedCount)
  && expectedCount > 0
  && blobs.length === expectedCount
  && blobs.every(isUsableOrderRequestShareBlob)
);

export const buildOrderRequestShareFiles = (blobs, baseFilename, FileConstructor = globalThis.File) => {
  if (!hasCompleteOrderRequestShareBlobSet(blobs, blobs?.length || 0)) return [];
  if (typeof FileConstructor !== 'function') return [];
  return blobs.map((blob, index) => new FileConstructor(
    [blob],
    `${baseFilename}-trang-${index + 1}.png`,
    { type: blob.type || 'image/png', lastModified: Date.now() }
  ));
};

export const prepareOrderRequestNativeFiles = async (blobs, baseFilename, writeFile) => {
  if (!hasCompleteOrderRequestShareBlobSet(blobs, blobs?.length || 0)) {
    throw new Error('Bộ ảnh đơn đặt hàng chưa đầy đủ. Hãy thử tạo lại ảnh.');
  }
  const uris = [];
  // Serialize base64 conversion to avoid retaining every page's encoded copy.
  const batch = globalThis.crypto.randomUUID();
  for (let index = 0; index < blobs.length; index += 1) {
    const file = await writeFile(`${batch}-${index + 1}-${baseFilename.slice(0, 65)}.png`, blobs[index]);
    if (!file?.uri || uris.includes(file.uri)) {
      throw new Error(`Không chuẩn bị được ảnh ${index + 1}/${blobs.length}. Chưa gửi bộ ảnh.`);
    }
    uris.push(file.uri);
  }
  return uris;
};

export async function isCompleteOrderRequestPng(blob, width, height) {
  if (!blob || blob.type !== 'image/png' || blob.size < 45) return false;
  const header = new DataView(await blob.slice(0, 24).arrayBuffer());
  const end = new DataView(await blob.slice(-12).arrayBuffer());
  return header.getUint32(0) === 0x89504e47 && header.getUint32(4) === 0x0d0a1a0a
    && header.getUint32(8) === 13 && header.getUint32(12) === 0x49484452
    && header.getUint32(16) === width && header.getUint32(20) === height
    && end.getUint32(0) === 0 && end.getUint32(4) === 0x49454e44 && end.getUint32(8) === 0xae426082;
}
