// Customer-side composition only; no Worker edits, no automatic trading.
// Node 20+. Install @x402/core and @x402/evm for the real buyer client.
import {compare, WETH} from './sat-trading-bridge.mjs';
const units = x => typeof x === 'string' && /^[0-9]{1,30}$/.test(x);
const hash = x => typeof x==='string' && /^0x[0-9a-f]{64}$/i.test(x);
export async function analyzeOnce({input, minimumNetUsdc, signer, approve, fetcher=fetch, purchase}){
  if(!input || String(input.token).toLowerCase()!==WETH ||
      !units(input.usdcAmount) || BigInt(input.usdcAmount)<=0n ||
      !units(input.executionCostUsdc) || !units(minimumNetUsdc) || BigInt(minimumNetUsdc)<=0n ||
      !signer || typeof approve!=='function') throw Error('WETH input, positive minimum net in atomic USDC, signer and approval callback required');
  const request=Object.freeze({token:WETH,usdcAmount:input.usdcAmount,executionCostUsdc:input.executionCostUsdc});
  const buy=purchase ?? (await import('../satarb/x402-client.mjs')).purchaseReport;
  // No loops, retry, wallet creation, approvals of tokens, or execution.
  const result=await buy({input:request,signer,approve,fetcher});
  if(result?.status!=='settlement_reported') return {status:'purchase_not_confirmed',purchase:result,executed:false};
  const paidResponse=result.report;
  if(!hash(result.transaction)||paidResponse?.receipt?.transaction?.toLowerCase()!==result.transaction.toLowerCase()){
    return {status:'receipt_mismatch',purchase:result,executed:false,instruction:'Retain original purchase. Do not pay again.'};
  }
  try {
    const preview=await compare({input:request,paidResponse,minimumNetUsdc,fetcher});
    return {status:'report_received',purchase:result,preview,executed:false};
  } catch(error){
    // Keep the paid report available even when the free preview fails.
    return {status:'report_received_preview_unavailable',purchase:result,executed:false,
      reason:String(error.message),instruction:'Do not repurchase. Re-evaluate the existing report and fresh quotes.'};
  }
}
if(process.argv.includes('--self-test')){
  const assert=(await import('node:assert/strict')).default;
  const input={token:WETH,usdcAmount:'100000000',executionCostUsdc:'100000'};
  const transaction='0x'+'b'.repeat(64);
  const route={tokenOut:'70000000000000000',usdcReturned:'100000000',estimatedNetAfterSuppliedCostsAndReportFee:'-120000'};
  const report={receipt:{success:true,network:'eip155:8453',amount:'20000',transaction},
    report:{service:'SATARB',chainId:8453,block:'1',startUsdc:input.usdcAmount,assumedExecutionCostUsdc:input.executionCostUsdc,reportFeeUsdc:'20000',routes:[route,route],profitableUnderAssumptions:false}};
  let purchases=0,previews=0;
  const args={input,minimumNetUsdc:'10000',signer:{},approve:async()=>false,
    fetcher:async()=>{previews++;throw Error('No network allowed in test');}};
  const cancelled=await analyzeOnce({...args,purchase:async({approve})=>{
    purchases++;assert.equal(await approve({}),false);return {status:'cancelled'};}});
  assert.equal(cancelled.status,'purchase_not_confirmed');
  assert.equal(previews,0);
  const uncertain=await analyzeOnce({...args,purchase:async()=>{purchases++;return {status:'outcome_unknown'};}});
  assert.equal(uncertain.status,'purchase_not_confirmed');
  const paid=await analyzeOnce({...args,purchase:async()=>{purchases++;return {status:'settlement_reported',transaction,report};}});
  assert.equal(paid.preview.status,'no_preview');assert.equal(previews,0);
  const wrong=await analyzeOnce({...args,purchase:async()=>({status:'settlement_reported',transaction:'0x'+'c'.repeat(64),report})});
  assert.equal(wrong.status,'receipt_mismatch');
  const positiveRoute={...route,usdcReturned:'100200000',estimatedNetAfterSuppliedCostsAndReportFee:'80000'};
  const positive={...report,report:{...report.report,routes:[positiveRoute,positiveRoute],profitableUnderAssumptions:true}};
  const unavailable=await analyzeOnce({...args,purchase:async()=>({status:'settlement_reported',transaction,report:positive})});
  assert.equal(unavailable.status,'report_received_preview_unavailable');
  assert.equal(unavailable.purchase.report,positive);assert.equal(previews,1);
  assert.equal(purchases,3);
  console.log('PASS: authorized workflow offline tests; no SDK signing, network or funds used.');
}
if(process.argv.includes('--check-sdk')){
  const m=await import('../satarb/x402-client.mjs');
  if(typeof m.purchaseReport!=='function')throw Error('Buyer module unavailable');
  console.log('PASS: x402 buyer client imports successfully. No payment requested.');
}
