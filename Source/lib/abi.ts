import { parseAbi } from "viem";

export const factoryAbi = parseAbi([
  "function owner() view returns (address)",
  "function token() view returns (address)",
  "function faucet() view returns (address)",
  "function implementation() view returns (address)",
  "struct Question { string id; string prompt; string rules; }",
  "function dayMarkets(uint64 day) view returns (address[])",
  "function dailyMarkets(uint64 day, uint256 slot) view returns (address)",
  "function marketCount() view returns (uint256)",
  "function markets(uint256 index) view returns (address)",
  "function createMarket(uint64 day, string id, string question, string rules) returns (address)",
  "function dailyQuestions(uint64 day) pure returns (Question[5] questions)",
  "function activateDailyMarkets(uint64 expectedDay)",
  "event MarketCreated(uint64 indexed day, address indexed market, string questionId, uint64 closesAt)",
]);

export const marketAbi = parseAbi([
  "function questionId() view returns (string)",
  "function question() view returns (string)",
  "function rules() view returns (string)",
  "function closesAt() view returns (uint64)",
  "function phase() view returns (uint8)",
  "function outcome() view returns (bool)",
  "function poolSize() view returns (uint64)",
  "function winningTotal() view returns (uint64)",
  "function poolHandle() view returns (bytes32)",
  "function winningHandle() view returns (bytes32)",
  "function position(address account) view returns (bool entered, bool claimed)",
  "function positionStake(address account) view returns (bytes32)",
  "function placeBet(bytes32[] inputs, bytes inputProof)",
  "function resolveMarket(bool yesWins)",
  "function finalizeSettlement(uint64 pool, bytes poolSignature, uint64 winning, bytes winningSignature)",
  "function cancelExpired()",
  "function cancelMarket()",
  "function claim()",
]);

export const tokenAbi = parseAbi([
  "function setOperator(address operator, uint48 until)",
  "function isOperator(address holder, address operator) view returns (bool)",
  "function confidentialBalanceOf(address account) view returns (bytes32)",
]);

export const faucetAbi = parseAbi([
  "function claim()",
  "function nextClaimAt(address account) view returns (uint256)",
  "function DRIP() view returns (uint64)",
]);
