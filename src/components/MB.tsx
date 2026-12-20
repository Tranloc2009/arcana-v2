import React,{useEffect,useState} from 'react';
import {QRCodeCanvas} from 'qrcode.react';
import type {ConsumerAuthState} from '../lib/commercialClient';
import type {UsageQuotaSnapshot} from '../shared/usageEconomy';
import './MB.css';

type Order={code:string;plan:string;amount:number;state:string;created:string;expires:string;reported?:string;reviewed?:string;reason?:string;reference?:string;account?:string;name?:string;qr?:string};
type View={orders:Order[];admin:boolean;live:boolean;now:number;quota:UsageQuotaSnapshot};
type Desk={rows:Order[];preview:string;account:string;name:string;live:boolean};
type Props={auth:ConsumerAuthState;notify:(s:string)=>void};
const money=(n:number)=>n.toLocaleString('vi-VN')+' đ';
const plan=(s:string)=>s.replace('_',' ').toUpperCase();
const labels:Record<string,string>={open:'Chờ chuyển khoản',review:'Chờ đối soát',paid:'Đã duyệt',expired:'Hết hạn',rejected:'Chưa khớp giao dịch'};
async function api<T>(path:string,auth:ConsumerAuthState,body?:object):Promise<T>{
  const r=await fetch('/api/mb/'+path,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json','X-ARCANA-CSRF':auth.csrfToken||''},body:JSON.stringify(body)}:{})});
  const v=await r.json().catch(()=>null);
  if(!r.ok||!v)throw Error(v?.error||'Không thể tải đơn. Vui lòng đăng nhập lại hoặc tải lại trang.');
  return v;
}
const err=(e:unknown)=>e instanceof Error?e.message:'Vui lòng thử lại.';
export function useMB(auth:ConsumerAuthState,enabled:boolean,notify:Props['notify'],quota?:(q:UsageQuotaSnapshot)=>void){
  const [data,set]=useState<View>();
  const [error,fail]=useState('');
  const [offset,adjust]=useState(0);
  const [busy,wait]=useState(false);
  const id=auth.user?.id;
  const active=data?.orders.find(o=>['open','review'].includes(o.state));
  const current=React.useRef(id);current.current=id;
  const seq=React.useRef(0);
  async function refresh(){
    const n=++seq.current;
    try{
      const v=await api<View>('orders',auth);
      if(id!==current.current||n!==seq.current)return;
      set(v);adjust(v.now-Date.now());fail('');
      if(quota&&v.quota.planId!==auth.quota?.planId)quota(v.quota);
    }catch(e){if(n===seq.current)fail(err(e));}
  }
  useEffect(()=>{set(undefined);fail('');if(enabled&&id)void refresh();},[enabled,id]);
  useEffect(()=>{
    if(!enabled||!id)return;
    const focus=()=>{if(!document.hidden)void refresh();};
    if(!active){window.addEventListener('focus',focus);return ()=>window.removeEventListener('focus',focus);}
    const t=setInterval(()=>{if(!document.hidden)void refresh();},12000);
    return ()=>clearInterval(t);
  },[active?.code,id,enabled,auth.quota?.planId]);
  async function act(path:string,body:object){
    if(busy)return;
    wait(true);
    try{await api(path,auth,body);notify(path==='report'?'Đã gửi yêu cầu đối soát. Không chuyển thêm tiền.':'Đã tạo đơn MB Bank.');}
    catch(e){notify(err(e));}
    finally{await refresh();wait(false);}
  }
  return {data,active,refresh,act,busy,error,offset};
}
type Model=ReturnType<typeof useMB>;
function Copy({title,value}:{title:string;value:string}){
  const [ok,set]=useState(false);
  return <div className="mbrow"><span>{title}</span><button type="button" title="Sao chép" onClick={async()=>{try{await navigator.clipboard.writeText(value);set(true);setTimeout(()=>set(false),1600);}catch{window.prompt('Sao chép',value);}}}>{value} · {ok?'Đã chép':'Chép'}</button></div>;
}
function BankQR({value,code}:{value:string;code:string}){
  const ref=React.useRef<HTMLCanvasElement>(null);
  function save(){
    if(!ref.current)return;
    const link=document.createElement('a');
    link.href=ref.current.toDataURL('image/png');
    link.download=code+'.png';link.click();
  }
  return <div className="mbscan">
    <div className="mbqr"><QRCodeCanvas ref={ref} value={value} title="VietQR MB Bank" size={636} level="M" marginSize={4} style={{display:'block',width:'100%',height:'auto',aspectRatio:'1'}}/></div>
    <button type="button" onClick={save}>Lưu mã QR về máy</button>
  </div>;
}
function Report({m,o}:{m:Model;o:Order}){
  const [ask,setAsk]=useState(false);
  return ask?<div className="mbentry">
    <b>Đã chuyển {money(o.amount)} với nội dung {o.code}?</b>
    <p>Chỉ gửi khi ngân hàng đã báo chuyển thành công. Quản trị viên sẽ kiểm tra giao dịch trước khi kích hoạt gói.</p>
    <button className="mbgold" disabled={m.busy} onClick={()=>m.act('report',{code:o.code})}>{m.busy?'Đang gửi…':'Gửi yêu cầu xác nhận'}</button>
    <button disabled={m.busy} onClick={()=>setAsk(false)}>Quay lại</button>
  </div>:<button className="mbgold" disabled={m.busy} onClick={()=>setAsk(true)}>Tôi đã chuyển tiền</button>;
}
export function MBCheckout({m}:{m:Model}){
  const [,tick]=useState(0);
  const o=m.active;
  const root=React.useRef<HTMLDivElement>(null);
  useEffect(()=>{
    root.current?.closest('[role="dialog"]')?.scrollTo(0,0);
    if(o?.state!=='open')return;
    const t=setInterval(()=>tick(n=>n+1),1000);
    return ()=>clearInterval(t);
  },[o?.state,o?.code]);
  if(!o)return null;
  const left=Math.max(0,Math.ceil((Date.parse(o.expires)-Date.now()-m.offset)/1000));
  const show=o.state==='open'&&left>0&&o.qr&&m.data?.live;
  const pending=o.state==='review';
  return <div className="mbbox mbpay" ref={root}>
    <div className="mbsteps"><b>1 · Chuyển tiền</b><b className={pending?'on':''}>2 · Đối soát</b><b>3 · Kích hoạt</b></div>
    <div className="mbtitle"><small>{plan(o.plan)} · 30 NGÀY</small>
      <h3>{money(o.amount)}</h3>
      {show&&<span>MB Bank · Còn {Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</span>}
    </div>
    {show?<><BankQR value={o.qr!} code={o.code}/>
      <div className="mbrow"><span>Người nhận</span><b>{o.name}</b></div>
      <Copy title="Tài khoản MB" value={o.account!}/>
      <Copy title="Nội dung" value={o.code}/>
      <p>Kiểm tra tên người nhận, số tiền và nội dung trên app ngân hàng trước khi chuyển.</p>
    </>:<div className="mbentry" role="status">
      <strong>{pending?'Đã gửi yêu cầu · Chờ kiểm tra tiền vào MB':left?'Tạm ngừng nhận chuyển khoản':'Mã QR đã hết hạn'}</strong>
      <p>{o.code}{o.reported?' · '+new Date(o.reported).toLocaleString('vi-VN'):''}</p>
      <p>{pending?'Trạng thái tự cập nhật mỗi 12 giây. Bạn có thể đóng cửa sổ và xem lại trong Tài khoản.':'Nếu đã chuyển, hãy báo để được đối soát.'} Không chuyển lại.</p>
    </div>}
    {m.error&&<p role="alert">{m.error}</p>}
    {!pending&&<Report m={m} o={o}/>}
    <button disabled={m.busy} onClick={()=>m.refresh()}>Cập nhật trạng thái</button>
  </div>;
}
function Review({o,run,busy}:{o:Order;run:(body:object)=>void;busy:boolean}){
  const [ref,setRef]=useState(''),[amount,setAmount]=useState(''),[memo,setMemo]=useState(''),[reason,setReason]=useState('');
  const [stage,setStage]=useState<'check'|'approve'|'reject'>('check');
  const value=Number(amount);
  const tokens=memo.toUpperCase().match(/[A-Z0-9]+/g)??[];
  const matched=tokens.some(t=>t===o.code)&&tokens.filter(t=>t.startsWith('ARCANA')).length===1;
  const valid=matched&&value===o.amount&&/^(?=.*[0-9])[A-Z0-9.-]{6,64}$/i.test(ref.trim())&&!/arcana/i.test(ref);
  return <div className="mbentry"><strong>{o.code}</strong>
    <p>{plan(o.plan)} · {money(o.amount)} · {new Date(o.reported||o.created).toLocaleString('vi-VN')}</p>
    {o.state!=='review'?<small>{labels[o.state]} · {o.reason||o.reference}</small>:stage==='check'?<>
      <input placeholder="Số tiền ghi có (VND)" aria-label="Số tiền ghi có" inputMode="numeric" value={amount} onChange={e=>setAmount(e.target.value.replace(/[. ,]/g,''))}/>
      {amount&&value!==o.amount&&<p role="alert">Số tiền không khớp.</p>}
      <input placeholder="Dán nội dung từ giao dịch MB" aria-label="Nội dung giao dịch" maxLength={256} value={memo} onChange={e=>setMemo(e.target.value)}/>
      {memo&&<p>{matched?'Đúng mã đơn':'Nội dung không khớp mã đơn.'}</p>}
      <input placeholder="Mã giao dịch MB, ví dụ FT123456" aria-label="Mã giao dịch MB" value={ref} maxLength={64} onChange={e=>setRef(e.target.value)}/>
      <button className="mbgold" disabled={busy||!valid} onClick={()=>setStage('approve')}>Kiểm tra lần cuối</button>
      <button disabled={busy} onClick={()=>setStage('reject')}>Từ chối</button>
    </>:<>
      {stage==='approve'?<p>Đã kiểm tra tiền vào MB · {ref} · {money(value)}. Duyệt sẽ kích hoạt gói ngay.</p>:
      <select aria-label="Lý do từ chối" value={reason} onChange={e=>setReason(e.target.value)}>
        <option value="">Chọn lý do gửi cho khách</option>
        {['Chưa thấy tiền vào MB','Sai số tiền','Sai nội dung chuyển khoản','Giao dịch đã được sử dụng'].map(x=><option key={x}>{x}</option>)}
      </select>}
      <button className="mbgold" disabled={busy||(stage==='approve'?!valid:!reason)} onClick={()=>run({action:stage,code:o.code,reference:ref,amount:value,memo,reason})}>{stage==='approve'?'Duyệt và kích hoạt':'Xác nhận từ chối'}</button>
      <button disabled={busy} onClick={()=>setStage('check')}>Quay lại</button>
    </>}
  </div>;
}
export function DeskPanel({auth,notify,m}:Props&{m:Model}){
  const [d,set]=useState<Desk>(),[busy,wait]=useState(false),[verified,check]=useState(false);
  const [search,setSearch]=useState(''),[all,setAll]=useState(false);
  const queue=d?.rows.filter(o=>o.state==='review')||[];
  const list=(all?d?.rows||[]:queue).filter(o=>(o.code+' '+(o.reference||'')+' '+o.amount).includes(search.trim().toUpperCase()));
  async function load(path='admin',body?:object){
    wait(true);
    try{
      if(body){await api(path,auth,body);notify('Đã cập nhật đối soát.');check(false);}
      set(await api<Desk>('admin',auth));await m.refresh();
    }catch(e){notify(err(e));}finally{wait(false);}
  }
  return <div className="mbentry"><button className="mbgold" onClick={()=>load()} disabled={busy}>{d?'Duyệt đơn MB Bank · Tải lại':m.data?.live?'Duyệt đơn MB Bank':'Xem QR thử và mở nhận đơn MB'}</button>
    {d&&<><h3>{d.live?'Đang nhận đơn':'Chưa nhận đơn'}</h3>
    {!d.live&&<><p>Quét thử QR 19.000 đ, nội dung ARCANAPREVIEW. Dừng ở bước xem thông tin, không chuyển tiền.</p>
    <BankQR value={d.preview} code="ARCANAPREVIEW"/>
    <p>MB · {d.account} · {d.name}</p>
    <label><input type="checkbox" checked={verified} onChange={e=>check(e.target.checked)}/> Tôi đã đối chiếu đúng tài khoản, người nhận, số tiền và nội dung trên app ngân hàng.</label></>}
    <button disabled={busy||(!d.live&&!verified)} onClick={()=>load('admin/settings',{enabled:!d.live,account:d.account})}>{d.live?'Tạm dừng nhận đơn':'Mở nhận đơn MB'}</button>
    <p>Chỉ duyệt sau khi xem giao dịch ghi có trong MB. Không dùng ảnh biên lai làm căn cứ.</p>
    <button onClick={()=>setAll(false)} aria-pressed={!all}>Chờ duyệt ({queue.length})</button>
    <button onClick={()=>setAll(true)} aria-pressed={all}>Tất cả</button>
    <input value={search} aria-label="Tìm đơn" placeholder="Tìm mã đơn, mã MB hoặc số tiền" onChange={e=>setSearch(e.target.value)}/>
    {!list.length&&<p>Không có đơn phù hợp.</p>}
    {list.map(o=><Review key={o.code} o={o} busy={busy} run={b=>load('admin/review',b)}/>)}</>}
  </div>;
}
export function MBHistory({auth,notify}:Props){
  const m=useMB(auth,true,notify);
  return <div className="mbbox"><small>Đơn hàng MB Bank</small>
    {m.data?.admin&&<DeskPanel auth={auth} notify={notify} m={m}/>}
    {m.error&&<p>{m.error}</p>}
    {m.data?.orders.map(o=><div className="mbentry" key={o.code}><b>{o.code} · {money(o.amount)}</b><p>{plan(o.plan)} · {new Date(o.created).toLocaleString('vi-VN')} · {labels[o.state]}</p>
    {o.state==='open'&&<p>Mở bảng gói để xem lại QR.</p>}
    {o.reason&&<p>Lý do · {o.reason}</p>}
    {o.state==='expired'&&!m.active&&Date.now()+m.offset<Date.parse(o.expires)+86400000&&<Report m={m} o={o}/>}
    {['expired','rejected'].includes(o.state)&&<p>Nếu đã chuyển, giữ mã đơn để yêu cầu đối soát. Không chuyển lại.</p>}</div>)}
    <button onClick={()=>m.refresh()}>Làm mới đơn</button>
  </div>;
}
