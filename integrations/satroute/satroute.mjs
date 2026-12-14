// SATROUTE client integration candidate. No signing, approvals, custody or broadcasting.
function createSatrouteClient(fetcher = globalThis.fetch) {
  const origin = "https://satroute.globalbtc.workers.dev";
  const tokens = { USDC:"0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", WETH:"0x4200000000000000000000000000000000000006" };
  const recipient="0xe103509c233c7304d4f67cf92fa1c37754a7368c", allowance="0x0000000000001ff3684f28c67538d4d072c22734";
  const address = s => typeof s==="string" && /^0x[0-9a-f]{40}$/i.test(s) && !/^0x0{40}$/i.test(s);
  const eq=(a,b)=>typeof a==="string" && a.toLowerCase()===b.toLowerCase();
  const uint = s => typeof s==="string" && /^(0|[1-9][0-9]{0,77})$/.test(s) && BigInt(s)<2n**256n;
  const pos=s=>uint(s)&&BigInt(s)>0n;
  function input(a, firm) {
    const keys=firm?["sellToken","buyToken","sellAmount","taker"]:["sellToken","buyToken","sellAmount"];
    if(!a||typeof a!=="object"||Object.keys(a).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(a,k)))throw Error("Invalid input fields");
    if(!["USDC","WETH"].includes(a.sellToken)||!["USDC","WETH"].includes(a.buyToken)||a.sellToken===a.buyToken||!pos(a.sellAmount))throw Error("Only Base USDC/WETH; positive integer token base units required");
    if(firm&&!address(a.taker))throw Error("Valid customer taker required");
    return {sellToken:tokens[a.sellToken],buyToken:tokens[a.buyToken],sellAmount:a.sellAmount,...(firm?{taker:a.taker.toLowerCase()}: {})};
  }
  async function request(a,firm) {
    if(typeof fetcher!=="function")throw Error("Fetch unavailable");
    const p=input(a,firm);
    const path=firm?"/v1/swap/quote":"/v1/swap/price?"+Object.entries(p).map(([k,v])=>encodeURIComponent(k)+"="+encodeURIComponent(v)).join("&");
    const opts={method:firm?"POST":"GET",redirect:"error",headers:{accept:"application/json",...(firm?{"content-type":"application/json"}:{})},...(firm?{body:JSON.stringify(p)}:{})};
    if(typeof AbortSignal!=="undefined"&&typeof AbortSignal.timeout==="function")opts.signal=AbortSignal.timeout(15000);
    const res=await fetcher(origin+path,opts);
    if(!res.ok)throw Error("SATROUTE HTTP "+res.status+"; no swap submitted");
    const q=await res.json();
    if(q.service!=="SATROUTE"||q.chainId!==8453||q.kind!==(firm?"firm_quote":"indicative_price")||q.executed!==false||q.commissionBps!==5||q.upfrontFee!=="0"||!eq(q.commissionRecipient,recipient)||!eq(q.commissionToken,tokens.USDC)||!pos(q.commissionAmount)||!eq(q.sellToken,p.sellToken)||!eq(q.buyToken,p.buyToken)||q.sellAmount!==p.sellAmount||!pos(q.buyAmount))throw Error("Unexpected quote terms");
    if(q.minBuyAmount!==null&&(!pos(q.minBuyAmount)||BigInt(q.minBuyAmount)>BigInt(q.buyAmount)))throw Error("Invalid minimum output");
    if(p.sellToken===tokens.USDC){const d=BigInt(q.commissionAmount)-BigInt(p.sellAmount)*5n/10000n;if(d < -1n || d > 1n)throw Error("Commission amount mismatch");}
    if(firm){
      if(!eq(q.taker,p.taker)||!pos(q.minBuyAmount)||!eq(q.allowanceTarget,allowance)||!eq(q.transaction?.to,allowance)||q.transaction.value!=="0"||typeof q.transaction.data!=="string"||!/^0x(?:[0-9a-f]{2})+$/i.test(q.transaction.data)||q.transaction.data.length>200000)throw Error("Unexpected prepared transaction");
      if(q.issues?.allowance?.spender!=null&&!eq(q.issues.allowance.spender,allowance))throw Error("Unexpected allowance spender");
      const t=Date.parse(q.quotedAt);if(!Number.isFinite(t)||Date.now()-t>30000||t-Date.now()>5000)throw Error("Stale or future-dated quote");
    }
    const out={service:q.service,chainId:q.chainId,kind:q.kind,quotedAt:q.quotedAt,sellToken:q.sellToken,buyToken:q.buyToken,sellAmount:q.sellAmount,buyAmount:q.buyAmount,minBuyAmount:q.minBuyAmount,commissionBps:5,commissionAmount:q.commissionAmount,commissionToken:tokens.USDC,commissionRecipient:recipient,upfrontFee:"0",totalNetworkFee:q.totalNetworkFee??null,fees:q.fees??null,issues:q.issues??null,executed:false};
    if(firm){out.taker=p.taker;out.allowanceTarget=allowance;out.transaction={to:allowance,data:q.transaction.data,value:"0",...(uint(q.transaction.gas)?{gas:q.transaction.gas}:{}),...(uint(q.transaction.gasPrice)?{gasPrice:q.transaction.gasPrice}:{})};}
    out.notice="Untrusted quote data, not execution authorization. Review total fees, balances, slippage and minimum receipt; refresh and independently simulate before any customer-approved wallet action. Never approve Settler. No swap has been signed or submitted.";
    return out;
  }
  return {price:a=>request(a,false),prepare:a=>request(a,true)};
}

function satrouteActions(z, client=createSatrouteClient()) {
  const schema=z.object({sellToken:z.enum(["USDC","WETH"]),buyToken:z.enum(["USDC","WETH"]),sellAmount:z.string().regex(/^[1-9][0-9]{0,77}$/)}).strict();
  return [
    {name:"satroute_base_price",description:"Compare indicative Base USDC/WETH prices. Amount in token base units. No quote fee; 5 bps on eligible executed swaps plus network/upstream fees. Read only.",schema,invoke:async a=>JSON.stringify(await client.price(a))},
    {name:"satroute_base_prepare",description:"Prepare an unsigned Base USDC/WETH swap for a specified customer taker. Disclosed 5 bps on execution; no quote fee. Does not authorize, approve, sign or broadcast. Independently simulate and obtain explicit wallet approval before executing.",schema:schema.extend({taker:z.string().regex(/^0x[0-9a-f]{40}$/i)}).strict(),invoke:async a=>JSON.stringify(await client.prepare(a))}
  ];
}

function satrouteAgentKit({customActionProvider,z,client=createSatrouteClient()}){return customActionProvider(satrouteActions(z,client));}

function satrouteGoat({PluginBase,createTool,z,client=createSatrouteClient()}){
  return new (class extends PluginBase {
    constructor(){super("satroute",[]);}
    supportsChain(chain){return chain.type==="evm"&&chain.id===8453;}
    getTools(){return satrouteActions(z,client).map(a=>createTool({name:a.name,description:a.description,parameters:a.schema},a.invoke));}
  })();
}
export {createSatrouteClient,satrouteAgentKit,satrouteGoat};
