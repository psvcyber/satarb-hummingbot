// Offline test using the installed x402 SDK, an intentionally unusable signature,
// and an in-memory HTTP transport. Never sends a request to any live server.
import assert from 'node:assert/strict';
import {purchaseReport,endpoint} from '../satarb/x402-client.mjs';
const input={token:'0x4200000000000000000000000000000000000006',usdcAmount:'100000000',executionCostUsdc:'100000'};
const recipient='0xe103509c233c7304d4f67cf92fa1c37754a7368c';
const asset='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const terms={scheme:'exact',network:'eip155:8453',amount:'20000',asset,payTo:recipient,maxTimeoutSeconds:120,extra:{name:'USD Coin',version:'2'}};
const offer={x402Version:2,resource:{url:endpoint,description:'Offline fixture',mimeType:'application/json'},accepts:[terms]};
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64');
const tx='0x'+'a'.repeat(64);
let signed=0,calls=0;
const signer={address:'0x0000000000000000000000000000000000000001',signTypedData:async data=>{
  signed++;
  assert.equal(data.domain.chainId.toString(),'8453');
  assert.equal(data.message.to.toLowerCase(),recipient);
  assert.equal(data.message.value.toString(),'20000');
  // Deliberately invalid signature; no real private key or wallet.
  return '0x'+'00'.repeat(64)+'1b';
}};
function transport(mode){
  let attempts=0;
  return async (url,init)=>{
    calls++; attempts++;
    assert.equal(url,endpoint);assert.equal(init.method,'POST');
    assert.deepEqual(JSON.parse(init.body),input);
    const h=new Headers(init.headers);
    if(attempts===1){
      assert.equal(h.has('payment-signature'),false);
      return new Response(JSON.stringify(offer),{status:402,headers:{'content-type':'application/json','PAYMENT-REQUIRED':b64(offer)}});
    }
    assert.equal(attempts,2,'Unexpected automatic retry');
    const raw=h.get('payment-signature');assert.ok(raw);
    const payload=JSON.parse(Buffer.from(raw,'base64').toString('utf8'));
    assert.equal(payload.resource.url,endpoint);
    assert.equal(payload.accepted.amount,'20000');
    assert.equal(payload.accepted.payTo.toLowerCase(),recipient);
    assert.equal(payload.payload.signature,'0x'+'00'.repeat(64)+'1b');
    if(mode==='failure')return new Response('{}',{status:503});
    const receipt={success:true,network:'eip155:8453',transaction:tx,amount:'20000',payer:signer.address};
    return new Response(JSON.stringify({report:{service:'SATARB'},receipt}),{status:200,headers:{'content-type':'application/json','PAYMENT-RESPONSE':b64(receipt)}});
  };
}
const approve=async q=>{assert.equal(q.priceUSDC,'0.02');return true;};
const fail=await purchaseReport({input,signer,approve,fetcher:transport('failure')});
assert.equal(fail.status,'delivery_unconfirmed');assert.equal(calls,2);assert.equal(signed,1);
const ok=await purchaseReport({input,signer,approve,fetcher:transport('success')});
assert.equal(ok.status,'settlement_reported');assert.equal(ok.transaction,tx);assert.equal(calls,4);assert.equal(signed,2);
console.log('PASS: x402 approved-payment payload and recovery tests; mock signature and transport only, no network or funds used.');
