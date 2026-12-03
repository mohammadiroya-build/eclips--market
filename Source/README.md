# 🌘 Eclips Market

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Eclips%20Market-blueviolet?style=flat-square)](https://eclipsemarket777.assistant-7dd.workers.dev/)
[![Network](https://img.shields.io/badge/Network-Arbitrum%20Sepolia-2D374B?style=flat-square&logo=arbitrum)](https://sepolia.arbiscan.io/)
[![Powered by Fhenix](https://img.shields.io/badge/Powered%20by-Fhenix%20CoFHE-8A2BE2?style=flat-square)](https://fhenix.io/)

> **Prediction markets shouldn't leak your position.**  
> Eclips Market uses Fully Homomorphic Encryption (FHE) through Fhenix CoFHE, so every stake, every Yes/No pick and the running pool split stay encrypted on-chain while a round is open. The contract still settles every market correctly.

**Author: Roya**

Five small prediction markets per day on Arbitrum Sepolia. Both the stake and the Yes/No pick are encrypted in the browser with Fhenix CoFHE before they are sent. It is a testnet project: not audited, no real money.

## Live deployment

- Live demo: https://eclipsemarket777.assistant-7dd.workers.dev/
- Dashboard: https://eclipsemarket777.assistant-7dd.workers.dev/dashboard/
- Network: Arbitrum Sepolia (chain id 421614)

| Contract | Address |
| --- | --- |
| MarketFactory | [`0xd001C2daa6681d6FD737F5D5F197885289AEDA06`](https://sepolia.arbiscan.io/address/0xd001C2daa6681d6FD737F5D5F197885289AEDA06) |
| Market implementation | [`0x7762962900948bFc2828e506A8D5255f30E43cE5`](https://sepolia.arbiscan.io/address/0x7762962900948bFc2828e506A8D5255f30E43cE5) |
| Faucet | [`0x2bFd62F50e16345Efad581cFc084c9fFb90BC301`](https://sepolia.arbiscan.io/address/0x2bFd62F50e16345Efad581cFc084c9fFb90BC301) |
| tUSDC (FHERC20) | [`0xa986063F5ba9b9e6114881Df09E51Df71b0AFEB4`](https://sepolia.arbiscan.io/address/0xa986063F5ba9b9e6114881Df09E51Df71b0AFEB4) |

The same addresses live in `lib/deployment.ts`. The implementation is only a template for market clones, you cannot bet on it directly.

## How a round works

1. Connect a wallet on Arbitrum Sepolia and claim 200 free tUSDC from the faucet.
2. Pick one of today's five questions, choose Yes or No and enter a stake between 1 and 1,000 tUSDC.
3. The browser encrypts the stake and the pick with CoFHE and sends them in one transaction. Nobody else, not even the owner, can see either value while betting is open.
4. At the next UTC midnight the round closes. The owner posts the outcome according to the published rules, anyone can finalize the settlement, and winners claim their share from History.

## Project layout

| Path | What it holds |
| --- | --- |
| `contracts/` | Solidity: `MarketFactory`, `ConfidentialMarket`, `DailyQuestions`, `ConfidentialFaucet` and the tUSDC token (`MockERC20.sol`) |
| `app/` | Next.js pages: home, dashboard, results and admin |
| `components/` | UI pieces such as the bet modal, wallet button and theme switcher |
| `lib/` | Contract ABIs, wagmi setup, CoFHE helpers and the deployment addresses |
| `scripts/` | Build helpers, the local preview server and the templates for the owner pages |
| `test/` | Hardhat tests that run against the local CoFHE mocks |
| `deploy.ts` | Command line deployment script |

Stack: Solidity 0.8.28, Hardhat, Fhenix CoFHE (`@cofhe/sdk`, `@fhenixprotocol/cofhe-contracts`), FHERC20, Next.js 16 static export, wagmi and viem, Tailwind CSS.

## Running it

You need Node.js 22.12 or newer for the full toolchain (the static build alone also works on Node 20).

```sh
npm ci
npm test
npm run build
npm run preview
```

Then open http://127.0.0.1:3000/. The build points at the Arbitrum Sepolia deployment listed in `lib/deployment.ts` and reads everything straight from the public RPC. Set `NEXT_PUBLIC_DEMO_MODE=true` at build time if you only want a UI preview with no transactions.

`npm run contracts` regenerates the two standalone pages (contract viewer and deploy page). They are written to `owner-tools/`, outside the public bundle, and the folder is ignored by Git. To look at them locally run `node scripts/preview.mjs --owner-tools` and open http://127.0.0.1:3001/deploy.html. The deploy page needs a normal browser tab with a wallet extension. On a phone, open the site inside the wallet's own browser.

## Deploying

1. Fund an owner wallet that is used for testnet only. Open `deploy.html` from `owner-tools/`, connect the wallet and press Deploy Contracts. One transaction opens the first round: it deploys and wires the factory, token, faucet, market implementation and the first five daily markets. If the page gets interrupted, take the transaction hash from your wallet and use the recover option instead of deploying twice. Never share keys or recovery phrases, only public addresses and hashes.
2. For your own deployment, copy the deployment summary and set `NEXT_PUBLIC_FACTORY_ADDRESS` to the new factory before building. The other addresses are discovered on-chain from the factory. `NEXT_PUBLIC_RPC_URL` is optional and must be an endpoint that is safe to expose in a browser. The old keeper-based factory does not work with this build.
3. `npm run deploy:contracts` is an alternative. It uses `DEPLOYER_ADDRESS`, optionally `OWNER_ADDRESS` and `ARBITRUM_SEPOLIA_RPC_URL`, and needs an RPC endpoint that can sign for the deployer, such as an unlocked local node. Public RPCs cannot do that, and the script never asks for a private key. The browser page is the normal route.
4. Upload the `out/` folder to any static host. On Cloudflare Pages:

```sh
cp .env.example .env.local
# put public values only in .env.local
npm run build
npx wrangler pages project create eclipse-market
npm run pages:deploy
```

With Git integration use `npm run build` as the build command and `out` as the output directory. Keep `owner-tools/` off the public host.

After deploying, connect a funded wallet on the dashboard, claim 200 tUSDC, place a bet and check the transaction on Arbiscan. Once a round has closed, the owner opens Admin and posts Yes or No according to the published rules. Any wallet can then press Finalize settlement, and bettors claim from History.

## How it behaves

Daily questions. There is a fixed list of 12 questions. Five of them are picked for each UTC day, and the pick never repeats the previous day's five. Nothing is random and nothing needs a database or a scheduler, so anyone can read today's slate without a wallet.

Activation. The deploy transaction opens the first round. On later days any wallet can press Activate today's markets, which registers all five in one transaction. A second call on the same day does nothing. A round ends at the next UTC midnight. If nobody activates a day, that day never opens and is not filled in later. Activating late just means a shorter betting window.

Results page. It shows the answers and pools of the most recent finished round. Individual picks and stakes are encrypted, so winners cannot be listed publicly and the page does not try to.

Owner powers. The owner can post outcomes, add up to 15 extra questions and cancel an open market (cancelling stops bets and opens refunds). Outcomes depend on the owner following the published rules. If no outcome is posted, or the decryption fails, anyone can open refunds after seven days. A market with zero winning stake also refunds.

Token. `MockERC20.sol` has an old name but implements FHERC20 (ERC-7984) with 6 decimals, because encrypted amounts are `uint64` and 18 decimals would not fit a 1,000 token stake. Plain `balanceOf` is only a hint. Reveal balance asks for a five minute permission and decrypts locally. The token has no value.

Bet checks. The contract checks the CoFHE batch, the number and shape of inputs, and rejects replayed ciphertexts. Stake limits (1 to 1,000 tUSDC) and the 0/1 side are checked with encrypted comparisons, so a bad bet moves nothing and does not say why. A wallet that never used the faucet has no token balance yet. A mined transaction does not prove that a stake moved, which is why Reveal my stake exists. The frontend grants the market an operator permission for at most 15 minutes, or until close, and you can revoke it from the dashboard.

Browser support. Encryption uses a WebAssembly module that needs SIMD (Chrome and Edge 91+, Firefox 89+, Safari 16.4+). Browsers without it still get working buttons. Betting and balance reveals stop with a short message saying the browser is missing a required feature. Reading markets, results and history needs neither SIMD nor a wallet. The build is post-processed by `scripts/legacy.mjs` so the page also loads on Safari 14 and iOS 15.

Privacy. Addresses, timestamps, encrypted handles and faucet use are public. When an outcome is posted, the total pool and the winning side total can be decrypted publicly, so a small or one-sided pool leaks information. Payouts and refunds are encrypted transfers. The app does not hide who you are, and it relies on CoFHE being available.

Payout math. No fee. Winners get a pro-rata share using a 64-bit fractional rate, rounded down, so each address can end up at most one micro-tUSDC under the exact figure. Leftover dust stays in the market contract. Do not send tokens straight to a market to bet.

Capacity. There is no signup and no cap on addresses, and settlement does not loop over bettors. Dashboard reads are batched and history loads 12 at a time. Real limits still come from Arbitrum capacity, gas, RPC rate limits and CoFHE, so use a decent RPC and measure before promising numbers.

## Testing

`npm test` runs the contract tests against local CoFHE mocks, including the atomic deployment and the day rollover. The mocks do not hide anything and must never be used on a real network. A true Arbitrum Sepolia run needs funded wallets and the deployed contracts. `npm run build` compiles the contracts, creates both standalone pages, type-checks the app and exports the static site. GitHub Actions runs `npm test` and `npm run build` on every push and pull request.

Things worth clicking through by hand after a build:

- Home: theme switch, the link to today's markets, adding Arbitrum Sepolia and connecting or disconnecting a wallet.
- Market: today's five questions load from the factory, the bet form opens and closes, and history loads on demand. Without a connected wallet you cannot bet or claim tokens.
- Daily rollover: today's questions show up without a wallet, and one call activates all five. A closed or inactive market refuses bets.
- Owner pages: neither page is linked from the public site or included in `out/`.

The site is built with Next.js 16 as a static exporter. Next.js 14 has known security advisories, so do not swap the export for a Next server without checking them first.

## Links

- CoFHE SDK: https://cofhesdk.fhenix.io/intro
- Encrypted transfer pattern: https://cofhe-docs.fhenix.zone/cofhe/fhe-library/confidential-contracts/calling-from-contracts
- FHERC20 contracts: https://github.com/FhenixProtocol/fhenix-confidential-contracts
- Fhenix logos (unmodified): https://github.com/FhenixProtocol/fhenix-docs/tree/main/logo
- Cloudflare Pages static export: https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/

---

## 🙏 Fhenix Fellowship Submission

This project is submitted as a **Solo Builder** application for the Fhenix Fellowship.

The goal of Eclips Market is to show a real use case for CoFHE: a prediction market where order flow and user positions stay private. With Fhenix's FHE coprocessor, people can bet on outcomes without exposing their positions to MEV bots or other traders, and the smart contract can still work out the payouts on encrypted values.
