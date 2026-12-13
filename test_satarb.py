import base64, json, unittest
from scripts.satarb_report import request_body, parse_challenge, URL, NETWORK, USDC
class Tests(unittest.TestCase):
    def test_amounts(self):
        self.assertEqual(request_body('0x'+'1'*40,'100','0.1')['executionCostUsdc'],'100000')
    def test_precision(self):
        with self.assertRaises(ValueError): request_body('0x'+'1'*40,'0.0000001','0')
    def test_token(self):
        with self.assertRaises(ValueError): request_body('ETH','100','0')
    def challenge(self, fee='20000', network=NETWORK, resource=URL):
        return {'PAYMENT-REQUIRED':base64.b64encode(json.dumps({'x402Version':2,'resource':{'url':resource},'accepts':[{'scheme':'exact','network':network,'asset':USDC,'amount':fee}]}).encode()).decode()}
    def test_valid(self): self.assertEqual(parse_challenge(self.challenge())[0]['amount'],'20000')
    def test_fee(self):
        with self.assertRaises(ValueError): parse_challenge(self.challenge('20001'))
    def test_network(self):
        with self.assertRaises(ValueError): parse_challenge(self.challenge(network='eip155:1'))
    def test_resource(self):
        with self.assertRaises(ValueError): parse_challenge(self.challenge(resource='https://example.com'))
if __name__=='__main__': unittest.main()
