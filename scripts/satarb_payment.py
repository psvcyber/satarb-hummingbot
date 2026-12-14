"""Customer wallet JSON-RPC over local IPC. No key material or transaction submission."""

import base64
import json
import os
import re
import secrets
import socket
import sqlite3
import time
from pathlib import Path

URL = "https://satarb.globalbtc.workers.dev/v1/report"
NETWORK = "eip155:8453"
USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913"
FEE = 20000
TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"
USED = "0x98de503528ee59b575ef0c0a2576a82497bfc029a5685b209e9ec333479b10a5"


def require(ok):
    if not ok:
        raise ValueError("SATARB payment validation failed")


def address(value):
    require(re.fullmatch("0x[a-fA-F0-9]{40}", value) and int(value, 16))
    return value.lower()


def encode(data):
    return base64.b64encode(json.dumps(data, separators=(",", ":")).encode()).decode()


def decode(headers, name):
    raw = headers.get(name, "")
    require(0 < len(raw) <= 32768)
    return json.loads(base64.b64decode(raw, validate=True))


def parse_challenge(headers, recipient):
    data = decode(headers, "PAYMENT-REQUIRED")
    require(data.get("x402Version") == 2 and data["resource"]["url"] == URL)
    for item in data["accepts"]:
        if (
            item.get("scheme") == "exact"
            and item.get("network") == NETWORK
            and item.get("asset", "").lower() == USDC
            and item.get("amount") == str(FEE)
            and address(item.get("payTo", "")) == address(recipient)
            and type(item.get("maxTimeoutSeconds")) is int
            and 1 <= item["maxTimeoutSeconds"] <= 300
            and item.get("extra") == {"name": "USD Coin", "version": "2"}
        ):
            return item
    raise ValueError("No matching Base USDC offer")


def rpc(method, params):
    path = os.environ["SATARB_WALLET_IPC"]
    require(os.path.isabs(path))
    req = {"jsonrpc": "2.0", "id": 1, "method": method, "params": params}
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as client:
        client.settimeout(20)
        client.connect(path)
        client.sendall(json.dumps(req).encode() + b"\n")
        with client.makefile("rb") as stream:
            reply = json.loads(stream.readline(2000001))
    require(reply.get("id") == 1 and "error" not in reply)
    return reply["result"]


def fields(**types):
    return [{"name": k, "type": v} for k, v in types.items()]


def signature(item, payer, nonce):
    now = int(time.time())
    auth = {
        "from": payer,
        "to": item["payTo"],
        "value": str(FEE),
        "validAfter": str(now - 10),
        "validBefore": str(now + item["maxTimeoutSeconds"]),
        "nonce": nonce,
    }
    typed = {
        "types": {
            "EIP712Domain": fields(
                name="string",
                version="string",
                chainId="uint256",
                verifyingContract="address",
            ),
            "TransferWithAuthorization": fields(
                **{"from": "address", "to": "address"},
                value="uint256",
                validAfter="uint256",
                validBefore="uint256",
                nonce="bytes32",
            ),
        },
        "primaryType": "TransferWithAuthorization",
        "domain": dict(item["extra"], chainId=8453, verifyingContract=USDC),
        "message": auth,
    }
    sig = rpc("eth_signTypedData_v4", [payer, json.dumps(typed)])
    require(re.fullmatch("0x[0-9a-fA-F]{130}", sig))
    return encode(
        {
            "x402Version": 2,
            "resource": {"url": URL},
            "accepted": item,
            "payload": {"signature": sig, "authorization": auth},
        }
    )


def verify(tx, payer, recipient, nonce):
    require(re.fullmatch("0x[0-9a-fA-F]{64}", tx))
    require(rpc("eth_chainId", []) == "0x2105")
    receipt = rpc("eth_getTransactionReceipt", [tx])
    require(receipt and receipt["transactionHash"] == tx and receipt["status"] == "0x1")
    height = receipt["blockNumber"]
    finalized = rpc("eth_getBlockByNumber", ["finalized", False])
    require(int(height, 16) <= int(finalized["number"], 16))
    require(
        rpc("eth_getBlockByNumber", [height, False])["hash"] == receipt["blockHash"]
    )
    logs = [
        log
        for log in receipt["logs"]
        if log["address"].lower() == USDC and not log.get("removed")
    ]
    sender = "0x" + payer[2:].zfill(64)
    target = "0x" + recipient[2:].zfill(64)
    require(any(log["topics"] == [USED, sender, nonce] for log in logs))
    outgoing = [log for log in logs if log["topics"][:2] == [TRANSFER, sender]]
    require(
        len(outgoing) == 1
        and outgoing[0]["topics"] == [TRANSFER, sender, target]
        and int(outgoing[0]["data"], 16) == FEE
    )


def purchase(post, body, order, payer, recipient, limit):
    payer, recipient = address(payer), address(recipient)
    require(payer != recipient and re.fullmatch("[a-zA-Z0-9_-]{8,80}", order))
    require(type(limit) is int and limit >= FEE)
    directory = Path.home() / ".satarb"
    directory.mkdir(mode=0o700, exist_ok=True)
    db = sqlite3.connect(directory / "orders.sqlite")
    try:
        with db:
            db.execute(
                "CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,payer TEXT,recipient TEXT,nonce TEXT,tx TEXT UNIQUE,verified INTEGER,report TEXT)"
            )
            db.execute("BEGIN IMMEDIATE")
            count = db.execute(
                "SELECT COUNT(*) FROM orders WHERE payer=?", (payer,)
            ).fetchone()[0]
            require((count + 1) * FEE <= limit)
            nonce = "0x" + secrets.token_hex(32)
            db.execute(
                "INSERT INTO orders VALUES(?,?,?,?,NULL,NULL,NULL)",
                (order, payer, recipient, nonce),
            )
        status, headers, _ = post(body, order, None)
        require(status == 402)
        item = parse_challenge(headers, recipient)
        require(rpc("eth_chainId", []) == "0x2105")
        status, headers, report = post(body, order, signature(item, payer, nonce))
        require(status == 200 and isinstance(report, dict) and report)
        settlement = decode(headers, "PAYMENT-RESPONSE")
        require(
            settlement.get("success") is True
            and settlement["network"] == NETWORK
            and address(settlement["payer"]) == payer
        )
        tx = settlement["transaction"]
        with db:
            db.execute(
                "UPDATE orders SET tx=?,report=? WHERE id=?",
                (tx, json.dumps(report, allow_nan=False), order),
            )
        verify(tx, payer, recipient, nonce)
        with db:
            db.execute(
                "UPDATE orders SET verified=? WHERE id=?", (int(time.time()), order)
            )
        return report
    finally:
        db.close()


def reconcile(order):
    """Read-only RPC recheck after finality. Never requests a new signature."""
    db = sqlite3.connect(Path.home() / ".satarb" / "orders.sqlite")
    try:
        payer, recipient, nonce, tx, report = db.execute(
            "SELECT payer,recipient,nonce,tx,report FROM orders WHERE id=?", (order,)
        ).fetchone()
        require(tx)
        verify(tx, payer, recipient, nonce)
        with db:
            db.execute(
                "UPDATE orders SET verified=COALESCE(verified,?) WHERE id=?",
                (int(time.time()), order),
            )
        return json.loads(report)
    finally:
        db.close()
