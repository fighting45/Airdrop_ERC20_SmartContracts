// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title AirdropDistributor
 * @dev Contract for batch airdrop distribution from its own token balance
 *     - No minting; uses existing token balance of this contract
 *     - Each recipient receives an *equal share* of the balance
 *     - Batch size: up to MAX_BATCH_SIZE addresses
 *     - Only owner can execute airdrops
 *     - Tokens must be transferred to this contract before usage
 */
contract AirdropDistributor is Ownable {
    // The ERC20 token to distribute
    IERC20 public immutable token;

    // Constants
    uint256 public constant MAX_BATCH_SIZE = 1000;

    // Events
    event AirdropExecuted(uint256 totalRecipients, uint256 amountEach, uint256 totalAmount);
    event AirdropToAddress(address indexed recipient, uint256 amount);
    event TokensDeposited(address indexed from, uint256 amount);
    event TokensWithdrawn(address indexed to, uint256 amount);

    /**
     * @dev Constructor sets the token address
     * @param _tokenAddress Address of the ERC20 token to distribute
     */
    constructor(address _tokenAddress)  Ownable(msg.sender) {
        require(_tokenAddress != address(0), "Invalid token address");
        token = IERC20(_tokenAddress);
    }

    /**
     * @dev Batch airdrop function — splits the contract's full token balance equally among recipients
     * @param recipients Array of recipient addresses (max MAX_BATCH_SIZE)
     *
     * Requirements:
     * - Only owner can call
     * - Recipients array must not be empty
     * - Recipients array length must not exceed MAX_BATCH_SIZE
     * - Contract must hold some token balance
     * - Each valid address (non-zero) receives an equal share
     */
    function batchAirdrop(address[] calldata recipients) external onlyOwner {
        uint256 len = recipients.length;
        require(len > 0, "Empty recipients array");
        require(len <= MAX_BATCH_SIZE, "Batch size exceeds limit");

        uint256 contractBalance = token.balanceOf(address(this));
        require(contractBalance > 0, "No tokens in contract");

        // Calculate equal share per valid recipient
        uint256 amountEach = contractBalance / len;
        require(amountEach > 0, "Share per user would be zero");

        uint256 distributed = 0;
        uint256 validCount = 0;

        for (uint256 i = 0; i < len; ) {
            address recipient = recipients[i];

            if (recipient != address(0)) {
                require(token.transfer(recipient, amountEach), "Transfer failed");
                emit AirdropToAddress(recipient, amountEach);
                distributed += amountEach;
                validCount++;
            }
            unchecked {
                ++i;
            }
        }

        emit AirdropExecuted(validCount, amountEach, distributed);
    }

    /**
     * @dev Returns current token balance of this contract
     */
    function getContractBalance() external view returns (uint256) {
        return token.balanceOf(address(this));
    }

    /**
     * @dev Calculates how many recipients can be funded with the current balance
     *      (assuming equal share among them)
     * @param numRecipients Number of addresses in upcoming batch
     * @return amountEach Each recipient's share if distributed to `numRecipients`
     */
    function calculateShare(uint256 numRecipients) external view returns (uint256 amountEach) {
        require(numRecipients > 0, "Invalid recipient count");
        require(numRecipients <= MAX_BATCH_SIZE, "Exceeds max batch size");
        uint256 balance = token.balanceOf(address(this));
        amountEach = balance / numRecipients;
    }

    /**
     * @dev Emergency function: withdraw remaining tokens to owner
     * @param amount Amount to withdraw
     */
    function withdrawTokens(uint256 amount) external onlyOwner {
        uint256 balance = token.balanceOf(address(this));
        require(balance >= amount, "Insufficient contract balance");
        require(token.transfer(msg.sender, amount), "Transfer failed");
        emit TokensWithdrawn(msg.sender, amount);
    }
}