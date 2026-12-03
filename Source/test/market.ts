import assert from "node:assert/strict";
import hre, { ethers, network } from "hardhat";
import { Encryptable } from "@cofhe/sdk";
import { hardhat } from "@cofhe/sdk/chains";
import type { BaseContract, Contract } from "ethers";
import type { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

const DAY = 86400n;
const T = 1_000_000n;

function as(contract: BaseContract, signer: HardhatEthersSigner) {
  return contract.connect(signer) as Contract;
}

async function fixture() {
  const [owner, alice, bob, outsider] = await ethers.getSigners();
  const factory = await ethers.deployContract("MarketFactory", [owner.address]);
  await factory.waitForDeployment();
  const token = await ethers.getContractAt("MockERC20", await factory.token());
  const faucet = await ethers.getContractAt("ConfidentialFaucet", await factory.faucet());
  const day = BigInt((await ethers.provider.getBlock("latest"))!.timestamp) / DAY;
  const marketAddress = await factory.dailyMarkets(day, 0);
  const market = await ethers.getContractAt("ConfidentialMarket", marketAddress);
  const close: bigint = await market.closesAt();
  const wallet = async (signer: HardhatEthersSigner) => {
    const config = await hre.cofhe.createConfig({ supportedChains: [hardhat] });
    const sdk = hre.cofhe.createClient(config);
    await hre.cofhe.connectWithHardhatSigner(sdk, signer);
    return {
      async encrypt(amount: bigint, side: bigint, destination = marketAddress) {
        const [a, b, proof] = await sdk.encryptInputs([Encryptable.uint64(amount), Encryptable.uint64(side)])
          .setConsumingContract(destination).execute();
        return [[a, b], proof] as const;
      },
      reveal(handle: string) { return sdk.decryptForTx(handle).withoutACP().execute(); },
    };
  };
  const fund = async (signer: HardhatEthersSigner) => {
    await (await as(faucet, signer).claim()).wait();
    await (await as(token, signer).setOperator(marketAddress, close)).wait();
  };
  const balance = async (signer: HardhatEthersSigner, amount: bigint) =>
    hre.cofhe.mocks.expectPlaintext(await token.confidentialBalanceOf(signer.address), amount);

  return { owner, alice, bob, outsider, token, faucet, factory, day, marketAddress, market, close, wallet, fund, balance };
}

async function at(timestamp: bigint) {
  await network.provider.send("evm_setNextBlockTimestamp", [Number(timestamp)]);
  await network.provider.send("evm_mine");
}

describe("Eclips daily market", () => {
  it("deploys the entire stack and first UTC round in one transaction", async () => {
    const f = await fixture();
    assert.equal(f.close, (f.day + 1n) * DAY);
    assert.equal(await f.factory.marketCount(), 5n);
    assert.equal(new Set(await f.factory.dayMarkets(f.day)).size, 5);
    assert.equal(await f.token.faucet(), await f.faucet.getAddress());
    assert.equal(await f.faucet.token(), await f.token.getAddress());
    assert.equal(await f.token.decimals(), 6n);
    await assert.rejects(as(f.factory, f.alice).createMarket(f.day, "id", "new", "rule"), /OwnableUnauthorizedAccount/);
    await assert.rejects(as(f.factory, f.alice).activateDailyMarkets(f.day + 1n), /InvalidDay/);
    await assert.rejects(f.factory.createMarket(f.day, "btc-up", "Duplicate", "Rules"), /InvalidQuestion/);
    await assert.rejects(as(f.market, f.outsider).resolveMarket(true), /Unauthorized/);
    await assert.rejects(f.market.resolveMarket(true), /WrongPhase/);
    await assert.rejects(as(f.token, f.alice).mint(f.alice.address, T), /Unauthorized/);
    await assert.rejects(f.token.setFaucet(await f.faucet.getAddress()), /Unauthorized/);
    await f.fund(f.alice);
    await f.balance(f.alice, 200n * T);
    await assert.rejects(as(f.faucet, f.alice).claim(), /Cooldown/);
    await at(await f.faucet.nextClaimAt(f.alice.address));
    await (await as(f.faucet, f.alice).claim()).wait();
    await f.balance(f.alice, 400n * T);
  });

  it("rotates five distinct prompts at UTC midnight and lets any wallet activate exactly once", async () => {
    const f = await fixture();
    const next = f.day + 1n;
    const today = (await f.factory.dailyQuestions(f.day)).map((item: { id: string }) => item.id);
    const tomorrow = await f.factory.dailyQuestions(next);
    assert.equal(new Set(tomorrow.map((item: { id: string }) => item.id)).size, 5);
    assert(tomorrow.every((item: { id: string }) => !today.includes(item.id)));
    await at(f.close);
    assert.equal(await f.factory.dayMarketCount(next), 0n);
    await assert.rejects(as(f.factory, f.outsider).activateDailyMarkets(f.day), /InvalidDay/);
    await (await as(f.factory, f.alice).activateDailyMarkets(next)).wait();
    await (await as(f.factory, f.bob).activateDailyMarkets(next)).wait();
    const addresses = await f.factory.dayMarkets(next);
    assert.equal(await f.factory.marketCount(), 10n);
    assert.equal(new Set(addresses).size, 5);
    for (const [i, address] of addresses.entries()) {
      const market = await ethers.getContractAt("ConfidentialMarket", address);
      assert.equal(await market.question(), tomorrow[i].prompt);
      assert.equal(await market.closesAt(), (next + 1n) * DAY);
    }
  });

  it("allows only the owner to add and cancel open markets and makes deposits refundable", async () => {
    const f = await fixture();
    await (await f.factory.createMarket(f.day, "manual:bonus", "A bonus market?", "Rules")).wait();
    await assert.rejects(f.factory.createMarket(f.day, "manual:bonus", "Duplicate?", "Rules"), /DuplicateQuestion/);
    assert.equal(await f.factory.marketCount(), 6n);
    await f.fund(f.alice);
    const a = await f.wallet(f.alice);
    await (await as(f.market, f.alice).placeBet(...await a.encrypt(10n * T, 0n))).wait();
    await assert.rejects(as(f.market, f.outsider).cancelMarket(), /Unauthorized/);
    await (await f.market.cancelMarket()).wait();
    assert.equal(await f.market.phase(), 3n);
    await assert.rejects(as(f.market, f.alice).placeBet(...await a.encrypt(T, 1n)), /WrongPhase/);
    await (await as(f.market, f.alice).claim()).wait();
    await f.balance(f.alice, 200n * T);
    assert.equal(await f.factory.marketCount(), 6n);
  });

  it("validates proofs, consumes only valid encrypted stakes, and rejects replay", async () => {
    const f = await fixture();
    await f.fund(f.alice);
    await f.fund(f.bob);
    const wallet = await f.wallet(f.alice);
    const valid = await wallet.encrypt(12n * T, 1n);
    await assert.rejects(as(f.market, f.alice).placeBet([valid[0][0]], valid[1]), /InvalidProof/);
    await assert.rejects(as(f.market, f.alice).placeBet(valid[0], "0x"), /InvalidProof/);
    await assert.rejects(as(f.market, f.bob).placeBet(...valid));
    const wrongMarket = await wallet.encrypt(12n * T, 1n, await f.factory.implementation());
    await assert.rejects(as(f.market, f.alice).placeBet(...wrongMarket));
    await (await as(f.market, f.alice).placeBet(...valid)).wait();
    await assert.rejects(as(f.market, f.alice).placeBet(...valid), /InvalidProof/);
    for (const [amount, side] of [[T - 1n, 0n], [1000n * T + 1n, 1n], [2n * T, 7n], [200n * T, 0n]]) {
      await (await as(f.market, f.alice).placeBet(...await wallet.encrypt(amount, side))).wait();
    }
    await f.balance(f.alice, 188n * T);
    const stake = await f.market.positionStake(f.alice.address);
    const acl = await hre.cofhe.mocks.getMockACL();
    await hre.cofhe.mocks.expectPlaintext(stake, 12n * T);
    assert.equal(await acl.isAllowed(BigInt(stake), f.alice.address), true);
    assert.equal(await acl.isAllowed(BigInt(stake), f.bob.address), false);
    assert.equal(await f.market.poolHandle(), ethers.ZeroHash);
    await at(f.close);
    await assert.rejects(as(f.market, f.alice).placeBet(...valid), /WrongPhase/);
  });

  it("verifies settlement signatures and pays confidential pro-rata winnings", async () => {
    const f = await fixture();
    await f.fund(f.alice);
    await f.fund(f.bob);
    const a = await f.wallet(f.alice);
    const b = await f.wallet(f.bob);
    await (await as(f.market, f.alice).placeBet(...await a.encrypt(10n * T, 1n))).wait();
    await (await as(f.market, f.alice).placeBet(...await a.encrypt(5n * T, 0n))).wait();
    await (await as(f.market, f.bob).placeBet(...await b.encrypt(15n * T, 0n))).wait();
    await at(f.close);
    await (await f.market.resolveMarket(true)).wait();
    const pool = await a.reveal(await f.market.poolHandle());
    const win = await a.reveal(await f.market.winningHandle());
    assert.equal(pool.decryptedValue, 30n * T);
    assert.equal(win.decryptedValue, 10n * T);
    await assert.rejects(as(f.market, f.outsider).finalizeSettlement(pool.decryptedValue + 1n, pool.signature, win.decryptedValue, win.signature));
    await (await as(f.market, f.outsider).finalizeSettlement(pool.decryptedValue, pool.signature, win.decryptedValue, win.signature)).wait();
    await (await as(f.market, f.alice).claim()).wait();
    await (await as(f.market, f.bob).claim()).wait();
    await f.balance(f.alice, 215n * T);
    await f.balance(f.bob, 185n * T);
    await assert.rejects(as(f.market, f.alice).claim(), /AlreadyClaimed/);
  });

  it("opens refunds after the deadline and prevents late resolution", async () => {
    const f = await fixture();
    await f.fund(f.alice);
    const a = await f.wallet(f.alice);
    await (await as(f.market, f.alice).placeBet(...await a.encrypt(T, 1n))).wait();
    await assert.rejects(as(f.market, f.outsider).cancelExpired(), /WrongPhase/);
    await at(f.close + 7n * DAY);
    await assert.rejects(f.market.resolveMarket(true), /WrongPhase/);
    await (await as(f.market, f.outsider).cancelExpired()).wait();
    await (await as(f.market, f.alice).claim()).wait();
    await f.balance(f.alice, 200n * T);
  });

  it("refunds automatically when no one backed the winning side", async () => {
    const f = await fixture();
    await f.fund(f.alice);
    const a = await f.wallet(f.alice);
    await (await as(f.market, f.alice).placeBet(...await a.encrypt(T, 1n))).wait();
    await at(f.close);
    await (await f.market.resolveMarket(false)).wait();
    const pool = await a.reveal(await f.market.poolHandle());
    const win = await a.reveal(await f.market.winningHandle());
    assert.equal(win.decryptedValue, 0n);
    await (await f.market.finalizeSettlement(pool.decryptedValue, pool.signature, win.decryptedValue, win.signature)).wait();
    await (await as(f.market, f.alice).claim()).wait();
    await f.balance(f.alice, 200n * T);
  });
});
