import test from 'node:test';
import assert from 'node:assert/strict';
import {canReview,vietQR,matchesTransfer} from './mb';
import {UsageEconomyStore} from '../economy/usageEconomyStore';

test('MB VietQR encodes bank, amount, transfer content and CRC',()=>{
  assert.equal(vietQR('123456789012',19000,'ARCANA0123456789'),'00020101021238560010A0000007270126000697042201121234567890120208QRIBFTTA53037045405190005802VN62200816ARCANA012345678963044D86');
  assert.throws(()=>vietQR('123456789012',-1,'ARCANA0123456789'));
  assert.throws(()=>vietQR('123456789012',19000,'wrong'));
});
test('MB review requires Google identity even for the same address',()=>{
  const email='review.test@gmail.com';
  assert.equal(canReview({email,authProvider:'google'},email),true);
  assert.equal(canReview({email,authProvider:'email'},email),false);
  assert.equal(canReview({email:'user@gmail.com',authProvider:'google'},email),false);
});
test('MB approval and quota commit once; rejected claims roll back without resetting quota',async()=>{
  const sql:string[]=[];
  async function query(q:string){sql.push(q.trim().split(/\s/)[0]);return {rows:[],rowCount:1};}
  const store=new UsageEconomyStore({pool:{query,connect:async()=>({query,release(){}})}});
  const params={userId:'mb-qa',packageId:'arcana_mini' as const};
  const reject=async()=>{throw Error('duplicate');};
  await assert.rejects(store.activatePaidPlanAtomic({...params,claimPayment:reject}),/duplicate/);
  assert.equal((await store.getQuotaSnapshot(params.userId)).planId,'arcana_free');
  assert.ok(sql.includes('ROLLBACK'));
  const paid=await store.activatePaidPlanAtomic({...params,claimPayment:async c=>{await c.query('UPDATE mock');}});
  assert.equal(paid.planId,'arcana_mini');
  assert.equal(sql.at(-1),'COMMIT');
  await assert.rejects(store.activatePaidPlanAtomic({...params,claimPayment:reject}),/duplicate/);
  assert.equal(sql.filter(s=>s==='COMMIT').length,1);
});
test('MB approval requires exact amount, one matching memo and an independent bank reference',()=>{
  const code='ARCANA0123456789';
  const match=(memo:unknown,amount=39000,ref='FT123456')=>matchesTransfer(code,39000,amount,memo,ref);
  assert.ok(match('MB '+code.toLowerCase()+' thanh toan'));
  assert.ok(!match(code,19000));
  assert.ok(!match(code+'0'));
  assert.ok(!match(code+' ARCANA9876543210'));
  assert.ok(!match(undefined));
  assert.ok(!match(code,39000,code));
  assert.ok(!match(code,39000,'......'));
});
