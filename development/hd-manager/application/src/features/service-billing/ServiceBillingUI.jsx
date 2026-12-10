import { useEffect, useRef, useState } from 'react';
import { BarChart3, ChevronLeft, ChevronRight, House, Search, Sun } from 'lucide-react';
import { HDUI } from '../../design-system/HDPrimitives.jsx';
import './service-billing.css';

export const statuses={active:'Đang dùng',expiring:'Sắp hết hạn',expired:'Hết hạn',trial:'Dùng thử',locked:'Đã khóa',spam:'Nghi rác',unconfigured:'Chưa chọn gói'};
export const number=value=>Number.isFinite(value)?value.toLocaleString('vi-VN'):'—';
export const money=value=>Number.isFinite(value)?number(value)+' đ':'—';
export const date=value=>value?new Date(value).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—';
export const initials=(name='')=>name.trim().split(/\s+/).slice(-2).map(word=>word[0]).join('').toUpperCase()||'HD';
const norm=value=>String(value||'').toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/đ/g,'d');
export const matches=(value,needle)=>norm(value).includes(norm(needle));

export function Badge({tone,children}) {
  return <HDUI.Status className="sc-badge" data-tone={tone}>{children||statuses[tone]}</HDUI.Status>;
}
export function Card({title,children,pad}) {
  return <>{title&&<h2 className="sc-heading">{title}</h2>}<HDUI.Surface className={'sc-card'+(pad?' sc-pad':'')}>{children}</HDUI.Surface></>;
}
export function Row({icon:Icon,avatar,title,subtitle,aside,onClick,danger,warning}) {
  const body=<>{(Icon||avatar)&&<span className={'sc-icon'+(avatar?' sc-avatar':'')} aria-hidden="true">{Icon?<Icon size={19}/>:avatar}</span>}
    <span className="sc-flex"><strong className="sc-cut sc-row-title">{title}</strong>{subtitle&&<small>{subtitle}</small>}</span>
    {aside&&<span className="sc-row-aside">{aside}</span>}{onClick&&<ChevronRight className="sc-chevron" size={17} aria-hidden="true"/>}</>;
  const className='sc-row'+(danger?' sc-danger':'');
  return onClick?<button type="button" className={className} data-subtitle={subtitle?true:undefined} data-warning={warning||undefined} onClick={onClick}>{body}</button>:
    <div className={className} data-subtitle={subtitle?true:undefined}>{body}</div>;
}
export function SearchField({label,value,onChange,onSubmit}) {
  const field=<div className="sc-search"><Search size={19} aria-hidden="true"/>
    <HDUI.Input aria-label={label} placeholder={label} type={onSubmit?'tel':'search'} value={value} onChange={event=>onChange(event.target.value)}/>
    {onSubmit&&<button type="submit" className="sc-link">Tra cứu</button>}</div>;
  return onSubmit?<form onSubmit={event=>{event.preventDefault();onSubmit();}}>{field}</form>:field;
}
export function Chips({items,selected,onSelect,segments}) {
  return <div className={segments?'sc-segments':'sc-chips'}>{items.map(([id,label])=>
    <HDUI.Chip type="button" key={id} className={segments?'':'sc-chip'} aria-pressed={id===selected} onClick={()=>onSelect(id)}>{label}</HDUI.Chip>)}</div>;
}
export function Button({onClick,disabled,children,subtle}) {
  return <HDUI.Button type="button" className={'sc-button'+(subtle?' sc-subtle':'')} onClick={onClick} disabled={disabled}>{children}</HDUI.Button>;
}
export function Frame({title,back,children,action,extra,nav,overlay,error,loading}) {
  const scroll=useRef(null);
  useEffect(()=>{if(scroll.current)scroll.current.scrollTop=0;},[title]);
  return <div className={'hd-service-workspace'+(overlay?' hd-service-overlay':'')}>
    <div className="hd-service-scroll" ref={scroll}><div className="hd-service-wrap">
      <HDUI.Header className="hd-service-head">
        <button type="button" className="sc-round" onClick={back} aria-label="Quay lại"><ChevronLeft size={21}/></button>
        <h1>{title}</h1>{extra}
      </HDUI.Header>
      {error&&<p className="sc-error" role="alert">{error}</p>}
      {loading&&<p className="sc-note" role="status">Đang tải…</p>}{children}
    </div></div>
    {(nav||action)&&<div className="hd-service-footer"><div className="hd-service-footer-inner">{action}
      {nav&&<HDUI.Navigation className="sc-nav" aria-label="Điều hướng Gói cước">
        <button type="button" onClick={nav.home}><House size={18}/>Trang chủ</button>
        {nav.report&&<button type="button" onClick={nav.report} aria-label="Báo cáo"><BarChart3 size={19}/></button>}
        <button type="button" onClick={nav.settings} aria-label="Cài đặt"><Sun size={19}/></button>
      </HDUI.Navigation>}
    </div></div>}
  </div>;
}
export function useQuery(request,scope,action,args,refresh) {
  const query=JSON.stringify(args||{});
  const [state,setState]=useState({});
  const key=action?JSON.stringify([action,query,refresh]):null;
  useEffect(()=>{
    if(!action){setState({});return;}
    const control=new AbortController();
    request(scope,action,JSON.parse(query),control.signal).then(value=>{
      if(!control.signal.aborted)setState({key,value});
    }).catch(error=>{if(!control.signal.aborted)setState({key,error:error.message});});
    return ()=>control.abort();
  },[request,scope,action,query,key]);
  return action?(state.key!==key?{loading:true}:state):{};
}
export function useMutation(request,scope) {
  const [working,setWorking]=useState(false),[failure,setFailure]=useState('');
  const busy=useRef(false);
  const mutate=async (action,fields,after) => {
    if(busy.current)return;
    busy.current=true;setWorking(true);setFailure('');
    try {after?.(await request(scope,action,fields));}
    catch(error){setFailure(error.message);}
    finally {busy.current=false;setWorking(false);}
  };
  return {working,failure,mutate,clear:()=>setFailure('')};
}
