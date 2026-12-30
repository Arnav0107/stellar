import {
  Account,
  BASE_FEE,
  Contract,
  Networks,
  TransactionBuilder,
  Address,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import {
  SCALE_7,
  TRUE_PRICES,
  assetStellar,
  getChainNowS,
  getRpc,
  hasOpenLiquidationAuction,
  i128ScVal,
  loadDeployment,
  loadKeypair,
  readPoolUserState,
  resetAllMockFeeds,
  setFeedPrice,
  simulateView,
  submitContractCall,
  submitOp,
  u64ScVal,
  withRetry,
  writeResultJson,
} from "./lib.mjs";
import { evaluateBlackoutVerdict } from "./verdict.mjs";

const COLLATERAL_TXLM = 100_000n;
const BORROW_TUSDC = 5_000n;
const RESERVE_TUSDC = 1_500n;
const NORMAL_TRIGGER_HF_7 = 11_000_000n; // 1.10
const TARGET_HF_7 = 16_000_000n; // 1.60
const MAX_REPAY_7 = 5_000n * SCALE_7;
const TIP_BPS = 50; // 0.50%
const DAILY_CAP_7 = 20_000n * SCALE_7;

const BLACKOUT_TRIGGER_HF_7 = 13_000_000n; // 1.30
const BLACKOUT_MAX_REPAY_7 = 850n * SCALE_7; // ~HF 1.45 at $0.080
const BLACKOUT_EXPIRY_S = 3_600n;
const BLACKOUT_COOLDOWN_S = 0n;

const PRE_BLACKOUT_TXLM_14 = 8_000_000_000_000n; // $0.080 -> HF 1.20
const POST_BLACKOUT_TXLM_14 = 6_400_000_000_000n; // $0.064 (-20%)

async function simulateContractCall(server, dep, callerPub, contractId, method, ...args) {
  const acct = new Account(callerPub, "0");
  const chainNowS = await getChainNowS(server);
  const tx = new TransactionBuilder(acct, {
    fee: BASE_FEE,
    networkPassphrase: dep.networkPassphrase || Networks.TESTNET,
    timebounds: { minTime: 0, maxTime: chainNowS + 120 },
  })
    .addOperation(new Contract(contractId).call(method, ...args))
    .build();

  const sim = await withRetry(() => server.simulateTransaction(tx), {
    label: `simulate(${method})`,
  });
  if (rpc.Api.isSimulationError(sim)) {
    return { succeeded: false, error: sim.error };
  }
  const retval = sim.result?.retval ? scValToNative(sim.result.retval) : null;
  return { succeeded: true, value: retval };
}

async function getOrCreateShieldV2(server, dep, ownerKp, label, recordStep) {
  const factoryId = dep.contracts.shieldFactoryV2;
  if (!factoryId) {
    throw new Error(
      "Missing contracts.shieldFactoryV2 in deployments/testnet.json. Run scripts/deploy-shield-v2.mjs first."
    );
  }
  const ownerPub = ownerKp.publicKey();
  const poolBId = dep.pools.B.id;
  const oracleId = dep.contracts.bulwarkOracle;
  const tUsdcSac = dep.mockTokens.tUSDC.sac;

  const existing = await simulateView(
    server,
    ownerPub,
    factoryId,
    "shield_of",
    Address.fromString(ownerPub).toScVal(),
    Address.fromString(poolBId).toScVal()
  );

  if (existing) {
    recordStep(`factory_lookup_${label}`, {
      shieldId: existing,
      detail: `Reused ${label} Shield ${existing} from ShieldFactory V2`,
    });
    return existing;
  }

  const createRes = await submitContractCall(
    server,
    dep,
    ownerKp,
    factoryId,
    "create",
    Address.fromString(ownerPub).toScVal(),
    Address.fromString(poolBId).toScVal(),
    Address.fromString(oracleId).toScVal(),
    Address.fromString(tUsdcSac).toScVal(),
    i128ScVal(NORMAL_TRIGGER_HF_7),
    i128ScVal(TARGET_HF_7),
    i128ScVal(MAX_REPAY_7),
    xdr.ScVal.scvU32(TIP_BPS),
    i128ScVal(DAILY_CAP_7)
  );
  const shieldId = createRes.rawReturnValue
    ? scValToNative(createRes.rawReturnValue)
    : await simulateView(
        server,
        ownerPub,
        factoryId,
        "shield_of",
        Address.fromString(ownerPub).toScVal(),
        Address.fromString(poolBId).toScVal()
      );
  recordStep(`factory_create_${label}`, {
    txHash: createRes.txHash,
    explorerUrl: createRes.explorerUrl,
    shieldId,
    detail: `Created ${label} Shield ${shieldId} via ShieldFactory V2`,
  });
  return shieldId;
}

async function readShieldSnapshot(server, dep, callerPub, shieldId, label) {
  const poolBId = dep.pools.B.id;
  const oracleId = dep.contracts.bulwarkOracle;
  const tXlmSac = dep.mockTokens.tXLM.sac;

  const [positions, usdcRes, xlmRes, reserveRaw, lastprice, tier] = await Promise.all([
    simulateView(server, callerPub, poolBId, "get_positions", Address.fromString(shieldId).toScVal()),
    simulateView(server, callerPub, poolBId, "get_reserve", Address.fromString(dep.mockTokens.tUSDC.sac).toScVal()),
    simulateView(server, callerPub, poolBId, "get_reserve", Address.fromString(dep.mockTokens.tXLM.sac).toScVal()),
    simulateView(server, callerPub, shieldId, "get_reserve"),
    simulateView(server, callerPub, oracleId, "lastprice", assetStellar(tXlmSac)),
    simulateView(server, callerPub, oracleId, "tier", assetStellar(tXlmSac)),
  ]);

  let hf = null;
  let healthOk = true;
  try {
    const h = await simulateView(server, callerPub, shieldId, "health");
    hf = h !== null && h !== undefined ? Number(BigInt(h)) / 1e7 : null;
  } catch {
    healthOk = false;
    hf = null;
  }

  const getMapVal = (m, idx) => {
    if (!m) return 0n;
    if (m instanceof Map) return BigInt(m.get(idx) ?? m.get(String(idx)) ?? 0);
    return BigInt(m[idx] ?? m[String(idx)] ?? 0);
  };
  const dBal = getMapVal(positions?.liabilities, 1);
  const bBal = getMapVal(positions?.collateral, 2);
  const dRate = BigInt(usdcRes?.data?.d_rate ?? 1_000_000_000_000n);
  const bRate = BigInt(xlmRes?.data?.b_rate ?? 1_000_000_000_000n);

  const debt = Number((dBal * dRate) / 1_000_000_000_000n) / 1e7;
  const collateral = Number((bBal * bRate) / 1_000_000_000_000n) / 1e7;
  const reserve = Number(BigInt(reserveRaw)) / 1e7;
  const priceAvailable = lastprice !== null && lastprice !== undefined;
  const priceUsd = priceAvailable ? Number(lastprice.price) / 1e14 : null;

  return {
    label,
    shieldId,
    hf,
    healthOk,
    debt,
    collateral,
    reserve,
    priceAvailable,
    priceUsd,
    oracleTier: Number(tier),
  };
}

async function logPreStepState(server, dep, callerPub, shieldA, shieldB, stepName, log) {
  const [a, b] = await Promise.all([
    readShieldSnapshot(server, dep, callerPub, shieldA, "A"),
    readShieldSnapshot(server, dep, callerPub, shieldB, "B"),
  ]);
  const fmt = (s) =>
    `Shield ${s.label}: HF=${s.hf !== null ? s.hf.toFixed(4) : s.healthOk ? "none" : "unavailable"} debt=${s.debt.toFixed(2)} reserve=${s.reserve.toFixed(2)} priceAvailable=${s.priceAvailable}`;
  log(`  [pre:${stepName}] ${fmt(a)} | ${fmt(b)}`);
  return { a, b };
}

async function prepareCleanShield(server, dep, ownerKp, shieldId, blackoutOn, label, recordStep) {
  const ownerPub = ownerKp.publicKey();
  const poolBId = dep.pools.B.id;
  const tXlmSac = dep.mockTokens.tXLM.sac;
  const tUsdcSac = dep.mockTokens.tUSDC.sac;

  const paused = Boolean(await simulateView(server, ownerPub, shieldId, "is_paused"));
  if (paused) {
    const uRes = await submitContractCall(server, dep, ownerKp, shieldId, "unpause");
    recordStep(`unpause_${label}`, { txHash: uRes.txHash, explorerUrl: uRes.explorerUrl });
  }

  const cfg = await simulateView(server, ownerPub, shieldId, "get_config");
  if (
    BigInt(cfg.trigger_hf) !== NORMAL_TRIGGER_HF_7 ||
    BigInt(cfg.target_hf) !== TARGET_HF_7 ||
    BigInt(cfg.max_repay) !== MAX_REPAY_7 ||
    Number(cfg.tip_bps) !== TIP_BPS ||
    BigInt(cfg.daily_cap) !== DAILY_CAP_7
  ) {
    const pRes = await submitContractCall(
      server,
      dep,
      ownerKp,
      shieldId,
      "set_params",
      i128ScVal(NORMAL_TRIGGER_HF_7),
      i128ScVal(TARGET_HF_7),
      i128ScVal(MAX_REPAY_7),
      xdr.ScVal.scvU32(TIP_BPS),
      i128ScVal(DAILY_CAP_7)
    );
    recordStep(`set_params_${label}`, { txHash: pRes.txHash, explorerUrl: pRes.explorerUrl });
  }

  // Delete open liquidation auction if one exists on Pool B from an earlier test
  const hasAuction = await hasOpenLiquidationAuction(server, poolBId, shieldId);
  if (hasAuction) {
    const delOp = new Contract(poolBId)
      .call(
        "submit",
        Address.fromString(ownerPub).toScVal(),
        Address.fromString(ownerPub).toScVal(),
        Address.fromString(ownerPub).toScVal(),
        xdr.ScVal.scvVec([
          xdr.ScVal.scvMap([
            new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol("address"), val: Address.fromString(shieldId).toScVal() }),
            new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol("amount"), val: i128ScVal(0n) }),
            new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol("request_type"), val: xdr.ScVal.scvU32(9) }),
          ]),
        ])
      )
      .toXDR("base64");
    const delRes = await submitOp(server, dep, ownerKp, delOp);
    recordStep(`cleanup_auction_${label}`, { txHash: delRes.txHash, explorerUrl: delRes.explorerUrl });
  }

  const state = await readPoolUserState(dep, poolBId, shieldId);
  const priorDebt = state.positions?.tUSDC?.liabilities || 0;
  if (priorDebt > 0.01) {
    const repayAmt = BigInt(Math.ceil((priorDebt + 5) * 1e7));
    const rRes = await submitContractCall(
      server,
      dep,
      ownerKp,
      shieldId,
      "repay",
      Address.fromString(tUsdcSac).toScVal(),
      i128ScVal(repayAmt)
    );
    recordStep(`cleanup_debt_${label}`, { txHash: rRes.txHash, explorerUrl: rRes.explorerUrl });
  }

  const afterRepayState = await readPoolUserState(dep, poolBId, shieldId);
  const priorColl = afterRepayState.positions?.tXLM?.collateral || 0;
  if (priorColl > 0.01) {
    const wAmt = BigInt(Math.floor(priorColl * 1e7));
    const wRes = await submitContractCall(
      server,
      dep,
      ownerKp,
      shieldId,
      "withdraw_collateral",
      Address.fromString(tXlmSac).toScVal(),
      i128ScVal(wAmt)
    );
    recordStep(`cleanup_coll_${label}`, { txHash: wRes.txHash, explorerUrl: wRes.explorerUrl });
  }

  const targetRes7 = RESERVE_TUSDC * SCALE_7;
  const curRes7 = BigInt(await simulateView(server, ownerPub, shieldId, "get_reserve"));
  if (curRes7 < targetRes7) {
    const dRes = await submitContractCall(
      server,
      dep,
      ownerKp,
      shieldId,
      "deposit_reserve",
      i128ScVal(targetRes7 - curRes7)
    );
    recordStep(`deposit_reserve_${label}`, { txHash: dRes.txHash, explorerUrl: dRes.explorerUrl });
  } else if (curRes7 > targetRes7) {
    const wRes = await submitContractCall(
      server,
      dep,
      ownerKp,
      shieldId,
      "withdraw_reserve",
      i128ScVal(curRes7 - targetRes7)
    );
    recordStep(`trim_reserve_${label}`, { txHash: wRes.txHash, explorerUrl: wRes.explorerUrl });
  }

  const bRes = await submitContractCall(
    server,
    dep,
    ownerKp,
    shieldId,
    "set_blackout",
    xdr.ScVal.scvBool(blackoutOn),
    i128ScVal(BLACKOUT_TRIGGER_HF_7),
    i128ScVal(BLACKOUT_MAX_REPAY_7),
    u64ScVal(BLACKOUT_EXPIRY_S),
    u64ScVal(BLACKOUT_COOLDOWN_S)
  );
  recordStep(`set_blackout_${label}`, {
    txHash: bRes.txHash,
    explorerUrl: bRes.explorerUrl,
    detail: `Shield ${label} Blackout Repay ${blackoutOn ? "ON (trigger 1.30, max 850)" : "OFF"}`,
  });

  const sRes = await submitContractCall(
    server,
    dep,
    ownerKp,
    shieldId,
    "supply_collateral",
    Address.fromString(tXlmSac).toScVal(),
    i128ScVal(COLLATERAL_TXLM * SCALE_7)
  );
  recordStep(`supply_collateral_${label}`, {
    txHash: sRes.txHash,
    explorerUrl: sRes.explorerUrl,
    detail: `Shield ${label} supplied 100,000 tXLM`,
  });

  const brRes = await submitContractCall(
    server,
    dep,
    ownerKp,
    shieldId,
    "borrow",
    Address.fromString(tUsdcSac).toScVal(),
    i128ScVal(BORROW_TUSDC * SCALE_7)
  );
  recordStep(`borrow_${label}`, {
    txHash: brRes.txHash,
    explorerUrl: brRes.explorerUrl,
    detail: `Shield ${label} borrowed 5,000 tUSDC`,
  });
}

async function setAllTxlmFeeds(server, dep, aliceKp, price14) {
  const tXlmSac = dep.mockTokens.tXLM.sac;
  const feeds = [
    dep.contracts.chaosFeed,
    dep.contracts.refFeed1,
    dep.contracts.refFeed2,
  ];
  const txs = [];
  for (const feed of feeds) {
    const r = await setFeedPrice(server, dep, aliceKp, feed, "tXLM", tXlmSac, price14);
    txs.push(r.txHash);
  }
  return txs;
}

async function clearTwoTxlmFeeds(server, dep, aliceKp) {
  const tXlmSac = dep.mockTokens.tXLM.sac;
  const adminScVal = Address.fromString(aliceKp.publicKey()).toScVal();
  const txs = [];
  for (const feed of [dep.contracts.refFeed1, dep.contracts.refFeed2]) {
    for (const a of [xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Other"), xdr.ScVal.scvSymbol("tXLM")]), assetStellar(tXlmSac)]) {
      const r = await submitContractCall(server, dep, aliceKp, feed, "clear", adminScVal, a);
      txs.push(r.txHash);
    }
  }
  return txs;
}

async function main() {
  const dep = loadDeployment();
  const server = getRpc(dep);
  const aliceKp = loadKeypair("alice");
  const bobKp = loadKeypair("bob");
  const alicePub = aliceKp.publicKey();

  const poolBId = dep.pools.B.id;
  const tXlmSac = dep.mockTokens.tXLM.sac;
  const tUsdcSac = dep.mockTokens.tUSDC.sac;

  const steps = [];
  const log = (msg) => console.log(msg);
  const recordStep = (label, data = {}) => {
    steps.push({ ts: new Date().toISOString(), label, ...data });
    log(
      `[${label}]${data.txHash ? ` tx=${data.txHash}` : ""}${data.detail ? ` — ${data.detail}` : ""}`
    );
  };

  log("\n=== Blackout Repay Replay — Pool B (Shield A OFF vs Shield B ON) ===");

  try {
    // Reset feeds to true prices ($0.118) for clean position setup
    await resetAllMockFeeds(server, dep, aliceKp, log);
    recordStep("reset_feeds", { detail: "Reset mock feeds to true prices ($0.118 tXLM)" });

    const shieldA = await getOrCreateShieldV2(server, dep, aliceKp, "A", recordStep);
    const shieldB = await getOrCreateShieldV2(server, dep, bobKp, "B", recordStep);

    await prepareCleanShield(server, dep, aliceKp, shieldA, false, "A", recordStep);
    await prepareCleanShield(server, dep, bobKp, shieldB, true, "B", recordStep);

    // Step 1: Lower tXLM to $0.080 so both positions sit at ~HF 1.20
    await setAllTxlmFeeds(server, dep, aliceKp, PRE_BLACKOUT_TXLM_14);
    const preRecord = await logPreStepState(server, dep, alicePub, shieldA, shieldB, "record_health", log);
    recordStep("open_positions_120", {
      hfA: preRecord.a.hf,
      hfB: preRecord.b.hf,
      detail: `Both Shields at $0.080 tXLM (HF A=${preRecord.a.hf?.toFixed(4)}, HF B=${preRecord.b.hf?.toFixed(4)})`,
    });

    // Step 2: record_health on B
    const recRes = await submitContractCall(server, dep, aliceKp, shieldB, "record_health");
    const recHf = recRes.rawReturnValue ? Number(BigInt(scValToNative(recRes.rawReturnValue))) / 1e7 : null;
    recordStep("record_health", {
      txHash: recRes.txHash,
      explorerUrl: recRes.explorerUrl,
      recordedHf: recHf,
      detail: `Recorded HF=${recHf?.toFixed(4)} on Shield B`,
    });

    // Step 3: Trigger blackout (clear 2 of 3 mock feeds) and show defend() failing on B
    await logPreStepState(server, dep, alicePub, shieldA, shieldB, "blackout", log);
    await clearTwoTxlmFeeds(server, dep, aliceKp);
    const preDefend = await logPreStepState(server, dep, alicePub, shieldA, shieldB, "defend_fail", log);

    const defendSim = await simulateContractCall(
      server,
      dep,
      alicePub,
      shieldB,
      "defend",
      Address.fromString(alicePub).toScVal()
    );
    const defendFailed = !defendSim.succeeded;
    recordStep("blackout_and_defend_fail", {
      txHash: "rejected in simulation",
      priceAvailable: preDefend.b.priceAvailable,
      error: defendSim.error || null,
      detail: `Bulwark RED (priceAvailable=${preDefend.b.priceAvailable}); defend() rejected in simulation`,
    });

    // Step 4: blackout_repay on B
    await logPreStepState(server, dep, alicePub, shieldA, shieldB, "blackout_repay", log);
    const brRes = await submitContractCall(
      server,
      dep,
      aliceKp,
      shieldB,
      "blackout_repay",
      Address.fromString(alicePub).toScVal()
    );
    const brOut = brRes.rawReturnValue ? scValToNative(brRes.rawReturnValue) : null;
    const blackoutRepaid = brOut?.repaid !== undefined ? Number(brOut.repaid) / 1e7 : 0;
    const blackoutTip = brOut?.tip !== undefined ? Number(brOut.tip) / 1e7 : 0;
    recordStep("blackout_repay", {
      txHash: brRes.txHash,
      explorerUrl: brRes.explorerUrl,
      repaid: blackoutRepaid,
      tip: blackoutTip,
      detail: `blackout_repay on B repaid=${blackoutRepaid.toFixed(2)} tUSDC, tip=${blackoutTip.toFixed(2)} tUSDC`,
    });

    // Step 5: Restore feeds at 20% lower price ($0.064)
    await logPreStepState(server, dep, alicePub, shieldA, shieldB, "restore_20pct_lower", log);
    await setAllTxlmFeeds(server, dep, aliceKp, POST_BLACKOUT_TXLM_14);
    const postRestore = await logPreStepState(server, dep, alicePub, shieldA, shieldB, "liquidation_check", log);
    recordStep("restore_feeds_lower", {
      hfA: postRestore.a.hf,
      hfB: postRestore.b.hf,
      debtA: postRestore.a.debt,
      debtB: postRestore.b.debt,
      detail: `Feeds restored at $0.064 (-20%): HF A=${postRestore.a.hf?.toFixed(4)}, HF B=${postRestore.b.hf?.toFixed(4)}`,
    });

    // Step 6: Simulate liquidation auction on both BEFORE any defend()
    const bidVec = xdr.ScVal.scvVec([Address.fromString(tUsdcSac).toScVal()]);
    const lotVec = xdr.ScVal.scvVec([Address.fromString(tXlmSac).toScVal()]);

    const auctionASim = await simulateContractCall(
      server,
      dep,
      alicePub,
      poolBId,
      "new_auction",
      xdr.ScVal.scvU32(0),
      Address.fromString(shieldA).toScVal(),
      bidVec,
      lotVec,
      xdr.ScVal.scvU32(50)
    );
    const auctionBSim = await simulateContractCall(
      server,
      dep,
      alicePub,
      poolBId,
      "new_auction",
      xdr.ScVal.scvU32(0),
      Address.fromString(shieldB).toScVal(),
      bidVec,
      lotVec,
      xdr.ScVal.scvU32(50)
    );

    recordStep("liquidation_check", {
      auctionASucceeded: auctionASim.succeeded,
      auctionBSucceeded: auctionBSim.succeeded,
      auctionATx: auctionASim.succeeded ? "simulated (succeeded)" : "rejected in simulation",
      auctionBTx: auctionBSim.succeeded ? "simulated (succeeded)" : "rejected in simulation",
      auctionBError: auctionBSim.error || null,
      detail: `Auction simulation: Shield A=${auctionASim.succeeded ? "LIQUIDATABLE" : "SAFE"}, Shield B=${auctionBSim.succeeded ? "LIQUIDATABLE" : "SAFE (rejected in simulation)"}`,
    });

    const verdict = evaluateBlackoutVerdict({
      defendFailed,
      blackoutRepaid,
      auctionASucceeded: auctionASim.succeeded,
      auctionBSucceeded: auctionBSim.succeeded,
    });

    const result = {
      scenario: "BlackoutRepay",
      name: "Blackout Repay (Shield A OFF vs Shield B ON)",
      pool: "B",
      poolId: poolBId,
      oracle: dep.contracts.bulwarkOracle,
      factoryV2Id: dep.contracts.shieldFactoryV2,
      ranAt: new Date().toISOString(),
      verdict,
      shieldA: {
        shieldId: shieldA,
        owner: alicePub,
        blackoutEnabled: false,
        hfInitial: preRecord.a.hf,
        hfAfterRestore: postRestore.a.hf,
        debtInitial: preRecord.a.debt,
        debtAfter: postRestore.a.debt,
        reserveInitial: preRecord.a.reserve,
        reserveAfter: postRestore.a.reserve,
        auctionSucceeded: auctionASim.succeeded,
        auctionOutcome: auctionASim.succeeded ? "LIQUIDATABLE" : "SAFE",
      },
      shieldB: {
        shieldId: shieldB,
        owner: bobKp.publicKey(),
        blackoutEnabled: true,
        hfInitial: preRecord.b.hf,
        recordedHf: recHf,
        hfAfterRestore: postRestore.b.hf,
        debtInitial: preRecord.b.debt,
        debtAfter: postRestore.b.debt,
        reserveInitial: preRecord.b.reserve,
        reserveAfter: postRestore.b.reserve,
        repaid: blackoutRepaid,
        tip: blackoutTip,
        recordHealthTx: recRes.txHash,
        blackoutRepayTx: brRes.txHash,
        defendRejectedNote: "rejected in simulation",
        auctionSucceeded: auctionBSim.succeeded,
        auctionRejectedNote: "rejected in simulation",
        auctionOutcome: auctionBSim.succeeded ? "LIQUIDATABLE" : "SAFE",
      },
      steps,
    };

    if (verdict !== "BLACKOUT PROTECTED") {
      const failPath = writeResultJson("blackout.failed.json", result);
      throw new Error(`Blackout replay did not pass (verdict=${verdict}). Saved: ${failPath}`);
    }

    const outPath = writeResultJson("blackout.json", result);
    log(`\nVerdict (Blackout Repay): ${verdict}`);
    log(`  Shield A (OFF): HF ${preRecord.a.hf?.toFixed(4)} -> ${postRestore.a.hf?.toFixed(4)} (${result.shieldA.auctionOutcome})`);
    log(`  Shield B (ON):  HF ${preRecord.b.hf?.toFixed(4)} -> ${postRestore.b.hf?.toFixed(4)}, repaid=${blackoutRepaid.toFixed(2)} (${result.shieldB.auctionOutcome})`);
    log(`  Saved: ${outPath}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("BLACKOUT REPLAY FAILED:", msg);
    writeResultJson("blackout.failed.json", {
      scenario: "BlackoutRepay",
      ranAt: new Date().toISOString(),
      verdict: "FAILED TO RUN",
      error: msg,
      steps,
    });
    process.exitCode = 1;
  } finally {
    log("\n=== Restoring mock feeds to true prices ===");
    try {
      await resetAllMockFeeds(server, dep, aliceKp, log);
    } catch (rErr) {
      console.error("WARN: failed to restore mock feeds:", rErr instanceof Error ? rErr.message : String(rErr));
      process.exitCode = 1;
    }
  }
}

main();
