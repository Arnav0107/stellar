# Bulwark — Deployment Guide

## Step-by-step Stellar Testnet deployment, configuration and verification

> **Scope:** This guide describes a controlled Stellar Testnet
> deployment. It is not a mainnet guide. It separates a fresh deployment
> from recovery/reconciliation of the already deployed Oracle V2
> instance.
>
> **Critical warning:** A stale `deployments/testnet.json` may not include
> the Oracle V2 address that was deployed later. Do not run the Step 5
> deployment script until `deployments/testnet.json` is reconciled, or the
> script may deploy a second Oracle V2 instance.

------------------------------------------------------------------------

## 1. Understand what you are deploying

Bulwark is deployed in stages because its components depend on earlier
contracts.

```mermaid
flowchart TD
  A["Prepare toolchain, accounts and testnet funding"] --> B["Build Soroban WASM contracts"]
  B --> C["Deploy base ChaosFeed + Oracle V1"]
  C --> D["Deploy Blend v2 stack and Pool A / Pool B"]
  D --> E["Deploy ShieldFactory and ShieldAccount WASM"]
  E --> F["Deploy Oracle V2 and configure BTC/BTCDEMO/XLM/REDTEST"]
  F --> G["Run read-only verification"]
  G --> H["Build and run frontend"]
  H --> I["Optional approved testnet demo transactions"]
```

### Deployment stages

| Stage | Script | Main output |
|---|---|---|
| Base oracle/feed | `scripts/deploy.sh` | ChaosFeed, Oracle V1, initial XLM configs. |
| Blend stack | `scripts/deploy-step2.mjs` | Private Blend v2 contracts, mock assets, Pool A and Pool B. |
| Shield | `scripts/deploy-step4.mjs` | Shield WASM uploads and ShieldFactory. |
| Oracle V2 | `scripts/deploy-step5.mjs` | Oracle V2 deployment, source configurations and metadata. |

The current project already has deployed contracts. These scripts are
for controlled deployment/redeployment and are not routine startup
commands.

## 2. Prerequisites

### Software

- Linux or WSL2 Ubuntu environment recommended by the project scripts.
- Node.js 24.x and npm.
- Rust toolchain and Cargo.
- Rust target `wasm32v1-none`.
- Stellar CLI v30.x.
- Python 3 (used by `scripts/deploy.sh`).
- Git.
- Access to Stellar Testnet RPC.

Check versions:

```bash
node --version
npm --version
rustc --version
cargo --version
stellar --version
python3 --version
```

Install the WASM target:

```bash
rustup target add wasm32v1-none
```

Install project dependencies:

```bash
npm install
npm --prefix app install
```

The app has its own `package.json`. The root package includes the
Stellar SDK and Blend SDK.

### Blend WASM dependency

`scripts/deploy-step2.mjs` expects Blend artifacts under:
- `blend-utils/wasm_v1`
- `blend-utils/wasm_v2`

Obtain the official Blend WASM artifacts and place them at the expected
paths before attempting a fresh Pool A/Pool B deployment. Do not
download random or unverified WASM files.

## 3. Testnet identities and funding

The deployment scripts use the Stellar CLI identities:
- `alice` — admin/deployer and ChaosFeed signer.
- `bob` — demo borrower/attacker identity.
- `issuer` — mock asset issuer.
- `lp` — liquidity provider identity (recorded in deployment metadata).

The Step 2 script can generate/fund missing test identities in its
helper, but verify the resulting public addresses and funding before
proceeding. Step 4/5 expect the `alice` identity to exist.

Check public addresses:

```bash
stellar keys address alice
stellar keys address bob
stellar keys address issuer
```

The known Alice public key for the existing deployment is:

```text
GBX64ICIC26Y4PMDYYFL3G57IGZF7HCG7GSOS25MRKJEMTACTJ7U5LBH
```

Do not print, copy, upload, or share secret seeds. Do not put them in
the repository.

Before any transaction, confirm the active network is Testnet and the
public identity matches the expected admin:

```bash
stellar network ls
stellar keys address alice
```

## 4. Repository preflight — do this before deployment

Start from the repository root:

```bash
cd ~/stellar/stellar
pwd
git status --short
```

Check the deployment metadata:

```bash
node -e 'const d=require("./deployments/testnet.json"); console.log(JSON.stringify({network:d.network,admin:d.admin,contracts:d.contracts},null,2))'
```

### 4.1 Critical Oracle V2 reconciliation

The latest deployed Oracle V2 values confirmed in the project
verification are:

```text
Oracle V2:
CA3AQT3GVMMN6RNIEMIH2K63UNK4AD4V34GPH4CM3ZR7DGECMSU3E2CD

WASM hash:
f53c437a93821146b686dde6ff7a3d1f0a35b08949641d2fab7a67be09d6593e
```

If `deployments/testnet.json` is missing `contracts.bulwarkOracleV2` or
`contracts.bulwarkOracleV2WasmHash`, restore these public metadata fields
into the `contracts` object in `deployments/testnet.json`:

```json
{
  "bulwarkOracleV2": "CA3AQT3GVMMN6RNIEMIH2K63UNK4AD4V34GPH4CM3ZR7DGECMSU3E2CD",
  "bulwarkOracleV2WasmHash": "f53c437a93821146b686dde6ff7a3d1f0a35b08949641d2fab7a67be09d6593e"
}
```

Preserve every other existing field. Do not replace the whole file with
this snippet.

Also preserve the existing `oracleV2Assets` section. The frontend uses
this metadata to label the assets and sources.

Verify after editing:

```bash
node -e 'const d=require("./deployments/testnet.json"); console.log(d.contracts.bulwarkOracleV2, d.contracts.bulwarkOracleV2WasmHash); console.log(Object.keys(d.oracleV2Assets||{}))'
```

Expected:
- Oracle V2 address matches the address above.
- WASM hash matches the hash above.
- Asset metadata includes BTC, BTCDEMO, XLM and REDTEST.

**Do not execute `scripts/deploy-step5.mjs` while the address is
absent.** Its code deploys a new contract when `bulwarkOracleV2` is
missing. Also do not set `FORCE_REDEPLOY=1` unless intentionally
deploying another instance.

## 5. Build contracts

From repository root:

```bash
cd contracts
cargo test
cargo build --release --target wasm32v1-none
cd ..
```

Confirm expected WASM outputs exist:

```bash
ls -lh contracts/target/wasm32v1-none/release/
```

The deployment scripts expect, among others:
- `chaos_feed.wasm`
- `bulwark_oracle.wasm`
- `shield_account.wasm`
- `shield_factory.wasm`

If the Rust build fails because the CLI version is too old, verify
`stellar --version` is v30.x before changing dependencies.

## 6. Fresh deployment sequence (only for a genuinely new Testnet environment)

**Do not run this sequence against the existing deployment unless you
deliberately intend to create/recreate contracts and pools.** It submits
transactions, creates contracts, and writes `deployments/testnet.json`.

### Step 6.1 — Base contracts: ChaosFeed and Oracle V1

```bash
bash scripts/deploy.sh
```

This script:
- Uses `DEPLOYER_IDENTITY` (default `alice`) and `NETWORK` (default `testnet`).
- Deploys or reuses ChaosFeed and Oracle V1 based on the current deployment file.
- Seeds ChaosFeed XLM from Reflector.
- Configures XLM and REDTEST assets on Oracle V1.
- Writes deployment metadata.

**Warning:** `scripts/deploy.sh` writes a base deployment JSON. Do not
run it after Oracle V2 metadata has been added unless you have reviewed
the script and protected/merged the existing V2 metadata; otherwise it
can overwrite the JSON and remove later-stage metadata.

### Step 6.2 — Blend v2 demo stack and pools

First verify `blend-utils/wasm_v1` and `blend-utils/wasm_v2` contain the
expected official WASM artifacts.

Then:

```bash
node scripts/deploy-step2.mjs
```

This stage can:
- Ensure test identities exist.
- Deploy mock asset SACs and Blend v2 components.
- Configure and seed Pool A and Pool B.
- Submit multiple testnet transactions.

Review the script and the generated deployment metadata before executing
it. This is not a read-only command.

### Step 6.3 — ShieldFactory

```bash
node scripts/deploy-step4.mjs
```

This uploads ShieldAccount and ShieldFactory WASM, deploys the factory
if it does not already exist, and updates the factory's WASM hash for
future Shield deployments if required. It submits testnet transactions.

### Step 6.4 — Oracle V2

For a fresh deployment only, after building the WASM and verifying
signer identity:

```bash
node scripts/deploy-step5.mjs
```

The script:
1. Uploads `bulwark_oracle.wasm` with Stellar CLI.
2. Deploys a new Oracle V2 contract if `contracts.bulwarkOracleV2` is absent.
3. Seeds ChaosFeed BTCDEMO with the median of live Reflector, RedStone and Chainlink BTC readings.
4. Configures BTC, BTCDEMO, Other(XLM), Stellar(XLM SAC), and REDTEST.
5. Writes Oracle V2 address, WASM hash, Chainlink metadata and `oracleV2Assets` into `deployments/testnet.json`.
6. Simulates `tier` and `lastprice` reads for the configured assets.

**Do not use `FORCE_REDEPLOY=1` in normal deployment.** That forces a
new V2 instance.

## 7. Existing deployment: safe verification path

For the already deployed Bulwark environment, do not rerun all
deployment scripts. Reconcile the JSON metadata first, then use
read-only commands.

Set the DNS options used in the verified WSL environment:

```bash
export NODE_OPTIONS="--dns-result-order=ipv4first --no-network-family-autoselection"
```

Read each asset:

```bash
node keeper/readBulwark.mjs BTC
node keeper/readBulwark.mjs BTCDEMO
node keeper/readBulwark.mjs XLM
node keeper/readBulwark.mjs REDTEST
```

Expected last verified state (prices change over time):

| Asset | Expected tier at the recorded verification | Recorded price |
|---|---|---:|
| BTC | GREEN | \$48,868.05 |
| BTCDEMO | GREEN | \$48,868.05 |
| XLM | GREEN | \$0.111682 |
| REDTEST | RED | None (pool halted) |

Prices are historical snapshots and will naturally change. Tier can also
change if feeds become stale or disagree.

## 8. Controlled BTCDEMO attack and recovery demo

**This section submits transactions. Use it only after explicit operator
approval, on Testnet, with the correct Alice identity.**

### Pre-checks

```bash
stellar keys address alice
node keeper/readBulwark.mjs BTCDEMO
```

Verify:
- Alice public key is the expected admin.
- BTCDEMO starts GREEN.
- You have preserved a copy of `replay/results/live-oracle.json`.

### Run the controlled test

```bash
node keeper/chaos.mjs spike 100 --asset BTCDEMO
node keeper/readBulwark.mjs BTCDEMO
node keeper/chaos.mjs reset --asset BTCDEMO
node keeper/readBulwark.mjs BTCDEMO
```

Expected demonstration:

```mermaid
stateDiagram-v2
  [*] --> GreenBefore
  GreenBefore: GREEN · baseline price
  GreenBefore --> AmberSpike: 100x ChaosFeed quote
  AmberSpike: AMBER · outlier excluded
  AmberSpike --> GreenReset: reset to live BTC consensus
  GreenReset: GREEN · baseline restored
```

The reported completed test showed:
- Before: GREEN at `$48,868.05`.
- After spike: AMBER; reported consensus remained `$48,868.05`.
- After reset: GREEN at `$48,868.05`.

The abnormal ChaosFeed quote was marked `outlier`, while the other three
sources maintained the consensus.

### Recovery if the reset fails

Run the standalone reset immediately:

```bash
node keeper/chaos.mjs reset --asset BTCDEMO
```

Then verify:

```bash
node keeper/readBulwark.mjs BTCDEMO
```

Expected: BTCDEMO returns to GREEN and ChaosFeed is close to the live
BTC consensus baseline. If reset still fails, do not run another spike,
do not test other assets, and do not assume the state has recovered.
Preserve logs and transaction hashes and investigate RPC/signing state.

Optional result-file restoration:

```bash
cp replay/results/live-oracle.json.bak replay/results/live-oracle.json
```

This restores only the local JSON file. It does **not** revert any
on-chain transaction or feed value.

## 9. Resource and gas/footprint measurement

The project's incomplete-items checklist calls for live Soroban resource
measurements for `lastprice(BTCDEMO)`. The supplied evidence does not
include a verified final CPU/ledger footprint number for this V2 method.

Do not invent a number or reuse the historical Pool A/Pool B resource
delta as if it measured Oracle V2 `lastprice`.

For a valid measurement:
1. Confirm the Oracle V2 address and BTCDEMO configuration.
2. Build a read-only invocation of `lastprice` for `Other(BTCDEMO)`.
3. Simulate it against Stellar Testnet using Soroban RPC.
4. Record the simulation resource fields returned by RPC (CPU instructions, read/write ledger entries and bytes, and resource fee where available).
5. Save the exact timestamp, RPC response, contract ID, asset ScVal and tool versions.
6. Repeat the measurement and report the range/median if required.

This is a measurement task, not a write transaction. The exact
measurement script is not identified in the supplied repository
documentation, so implement or select one only after inspecting the
current SDK/RPC response schema.

## 10. Three consecutive live demo runs

The incomplete-items list asks for three consecutive runs with the live
Oracle V2 check succeeding. The historical project reports record five
successful `scripts/demo.sh` runs before V2 was deployed; those do not
prove the post-V2 live check passed.

Before running:
- Confirm the current `deployments/testnet.json` includes V2 address and metadata.
- Inspect `scripts/demo.sh` and `replay/liveOracleCheck.mjs`.
- Preserve the result files.
- Confirm all required identities are funded.
- Understand that `scripts/demo.sh` runs S1–S4 and can submit many testnet transactions; it is not a harmless frontend smoke test.

Run only when the full transaction sequence is approved:

```bash
bash scripts/demo.sh
```

Repeat the approved run two more times. For each run, record:
- Start/end time and exit code.
- S1–S4 verdicts.
- `live-oracle.json` status and warnings.
- BTC and BTCDEMO tiers before/after.
- Spike and reset transaction hashes.
- Any retries and errors.

Do not claim three post-V2 successful runs based on the earlier five
pre-V2 runs.

## 11. Start the local application

The frontend and keeper server run as separate processes.

Terminal 1:

```bash
export NODE_OPTIONS="--dns-result-order=ipv4first --no-network-family-autoselection"
node keeper/server.mjs
```

Health check in another terminal:

```bash
curl http://127.0.0.1:8787/health
```

Expected response shape:

```json
{"ok":true,"network":"testnet","busy":false,"replayRunning":false}
```

Terminal 2:

```bash
npm --prefix app run dev -- --host 127.0.0.1 --port 5173
```

Open `http://127.0.0.1:5173`.

To create a production frontend bundle:

```bash
npm --prefix app run build
npm --prefix app run preview -- --host 127.0.0.1 --port 4173
```

### Public hosting warning

`app/vercel.json` configures a static Vite build (`dist`). The local
keeper service binds to `127.0.0.1:8787` and signs testnet write
actions. Deploying only the static frontend does not deploy this keeper.
For a public judge demo:
- either provide a secured hosted keeper API with authentication, rate limits, allowlisted actions, and testnet-only signing; or
- disable transaction buttons and present read-only live state plus saved, verifiable test evidence.

Do not expose the local signer service directly to the internet.

## 12. Browser QA and judge-demo readiness

The supplied `docs/notes/FRONTEND_REPORT.md` records an earlier Playwright session:
- landing, Oracle, Replay and Shield views were captured;
- mobile and reduced-motion checks passed;
- zero console/page errors were reported in that session;
- 11 screenshots were recorded;
- Lighthouse was not verified;
- live mutating button clicks were intentionally not tested.

That report predates the V2 deployment. After reconciling `deployments/testnet.json`:
1. Rebuild frontend.
2. Start local keeper server and Vite.
3. Open the Oracle tab and confirm it defaults to BTC when V2 metadata is present.
4. Confirm BTC, BTCDEMO, XLM and REDTEST show expected tier/price/source details.
5. Test only read-only interactions first.
6. Capture a new screenshot of live BTC and BTCDEMO.
7. Do not click Spike, Drop, Make stale, Reset, or S1–S4 during browser QA unless a separate testnet transaction plan is approved.

Playwright screenshot command (run from project root):

```bash
npm --prefix app run shots
```

## 13. Deployment checklist

### Before deployment

- [ ] Confirm target is Stellar Testnet.
- [ ] Verify Node, Rust, Stellar CLI and Python versions.
- [ ] Install Rust target `wasm32v1-none`.
- [ ] Install npm dependencies.
- [ ] Confirm Alice/Bob/issuer identities and funding.
- [ ] Obtain the expected Blend WASM artifacts if doing a fresh Pool deployment.
- [ ] Back up `deployments/testnet.json`.
- [ ] Inspect current deployment state and avoid duplicate deployment.

### Contract deployment

- [ ] Build all contract WASM files.
- [ ] Deploy/reuse base ChaosFeed and Oracle V1 only for a fresh environment.
- [ ] Deploy Blend v2 stack and Pool A/B only for a fresh environment.
- [ ] Deploy ShieldFactory.
- [ ] Deploy/configure Oracle V2 only if this is a genuinely new environment and V2 is absent.

### After deployment

- [ ] Verify all contract IDs and WASM hashes.
- [ ] Verify `deployments/testnet.json` contains V2 address and asset metadata.
- [ ] Run read-only BTC/BTCDEMO/XLM/REDTEST checks.
- [ ] Confirm REDTEST fail-closed behaviour.
- [ ] Build frontend.
- [ ] Run actual browser QA.
- [ ] Capture current screenshots.
- [ ] Record transaction hashes and result files.
- [ ] Update README, STATUS and STEP5_REPORT with the current measured values.

## 14. Rollback and recovery principles

Soroban contract deployments and confirmed transactions are not
generally undone by restoring a local JSON file.

- Restoring `deployments/testnet.json` only changes local metadata.
- Restoring `replay/results/*.json` only changes local evidence files.
- A ChaosFeed reset is a new on-chain transaction that restores the intended feed value.
- Do not redeploy just because a local JSON file is stale.
- If the testnet state is uncertain, stop writes, capture the tx hashes and logs, run read-only reads, and reconcile the public metadata with the actual chain state.

## 15. Deployment record template

Record this for each deployment:

```text
Date/time (UTC):
Operator:
Network:
Stellar CLI version:
Node version:
Rust version:
Alice public key:
WASM build hash:
Oracle V2 contract ID:
ChaosFeed contract ID:
Pool A contract ID:
Pool B contract ID:
ShieldFactory contract ID:
Deployment transaction hashes:
Post-deployment read checks:
Browser build result:
Browser QA result:
Known warnings:
```

Never include secret seeds or private keys in this record.
