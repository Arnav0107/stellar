import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  Address,
  Contract,
  Operation,
  StrKey,
  hash,
  xdr,
} from "@stellar/stellar-sdk";
import {
  ROOT_DIR,
  getRpc,
  loadDeployment,
  loadKeypair,
  saveDeployment,
  simulateView,
  submitOp,
} from "../replay/lib.mjs";

const SHIELD_WASM_PATH = path.join(
  ROOT_DIR,
  "contracts/target/wasm32v1-none/release/shield_account.wasm"
);
const FACTORY_WASM_PATH = path.join(
  ROOT_DIR,
  "contracts/target/wasm32v1-none/release/shield_factory.wasm"
);

function uploadWasmCli(wasmPath, identity = "alice") {
  const out = execFileSync(
    "stellar",
    ["contract", "upload", "--wasm", wasmPath, "--source-account", identity, "--network", "testnet"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }
  ).trim();
  const lines = out.split(/\s+/).filter(Boolean);
  return lines[lines.length - 1];
}

function computeContractId(deployerPub, saltBuf, passphrase) {
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(Buffer.from(passphrase)),
      contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
        new xdr.ContractIdPreimageFromAddress({
          address: Address.fromString(deployerPub).toScAddress(),
          salt: saltBuf,
        })
      ),
    })
  );
  return StrKey.encodeContract(hash(preimage.toXDR()));
}

async function main() {
  const dep = loadDeployment();
  const server = getRpc(dep);
  const aliceKp = loadKeypair("alice");
  const alicePub = aliceKp.publicKey();
  const forceRedeploy = process.env.FORCE_REDEPLOY === "1";

  if (!fs.existsSync(SHIELD_WASM_PATH) || !fs.existsSync(FACTORY_WASM_PATH)) {
    throw new Error("Missing built WASMs. Run `cd contracts && stellar contract build` first.");
  }

  console.log("=== 1. Upload shield_account.wasm (Blackout Repay) & shield_factory.wasm ===");
  const shieldV2WasmHash = uploadWasmCli(SHIELD_WASM_PATH);
  const factoryWasmHash = uploadWasmCli(FACTORY_WASM_PATH);
  console.log("  shieldV2WasmHash:", shieldV2WasmHash);
  console.log("  factoryWasmHash: ", factoryWasmHash);

  dep.contracts = dep.contracts || {};
  dep.contracts.shieldV2WasmHash = shieldV2WasmHash;
  saveDeployment(dep);

  if (dep.contracts.shieldFactoryV2 && !forceRedeploy) {
    console.log(`\nReusing existing shieldFactoryV2: ${dep.contracts.shieldFactoryV2}`);
    const existingHash = await simulateView(
      server,
      alicePub,
      dep.contracts.shieldFactoryV2,
      "wasm_hash"
    );
    const hex = Buffer.from(existingHash).toString("hex");
    if (hex !== shieldV2WasmHash) {
      await submitOp(
        server,
        dep,
        aliceKp,
        new Contract(dep.contracts.shieldFactoryV2)
          .call("set_wasm_hash", xdr.ScVal.scvBytes(Buffer.from(shieldV2WasmHash, "hex")))
          .toXDR("base64")
      );
    }
    saveDeployment(dep);
    console.log("Done.");
    return;
  }

  console.log("\n=== 2. Deploy ShieldFactory V2 (leaves old shieldFactory untouched) ===");
  const salt = crypto.randomBytes(32);
  const factoryV2Id = computeContractId(alicePub, salt, dep.networkPassphrase);
  const deployOp = Operation.createCustomContract({
    address: Address.fromString(alicePub),
    wasmHash: Buffer.from(factoryWasmHash, "hex"),
    salt,
    constructorArgs: [
      Address.fromString(alicePub).toScVal(),
      xdr.ScVal.scvBytes(Buffer.from(shieldV2WasmHash, "hex")),
    ],
  }).toXDR("base64");

  const res = await submitOp(server, dep, aliceKp, deployOp);
  dep.contracts.shieldFactoryV2 = factoryV2Id;
  saveDeployment(dep);

  const count = await simulateView(server, alicePub, factoryV2Id, "count");
  console.log(`  deployed shieldFactoryV2: ${factoryV2Id}`);
  console.log(`  tx: ${res.txHash}`);
  console.log(`  initial count(): ${count}`);
}

main().catch((err) => {
  console.error("DEPLOY SHIELD V2 FAILED:", err);
  process.exit(1);
});
