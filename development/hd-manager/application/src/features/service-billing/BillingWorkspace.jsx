import { useState } from 'react';
import { Building2, Check, CreditCard } from 'lucide-react';
import { useAppScreenBack } from '../../hooks/useAppScreenBack.js';
import { Badge, Button, Card, Chips, Frame, Row, date, money, number, useQuery, useMutation } from './ServiceBillingUI.jsx';

function Meter({title,value,limit}) {
  const ratio=limit>0&&Number.isFinite(value)?value/limit:0;
  return <div className="sc-meter"><div className="sc-meter-caption"><strong>{title}</strong>
    <span><b>{number(value)}</b> / {limit==null?'miễn phí':number(limit)}</span></div>
    <div className="sc-track" data-level={ratio>1?'over':ratio>=.8?'near':'normal'} aria-hidden="true"><span style={{width:Math.min(100,ratio*100)+'%'}}/></div></div>;
}
function PlanPicker({catalog,selected,select,cycle,changeCycle}) {
  return <>
    <Chips segments onSelect={changeCycle} selected={cycle} items={[[ 'month','Theo tháng'],['year',<>Theo năm <Badge>−2 tháng</Badge></>]]}/>
    <div className="sc-plan-list">{catalog.map(plan=><button type="button" className="sc-card sc-plan" key={plan.id} aria-pressed={selected===plan.id} disabled={!plan.monthlyPrice} onClick={()=>select(plan.id)}>
      <span className="sc-plan-header"><strong>{plan.name}</strong>{plan.popular&&<Badge>Phổ biến</Badge>}</span>
      <span className="sc-plan-cost"><b>{money(plan.monthlyPrice*(cycle==='year'?(plan.yearlyMonths||10):1))}</b> / {plan.monthlyPrice?cycle==='year'?'năm':'tháng':plan.trialDays+' ngày'}</span>
      <span className="sc-feature-list">{[...(!plan.monthlyPrice?plan.features||[]:[]),number(plan.includedStaff)+' nhân sự',number(plan.includedOrders)+' đơn'+(plan.monthlyPrice?' / tháng':''),...(plan.monthlyPrice?plan.features||[]:[])].map(feature=>
        <span key={feature} className="sc-feature"><Check size={16}/>{feature}</span>)}</span>
      {plan.monthlyPrice>0&&<span className="sc-overage">Vượt mức: <b>{money(plan.overStaff)} / nhân sự · {money(plan.overOrder)} / đơn</b></span>}
    </button>)}</div>
    <p className="sc-note">Khách hàng dùng app miễn phí ở mọi gói.</p>
  </>;
}
function PaymentInfo({invoice,transfer}) {
  const qrAllowed=invoice.status!=='paid'&&/^[\w-]+$/.test(transfer?.bankId||'')&&/^\d{4,30}$/.test(transfer?.accountNumber||'');
  const qr=qrAllowed?'https://img.vietqr.io/image/'+transfer.bankId+'-'+transfer.accountNumber+'-qr_only.png?'+new URLSearchParams({
    amount:String(invoice.total),addInfo:invoice.transferMemo,accountName:transfer.accountName||'',
  }):'';
  return <Card pad><strong>{invoice.planName} · {money(invoice.total)}</strong><p className="sc-muted">{invoice.status==='paid'?'Đã thanh toán':'Chờ xác nhận thanh toán'}</p>
    {qr&&<img className="sc-invoice-qr" src={qr} alt="Mã VietQR thanh toán gói cước" width="150" height="150"/>}
    {transfer&&<dl className="sc-data"><div><dt className="sc-muted">Tài khoản nhận</dt><dd>{transfer.accountNumber}</dd></div>
      <div><dt className="sc-muted">Chủ tài khoản</dt><dd>{transfer.accountName}</dd></div>
      <div><dt className="sc-muted">Nội dung</dt><dd>{invoice.transferMemo}</dd></div></dl>}</Card>;
}

export default function BillingWorkspace({request,onExit,nav,canManage}) {
  const [page,setPage]=useState('overview'),[cycle,setCycle]=useState('month'),[plan,setPlan]=useState('');
  const [activeInvoice,setActiveInvoice]=useState(null),[profileDraft,setProfileDraft]=useState(null),[refresh,setRefresh]=useState(0);
  const [notice,setNotice]=useState('');
  const {working,failure,mutate,clear}=useMutation(request,'billing');
  const query=useQuery(request,'billing','overview',{},refresh),overview=query.value;
  const go=next=>{clear();setNotice('');setPage(next);};
  const back=()=>{if(working)return;if(page==='overview')onExit();else go('overview');};
  useAppScreenBack(()=>{if(page==='overview')return false;back();return true;});
  const subscription=overview?.subscription;
  const current=overview?.catalog.find(item=>item.id===subscription?.planId);
  const selectedPlan=plan&&overview?.catalog.find(item=>item.id===plan);
  const profile=profileDraft||overview?.invoiceProfile;
  const days=subscription?.periodEnd?Math.ceil((new Date(subscription.periodEnd)-Date.now())/86400000):null;
  const titles={overview:'Gói cước',plans:'Chọn gói',invoices:'Lịch sử hóa đơn',profile:'Thông tin xuất hóa đơn',pay:'Thanh toán gói cước'};
  const body={
    overview:()=> overview&&<>
      <div className="sc-banner"><Badge tone={days!==null&&days<=7?'expiring':'active'}>{subscription?.periodEnd?'Hạn '+date(subscription.periodEnd):'Chưa có kỳ'}</Badge>
        <small>Gói hiện tại</small><strong>{current?.name||'Chưa chọn gói'}</strong>
        <div className="sc-balance"><small>Dự kiến tháng này</small><b>{money(overview.estimate?.total)}</b></div></div>
      {days!==null&&days<=7&&<p className="sc-note">{days<=0?'Gói cước đã hết hạn.':'Gói còn '+days+' ngày.'}</p>}
      <Card title="Đã dùng tháng này">
        <Meter title="Nhân sự" value={overview.usage?.staffPeak} limit={current?.includedStaff??0}/>
        <Meter title="Đơn hàng" value={overview.usage?.orders} limit={current?.includedOrders??0}/>
        <Meter title="Khách hàng" value={overview.customerCount}/>
      </Card>
      <p className="sc-note">Vượt mức tính thêm theo số dùng thực tế.</p>
      <Card title="Thanh toán"><Row icon={CreditCard} title="Lịch sử hóa đơn" onClick={()=>go('invoices')}/>
        <Row icon={Building2} title="Thông tin xuất hóa đơn" onClick={()=>{setProfileDraft(null);go('profile');}}/></Card>
      {subscription?.pending&&<p className="sc-note">Đã hẹn đổi gói từ {date(subscription.pending.effectiveAt)}{subscription.pending.readyForPayment?' · Có thể tạo yêu cầu thanh toán.':''}</p>}
    </>,
    plans:()=>overview&&<PlanPicker catalog={overview.catalog} selected={plan} select={setPlan} cycle={cycle} changeCycle={setCycle}/>,
    invoices:()=>overview&&<Card>{overview.invoices.length?overview.invoices.map(invoice=><Row key={invoice.id} icon={CreditCard} title={money(invoice.total)}
      subtitle={(invoice.planName||'Phát sinh')+' · '+date(invoice.issuedAt)} aside={<Badge tone={invoice.status==='paid'?'active':'warning'}>{invoice.status==='paid'?'Đã thanh toán':'Chưa thanh toán'}</Badge>}
      onClick={()=>{setActiveInvoice(invoice);go('pay');}}/>):<p className="sc-state">Chưa có hóa đơn.</p>}</Card>,
    profile:()=>profile&&<Card pad>{[['name','Tên doanh nghiệp'],['taxCode','Mã số thuế'],['address','Địa chỉ'],['email','Email nhận hóa đơn']].map(([key,label])=>
      <label key={key} className="sc-field">{label}<input readOnly={!canManage} type={key==='email'?'email':'text'} value={profile[key]}
        onChange={event=>setProfileDraft({...profile,[key]:event.target.value})}/></label>)}</Card>,
    pay:()=>activeInvoice&&<PaymentInfo invoice={activeInvoice} transfer={activeInvoice.transfer || overview?.transfer}/>,
  };
  const action=page==='overview'&&overview&&canManage?<Button onClick={()=>{setPlan(subscription?.planId==='trial'?'':subscription?.planId||'');setCycle(subscription?.cycle||'month');go('plans');}}>Đổi gói</Button>:
    page==='plans'?<Button disabled={working||!selectedPlan?.monthlyPrice} onClick={()=>mutate('select-plan',{planId:plan,cycle},result=>{
      if(result.invoice){setActiveInvoice(result.invoice);go('pay');}
      else {go('overview');setNotice('Đã lưu lịch đổi gói.');}setRefresh(value=>value+1);
    })}>{selectedPlan?'Chọn gói '+selectedPlan.name:'Chọn gói'}</Button>:
    page==='profile'&&canManage?<Button disabled={working||!profileDraft} onClick={()=>mutate('save-invoice-profile',{profile},result=>{setProfileDraft(result.profile);setNotice('Đã lưu.');})}>Lưu</Button>:null;
  return <Frame title={titles[page]} back={back} action={action} nav={nav} loading={query.loading} error={failure||query.error}>
    {notice&&<p className="sc-note" role="status">{notice}</p>}{body[page]?.()}
  </Frame>;
}
