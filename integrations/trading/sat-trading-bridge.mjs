// Independent SATARB / SATROUTE bridge. Node.js 20+. No Worker changes.
// No signing, payment submission, trade execution, or automatic polling.
// Pass the paid response from an explicitly authorized SATARB buyer client.
export const USDC = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
export const WETH = '0x4200000000000000000000000000000000000006';
const RECIPIENT = '0xe103509c233c7304d4f67cf92fa1c37754a7368c';
const ORIGIN = 'https://satroute.globalbtc.workers.dev';
const uint = x => typeof x === 'string' && /^[0-9]{1,40}$/.test(x);
const sint = x => typeof x === 'string' && /^-?[0-9]{1,41}$/.test(x);
const eq = (a,b) => typeof a === 'string' && a.toLowerCase() === b;
function requireThat(ok,msg){if(!ok)throw new Error(msg);}
export function screen(input, paidResponse, minimumNetUsdc = '1') {
  requireThat(eq(input?.token,WETH) && uint(input.usdcAmount) &&
    BigInt(input.usdcAmount)>0n && uint(input.executionCostUsdc) &&
    uint(minimumNetUsdc) && BigInt(minimumNetUsdc)>0n,'Invalid WETH input or threshold');
  const {report:r,receipt:s}=paidResponse||{};
  requireThat(s?.success===true && s.network==='eip155:8453' && s.amount==='20000' &&
    /^0x[0-9a-f]{64}$/i.test(s.transaction||''),'Missing SATARB service receipt');
  requireThat(r?.service==='SATARB' && r.chainId===8453 && uint(r.block) &&
    r.startUsdc===input.usdcAmount && r.assumedExecutionCostUsdc===input.executionCostUsdc &&
    r.reportFeeUsdc==='20000' && Array.isArray(r.routes) && r.routes.length===2,
    'Report does not match purchase input');
  const checked=r.routes.map(x=>{
    requireThat(uint(x.tokenOut)&&BigInt(x.tokenOut)>0n&&uint(x.usdcReturned)&&
      sint(x.estimatedNetAfterSuppliedCostsAndReportFee),'Invalid report route');
    const net=BigInt(x.usdcReturned)-BigInt(input.usdcAmount)-BigInt(input.executionCostUsdc)-20000n;
    requireThat(net===BigInt(x.estimatedNetAfterSuppliedCostsAndReportFee),'Report arithmetic mismatch');
    return {route:x,net};
  }).sort((a,b)=>a.net>b.net?-1:a.net<b.net?1:0);
  return {eligible:r.profitableUnderAssumptions===true&&checked[0].net>=BigInt(minimumNetUsdc),
    estimatedNetUsdc:checked[0].net.toString(),reportBlock:r.block,reportRoute:checked[0].route,
    settlementTransaction:s.transaction};
}
async function price(sell,buy,amount,fetcher){
  const url=new URL('/v1/swap/price',ORIGIN);
  url.search=new URLSearchParams({sellToken:sell,buyToken:buy,sellAmount:amount}).toString();
  const response=await fetcher(url.toString(),{redirect:'error',signal:AbortSignal.timeout(15000)});
  requireThat(response.ok,'SATROUTE price unavailable: '+response.status);
  const q=await response.json();
  requireThat(q.service==='SATROUTE'&&q.kind==='indicative_price'&&q.chainId===8453&&
    q.executed===false&&q.commissionBps===5&&eq(q.commissionRecipient,RECIPIENT)&&
    eq(q.commissionToken,USDC)&&eq(q.sellToken,sell)&&eq(q.buyToken,buy)&&
    q.sellAmount===amount&&q.upfrontFee==='0'&&uint(q.buyAmount)&&uint(q.minBuyAmount)&&
    BigInt(q.minBuyAmount)>0n&&BigInt(q.minBuyAmount)<=BigInt(q.buyAmount)&&
    uint(q.commissionAmount)&&q.fees?.integratorFee?.amount===q.commissionAmount&&
    eq(q.fees?.integratorFee?.token,USDC)&&q.issues?.simulationIncomplete===false,
    'Unexpected quote terms');
  const age=Date.now()-Date.parse(q.quotedAt);
  requireThat(Number.isFinite(age)&&age>=-5000&&age<=30000,'Stale quote');
  return q;
}
// Only previews. Separate quotes are not an atomic round trip; no executable profit claim.
export async function compare({input,paidResponse,minimumNetUsdc='1',fetcher=fetch}){
  const screened=screen(input,paidResponse,minimumNetUsdc);
  if(!screened.eligible)return {status:'no_preview',...screened,executed:false};
  const first=await price(USDC,WETH,input.usdcAmount,fetcher);
  const second=await price(WETH,USDC,first.minBuyAmount,fetcher);
  requireThat(Date.now()-Date.parse(first.quotedAt)<=30000,'First quote stale');
  const estimated=BigInt(second.minBuyAmount)-BigInt(input.usdcAmount)-
    BigInt(input.executionCostUsdc)-20000n;
  return {status:'indicative_comparison',...screened,first,second,
    conservativeIndicativeNetUsdc:estimated.toString(),
    meetsThreshold:estimated>=BigInt(minimumNetUsdc),executed:false,
    firmQuoteEndpoint:ORIGIN+'/v1/swap/quote',
    warning:'Separate indicative quotes; may select different pools from SATARB. Not an executable arbitrage or guarantee. Supplied costs must cover gas, approvals and other costs not already reflected in quotes. Fresh firm quotes and independent customer review and simulation required. Receipt is service-reported, not independently verified.'};
}
// Run: node integrations/trading/sat-trading-bridge.mjs --self-test
if(process.argv.includes('--self-test')){
  const assert=(await import('node:assert/strict')).default;
  const input={token:WETH,usdcAmount:'100000000',executionCostUsdc:'100000'};
  const route={tokenOut:'70000000000000000',usdcReturned:'100200000',estimatedNetAfterSuppliedCostsAndReportFee:'80000'};
  const paidResponse={receipt:{success:true,network:'eip155:8453',amount:'20000',transaction:'0x'+'a'.repeat(64)},
    report:{service:'SATARB',chainId:8453,block:'123',startUsdc:input.usdcAmount,assumedExecutionCostUsdc:input.executionCostUsdc,reportFeeUsdc:'20000',routes:[route,route],profitableUnderAssumptions:true}};
  assert.equal(screen(input,paidResponse).eligible,true);
  assert.equal(screen(input,paidResponse,'80001').eligible,false);
  assert.throws(()=>screen(input,{...paidResponse,receipt:{...paidResponse.receipt,amount:'1'}}));
  assert.throws(()=>screen({...input,token:USDC},paidResponse));
  const calls=[];
  const fetcher=async url=>{
    calls.push(url);const p=new URL(url).searchParams;const first=p.get('sellToken')===USDC;
    return new Response(JSON.stringify({service:'SATROUTE',kind:'indicative_price',chainId:8453,executed:false,
      commissionBps:5,commissionRecipient:RECIPIENT,commissionToken:USDC,commissionAmount:'50000',
      fees:{integratorFee:{amount:'50000',token:USDC}},sellToken:p.get('sellToken'),buyToken:p.get('buyToken'),
      sellAmount:p.get('sellAmount'),upfrontFee:'0',quotedAt:new Date().toISOString(),
      buyAmount:first?'71000000000000000':'100250000',minBuyAmount:first?'70000000000000000':'100200000',
      issues:{simulationIncomplete:false}}));
  };
  const x=await compare({input,paidResponse,fetcher});
  assert.equal(x.conservativeIndicativeNetUsdc,'80000');assert.equal(x.executed,false);
  assert.equal(calls.length,2);assert.equal(new URL(calls[1]).searchParams.get('sellAmount'),'70000000000000000');
  await compare({input,paidResponse,minimumNetUsdc:'80001',fetcher});assert.equal(calls.length,2);
  console.log('PASS: offline bridge self-test; no network or funds used.');
}
