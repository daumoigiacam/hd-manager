import { useRef, useState } from 'react';
import { ChevronLeft, Check } from 'lucide-react';
import { contractLabels, profileMoney } from './employeeProfileDetails.js';
import { buildEmployeeLaborContract, initialContractTerms, laborRegions, laborSources, probationCategories } from './employeeLaborContract.js';
import { ProfileInput } from './EmployeeProfileExtras.jsx';

const xml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[char]));
const signatureCaption = 'Ký, ghi rõ họ tên';

async function makeWord(lines) {
  const { zipSync, strToU8 } = await import('fflate');
  const types = '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
  const rels = '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  const body = lines.map(({ value, style, labels }) => {
    if (style === 'signature') {
      const cells = labels.map(label => `<w:tc><w:tcPr><w:tcW w:w="4819" w:type="dxa"/></w:tcPr><w:p><w:pPr><w:spacing w:before="320"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>${xml(label)}</w:t></w:r><w:r><w:br/><w:t>${xml(signatureCaption)}</w:t></w:r></w:p></w:tc>`);
      return `<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="4819"/><w:gridCol w:w="4819"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>${cells.join('')}</w:tr></w:tbl>`;
    }
    const paragraph = `<w:pPr>${style ? '<w:keepNext/>' : ''}<w:spacing w:after="95"/>${style === 'center' ? '<w:jc w:val="center"/>' : ''}</w:pPr>`;
    const run = `<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>${style ? '<w:b/>' : ''}<w:sz w:val="24"/><w:lang w:val="vi-VN"/></w:rPr>`;
    return `<w:p>${paragraph}<w:r>${run}<w:t xml:space="preserve">${xml(value)}</w:t></w:r></w:p>`;
  }).join('');
  const section = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr>';
  const doc = `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}${section}</w:body></w:document>`;
  return new Blob([zipSync({ '[Content_Types].xml': strToU8(types), '_rels/.rels': strToU8(rels), 'word/document.xml': strToU8(doc) })],
    { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

async function loadPdfFont(style) {
  const name = `BeVietnamPro-${style}.ttf`;
  const response = await fetch(`${import.meta.env.BASE_URL}fonts/be-vietnam-pro/${name}`);
  if (!response.ok) throw new Error('Cannot load the Vietnamese PDF font.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return [name, btoa(binary)];
}

async function makePdf(lines) {
  const [{ jsPDF }, regular, bold] = await Promise.all([import('jspdf'), loadPdfFont('Regular'), loadPdfFont('Bold')]);
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
  for (const [[name, contents], style] of [[regular, 'normal'], [bold, 'bold']]) {
    pdf.addFileToVFS(name, contents);
    pdf.addFont(name, 'BeVietnamPro', style);
  }
  const margin = 18;
  const width = 210;
  const lineHeight = 5.9;
  let y = margin;
  pdf.setTextColor(23, 32, 28);
  const newPage = () => { pdf.addPage(); y = margin; };
  for (const { value, style, labels } of lines) {
    const centered = style === 'center';
    if (style === 'signature') {
      if (y + 32 > 297 - margin) newPage();
      pdf.setFont('BeVietnamPro', 'bold');
      labels.forEach((label, index) => pdf.text(label, width * (index === 0 ? .27 : .73), y + 7, { align: 'center' }));
      pdf.setFont('BeVietnamPro', 'normal');
      labels.forEach((label, index) => pdf.text(signatureCaption, width * (index === 0 ? .27 : .73), y + 13, { align: 'center' }));
      continue;
    }
    pdf.setFont('BeVietnamPro', style ? 'bold' : 'normal');
    pdf.setFontSize(style ? 12 : 11);
    const wrapped = pdf.splitTextToSize(value.normalize('NFC'), width - 2 * margin);
    if (style && y + (wrapped.length + 2) * lineHeight > 297 - margin) newPage();
    for (const line of wrapped) {
      if (y > 297 - margin) newPage();
      pdf.text(line, centered ? width / 2 : margin, y, { align: centered ? 'center' : 'left' });
      y += lineHeight;
    }
    y += style ? 1 : 2;
  }
  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    pdf.setFont('BeVietnamPro', 'normal');
    pdf.setFontSize(9);
    pdf.text(`${page} / ${pages}`, width / 2, 287, { align: 'center' });
  }
  pdf.setProperties({ title: lines[2].value });
  return pdf.output('blob');
}

export default function EmployeeContractDraft({ draft, details, company, today, isDriver, onBack, shareFile, saveFile }) {
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [contractType, setContractType] = useState(details.contractType);
  const [terms, setTerms] = useState(() => initialContractTerms(draft, details, company));
  const [approved, setApproved] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const { checklist, lines, ready, wageFloor, title } = buildEmployeeLaborContract({
    draft, details: { ...details, contractType }, terms, today, isDriver, approved,
  });
  const complete = checklist.filter(([, ready]) => ready).length;
  const missing = checklist.length - complete;
  const update = (key, value) => {
    setTerms(previous => ({ ...previous, [key]: value }));
    setApproved(false);
  };
  const input = (key, label, props = {}) => <ProfileInput label={label} value={terms[key]} maxLength={250} {...props}
    onChange={event => update(key, event.target.value)} />;
  const notes = (key, label, placeholder) => <ProfileInput label={label}><textarea rows={2} maxLength={450} value={terms[key]}
    placeholder={placeholder} onChange={event => update(key, event.target.value)} /></ProfileInput>;
  const select = (key, label, options) => <ProfileInput label={label}><select value={terms[key]} onChange={event => update(key, event.target.value)}>
    {options.map(([value, option]) => <option value={value} key={value}>{option}</option>)}
  </select></ProfileInput>;
  const exportFile = async (kind) => {
    if (busyRef.current || (kind === 'share' && !ready)) return;
    busyRef.current = true;
    setBusy(true);
    setFeedback('');
    try {
      const blob = kind === 'word' ? await makeWord(lines) : await makePdf(lines);
      const filename = `hop-dong-${ready ? 'cho-ky' : 'du-thao'}.${kind === 'word' ? 'docx' : 'pdf'}`;
      if (kind === 'share') {
        const result = await shareFile({ filename, blob, title: `${title} – ${draft.name}`, direct: true });
        if (result?.status === 'unsupported') setFeedback('Thiết bị chưa lưu được PDF. Kiểm tra quyền lưu tệp và thử lại.');
        if (result?.status === 'downloaded' || result?.status === 'saved') setFeedback('Đã lưu bản PDF để gửi nhân viên ký.');
      } else {
        const result = await saveFile(filename, blob);
        if (result?.status !== 'saved' && result?.status !== 'downloaded') throw new Error('Contract file could not be saved.');
        setFeedback(ready ? 'Đã tạo tệp chờ ký.' : 'Đã tạo tệp dự thảo.');
      }
    } catch (error) {
      if (error?.name !== 'AbortError') setFeedback('Không tạo được tệp. Vui lòng thử lại.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  return <section className="personnel-contract" role="dialog" aria-modal="true" aria-label="Tạo hợp đồng">
    <header className="personnel-header"><button type="button" autoFocus aria-label="Quay lại hồ sơ" className="personnel-icon" onClick={onBack}><ChevronLeft size={20} /></button>
      <div><h3>Tạo hợp đồng</h3><small>{draft.name} · {draft.position}</small></div>
    </header>
    <div className="personnel-body">
      <section className="personnel-card">
        <ProfileInput label="Mẫu hợp đồng"><select value={contractType} onChange={event => {
          setContractType(event.target.value);
          setApproved(false);
        }}>{Object.entries(contractLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></ProfileInput>
        <div className="personnel-between"><div><small>Thông tin đã đủ</small><strong className="block">{complete} / {checklist.length} mục</strong></div><progress aria-label="Thông tin hợp đồng đã đủ" max={checklist.length} value={complete} /></div>
      </section>
      <section className="personnel-card"><h4>Nội dung hợp đồng</h4>
        <ul className="personnel-checklist">{checklist.map(([label, ready]) => <li key={label} data-ready={Boolean(ready)}>{ready ? <Check size={14} /> : <span aria-label="Còn thiếu">!</span>}{label}</li>)}</ul>
        <button className="personnel-outline" type="button" onClick={onBack}>Bổ sung hồ sơ nhân viên</button>
      </section>
      <section className="personnel-card">
        <details className="personnel-contract-inputs" open>
          <summary>Doanh nghiệp và người ký</summary>
          <div className="personnel-grid">
            {input('companyName', 'Tên pháp lý doanh nghiệp', { placeholder: company.name || company.displayName })}
            {input('companyAddress', 'Địa chỉ trụ sở')}
            {input('taxCode', 'Mã số thuế', { maxLength: 20 })}
            {input('signer', 'Họ tên người ký')}
            {input('signerTitle', 'Chức vụ người ký')}
            {input('signerAuthority', 'Căn cứ đại diện', { placeholder: 'Đại diện theo pháp luật hoặc số văn bản ủy quyền' })}
            {input('reference', 'Số hợp đồng', { maxLength: 50 })}
            {input('signaturePlace', 'Nơi ký')}
            {input('signedAt', 'Ngày dự kiến ký', { type: 'date' })}
          </div>
        </details>
      </section>
      <section className="personnel-card">
        <details className="personnel-contract-inputs" open>
          <summary>Công việc, thời hạn và ca làm</summary>
          <div className="personnel-grid">
            {notes('duties', 'Nhiệm vụ và quyền hạn')}
            {input('workplace', 'Địa điểm hoặc phạm vi làm việc')}
            {input('start', 'Ngày hiệu lực', { type: 'date' })}
            {contractType !== 'indefinite' && input('end', 'Ngày kết thúc', { type: 'date', min: terms.start || undefined })}
            {contractType === 'probation' && select('probationCategory', 'Nhóm công việc thử việc', [
              ['', 'Chọn nhóm'], ...Object.entries(probationCategories).map(([key, rule]) => [key, rule.label]),
            ])}
            {select('workPattern', 'Cách bố trí giờ làm', [['day', 'Theo ngày'], ['week', 'Theo tuần']])}
            {input('hoursPerDay', 'Giờ làm bình thường mỗi ngày', { type: 'number', min: 0.5, max: terms.workPattern === 'week' ? 10 : 8, step: 'any' })}
            {input('hoursPerWeek', 'Giờ làm bình thường mỗi tuần', { type: 'number', min: 0.5, max: 48, step: 'any' })}
            {input('schedule', 'Ngày làm và khung giờ ca', { placeholder: [draft.shiftStart, draft.shiftEnd].filter(Boolean).join(' – ') })}
            {input('breaks', 'Thời điểm và thời lượng nghỉ giữa ca')}
            {input('rest', 'Ngày và thời lượng nghỉ hằng tuần')}
            {input('protectiveEquipment', 'Trang bị bảo hộ theo vị trí')}
          </div>
        </details>
      </section>
      <section className="personnel-card">
        <details className="personnel-contract-inputs" open>
          <summary>Lương và thanh toán</summary>
          <div className="personnel-grid">
            {select('wageRegion', 'Vùng lương tối thiểu', [['', 'Chọn theo nơi hoạt động'], ...laborRegions.map(region => [region, `Vùng ${region}`])])}
            {input('baseWage', 'Lương chức danh trước khấu trừ (đ/tháng)', { type: 'number', min: 1, step: 1 })}
            {contractType === 'probation' && input('probationWage', 'Lương thử việc (đ/tháng)', { type: 'number', min: 1, step: 1 })}
            {select('payrollMethod', 'Hình thức trả lương', [['cash', 'Tiền mặt'], ['bank', 'Chuyển khoản theo hồ sơ']])}
            {input('payrollDay', 'Ngày trả lương tháng kế tiếp', { type: 'number', min: 1, max: 31 })}
            {[draft.supportSalary, draft.responsibilitySalary, draft.experienceSalary].some(value => Number(value) > 0)
              && notes('allowanceTerms', 'Kỳ trả và điều kiện hưởng phụ cấp')}
          </div>
          {wageFloor && <small>Mức tối thiểu đang đối chiếu {profileMoney(wageFloor)}/tháng.</small>}
          <small>Địa bàn và mức áp dụng theo <a href={laborSources.wage2026} target="_blank" rel="noreferrer">NĐ 293/2025</a> và <a href={laborSources.wage2027} target="_blank" rel="noreferrer">NĐ 399/2026 từ 01/01/2027</a>.</small>
          {contractType === 'probation' && <small>Mẫu nhóm công việc khác giới hạn 6 ngày theo lịch. Nếu bố trí 6 ngày làm việc trải qua ngày nghỉ, rà soát và hoàn thiện trong Word.</small>}
        </details>
      </section>
      <section className="personnel-card">
        <small>Điền chính xác chức danh, điều kiện lao động, ca và chế độ nghỉ theo thực tế. Đối chiếu phụ lục và thỏa ước đang áp dụng trước khi ký.</small>
        <details className="personnel-contract-inputs" onToggle={event => setShowPreview(event.currentTarget.open)}>
          <summary>Xem trước hợp đồng</summary>
          {showPreview && <article className="personnel-paper">
            {lines.map(({ value, style, labels }, index) => style === 'signature'
              ? <div key={index} className="personnel-grid personnel-paper-heading">{labels.map(label => <p key={label}>{label}<br />{signatureCaption}</p>)}</div>
              : <p key={index} className={style ? 'personnel-paper-heading' : undefined} data-style={style}>{value}</p>)}
          </article>}
        </details>
        <label className="personnel-contract-review"><input type="checkbox" checked={approved} disabled={missing > 0} onChange={event => setApproved(event.target.checked)} />
          <span>Đã đối chiếu điều khoản, thẩm quyền ký và thông tin với hồ sơ thực tế.</span>
        </label>
        <small>Mẫu dành cho người lao động Việt Nam từ 18 tuổi nhận lương tháng. Thông tin nhập ở đây dùng để xuất tệp. <a href={laborSources.code} target="_blank" rel="noreferrer">Bộ luật Lao động</a></small>
        <small>Nút gửi chỉ chia sẻ tệp PDF. Dùng bản in ký tay hoặc thực hiện giao kết điện tử qua hệ thống đáp ứng quy định áp dụng. <a href={laborSources.electronic} target="_blank" rel="noreferrer">Quy định chuyển tiếp về hợp đồng điện tử</a></small>
      </section>
      {feedback && <p role="status" className="personnel-soft">{feedback}</p>}
    </div>
    <footer className="personnel-footer personnel-contract-footer">
      <div className="personnel-grid"><button className="personnel-outline" type="button" disabled={busy} onClick={() => void exportFile('word')}>Tải Word</button><button className="personnel-outline" type="button" disabled={busy} onClick={() => void exportFile('pdf')}>Tải PDF</button></div>
      <button className="personnel-primary" type="button" disabled={busy || !ready} onClick={() => void exportFile('share')}>{missing ? `Gửi nhân viên ký · cần kiểm tra ${missing} mục` : 'Gửi nhân viên ký'}</button>
    </footer>
  </section>;
}
