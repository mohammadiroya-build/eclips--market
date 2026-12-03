import { ethers, network } from "hardhat";

async function main() {
  if ((await ethers.provider.getNetwork()).chainId !== 421614n) throw new Error("Use Arbitrum Sepolia.");
  const book = new ethers.Contract("0xC0F4e00E531a2B086492Ae3DCC1515038307196b", ["function getTm(uint256) view returns (address)"], ethers.provider);
  const tm = await book.getTm(1);
  if (await ethers.provider.getCode(tm) === "0x") throw new Error("CoFHE task manager is unavailable.");

  const deployer = process.env.DEPLOYER_ADDRESS;
  const owner = process.env.OWNER_ADDRESS || deployer;
  if (!deployer || !owner || ![deployer, owner].every(ethers.isAddress) || [deployer, owner].includes(ethers.ZeroAddress)) {
    throw new Error("Set DEPLOYER_ADDRESS and, optionally, OWNER_ADDRESS.");
  }
  const signer = await ethers.getSigner(deployer);
  const factory = await ethers.deployContract("MarketFactory", [owner], signer);
  console.log("DEPLOYMENT_TX=" + factory.deploymentTransaction()!.hash);
  await factory.waitForDeployment();
  console.log("NEXT_PUBLIC_FACTORY_ADDRESS=" + await factory.getAddress());
  console.log("TOKEN_ADDRESS=" + await factory.token());
  console.log("FAUCET_ADDRESS=" + await factory.faucet());
  console.log("MARKET_IMPLEMENTATION_ADDRESS=" + await factory.implementation());
  console.log(`Network: ${network.name}. The current UTC round is active.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
