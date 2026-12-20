import React,{useEffect,useState} from 'react';
import {QRCodeSVG} from 'qrcode.react';
import type {ConsumerAuthState} from '../lib/commercialClient';
import type {UsageQuotaSnapshot} from '../shared/usageEconomy';
import './MB.css';

type Order={code:string;plan:string;amount:number;state:string;created:string;expires:string;reference?:string;account?:string;name?:string;qr?:string};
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
  async function refresh(){
    try{
      const v=await api<View>('orders',auth);
      if(id!==current.current)return;
      set(v);adjust(v.now-Date.now());fail('');
      if(quota&&v.quota.planId!==auth.quota?.planId)quota(v.quota);
    }catch(e){fail(err(e));}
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
export function MBCheckout({m}:{m:Model}){
  const [,tick]=useState(0);
  const o=m.active;
  useEffect(()=>{if(o?.state!=='open')return;const t=setInterval(()=>tick(n=>n+1),1000);return ()=>clearInterval(t);},[o?.state]);
  if(!o)return null;
  const left=Math.max(0,Math.ceil((Date.parse(o.expires)-Date.now()-m.offset)/1000));
  const show=o.state==='open'&&left>0&&o.qr&&m.data?.live;
  return <section className="mbbox">
    <small>MB BANK · {labels[o.state]}</small>
    <h3>{plan(o.plan)} · {money(o.amount)}</h3>
    {show?<><div className="mbqr"><QRCodeSVG value={o.qr!} level="M" size={210} marginSize={4}/></div>
    <strong>QR còn {Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</strong>
    <p>Kiểm tra tên người nhận trong app ngân hàng. Nếu khác, hãy dừng giao dịch.</p>
    <div className="mbrow">Chủ tài khoản <b>{o.name}</b></div>
    <Copy title="Tài khoản MB" value={o.account!}/>
    <Copy title="Nội dung" value={o.code}/>
    <p>Chuyển đúng số tiền và giữ nguyên nội dung. Gói 30 ngày bắt đầu khi quản trị viên xác nhận tiền đã vào MB.</p></>:<>
    <b>{o.code}</b><p>{o.state==='review'?'Đang kiểm tra tiền vào MB. Bạn có thể đóng cửa sổ và xem kết quả trong Tài khoản.':'QR đã hết hạn hoặc tạm ngừng. Nếu đã chuyển, giữ mã đơn và liên hệ hỗ trợ.'} Không chuyển lại.</p></>}
    {o.state==='open'&&left>0&&<button className="mbgold" disabled={m.busy} onClick={()=>m.act('report',{code:o.code})}>Tôi đã thanh toán</button>}
    <button disabled={m.busy} onClick={()=>m.refresh()}>Cập nhật trạng thái</button>
  </section>;
}
function Review({o,run,busy}:{o:Order;run:(body:object)=>void;busy:boolean}){
  const [ref,setRef]=useState(''),[amount,setAmount]=useState('');
  return <div className="mbentry"><strong>{o.code}</strong><p>{plan(o.plan)} · {money(o.amount)} · {new Date(o.created).toLocaleString('vi-VN')}</p>
  {o.state==='review'?<>
    <input placeholder="Số tiền thực nhận (VND)" aria-label="Số tiền thực nhận" inputMode="numeric" value={amount} onChange={e=>setAmount(e.target.value)}/>
    <input placeholder="Mã giao dịch từ MB" aria-label="Mã giao dịch MB" value={ref} maxLength={64} onChange={e=>setRef(e.target.value)}/>
    <button className="mbgold" disabled={busy||Number(amount)!==o.amount||ref.trim().length<6} onClick={()=>{if(confirm('Đã thấy tiền vào MB đúng nội dung '+o.code+' và đúng '+money(o.amount)+'?'))run({action:'approve',code:o.code,reference:ref,amount:Number(amount)});}}>Duyệt và kích hoạt gói</button>
    <button disabled={busy} onClick={()=>{if(confirm('Từ chối đơn '+o.code+' vì không khớp giao dịch?'))run({action:'reject',code:o.code});}}>Từ chối</button>
  </>:<small>{labels[o.state]} · {o.reference}</small>}</div>;
}
export function DeskPanel({auth,notify,m}:Props&{m:Model}){
  const [d,set]=useState<Desk>(),[busy,wait]=useState(false),[verified,check]=useState(false);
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
    <div className="mbqr"><QRCodeSVG value={d.preview} size={198} marginSize={4}/></div>
    <p>MB · {d.account} · {d.name}</p>
    <label><input type="checkbox" checked={verified} onChange={e=>check(e.target.checked)}/> Tôi đã đối chiếu đúng tài khoản, người nhận, số tiền và nội dung trên app ngân hàng.</label></>}
    <button disabled={busy||(!d.live&&!verified)} onClick={()=>load('admin/settings',{enabled:!d.live,account:d.account})}>{d.live?'Tạm dừng nhận đơn':'Mở nhận đơn MB'}</button>
    <p>Chỉ duyệt sau khi xem giao dịch ghi có trong MB. Không dùng ảnh biên lai làm căn cứ.</p>
    {!d.rows.length&&<p>Chưa có yêu cầu đối soát.</p>}
    {d.rows.map(o=><Review key={o.code} o={o} busy={busy} run={b=>load('admin/review',b)}/>)}</>}
  </div>;
}
export function MBHistory({auth,notify}:Props){
  const m=useMB(auth,true,notify);
  return <section className="mbbox"><small>Đơn hàng MB Bank</small>
    {m.data?.admin&&<DeskPanel auth={auth} notify={notify} m={m}/>}
    {m.error&&<p>{m.error}</p>}
    {m.data?.orders.map(o=><div className="mbentry" key={o.code}><b>{o.code} · {money(o.amount)}</b><p>{plan(o.plan)} · {new Date(o.created).toLocaleString('vi-VN')} · {labels[o.state]}</p>
    {o.state==='open'&&<p>Mở bảng gói để xem lại QR.</p>}
    {['expired','rejected'].includes(o.state)&&<p>Nếu đã chuyển, giữ mã đơn để yêu cầu đối soát. Không chuyển lại.</p>}</div>)}
    <button onClick={()=>m.refresh()}>Làm mới đơn</button>
  </section>;
}
