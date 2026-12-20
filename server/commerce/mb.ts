import { randomBytes } from 'node:crypto';
import type { Express, Response } from 'express';
import type { Pool } from 'pg';
import { requireUserAuth, type RequestWithAuth } from '../security/securityMiddleware';
import { usageEconomyStore as economy } from '../economy/usageEconomyStore';
import type { ProductPackageId } from '../../src/shared/productCatalog';

function field(tag:string,value:string){
  if(value.length>99) throw Error('Invalid VietQR length');
  return tag+String(value.length).padStart(2,'0')+value;
}
export function vietQR(account:string,amount:number,code:string){
  if(!/^\d{6,19}$/.test(account)||!Number.isSafeInteger(amount)||amount<=0||amount>999999999||!/^ARCANA[A-Z0-9]{6,16}$/.test(code)) throw Error('Invalid transfer');
  const bank=field('00','970422')+field('01',account);
  const merchant=field('00','A000000727')+field('01',bank)+field('02','QRIBFTTA');
  const s='000201010212'+field('38',merchant)+'5303704'+field('54',String(amount))+'5802VN'+field('62',field('08',code))+'6304';
  let crc=0xffff;
  for(const char of s){
    crc^=char.charCodeAt(0)<<8;
    for(let i=0;i<8;i++) crc=((crc<<1)^((crc&0x8000)?0x1021:0))&0xffff;
  }
  return s+crc.toString(16).toUpperCase().padStart(4,'0');
}
export function canReview(user:{email:string;authProvider?:string},email:string){
  return user.authProvider==='google' && /^[^@\s]+@gmail\.com$/.test(email) && user.email.toLowerCase()===email;
}
export function matchesTransfer(code:string,expected:number,amount:unknown,memo:unknown,ref:string){
  if(typeof memo!=='string'||memo.length>256||amount!==expected)return false;
  const tokens=memo.toUpperCase().match(/[A-Z0-9]+/g)??[];
  return tokens.some(t=>t===code)&&tokens.filter(t=>t.startsWith('ARCANA')).length===1
    && /^(?=.*[0-9])[A-Z0-9.-]{6,64}$/.test(ref)&&!ref.includes('ARCANA');
}
export async function mountMB(app:Express,pool:Pool|null){
  const account=process.env.MB_ACCOUNT?.trim()||'';
  const name=process.env.MB_BENEFICIARY?.trim()||'';
  const reviewer=process.env.MB_REVIEWER_EMAIL?.toLowerCase().trim()||'';
  if(!pool || economy.backendKind!=='postgres'||!name||!reviewer||!process.env.GOOGLE_CLIENT_ID||!account) return false;
  const preview=vietQR(account,19000,'ARCANAPREVIEW');
  await pool.query(`CREATE TABLE IF NOT EXISTS arcana_mb_orders(
    code text primary key, uid text not null, plan text not null, amount integer not null check(amount>0),
    days integer not null, five integer not null, weekly integer not null,
    state text not null default 'open' check(state in ('open','review','paid','expired','rejected')),
    created timestamptz not null default now(), expires timestamptz not null default now()+interval '15 minutes',
    reported timestamptz, reviewed timestamptz, reviewer text, reference text unique, beneficiary text not null);
    ALTER TABLE arcana_mb_orders ADD COLUMN IF NOT EXISTS reason text;
    CREATE UNIQUE INDEX IF NOT EXISTS arcana_mb_active ON arcana_mb_orders(uid) WHERE state IN ('open','review');
    CREATE TABLE IF NOT EXISTS arcana_mb_settings(beneficiary text primary key,enabled boolean not null,actor text not null,changed timestamptz default now());`);
  const key=account+'|'+name+'|'+reviewer;
  const enabled=async()=>Boolean((await pool.query('SELECT enabled FROM arcana_mb_settings WHERE beneficiary=$1',[key])).rows[0]?.enabled);
  const route=(method:'get'|'post',path:string,fn:(req:RequestWithAuth,res:Response,uid:string,admin:boolean)=>Promise<void>)=>{
    app[method]('/api/mb/'+path,requireUserAuth,async(req:RequestWithAuth,res:Response)=>{
      res.set('Cache-Control','private, no-store');
      const u=req.auth!.user;
      const admin=canReview(u,reviewer);
      if(path.startsWith('admin')&&!admin){res.sendStatus(403);return;}
      if(method==='post'&&(!req.is('application/json')||req.get('X-ARCANA-CSRF')!==req.auth!.csrfToken)){res.sendStatus(403);return;}
      try{await fn(req,res,u.id,admin);}
      catch(err){
        const duplicate=(err as {code?:string}).code==='23505';
        res.status(duplicate?409:503).json({error:duplicate?'Đơn đang mở hoặc mã giao dịch đã dùng. Tải lại để kiểm tra.':'Chưa thể xử lý đơn. Hãy tải lại để kiểm tra trạng thái.'});
      }
    });
  };
  async function expire(uid:string){
    await pool!.query("UPDATE arcana_mb_orders SET state='expired' WHERE uid=$1 AND state='open' AND expires<=now()",[uid]);
  }
  route('get','orders',async(req,res,uid,admin)=>{
    await expire(uid);
    const live=await enabled();
    const {rows}=await pool.query('SELECT code,plan,amount,state,created,expires,reported,reviewed,reason,beneficiary FROM arcana_mb_orders WHERE uid=$1 ORDER BY (state IN (\'open\',\'review\')) DESC,created DESC LIMIT 20',[uid]);
    const orders=rows.map(({beneficiary,...o})=>({...o,...(live&&beneficiary===key&&o.state==='open'?{account,name,qr:vietQR(account,o.amount,o.code)}:{})}));
    res.json({orders,admin,live,now:Date.now(),quota:await economy.getQuotaSnapshot(uid)});
  });
  route('post','orders',async(req,res,uid)=>{
    if(!await enabled()){res.status(409).json({error:'Chưa mở nhận chuyển khoản.'});return;}
    const id=req.body?.plan;
    if(typeof id!=='string'||!economy.getActiveCatalog().some(p=>p.id===id&&p.purchasable)){res.sendStatus(400);return;}
    const result=await economy.checkPurchaseEligibility(uid,id as ProductPackageId);
    if(!result.ok){res.status(409).json({error:result.errorVi});return;}
    const p=result.pkg;
    await expire(uid);
    const code='ARCANA'+randomBytes(5).toString('hex').toUpperCase();
    vietQR(account,p.priceVnd,code);
    await pool.query('INSERT INTO arcana_mb_orders(code,uid,plan,amount,days,five,weekly,beneficiary) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[code,uid,p.id,p.priceVnd,p.durationDays,p.fiveHourLimit,p.weeklyLimit,key]);
    res.status(201).json({code});
  });
  route('post','report',async(req,res,uid)=>{
    const code=req.body?.code;
    if(typeof code!=='string'||!/^ARCANA[A-F0-9]{10}$/.test(code)){res.sendStatus(400);return;}
    await expire(uid);
    const result=await pool.query(`UPDATE arcana_mb_orders SET state='review',reported=now()
      WHERE code=$1 AND uid=$2 AND state IN ('open','expired') AND expires > now()-interval '24 hours'
      AND NOT EXISTS (SELECT 1 FROM arcana_mb_orders other WHERE other.uid=$2 AND other.code<>$1 AND other.state IN ('review','open'))`,[code,uid]);
    if(!result.rowCount){res.status(409).json({error:'Đơn đã đổi trạng thái hoặc hết hạn. Nếu đã chuyển tiền, hãy giữ mã đơn và liên hệ hỗ trợ, không chuyển lại.'});return;}
    res.json({ok:true});
  });
  route('get','admin',async(_req,res)=>{
    const {rows}=await pool.query(`SELECT code,plan,amount,state,created,reported,reviewed,reference,reason FROM arcana_mb_orders WHERE state IN ('review','paid','rejected') ORDER BY (state='review') DESC,coalesce(reviewed,reported) DESC LIMIT 100`);
    res.json({rows,account,name,preview,live:await enabled()});
  });
  route('post','admin/settings',async(req,res,uid)=>{
    if(typeof req.body?.enabled!=='boolean'||(req.body.enabled&&req.body.account!==account)){res.sendStatus(400);return;}
    await pool.query('INSERT INTO arcana_mb_settings(beneficiary,enabled,actor) VALUES($1,$2,$3) ON CONFLICT(beneficiary) DO UPDATE SET enabled=excluded.enabled,actor=excluded.actor,changed=now()',[key,req.body.enabled,uid]);
    res.json({ok:true});
  });
  route('post','admin/review',async(req,res,uid)=>{
    const {code,action,amount,reference}=req.body;
    if(typeof code!=='string'||!/^ARCANA[A-F0-9]{10}$/.test(code)){res.sendStatus(400);return;}
    if(action==='reject'){
      const reason=req.body.reason;
      if(!['Chưa thấy tiền vào MB','Sai số tiền','Sai nội dung chuyển khoản','Giao dịch đã được sử dụng'].includes(reason)){res.status(400).json({error:'Chọn lý do từ chối.'});return;}
      const r=await pool.query("UPDATE arcana_mb_orders SET state='rejected',reviewed=now(),reviewer=$2,reason=$3 WHERE code=$1 AND state='review'",[code,uid,reason]);
      res.status(r.rowCount?200:409).json({ok:!!r.rowCount});return;
    }
    const ref=typeof reference==='string'?reference.trim().toUpperCase():'';
    const o=(await pool.query("SELECT * FROM arcana_mb_orders WHERE code=$1 AND state='review'",[code])).rows[0];
    if(!o||action!=='approve'||!matchesTransfer(code,o.amount,amount,req.body.memo,ref)){res.status(409).json({error:'Kiểm tra nội dung chuyển khoản, mã giao dịch MB, số tiền và trạng thái đơn.'});return;}
    if((await pool.query("SELECT 1 FROM arcana_mb_orders WHERE reference=$1",[ref])).rowCount){res.status(409).json({error:'Mã giao dịch MB đã được dùng cho đơn khác.'});return;}
    const eligible=await economy.checkPurchaseEligibility(o.uid,o.plan);
    if(!eligible.ok){res.status(409).json({error:eligible.errorVi});return;}
    await economy.activatePaidPlanAtomic({userId:o.uid,packageId:o.plan,durationDays:o.days,fiveHourLimitSnapshot:o.five,weeklyLimitSnapshot:o.weekly,
      claimPayment:async client=>{
        const r=await client.query("UPDATE arcana_mb_orders SET state='paid',reference=$2,reviewer=$3,reviewed=now() WHERE code=$1 AND state='review' AND amount=$4 AND uid=$5",[code,ref,uid,amount,o.uid]);
        if(r.rowCount!==1)throw Error('Order already reviewed');
      }});
    res.json({ok:true});
  });
  return true;
}
