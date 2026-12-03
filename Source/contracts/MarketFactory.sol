// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IFHERC20} from "fhenix-confidential-contracts/contracts/interfaces/IFHERC20.sol";
import {ConfidentialMarket} from "./ConfidentialMarket.sol";
import {MockERC20} from "./MockERC20.sol";
import {ConfidentialFaucet} from "./ConfidentialFaucet.sol";
import {DailyQuestions} from "./DailyQuestions.sol";

contract MarketFactory is Ownable2Step, ReentrancyGuard {
    IFHERC20 public immutable token;
    address public immutable faucet;
    address public immutable implementation;
    address[] public markets;
    uint256 public constant DAILY_QUESTIONS = 5;
    uint256 public constant MAX_MANUAL_QUESTIONS = 15;
    mapping(uint64 => address[]) private rounds;
    mapping(uint64 => address[5]) public dailyMarkets;
    mapping(uint64 => mapping(bytes32 => bool)) private usedQuestionIds;
    mapping(uint64 => uint256) public manualQuestionCount;

    error InvalidConfiguration();
    error InvalidDay();
    error InvalidQuestion();
    error DuplicateQuestion();
    error DailyLimit();
    event MarketCreated(uint64 indexed day, address indexed market, string questionId, uint64 closesAt);

    constructor(address owner_) Ownable(owner_) {
        MockERC20 asset = new MockERC20();
        ConfidentialFaucet dispenser = new ConfidentialFaucet(asset);
        asset.setFaucet(address(dispenser));
        token = IFHERC20(address(asset));
        faucet = address(dispenser);
        implementation = address(new ConfidentialMarket(address(this), token));
        _activate(uint64(block.timestamp / 1 days));
    }

    function renounceOwnership() public pure override {
        revert InvalidConfiguration();
    }

    function marketCount() external view returns (uint256) {
        return markets.length;
    }

    function dayMarketCount(uint64 day) external view returns (uint256) {
        return rounds[day].length;
    }

    function dayMarkets(uint64 day) external view returns (address[] memory) {
        return rounds[day];
    }

    function dailyQuestions(uint64 day) external pure returns (DailyQuestions.Question[5] memory questions) {
        for (uint256 i = 0; i < DAILY_QUESTIONS; i++) {
            questions[i] = DailyQuestions.forSlot(day, i);
        }
    }

    /// @notice Anyone can activate today's fixed round. A second call does not create duplicates.
    function activateDailyMarkets(uint64 expectedDay) external nonReentrant {
        _checkDay(expectedDay);
        _activate(expectedDay);
    }

    function _activate(uint64 day) private {
        if (dailyMarkets[day][0] != address(0)) return;
        for (uint256 i = 0; i < DAILY_QUESTIONS; i++) {
            DailyQuestions.Question memory item = DailyQuestions.forSlot(day, i);
            dailyMarkets[day][i] = _create(day, item.id, item.prompt, item.rules);
        }
    }

    function createMarket(uint64 day, string calldata id, string calldata question, string calldata rules)
        external onlyOwner nonReentrant returns (address)
    {
        _checkDay(day);
        if (bytes7(bytes(id)) != bytes7("manual:")) revert InvalidQuestion();
        if (++manualQuestionCount[day] > MAX_MANUAL_QUESTIONS) revert DailyLimit();
        return _create(day, id, question, rules);
    }

    function _checkDay(uint64 day) private view {
        if (day != uint64(block.timestamp / 1 days)) revert InvalidDay();
    }

    function _create(uint64 day, string memory id, string memory question, string memory rules)
        private returns (address market)
    {
        if (bytes(id).length == 0 || bytes(id).length > 64 || bytes(question).length == 0 ||
            bytes(question).length > 320 || bytes(rules).length == 0 || bytes(rules).length > 1024) revert InvalidQuestion();
        bytes32 questionKey = keccak256(bytes(id));
        if (usedQuestionIds[day][questionKey]) revert DuplicateQuestion();
        usedQuestionIds[day][questionKey] = true;
        market = Clones.cloneDeterministic(implementation, keccak256(abi.encode(day, questionKey)));
        uint64 closesAt = (day + 1) * 1 days;
        rounds[day].push(market);
        markets.push(market);
        ConfidentialMarket(market).initialize(id, question, rules, closesAt);
        emit MarketCreated(day, market, id, closesAt);
    }
}
