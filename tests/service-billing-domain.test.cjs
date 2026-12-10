const assert = require('node:assert/strict');
const test = require('node:test');
const { initialPlans, bill, quoteChange, addMonths, monthKey, fraudState, validatePolicy } = require('../functions/serviceBillingDomain');
const plans = Object.fromEntries(Object.entries(initialPlans).map(([id,plan])=>[id,{...plan,id,active:true,yearlyMonths:10}]));

test('charges VND exactly for all four plans and excludes customers',()=>{
  for(const [id,plan] of Object.entries(plans)){
    assert.equal(bill(plan,{staffPeak:plan.includedStaff,orders:plan.includedOrders,customers:20000}).total,plan.monthlyPrice,id);
    assert.equal(bill(plan,{staffPeak:plan.includedStaff+2,orders:plan.includedOrders+5}).total,plan.monthlyPrice+2*plan.overStaff+5*plan.overOrder,id);
    assert.equal(bill(plan,{},'year').total,plan.monthlyPrice*10,id);
    assert.equal(bill(plan,{orders:plan.includedOrders+1},'month',true).total,plan.overOrder,id);
  }
});
test('in-year upgrade charges proportional remaining time and downgrade waits',()=>{
  const periodStart='2026-01-01T00:00:00.000Z',periodEnd='2026-01-31T00:00:00.000Z',now=new Date('2026-01-16T00:00:00.000Z');
  const account={periodStart,periodEnd,planId:'basic',cycle:'month'};
  assert.equal(quoteChange(plans.pro,plans.basic,account,'month',now).amount,125000);
  assert.equal(quoteChange(plans.basic,plans.pro,account,'month',now).effectiveAt,periodEnd);
  assert.equal(quoteChange(plans.basic,plans.trial,{},'year',now).amount,1990000);
  assert.equal(addMonths('2028-01-31T05:00:00.000Z',1),'2028-02-29T05:00:00.000Z');
  assert.equal(monthKey('2026-01-31T20:00:00.000Z'),'2026-02');
});
test('inactivity requires complete coverage and zero orders; destructive actions are excluded',()=>{
  const company={createdAtIso:'2026-01-01T01:00:00.000Z'};
  const now=new Date('2026-03-01T01:00:00.000Z');
  const policy=validatePolicy({deviceLimit:3,flagEnabled:true,flagDays:7,lockEnabled:true,lockDays:30,reviewEnabled:true,reviewDays:60});
  assert.deepEqual(fraudState(company,{completeSinceSignup:true,totalOrders:0},policy,now),{suspect:true,lock:true,review:true});
  for(const usage of [{completeSinceSignup:false,totalOrders:0},{completeSinceSignup:true,totalOrders:1},null]){
    assert.deepEqual(fraudState(company,usage,policy,now),{});
  }
  assert.throws(()=>validatePolicy({...policy,reviewDays:3}));
});
