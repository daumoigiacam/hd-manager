import { useState } from 'react';
import { Activity, Ban, CalendarDays, Check, CircleAlert, CreditCard, Crown, KeyRound, Lock, LogOut, Plus, Search, ShieldCheck, Smartphone, Trash2, Unlock, UserRound, Users } from 'lucide-react';
import { useAppScreenBack } from '../../hooks/useAppScreenBack.js';
import { Badge, Button, Card, Chips, Frame, Row, SearchField, date, initials, matches, money, number, statuses, useMutation, useQuery } from './ServiceBillingUI.jsx';

const issueLabels={duplicates:'Trùng số điện thoại',missingOwner:'Công ty chưa có chủ',locked:'Công ty bị khóa còn đăng nhập',orphans:'Tài khoản không thuộc công ty',suspect:'Tài khoản nghi rác'};
const issueHelp={duplicates:'Số xuất hiện ở nhiều công ty',missingOwner:'Chưa có tài khoản chủ hoạt động',locked:'Có đăng nhập sau thời điểm khóa',orphans:'Thiếu mã công ty',suspect:'Dùng thử chưa phát sinh đơn'};
const actionLabels={lock:'Khóa tài khoản',unlock:'Mở khóa tài khoản',archive:'Lưu trữ tài khoản','logout-all':'Đăng xuất mọi thiết bị','reset-owner':'Đặt lại mật khẩu chủ','record-payment':'Xác nhận đã nhận tiền',
  'apply-subscription':'Cập nhật gói','initialize-plans':'Khởi tạo danh mục gói','defer-plan':'Hẹn đổi gói','request-plan-payment':'Lập yêu cầu thanh toán','review-inactive':'Đưa vào danh sách rà soát'};

function CompanyCard({row}) {
  return <Card pad><div className="sc-person-header"><span className="sc-icon">{initials(row.name)}</span><div><strong>{row.name}</strong><Badge tone={row.status}/></div></div>
    <dl className="sc-data">{[['Chủ tài khoản',row.ownerName||'—'],['Số điện thoại',row.ownerPhone||'—'],['Ngày đăng ký',date(row.createdAt)],['Mã tài khoản',row.id]].map(([label,value])=>
      <div key={label}><dt className="sc-muted">{label}</dt><dd>{value}</dd></div>)}</dl></Card>;
}
function CompanyDetail({row,go,confirm}) {
  const sub=row.subscription, plan=row.plans.find(item=>item.id===sub?.planId);
  return <>
    <CompanyCard row={row}/>
    <Card title="Gói dịch vụ"><Row icon={Crown} title="Gói" aside={plan?.name||'—'} onClick={()=>go('renew')}/>
      <Row icon={CalendarDays} title="Hạn dùng" aside={date(sub?.periodEnd)} onClick={()=>go('renew')}/></Card>
    <Card title="Tài khoản trong công ty"><Row icon={UserRound} title="Nhân sự" aside={number(row.staffCount)+' tài khoản'} onClick={()=>go('staff')}/>
      <Row icon={Users} title="Khách hàng" aside={number(row.customerCount)+' tài khoản'} onClick={()=>go('customers')}/>
      <Row icon={Smartphone} title="Thiết bị đăng nhập" aside={number(row.devices.length)+' máy'} onClick={()=>go('devices')}/>
      <Row icon={Activity} title="Lịch sử hoạt động" onClick={()=>go('history')}/></Card>
    <Card title="Hỗ trợ"><Row icon={KeyRound} title="Đặt lại mật khẩu chủ" onClick={()=>confirm('reset-owner')}/>
      <Row icon={LogOut} title="Đăng xuất mọi thiết bị" onClick={()=>confirm('logout-all')}/></Card>
    <Card title="Nguy hiểm"><Row icon={row.status==='locked'?Unlock:Lock} title={row.status==='locked'?'Mở khóa tài khoản':'Khóa tài khoản'} danger
      onClick={()=>confirm(row.status==='locked'?'unlock':'lock')}/>
      <Row icon={Trash2} title="Lưu trữ tài khoản" danger onClick={()=>confirm('archive')}/></Card>
  </>;
}
function Renewal({row,plan,onPlan,months,onMonths,confirm}) {
  const selected=row.plans.find(item=>item.id===plan);
  const existing=new Date(row.subscription?.periodEnd);
  const end=row.subscription?.planId===plan&&existing>new Date()?existing:new Date();
  const day=end.getUTCDate();
  end.setUTCDate(1);end.setUTCMonth(end.getUTCMonth()+months);
  end.setUTCDate(Math.min(day,new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()+1,0)).getUTCDate()));
  return <>
    <p className="sc-note">{row.name} · Hạn hiện tại <b>{date(row.subscription?.periodEnd)}</b></p>
    <h2 className="sc-heading">Chọn gói</h2>
    {row.plans.filter(item=>item.monthlyPrice>0).map(item=><button key={item.id} type="button" className="sc-card sc-row sc-option" aria-pressed={item.id===plan} onClick={()=>onPlan(item.id)}>
      <span className="sc-radio" aria-hidden="true"/><span className="sc-flex"><strong>{item.name}</strong>
        <small>{money(item.monthlyPrice)}/tháng · {number(item.includedStaff)} nhân sự · {number(item.includedOrders)} đơn</small></span></button>)}
    <h2 className="sc-heading">Thời hạn</h2>
    <Chips items={[1,3,6,12].map(value=>[value,value+' tháng'])} selected={months} onSelect={onMonths}/>
    {selected&&<Card pad><div className="sc-meter-caption"><span>Hạn mới</span><b>{date(end)}</b></div></Card>}
    {row.invoices.length>0&&<Card title="Hóa đơn">{row.invoices.map(invoice=>
      <Row key={invoice.id} icon={CreditCard} title={money(invoice.total)} subtitle={invoice.planName+' · '+date(invoice.issuedAt)}
        aside={<Badge tone={invoice.status==='paid'?'active':'warning'}>{invoice.status==='paid'?'Đã nhận':'Chờ thu'}</Badge>}
        onClick={invoice.status==='paid'?undefined:()=>confirm('record-payment',invoice)}/>)}</Card>}
  </>;
}
function Directory({rows,kind,onKind,search,onSearch,company,more}) {
  const [department,setDepartment]=useState('');
  const departments=[...new Set(rows.map(row=>row.role).filter(Boolean))];
  const groups=new Map();
  for(const row of rows.filter(row=>matches([row.name,row.phone].join(' '),search)&&(!department||row.role===department))){
    const key=kind==='customers'?'Khách hàng':row.role||'Nhân sự';groups.set(key,[...(groups.get(key)||[]),row]);
  }
  return <>
    <Chips segments items={[[ 'staff','Nhân sự · '+number(company?.staffCount)],['customers','Khách hàng · '+number(company?.customerCount)]]}
      selected={kind} onSelect={value=>{setDepartment('');onKind(value);}}/>
    <SearchField label="Tìm tên, số điện thoại" value={search} onChange={onSearch}/>
    {kind==='staff'&&departments.length>0&&<Chips items={[[ '','Tất cả bộ phận'],...departments.map(role=>[role,role])]} selected={department} onSelect={setDepartment}/>}
    {[...groups].map(([group,people])=><Card key={group} title={group}>{people.map(row=><Row key={row.id} avatar={initials(row.name)}
      title={row.name||'Chưa có tên'} subtitle={[row.role,row.phone].filter(Boolean).join(' · ')}
      aside={<Badge tone={row.active?'active':'unconfigured'}>{row.active?'Hoạt động':'Ngừng'}</Badge>}/>)}</Card>)}
    {!groups.size&&<Card><p className="sc-state">Chưa có kết quả.</p></Card>}
    {more&&<Button subtle onClick={more}>Xem thêm</Button>}
  </>;
}
function Policy({value,onChange,inspect}) {
  const toggle=(label,enabled,onClick)=><button type="button" className="sc-switch" role="switch" aria-label={label} aria-checked={enabled} disabled={!onClick} onClick={onClick}><span/></button>;
  const line=(key,label,numberKey,unit,prefix='Sau')=><div className="sc-switch-row">
    <div className="sc-switch-copy">{label}<label className="sc-muted">{prefix} <input className="sc-small-number" aria-label={label+' · giới hạn'} type="number" min="1" max={numberKey==='deviceLimit'?100:365}
      value={value[numberKey]} onChange={event=>onChange({...value,[numberKey]:event.target.value})}/> {unit}</label></div>
    {toggle(label,Boolean(value[key]),()=>onChange({...value,[key]:!value[key]}))}
  </div>;
  return <>
    <Card title="Khi đăng ký">
      <div className="sc-switch-row"><strong className="sc-switch-copy">Xác minh số điện thoại bằng OTP</strong>{toggle('Xác minh số điện thoại bằng OTP',true)}</div>
      <div className="sc-switch-row"><div className="sc-switch-copy">Giới hạn theo số điện thoại<span className="sc-muted">Tối đa 1 công ty / số</span></div>{toggle('Giới hạn theo số điện thoại',true)}</div>
      {line('deviceLimitEnabled','Giới hạn theo thiết bị','deviceLimit','lượt đăng ký / ngày','Tối đa')}
    </Card>
    <Card title="Dùng thử">{line('flagEnabled','Đánh dấu nghi rác','flagDays','ngày chưa có đơn')}
      {line('lockEnabled','Tự khóa','lockDays','ngày không hoạt động')}{line('reviewEnabled','Nhắc kiểm tra dữ liệu','reviewDays','ngày, báo trước 7 ngày')}</Card>
    <div className="sc-review-link"><Row danger title="Tài khoản nghi rác" subtitle="Xem danh sách để kiểm tra" onClick={inspect}/></div>
  </>;
}

export default function AdminWorkspace({request,onExit,nav}) {
  const [stack,setStack]=useState([{page:'companies'}]),[filter,setFilter]=useState(''),[search,setSearch]=useState('');
  const [extra,setExtra]=useState(null),[phone,setPhone]=useState(''),[submitted,setSubmitted]=useState('');
  const [plan,setPlan]=useState(''),[months,setMonths]=useState(12),[peopleSearch,setPeopleSearch]=useState('');
  const [confirmation,setConfirmation]=useState(''),[receipt,setReceipt]=useState(''),[amount,setAmount]=useState('');
  const [draftPolicy,setDraftPolicy]=useState(null),[draftTransfer,setDraftTransfer]=useState(null),[refresh,setRefresh]=useState(0),[notice,setNotice]=useState('');
  const {working,failure,mutate,clear}=useMutation(request,'admin');
  const screen=stack.at(-1),{page,id,kind,issue,command,invoice}=screen;
  const go=next=>{clear();setNotice('');setExtra(null);setStack(current=>[...current,next]);};
  const back=()=>{if(working)return;clear();setNotice('');setExtra(null);if(stack.length>1)setStack(current=>current.slice(0,-1));else onExit();};
  useAppScreenBack(()=>{back();return true;});
  const queryAction={companies:'list',lookup:submitted?'lookup':null,diagnostics:'diagnostics',issue:'diagnostics',settings:'settings',setup:'settings',directory:'directory'}[page];
  const args=page==='lookup'?{phone:submitted}:page==='directory'?{kind,companyId:id}:{};
  const data=useQuery(request,'admin',queryAction,args,refresh);
  const company=useQuery(request,'admin',id?'detail':null,{companyId:id},refresh);
  const row=company.value;
  const selected=plan||row?.subscription?.planId||'';
  const policy=draftPolicy||data.value?.policy;
  const transfer=draftTransfer||data.value?.transfer||{bankId:'',accountNumber:'',accountName:''};
  const open=companyId=>go({page:'detail',id:companyId});
  const update=()=>setRefresh(value=>value+1);
  const confirm=(action,value)=>{
    setConfirmation('');setReceipt('');setAmount(value?String(value.total):'');
    go({page:'confirm',command:action,id,invoice:value});
  };
  const goCompany=target=>{
    if(target==='renew')setPlan('');
    if(target==='staff'||target==='customers'){setPeopleSearch('');go({page:'directory',id,kind:target});}
    else go({page:target,id});
  };
  const loadMore=(action,fields)=>mutate(action,{cursor:(extra||data.value).cursor,...fields},result=>{
    setExtra({...result,rows:[...(extra||data.value).rows,...result.rows]});
  });
  const records=extra||data.value;
  const visible=(records?.rows||[]).filter(item=>(!filter||item.status===filter)&&matches([item.name,item.ownerPhone,item.id].join(' '),search));
  const title={companies:'Quản trị tài khoản',detail:'Chi tiết tài khoản',renew:'Gia hạn & đổi gói',
    directory:(row?.name||'Công ty')+' · Tài khoản',lookup:'Tra cứu số điện thoại',diagnostics:'Kiểm tra dữ liệu',
    settings:'Chống tài khoản rác',issue:issueLabels[issue],devices:'Thiết bị đăng nhập',history:'Lịch sử hoạt động',
    confirm:actionLabels[command],setup:'Cài đặt gói cước'}[page];
  const body={
    companies:()=> <>
      <SearchField label="Tìm tên công ty, số điện thoại" value={search} onChange={setSearch}/>
      <Chips items={[[ '','Tất cả'],...['spam','trial','active','expiring','expired','locked'].map(value=>[value,statuses[value]])]} selected={filter} onSelect={setFilter}/>
      <Card><Row icon={Search} title="Tra cứu số điện thoại" onClick={()=>go({page:'lookup'})}/>
        <Row icon={ShieldCheck} title="Kiểm tra dữ liệu" onClick={()=>go({page:'diagnostics'})}/>
        <Row icon={Ban} title="Chống tài khoản rác" onClick={()=>{setDraftPolicy(null);go({page:'settings'});}}/></Card>
      <Card title="Tài khoản">{visible.map(item=><Row key={item.id} avatar={initials(item.name)} title={item.name}
        subtitle={[item.ownerName||item.ownerPhone,item.subscription?.periodEnd&&'Hạn '+date(item.subscription.periodEnd)].filter(Boolean).join(' · ')}
        aside={<Badge tone={item.status}/>} onClick={()=>open(item.id)}/>)}
        {!visible.length&&!data.loading&&<p className="sc-state">Chưa có tài khoản phù hợp.</p>}</Card>
      {records?.cursor&&<Button subtle disabled={working} onClick={()=>loadMore('list',{})}>Xem thêm</Button>}
    </>,
    detail:()=>row&&<CompanyDetail row={row} go={goCompany} confirm={confirm}/>,
    renew:()=>row&&<Renewal row={row} plan={selected} onPlan={setPlan} months={months} onMonths={setMonths} confirm={confirm}/>,
    directory:()=> <Directory rows={records?.rows||[]} company={row} kind={kind} onKind={next=>{
      setPeopleSearch('');setExtra(null);setStack(current=>[...current.slice(0,-1),{...screen,kind:next}]);
    }} search={peopleSearch} onSearch={setPeopleSearch} more={records?.cursor?()=>loadMore('directory',{companyId:id,kind}):null}/>,
    lookup:()=> <>
      <SearchField label="Nhập số điện thoại" value={phone} onChange={setPhone} onSubmit={()=>{setSubmitted(phone);update();}}/>
      {data.value&&<><Card pad><div className="sc-person-header"><span className="sc-icon">{initials(data.value.name)}</span>
        <div><strong>{data.value.name||data.value.phone}</strong><span className="sc-muted">{data.value.phone} · {number(data.value.count)} tài khoản đăng nhập</span></div></div></Card>
        <Card title="Thuộc các công ty">{data.value.rows.length?data.value.rows.map(item=><Row key={item.id} avatar={initials(item.name)} title={item.name}
          subtitle={item.roles.join(' · ')} aside={<Badge tone={item.status}/>} onClick={()=>open(item.id)}/>):<p className="sc-state">Không tìm thấy công ty.</p>}</Card></>}
    </>,
    diagnostics:()=> <>
      <div className="sc-toolbar"><span className="sc-muted">Kiểm tra lúc {date(data.value?.checkedAt)}</span><button type="button" className="sc-link" onClick={update}>Kiểm tra lại</button></div>
      {data.value?.limited&&<p className="sc-note">Kiểm tra tối đa 500 công ty và 2.000 tài khoản.</p>}
      <Card title="Cần xử lý">{Object.entries(issueLabels).map(([value,label])=><Row key={value} icon={CircleAlert} warning title={label} subtitle={issueHelp[value]}
        aside={<Badge tone="warning">{number(data.value?.issues?.[value]?.length)}</Badge>} onClick={()=>go({page:'issue',issue:value})}/>)}</Card>
      {data.value&&!Object.values(data.value.issues).some(rows=>rows.length)&&<Card title="Đã ổn"><Row icon={Check} title="Kiểm tra tài khoản"/></Card>}
    </>,
    issue:()=> <Card>{data.value?.issues?.[issue]?.length?data.value.issues[issue].map((item,index)=>
      <Row key={item.companyId||item.phone||item.id||index} icon={CircleAlert} title={item.name||item.phone||item.id}
        subtitle={item.count?item.count+' công ty':undefined} onClick={item.companyId?()=>open(item.companyId):item.phone?()=>{
          setPhone(item.phone);setSubmitted(item.phone);go({page:'lookup'});
        }:undefined}/>):<p className="sc-state">Chưa có kết quả.</p>}</Card>,
    settings:()=>policy&&<Policy value={policy} onChange={setDraftPolicy} inspect={()=>go({page:'issue',issue:'suspect'})}/>,
    devices:()=>row&&<Card>{row.devices.length?row.devices.map(item=><Row key={item.id} icon={Smartphone} title={item.name} subtitle={item.lastActiveAt?date(item.lastActiveAt):undefined}/>):<p className="sc-state">Chưa có thiết bị tin cậy của chủ công ty.</p>}</Card>,
    history:()=>row&&<Card>{row.history.length?row.history.map(item=><Row key={item.id} icon={Activity} title={actionLabels[item.action]||item.action}
      subtitle={date(item.timestamp)+' · '+item.actor}/>):<p className="sc-state">Chưa có thao tác quản trị.</p>}</Card>,
    setup:()=> <>
      <Card pad><Button subtle disabled={working} onClick={()=>mutate('initialize',{},()=>setNotice('Đã khởi tạo danh mục gói.'))}>Khởi tạo danh mục gói</Button></Card>
      <Card title="Tài khoản nhận phí" pad>{[['bankId','Mã ngân hàng VietQR'],['accountNumber','Số tài khoản'],['accountName','Tên chủ tài khoản']].map(([key,label])=>
        <label key={key} className="sc-field">{label}<input value={transfer[key]||''} onChange={event=>setDraftTransfer({...transfer,[key]:event.target.value})}/></label>)}</Card>
    </>,
    confirm:()=> <Card pad>
      {command==='archive'&&<label className="sc-field">Nhập tên công ty để xác nhận lưu trữ<input value={confirmation} onChange={event=>setConfirmation(event.target.value)} placeholder={row?.name}/></label>}
      {command==='record-payment'&&<><p>{invoice.transferMemo} · {money(invoice.total)}</p>
        <label className="sc-field">Số tiền nhận (đ)<input inputMode="numeric" value={amount} onChange={event=>setAmount(event.target.value)}/></label>
        <label className="sc-field">Mã tham chiếu chuyển khoản<input value={receipt} onChange={event=>setReceipt(event.target.value)}/></label></>}
      {command==='reset-owner'&&<p>Chủ công ty lấy lại mật khẩu qua OTP đã xác minh. Các thiết bị của chủ sẽ bị đăng xuất.</p>}
      {!['record-payment','reset-owner','archive'].includes(command)&&<p>{row?.name}</p>}
    </Card>,
  };
  const action=page==='renew'?<Button disabled={working||!row?.plans.some(item=>item.id===selected&&item.monthlyPrice>0)}
    onClick={()=>mutate('apply-subscription',{companyId:id,planId:selected,months},()=>{update();setNotice('Đã cập nhật gói và thời hạn.');})}>Áp dụng</Button>:
    page==='settings'?<Button disabled={working||!draftPolicy} onClick={()=>mutate('save-policy',{policy},()=>{setDraftPolicy(null);update();setNotice('Đã lưu.');})}>Lưu</Button>:
    page==='setup'?<Button disabled={working||!draftTransfer} onClick={()=>mutate('save-payment-account',{transfer},()=>{setDraftTransfer(null);update();setNotice('Đã lưu.');})}>Lưu tài khoản nhận phí</Button>:
    page==='confirm'?<Button disabled={working||!row||command==='archive'&&confirmation!==row.name||command==='record-payment'&&(!receipt.trim()||!/^\d+$/.test(amount))}
      onClick={()=>mutate(command,{companyId:id,confirmation,receipt,amount:Number(amount),invoiceId:invoice?.id},()=>{
        update();setStack(current=>current.slice(0,-1));setNotice('Đã xử lý.');
      })}>Xác nhận</Button>:null;
  return <Frame overlay title={title} back={back} nav={nav} action={action} loading={data.loading||company.loading} error={failure||data.error||company.error}
    extra={page==='companies'&&<button type="button" className="sc-round sc-dark" aria-label="Cài đặt gói cước" onClick={()=>go({page:'setup'})}><Plus size={22}/></button>}>
    {notice&&<p className="sc-note" role="status">{notice}</p>}{body[page]?.()}
  </Frame>;
}
