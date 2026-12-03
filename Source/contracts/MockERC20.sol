// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {FHERC20} from "fhenix-confidential-contracts/contracts/FHERC20/FHERC20.sol";
import {FHE} from "@fhenixprotocol/cofhe-contracts/FHE.sol";

// The historical file name is retained; this is a confidential ERC-7984 test token.
contract MockERC20 is FHERC20 {
    address public immutable deployer;
    address public faucet;
    uint64 private issued;

    error Unauthorized();
    error FaucetAlreadySet();
    error InvalidFaucet();
    error SupplyLimit();

    constructor() FHERC20("Confidential Test USD Coin", "tUSDC", 6, "") {
        deployer = msg.sender;
    }

    function setFaucet(address candidate) external {
        if (msg.sender != deployer) revert Unauthorized();
        if (faucet != address(0)) revert FaucetAlreadySet();
        if (candidate.code.length == 0) revert InvalidFaucet();
        faucet = candidate;
    }

    function mint(address recipient, uint64 amount) external {
        if (msg.sender != faucet) revert Unauthorized();
        if (uint256(issued) + amount > type(uint64).max) revert SupplyLimit();
        issued += amount;
        _mint(recipient, FHE.asEuint64(amount));
    }
}
