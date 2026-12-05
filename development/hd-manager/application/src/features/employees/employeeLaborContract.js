import { contractLabels, profileDate, profileMoney } from './employeeProfileDetails.js';

export const laborRegions = ['I', 'II', 'III', 'IV'];
export const probationCategories = {
  manager: { label: 'Người quản lý doanh nghiệp theo luật', limit: 180 },
  college: { label: 'Công việc yêu cầu trình độ từ cao đẳng', limit: 60 },
  technical: { label: 'Trung cấp, công nhân kỹ thuật hoặc nhân viên nghiệp vụ', limit: 30 },
  other: { label: 'Công việc khác (tối đa 6 ngày làm việc)', limit: 6 },
};

export const laborSources = {
  code: 'https://vanban.chinhphu.vn/?classid=2629&docid=217002&pageid=27160',
  electronic: 'https://vanban.chinhphu.vn/?classid=1&docid=220140&orggroupid=2&pageid=27160',
  wage2026: 'https://vanban.chinhphu.vn/?docid=215832&pageid=27160',
  wage2027: 'https://vanban.chinhphu.vn/?docid=220166&pageid=27160',
};

const dayMs = 86400000;
const minWages2026 = [5310000, 4730000, 4140000, 3700000];
const minWages2027 = [5700000, 5080000, 4450000, 4040000];
const filled = (value) => String(value ?? '').trim();
const show = (value) => filled(value) || '[Cần bổ sung]';
const sentenceValue = (value) => show(value).replace(/\.$/, '');
const isMoney = (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0;

export function monthlyMinimumWage(region, date) {
  const rates = date >= '2027-01-01' ? minWages2027 : minWages2026;
  return rates[laborRegions.indexOf(region)];
}

function addYears(date, years) {
  const result = new Date(date);
  result.setUTCFullYear(result.getUTCFullYear() + years);
  if (result.getUTCDate() !== Number(date.slice(8))) result.setUTCDate(0);
  return result.toISOString().slice(0, 10);
}

export function initialContractTerms(draft, details, company) {
  return {
    companyName: company.legalName || '',
    companyAddress: company.address || '',
    taxCode: company.taxCode || '',
    signer: company.legalRepresentative || company.representativeName || '',
    signerTitle: company.legalRepresentativeTitle || '',
    signerAuthority: '',
    signaturePlace: '',
    reference: '',
    start: draft.startDate || '',
    end: details.contractEndsAt || '',
    signedAt: '',
    duties: '',
    workplace: '',
    wageRegion: '',
    baseWage: draft.basicSalary || '',
    allowanceTerms: '',
    probationCategory: '',
    probationWage: '',
    payrollMethod: draft.salaryBankAccountNumber ? 'bank' : 'cash',
    payrollDay: '',
    workPattern: 'day',
    hoursPerDay: '',
    hoursPerWeek: '',
    schedule: '',
    breaks: '',
    rest: '',
    protectiveEquipment: '',
  };
}

export function buildEmployeeLaborContract({ draft, details, terms, today, isDriver, approved }) {
  const probation = details.contractType === 'probation';
  const fixed = details.contractType === 'fixed';
  const hasStart = Boolean(profileDate(terms.start));
  const hasEnd = Boolean(profileDate(terms.end) && terms.end >= terms.start);
  const endValid = hasStart && (probation ? hasEnd : !fixed || (hasEnd && terms.end < addYears(terms.start, 3)));
  const elapsedDays = hasStart && hasEnd ? (Date.parse(terms.end) - Date.parse(terms.start)) / dayMs + 1 : 0;
  const probationRule = probationCategories[terms.probationCategory];
  // The form has no working-day calendar. Offer a conservative six elapsed days for this category.
  const probationDatesValid = probationRule && elapsedDays > 0 && elapsedDays <= probationRule.limit;
  const wageFloor = monthlyMinimumWage(terms.wageRegion, [terms.start, today].sort().at(-1));
  const lawfulWage = isMoney(terms.baseWage) && Number(terms.baseWage) >= wageFloor;
  const lawfulTrialWage = isMoney(terms.probationWage) && Number(terms.probationWage) * 100 >= Number(terms.baseWage) * 85;
  const signingDate = profileDate(terms.signedAt) ? terms.signedAt : today;
  const identity = filled(draft.name) && profileDate(details.birthDate) && details.birthDate <= addYears(signingDate, -18)
    && details.gender && /^\d{12}$/.test(details.citizenId) && filled(details.address);
  const hoursPerDay = Number(terms.hoursPerDay);
  const hoursPerWeek = Number(terms.hoursPerWeek);
  const lawfulHours = hoursPerDay > 0 && hoursPerDay <= (terms.workPattern === 'week' ? 10 : 8)
    && hoursPerWeek >= hoursPerDay && hoursPerWeek <= 48;
  const allowances = [
    ['Phụ cấp hỗ trợ', draft.supportSalary], ['Phụ cấp trách nhiệm', draft.responsibilitySalary],
  ].filter(([, value]) => isMoney(value));
  const compensation = allowances.map(([name, amount]) => `${name}: ${profileMoney(amount)}`);
  if (isMoney(draft.experienceSalary)) {
    const period = { months: 'tháng', quarters: 'quý', years: 'năm' }[draft.experienceSalaryPeriod] || 'tháng';
    compensation.push(`Khoản kinh nghiệm: ${profileMoney(draft.experienceSalary)} cộng cho mỗi ${period} thâm niên đã hoàn thành`);
  }
  const hasBankAccount = filled(draft.salaryBankName || draft.salaryBankId) && filled(draft.salaryBankAccountNumber) && filled(draft.salaryBankAccountName);
  const checklist = [
    ['Thông tin định danh người lao động từ 18 tuổi', identity],
    ['Tên pháp lý, địa chỉ doanh nghiệp và người có thẩm quyền ký', [terms.companyName, terms.companyAddress, terms.signer, terms.signerTitle, terms.signerAuthority].every(filled)],
    ['Số hợp đồng, ngày và nơi ký', filled(terms.reference) && filled(terms.signaturePlace) && profileDate(terms.signedAt) && hasStart && terms.signedAt <= terms.start],
    ['Chức danh, nhiệm vụ và địa điểm làm việc', [draft.position, terms.duties, terms.workplace].every(filled)],
    [fixed ? 'Thời hạn hợp đồng tối đa 36 tháng' : 'Ngày bắt đầu và thời hạn', endValid],
    ['Vùng và lương chức danh theo tháng đạt mức tối thiểu', lawfulWage],
    ['Kỳ trả lương và thông tin thanh toán', /^(?:[1-9]|[12][0-9]|3[01])$/.test(terms.payrollDay) && (terms.payrollMethod === 'cash' || hasBankAccount)],
    ['Giờ làm, ca, thời gian nghỉ và ngày nghỉ tuần', lawfulHours && [terms.schedule, terms.breaks, terms.rest].every(filled)],
    ['Trang bị bảo hộ theo vị trí', filled(terms.protectiveEquipment)],
  ];
  if (compensation.length) checklist.push(['Kỳ trả và điều kiện hưởng các khoản trong hồ sơ', filled(terms.allowanceTerms)]);
  if (probation) {
    checklist.push(['Nhóm công việc và thời hạn thử việc hợp lệ', probationDatesValid]);
    checklist.push(['Lương thử việc đạt ít nhất 85% lương chức danh', lawfulTrialWage]);
  }
  const ready = Boolean(approved && checklist.every(([, valid]) => valid));
  const title = probation ? 'HỢP ĐỒNG THỬ VIỆC' : 'HỢP ĐỒNG LAO ĐỘNG';
  const commitments = details.commitments.filter(row => row.enabled !== false).map(row => filled(row.title)).filter(Boolean);
  const lines = [];
  const add = (value, style) => lines.push({ value, style });
  const article = (heading, ...paragraphs) => {
    add(heading, 'article');
    paragraphs.forEach(paragraph => add(paragraph));
  };
  add('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', 'center');
  add('Độc lập – Tự do – Hạnh phúc', 'center');
  add(title, 'center');
  add(ready ? 'BẢN CHỜ KÝ' : 'BẢN DỰ THẢO · CẦN RÀ SOÁT', 'center');
  add(`Số ${show(terms.reference)} · Lập tại ${show(terms.signaturePlace)}, ngày ${show(profileDate(terms.signedAt))}`);
  add('Căn cứ Bộ luật Lao động số 45/2019/QH14, các văn bản sửa đổi, hướng dẫn có hiệu lực và thỏa thuận tự nguyện của hai bên.');
  add('BÊN A – NGƯỜI SỬ DỤNG LAO ĐỘNG', 'article');
  add(`Tên pháp lý: ${show(terms.companyName)} · Địa chỉ trụ sở: ${show(terms.companyAddress)}${filled(terms.taxCode) ? ` · Mã số thuế: ${filled(terms.taxCode)}` : ''}`);
  add(`Người ký: ${show(terms.signer)} · Chức vụ: ${show(terms.signerTitle)} · Căn cứ đại diện: ${show(terms.signerAuthority)}`);
  add('BÊN B – NGƯỜI LAO ĐỘNG', 'article');
  add(`Họ và tên: ${show(draft.name)} · Ngày sinh: ${show(profileDate(details.birthDate))} · Giới tính: ${show({ male: 'Nam', female: 'Nữ' }[details.gender])}`);
  add(`Số định danh/CCCD: ${show(details.citizenId)}${details.citizenIssuedAt ? ` · Ngày cấp: ${profileDate(details.citizenIssuedAt)}` : ''} · Nơi cư trú: ${show(details.address)}`);
  add('Hai bên thỏa thuận các điều khoản sau đây.');
  article('Điều 1. Công việc và nơi làm việc',
    `Chức danh: ${sentenceValue(draft.position)}. Nhiệm vụ, phạm vi quyền hạn: ${sentenceValue(terms.duties)}. Địa điểm hoặc phạm vi làm việc đã thỏa thuận: ${sentenceValue(terms.workplace)}.`,
    'Bên B thực hiện nhiệm vụ trong phạm vi đã thỏa thuận và báo cáo sai lệch cho người quản lý. Việc tạm thời chuyển công việc thực hiện theo Điều 29 Bộ luật Lao động. Thay đổi lâu dài thuộc nội dung hợp đồng phải được hai bên thỏa thuận.');
  article('Điều 2. Loại hợp đồng, thời hạn và hiệu lực',
    `${contractLabels[details.contractType]}. Bắt đầu và có hiệu lực từ ${show(profileDate(terms.start))}${fixed || probation ? ` đến hết ${show(profileDate(terms.end))}` : ''}.`,
    probation ? `Nhóm công việc thử việc: ${show(probationRule?.label)}. Mỗi công việc chỉ thử việc một lần. Công việc theo HĐLĐ dưới 01 tháng không áp dụng thử việc. Khi kết thúc, Bên A thông báo kết quả và giao kết HĐLĐ nếu đạt yêu cầu. Trong thời gian thử việc, mỗi bên có quyền hủy bỏ hợp đồng mà không cần báo trước và không phải bồi thường.`
      : 'Khi hợp đồng xác định thời hạn hết hạn mà Bên B tiếp tục làm việc, việc ký mới hoặc chuyển loại hợp đồng thực hiện theo Điều 20 Bộ luật Lao động.');
  article('Điều 3. Tiền lương, phụ cấp và cách trả',
    `Lương theo công việc hoặc chức danh trước các khoản khấu trừ bắt buộc: ${isMoney(terms.baseWage) ? profileMoney(terms.baseWage) : '[Cần bổ sung]'} mỗi tháng. Địa bàn lương tối thiểu: ${terms.wageRegion ? `Vùng ${terms.wageRegion}` : '[Cần bổ sung]'}. ${probation ? `Lương thử việc: ${isMoney(terms.probationWage) ? profileMoney(terms.probationWage) : '[Cần bổ sung]'} mỗi tháng, với mức tối thiểu bằng 85% lương của công việc.` : ''}`,
    compensation.length ? `${compensation.join(' · ')}. Kỳ tính, kỳ trả và điều kiện hưởng: ${show(terms.allowanceTerms)}.`
      : 'Hai bên chưa thỏa thuận phụ cấp lương hoặc khoản bổ sung cố định. Khoản thưởng được xem xét theo quy chế đã công bố và kết quả thực tế.',
    `Trả lương theo kỳ hằng tháng vào ngày ${show(terms.payrollDay)} của tháng tiếp theo. Tháng không có ngày tương ứng thì trả vào ngày cuối tháng. ${terms.payrollMethod === 'bank' ? `Chuyển khoản vào tài khoản ${show(draft.salaryBankAccountNumber)} tại ${show(draft.salaryBankName || draft.salaryBankId)}, chủ tài khoản ${show(draft.salaryBankAccountName)}. Bên A chịu chi phí mở tài khoản và chuyển lương theo luật.` : 'Trả bằng tiền mặt và lập chứng từ giao nhận.'}`,
    'Bên A trả trực tiếp, đầy đủ, đúng hạn và cấp bảng kê từng kỳ gồm lương, làm thêm, làm ban đêm và các khoản khấu trừ hợp pháp. Khi quy định mức tối thiểu áp dụng thay đổi, Bên A điều chỉnh từ ngày quy định mới có hiệu lực nếu mức hiện tại thấp hơn.');
  article('Điều 4. Nâng bậc và nâng lương',
    'Bên A rà soát lương định kỳ hằng năm và khi đổi chức danh hoặc mức tối thiểu áp dụng. Việc nâng lương theo năng lực, kết quả công việc, khung lương và ngân sách đã phê duyệt. Bên A thông báo kết quả và ghi nhận mức lương thỏa thuận mới bằng văn bản khi cần. Quyền lợi đã thỏa thuận và điều chỉnh bắt buộc được thực hiện đúng hạn.');
  article('Điều 5. Thời giờ làm việc, nghỉ ngơi',
    `Bố trí theo ${terms.workPattern === 'week' ? 'tuần' : 'ngày'}, tối đa theo thỏa thuận ${show(terms.hoursPerDay)} giờ/ngày và ${show(terms.hoursPerWeek)} giờ/tuần trong thời giờ bình thường. Ca và ngày làm việc: ${show(terms.schedule)}. Nghỉ giữa ca: ${show(terms.breaks)}. Nghỉ hằng tuần: ${show(terms.rest)}.`,
    'Bên A bố trí nghỉ giữa giờ, nghỉ chuyển ca, nghỉ hằng tuần và nghỉ lễ, phép năm, nghỉ việc riêng theo pháp luật và thỏa thuận có lợi hơn nếu có. Làm thêm cần sự đồng ý của Bên B, trừ trường hợp luật định. Bên A theo dõi, áp dụng đúng giới hạn và trả đủ lương làm thêm, làm ban đêm theo luật.',
    ...(isDriver ? ['Với công việc lái xe, Bên B phải có giấy phép phù hợp còn hiệu lực. Bên A bố trí tuyến và thời gian nghỉ theo Điều 64 Luật Trật tự, an toàn giao thông đường bộ hiện hành và Bộ luật Lao động. Việc lái liên tục quá 04 giờ chỉ được xem xét trong trường hợp luật định.'] : []));
  article('Điều 6. Bảo hộ, an toàn và đào tạo',
    `Trang bị bảo hộ theo vị trí do Bên A cấp và kiểm tra: ${show(terms.protectiveEquipment)}. Bên B dùng đúng mục đích, báo ngay sự cố và có quyền từ chối hoặc rời nơi làm việc khi có nguy cơ rõ ràng đe dọa nghiêm trọng tính mạng, sức khỏe theo luật.`,
    'Bên A tổ chức hướng dẫn nhận việc, huấn luyện an toàn và đào tạo theo nhu cầu công việc. Khi đủ điều kiện áp dụng Điều 62 Bộ luật Lao động, hai bên ký hợp đồng đào tạo riêng ghi rõ chi phí hợp lệ có chứng từ, thời hạn cam kết và trách nhiệm hoàn trả.');
  article('Điều 7. Bảo hiểm và các khoản theo luật',
    'Hai bên thực hiện BHXH, BHYT, BHTN theo đối tượng, mức đóng và thời điểm luật định. Việc khấu trừ và quyết toán thuế thực hiện theo quy định hiện hành. Với trường hợp không thuộc đối tượng tham gia bắt buộc, Bên A thực hiện nghĩa vụ chi trả thêm cùng kỳ lương nếu pháp luật quy định.');
  article('Điều 8. Giao nhận, công nợ và tài sản',
    'Bên B chỉ thực hiện giao hàng, thu hộ, xác nhận công nợ hoặc nhận tài sản trong phạm vi được giao. Mỗi lần giao nhận, đối chiếu và bàn giao phải có chứng từ hoặc nhật ký có thể kiểm tra. Bên B báo ngay sai lệch và bàn giao tài sản, tiền và hồ sơ theo biên bản khi đổi công việc hoặc chấm dứt hợp đồng.',
    'Việc xem xét trách nhiệm vật chất dựa trên thiệt hại thực tế, lỗi, nguyên nhân và chứng từ. Bên A áp dụng đúng thẩm quyền, trình tự, mức bồi thường và giới hạn khấu trừ lương theo luật.');
  article('Điều 9. Bảo mật, dữ liệu và quy định nội bộ',
    'Bên B bảo vệ thông tin được phân quyền và chỉ sử dụng dữ liệu khách hàng, dữ liệu nhân sự cho mục đích công việc được giao. Bên A giới hạn quyền truy cập, thông báo việc xử lý dữ liệu và xử lý sự cố theo pháp luật bảo vệ dữ liệu cá nhân.',
    'Vị trí trực tiếp tiếp cận bí mật kinh doanh hoặc bí mật công nghệ có thể ký thỏa thuận riêng về phạm vi thông tin, thời hạn, biện pháp bảo vệ, quyền lợi và trách nhiệm khi vi phạm theo Điều 21 Bộ luật Lao động. Quyền báo cáo cơ quan có thẩm quyền và quyền của người lao động được bảo đảm.',
    commitments.length ? `Nội dung cam kết đề nghị đối chiếu khi lập phụ lục riêng: ${commitments.join(' · ')}. Chỉ áp dụng tài liệu mà hai bên đã xác nhận hoặc văn bản nội bộ đã ban hành hợp lệ.`
      : 'Bên A phổ biến nội quy và quy chế đã ban hành hợp lệ, lưu chứng từ phổ biến và hồ sơ theo thẩm quyền.');
  article('Điều 10. Thay đổi, chấm dứt và giải quyết tranh chấp',
    'Hai bên thực hiện việc sửa đổi, tạm hoãn, chấm dứt và thời hạn báo trước theo loại hợp đồng, căn cứ chấm dứt và ngoại lệ luật định. Kỷ luật lao động, nếu phát sinh, được xử lý theo nội quy có hiệu lực và pháp luật, có chứng cứ và quyền giải trình.',
    'Khi chấm dứt, hai bên đối chiếu và thanh toán trong thời hạn luật định. Bên A hoàn tất xác nhận quá trình đóng bảo hiểm, trả lại giấy tờ đã giữ nếu có và cung cấp bản sao tài liệu liên quan khi Bên B yêu cầu theo luật. Hai bên có thể đề nghị cơ quan có thẩm quyền giải quyết tranh chấp theo trình tự pháp luật.');
  article('Điều 11. Điều khoản thi hành',
    'Các phụ lục được ký hợp lệ là bộ phận của hợp đồng. Nếu ký giấy, lập thành 02 bản có giá trị như nhau và mỗi bên giữ 01 bản. Nếu giao kết điện tử, hai bên thực hiện theo pháp luật giao dịch điện tử và điều kiện, phương thức áp dụng tại ngày ký. Từ 01/01/2027, giao kết hợp đồng lao động điện tử cần đáp ứng Điều 6 Nghị định 337/2025/NĐ-CP theo Nghị quyết 44/2026/NQ-CP.');
  lines.push({ style: 'signature', labels: ['ĐẠI DIỆN BÊN A', 'NGƯỜI LAO ĐỘNG (BÊN B)'] });
  return { checklist, wageFloor, ready, lines, title };
}
