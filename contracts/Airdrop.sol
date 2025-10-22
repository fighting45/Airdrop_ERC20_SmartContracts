// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract RandomAirdropDistributor is Ownable {
    // The ERC20 token to distribute
    IERC20 public immutable token;

    // Constants
    uint256 public constant MAX_BATCH_SIZE = 1000;

    // Events
    event AirdropExecuted(uint256 totalRecipients, uint256 totalAmount);
    event AirdropToAddress(address indexed recipient, uint256 amount);
    event TokensWithdrawn(address indexed to, uint256 amount);

    constructor(address _tokenAddress) Ownable(msg.sender) {
        require(_tokenAddress != address(0), "Invalid token address");
        token = IERC20(_tokenAddress);
    }
    function _random(uint256 seed) internal view returns (uint256) {
        return uint256(
            keccak256(
                abi.encodePacked(
                    block.timestamp,
                    block.prevrandao,
                    msg.sender,
                    seed
                )
            )
        );
    }

    function batchAirdrop(address[] calldata recipients) external onlyOwner {
        uint256 len = recipients.length;
        require(len > 0, "Empty recipients array");
        require(len <= MAX_BATCH_SIZE, "Batch size exceeds limit");

        uint256 contractBalance = token.balanceOf(address(this));
        require(contractBalance > 0, "No tokens in contract");

        uint256 totalDistributed = 0;
        uint256 seed = 0;

        for (uint256 i = 0; i < len; ) {
            address recipient = recipients[i];

            if (recipient != address(0)) {
                // Generate random number between 3 and 8 (inclusive)
                uint256 rand = _random(seed);
                uint256 baseAmount = (rand % 6) + 3; // yields 3,4,5,6,7,8
                seed++;

                // Adjust for token decimals
                uint256 decimals = 18;  // assume 18 decimals; change if token has different decimals
                uint256 amount = baseAmount * (10 ** decimals);

                // If remaining balance is less than amount, break out
                if (contractBalance < amount) {
                    break;
                }

                require(token.transfer(recipient, amount), "Transfer failed");
                contractBalance -= amount;
                totalDistributed += amount;

                emit AirdropToAddress(recipient, amount);
            }

            unchecked { ++i; }
        }

        emit AirdropExecuted(len, totalDistributed);
    }

    function withdrawTokens(uint256 amount) external onlyOwner {
        uint256 balance = token.balanceOf(address(this));
        require(balance >= amount, "Insufficient contract balance");
        require(token.transfer(msg.sender, amount), "Transfer failed");
        emit TokensWithdrawn(msg.sender, amount);
    }
    function getContractBalance() external view returns (uint256) {
        return token.balanceOf(address(this));
    }
}