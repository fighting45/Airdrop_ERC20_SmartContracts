const { ethers } = require("ethers");
require("dotenv").config();
const fs = require("fs");

// Minimal ABI for batchAirdrop
const AIRDROP_ABI = [
  "function batchAirdrop(address[] calldata recipients) external",
];

async function main() {
  try {
    console.log("🚀 Loading configuration...");

    // Load env variables
    const privateKey = process.env.PRIVATE_KEY;
    const rpcUrl = process.env.SEPOLIA_RPC_URL;
    const airdropAddress = process.env.AIRDROP_ADDRESS; // AirdropDistributor contract

    if (!privateKey || !rpcUrl || !airdropAddress) {
      throw new Error("Missing required environment variables in .env");
    }

    // Read recipient addresses JSON
    const jsonData = fs.readFileSync("./recipients.json", "utf8");
    const parsed = JSON.parse(jsonData);
    const recipients = parsed.addresses;

    if (!Array.isArray(recipients) || recipients.length === 0) {
      throw new Error("Invalid or empty 'addresses' array in recipients.json");
    }

    console.log(`✅ Loaded ${recipients.length} recipient addresses`);

    // Connect to Sepolia provider & wallet
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const wallet = new ethers.Wallet(privateKey, provider);

    // Connect to the deployed AirdropDistributor contract
    const contract = new ethers.Contract(airdropAddress, AIRDROP_ABI, wallet);
    // const balance = await provider.getBalance(contract.address);
    // console.log("Contract ETH balance:", ethers.formatEther(balance), "ETH");
    console.log("📤 Sending batchAirdrop transaction...");

    // Call batchAirdrop with addresses array
    const tx = await contract.batchAirdrop(recipients);
    console.log(`⏳ Transaction submitted: ${tx.hash}`);

    // Wait for confirmation
    const receipt = await tx.wait();
    console.log(
      `✅ Airdrop executed successfully in block ${receipt.blockNumber}`
    );
    console.log(`🔹 Gas used: ${receipt.gasUsed.toString()}`);
  } catch (error) {
    console.error("❌ Error:", error.message);
  }
}

main();
