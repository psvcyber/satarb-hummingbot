"""Optional Hummingbot V2 SATARB report requester. No trading or automatic payment."""
import asyncio
import base64
import json
import os
import re
import urllib.error
import urllib.request
from decimal import Decimal
from typing import Any
from uuid import uuid4

URL = 'https://satarb.globalbtc.workers.dev/v1/report'
NETWORK = 'eip155:8453'
USDC = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'
MAX_FEE = 20000

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def atomic(value):
    number = Decimal(str(value)) * 1000000
    if not number.is_finite() or number < 0 or number != number.to_integral_value():
        raise ValueError('USDC amounts must be nonnegative with at most six decimal places')
    return str(int(number))


def request_body(token, amount, execution_cost):
    if not re.fullmatch(r'0x[0-9a-fA-F]{40}', token):
        raise ValueError('Expected a Base token contract address')
    amount_atomic = atomic(amount)
    if int(amount_atomic) <= 0:
        raise ValueError('Amount must be positive')
    return {'token':token, 'usdcAmount':amount_atomic, 'executionCostUsdc':atomic(execution_cost)}


def parse_challenge(headers):
    raw = headers.get('PAYMENT-REQUIRED')
    if not raw:
        raise ValueError('Missing x402 v2 payment challenge')
    data = json.loads(base64.b64decode(raw, validate=True))
    if data.get('x402Version') != 2:
        raise ValueError('Unsupported x402 version')
    resource = data.get('resource', {}).get('url')
    if resource != URL:
        raise ValueError('Unexpected payment resource')
    accepted = []
    for item in data.get('accepts', []):
        if (item.get('scheme') == 'exact' and item.get('network') == NETWORK
            and str(item.get('asset','')).lower() == USDC
            and str(item.get('amount','')).isdigit()
            and 0 < int(item['amount']) <= MAX_FEE):
            accepted.append(item)
    if not accepted:
        raise ValueError('No Base USDC payment option within the 0.02 USDC cap')
    return accepted


def send_report(body, payment_signature=None, idempotency_key=None):
    headers = {'Content-Type':'application/json', 'Accept':'application/json',
               'User-Agent':'SATARB-Hummingbot/0.1', 'Idempotency-Key':idempotency_key or str(uuid4())}
    if payment_signature:
        headers['PAYMENT-SIGNATURE'] = payment_signature
    req = urllib.request.Request(URL, data=json.dumps(body,separators=(',',':')).encode(), headers=headers, method='POST')
    opener = urllib.request.build_opener(NoRedirect())
    try:
        response = opener.open(req, timeout=20)
    except urllib.error.HTTPError as exc:
        response = exc
    with response:
        status = response.getcode()
        if status == 402:
            return {'status':402, 'payment_options':parse_challenge(response.headers),
                    'message':'Payment required. No payment has been initiated by this adapter.'}
        if status != 200:
            return {'status':status,'message':'Report unavailable; do not create a new payment automatically.'}
        raw = response.read(2_000_001)
        if len(raw)>2_000_000:
            raise ValueError('Oversized response')
        return {'status':200,'report':json.loads(raw), 'settlement_header_present':bool(response.headers.get('PAYMENT-RESPONSE'))}

# Hummingbot is intentionally optional for offline tests.
try:
    from hummingbot.strategy.strategy_v2_base import StrategyV2Base, StrategyV2ConfigBase
except ImportError:
    StrategyV2Base = None

if StrategyV2Base is not None:
    class SATARBReportConfig(StrategyV2ConfigBase):
        script_file_name: str = os.path.basename(__file__)
        token: str = '0x4200000000000000000000000000000000000006'
        amount_usdc: Decimal = Decimal('100')
        execution_cost_usdc: Decimal = Decimal('0.10')
        request_challenge: bool = False
        # Deliberate opt-in, one unsigned call per launch. No wallet or signing.

    class SATARBReport(StrategyV2Base):
        def __init__(self, connectors, config: SATARBReportConfig):
            super().__init__(connectors, config)
            self.config = config
            self._requested = False
            self._task = None

        def on_tick(self):
            if self._requested or not self.config.request_challenge:
                return
            self._requested = True
            self._task = asyncio.create_task(self._report_once())

        async def _report_once(self):
            try:
                body = request_body(self.config.token,self.config.amount_usdc,self.config.execution_cost_usdc)
                result = await asyncio.to_thread(send_report, body)
                # Do not log payment credentials or full headers.
                self.logger().info('SATARB response status: %s; use an authorized x402 client for a paid report.', result['status'])
            except Exception as exc:
                self.logger().warning('SATARB report request failed (%s); no automatic retry.', type(exc).__name__)
