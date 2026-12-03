// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {MockERC20} from "./MockERC20.sol";

contract ConfidentialFaucet is ReentrancyGuard {
    uint64 public constant DRIP = 200 * 1e6;
    uint256 public constant COOLDOWN = 1 days;
    MockERC20 public immutable token;
    mapping(address => uint256) public nextClaimAt;

    error Cooldown(uint256 availableAt);
    error InvalidToken();
    event TokensDispensed(address indexed recipient, uint256 amount);

    constructor(MockERC20 token_) {
        if (address(token_).code.length == 0) revert InvalidToken();
        token = token_;
    }

    function claim() external nonReentrant {
        uint256 availableAt = nextClaimAt[msg.sender];
        if (block.timestamp < availableAt) revert Cooldown(availableAt);
        nextClaimAt[msg.sender] = block.timestamp + COOLDOWN;
        token.mint(msg.sender, DRIP);
        emit TokensDispensed(msg.sender, DRIP);
    }
}
