import type { Address } from "viem";

export const arbitrumSepoliaDeployment = {
  chainId: 421614,
  factory: "0xd001C2daa6681d6FD737F5D5F197885289AEDA06",
  implementation: "0x7762962900948bFc2828e506A8D5255f30E43cE5",
  faucet: "0x2bFd62F50e16345Efad581cFc084c9fFb90BC301",
  token: "0xa986063F5ba9b9e6114881Df09E51Df71b0AFEB4",
} as const satisfies { chainId: number; factory: Address; implementation: Address; faucet: Address; token: Address };
