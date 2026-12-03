// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {FHE, externalEuint64, ebool, euint64, euint128} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IFHERC20} from "fhenix-confidential-contracts/contracts/interfaces/IFHERC20.sol";

interface IMarketAuthority {
    function owner() external view returns (address);
}

contract ConfidentialMarket is ReentrancyGuard {
    uint64 public constant MIN_STAKE = 1e6;
    uint64 public constant MAX_STAKE = 1_000 * 1e6;
    uint64 public constant SETTLEMENT_GRACE = 7 days;
    uint8 private constant FRACTION_BITS = 64;

    enum Phase { Open, OutcomePosted, Finalized, Cancelled }

    struct Position {
        euint64 total;
        euint64 yes;
        bool entered;
        bool claimed;
    }

    address public immutable factory;
    IFHERC20 public immutable token;
    string public questionId;
    string public question;
    string public rules;
    uint64 public closesAt;
    Phase public phase;
    bool public outcome;
    uint64 public poolSize;
    uint64 public winningTotal;
    euint64 public poolHandle;
    euint64 public winningHandle;
    euint64 private encryptedPool;
    euint64 private encryptedYes;
    bool private hasEntries;
    mapping(address => Position) private positions;
    mapping(bytes32 => bool) public usedInput;

    error Unauthorized();
    error WrongPhase();
    error InvalidProof();
    error InvalidReveal();
    error NoPosition();
    error AlreadyClaimed();

    event BetSubmitted(address indexed account);
    event OutcomePosted(bool yes);
    event SettlementFinalized(uint64 pool, uint64 winning);
    event MarketCancelled();
    event PayoutSubmitted(address indexed account);

    constructor(address factory_, IFHERC20 token_) {
        factory = factory_;
        token = token_;
        closesAt = 1;
    }

    function initialize(string calldata id_, string calldata question_, string calldata rules_, uint64 closesAt_) external {
        if (msg.sender != factory || closesAt != 0) revert Unauthorized();
        questionId = id_;
        question = question_;
        rules = rules_;
        closesAt = closesAt_;
    }

    /// @dev Batch order is [amount, choice]. Choice is 0 (No) or 1 (Yes).
    /// Invalid inputs and insufficient encrypted balances move zero, without exposing which check failed.
    function placeBet(externalEuint64[] calldata inputs, bytes calldata inputProof) external nonReentrant {
        if (closesAt <= 1 || block.timestamp >= closesAt || phase != Phase.Open) revert WrongPhase();
        if (inputs.length != 2 || inputProof.length != 65) revert InvalidProof();
        bytes32 amountHash = externalEuint64.unwrap(inputs[0]);
        bytes32 sideHash = externalEuint64.unwrap(inputs[1]);
        if (amountHash == bytes32(0) || sideHash == bytes32(0) || amountHash == sideHash ||
            usedInput[amountHash] || usedInput[sideHash]) revert InvalidProof();

        usedInput[amountHash] = true;
        usedInput[sideHash] = true;
        // The task manager verifies the batch signature, consumer, account, chain and handle types.
        euint64[] memory values = FHE.asEuint64s(inputs, inputProof);
        euint64 zero = FHE.asEuint64(0);
        ebool inRange = FHE.and(FHE.gte(values[0], FHE.asEuint64(MIN_STAKE)), FHE.lte(values[0], FHE.asEuint64(MAX_STAKE)));
        ebool valid = FHE.and(inRange, FHE.lte(values[1], FHE.asEuint64(1)));
        euint64 requested = FHE.select(valid, values[0], zero);
        euint64 received = FHE.receiveEuint64FromCall(
            token.confidentialTransferFrom(msg.sender, address(this), FHE.shareEuint64(requested, address(token))),
            address(token)
        );
        euint64 yesDelta = FHE.select(FHE.eq(values[1], FHE.asEuint64(1)), received, zero);

        Position storage p = positions[msg.sender];
        p.total = p.entered ? FHE.add(p.total, received) : received;
        p.yes = p.entered ? FHE.add(p.yes, yesDelta) : yesDelta;
        encryptedPool = hasEntries ? FHE.add(encryptedPool, received) : received;
        encryptedYes = hasEntries ? FHE.add(encryptedYes, yesDelta) : yesDelta;
        p.entered = true;
        hasEntries = true;
        FHE.allowThis(p.total);
        FHE.allowSender(p.total);
        FHE.allowThis(p.yes);
        FHE.allowThis(encryptedPool);
        FHE.allowThis(encryptedYes);
        emit BetSubmitted(msg.sender);
    }

    function resolveMarket(bool yesWins) external nonReentrant {
        if (msg.sender != IMarketAuthority(factory).owner()) revert Unauthorized();
        if (closesAt <= 1 || block.timestamp < closesAt || block.timestamp >= closesAt + SETTLEMENT_GRACE ||
            phase != Phase.Open) revert WrongPhase();
        outcome = yesWins;
        emit OutcomePosted(yesWins);
        if (!hasEntries) {
            phase = Phase.Finalized;
            emit SettlementFinalized(0, 0);
            return;
        }
        phase = Phase.OutcomePosted;
        euint64 zero = FHE.asEuint64(0);
        // Use fresh, independently derived commitments, not position or token handles.
        poolHandle = FHE.add(encryptedPool, zero);
        winningHandle = yesWins ? FHE.add(encryptedYes, zero) : FHE.sub(encryptedPool, encryptedYes);
        FHE.allowThis(poolHandle);
        FHE.allowThis(winningHandle);
        FHE.allowPublic(poolHandle);
        FHE.allowPublic(winningHandle);
    }

    function finalizeSettlement(uint64 pool, bytes calldata poolSignature, uint64 winning, bytes calldata winningSignature)
        external nonReentrant
    {
        if (phase != Phase.OutcomePosted || block.timestamp >= closesAt + SETTLEMENT_GRACE) revert WrongPhase();
        if (winning > pool || poolSignature.length != 65 || winningSignature.length != 65 ||
            !FHE.verifyDecryptResult(poolHandle, pool, poolSignature) ||
            !FHE.verifyDecryptResult(winningHandle, winning, winningSignature)) revert InvalidReveal();
        poolSize = pool;
        winningTotal = winning;
        phase = Phase.Finalized;
        emit SettlementFinalized(pool, winning);
    }

    function cancelExpired() external nonReentrant {
        if (closesAt <= 1 || block.timestamp < closesAt + SETTLEMENT_GRACE ||
            (phase != Phase.Open && phase != Phase.OutcomePosted)) revert WrongPhase();
        phase = Phase.Cancelled;
        emit MarketCancelled();
    }

    function cancelMarket() external nonReentrant {
        if (msg.sender != IMarketAuthority(factory).owner()) revert Unauthorized();
        if (closesAt <= 1 || block.timestamp >= closesAt || phase != Phase.Open) revert WrongPhase();
        phase = Phase.Cancelled;
        emit MarketCancelled();
    }

    function position(address account) external view returns (bool entered, bool claimed) {
        Position storage p = positions[account];
        return (p.entered, p.claimed);
    }

    function positionStake(address account) external view returns (euint64) {
        return positions[account].total;
    }

    function claim() external nonReentrant {
        if (phase != Phase.Finalized && phase != Phase.Cancelled) revert WrongPhase();
        Position storage p = positions[msg.sender];
        if (!p.entered) revert NoPosition();
        if (p.claimed) revert AlreadyClaimed();
        p.claimed = true;
        euint64 payout = p.total;
        if (phase == Phase.Finalized && winningTotal != 0) {
            euint64 won = outcome ? p.yes : FHE.sub(p.total, p.yes);
            // won <= winningTotal, so the scaled payout is below 2^128.
            uint256 rate = (uint256(poolSize) << FRACTION_BITS) / winningTotal;
            euint128 scaled = FHE.mul(FHE.asEuint128(won), FHE.asEuint128(rate));
            payout = FHE.asEuint64(FHE.shr(scaled, FHE.asEuint128(FRACTION_BITS)));
        }
        token.confidentialTransfer(msg.sender, FHE.shareEuint64(payout, address(token)));
        emit PayoutSubmitted(msg.sender);
    }
}
