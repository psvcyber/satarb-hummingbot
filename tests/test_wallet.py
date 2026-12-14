import subprocess
import unittest

from eth_utils import to_checksum_address

from scripts.satarb_payment import MERCHANT
from scripts.satarb_report import SATARBReportConfig, post, run_once
from scripts.satarb_wallet import PAGE


class Wallet(unittest.TestCase):
    def test_review_locks(self):
        self.assertEqual(to_checksum_address(MERCHANT), MERCHANT)
        with self.assertRaises(RuntimeError):
            run_once(SATARBReportConfig(authorize_payment=True))
        with self.assertRaises(RuntimeError):
            post(b"{}", "unsigned-test", "synthetic")

    def test_browser_provider(self):
        js = PAGE[
            PAGE.index("async function approve") : PAGE.index(
                "document.querySelector('#approve')"
            )
        ]
        subprocess.run(
            [
                "node",
                "-e",
                js
                + """
const assert = require('node:assert/strict');
const data = {message:{from:'0xabc'}};
async function test(){
  let chain='0x1', account='0xABC', prompts=0;
  const provider = {request:async ({method,params})=>{
    if(method==='eth_requestAccounts')return [account];
    if(method==='eth_chainId')return chain;
    assert.equal(method,'eth_signTypedData_v4');
    assert.deepEqual(params,[account,JSON.stringify(data)]);
    prompts++;
    return 'synthetic';
  }};
  await assert.rejects(approve(provider,data));
  chain='0x2105'; account='0xDEF';
  await assert.rejects(approve(provider,data));
  account='0xABC';
  assert.equal(await approve(provider,data),'synthetic');
  assert.equal(prompts,1);
}
test().catch(e=>{console.error(e);process.exitCode=1});
""",
            ],
            check=True,
            timeout=10,
        )
