// scripts/withdrawRemaining.js
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

async function findArtifact(projectRoot, nameCandidates) {
  const artifactsDir = path.join(projectRoot, "artifacts");
  for (const cand of nameCandidates) {
    const p = path.join(artifactsDir, "contracts", cand);
    if (fs.existsSync(p)) return p;

    // fallback: search recursively
    const found = (function search(dir) {
      if (!fs.existsSync(dir)) return null;
      const items = fs.readdirSync(dir);
      for (const it of items) {
        const full = path.join(dir, it);
        const stat = fs.statSync(full);
        if (stat.isDirectory()) {
          const res = search(full);
          if (res) return res;
        } else if (it === cand || it.endsWith(cand)) {
          return full;
        }
      }
      return null;
    })(artifactsDir);
    if (found) return found;
  }
  return null;
}

async function main() {
  try {
    const RPC_URL = process.env.SEPOLIA_RPC_URL;
    const PRIVATE_KEY = process.env.PRIVATE_KEY;
    const NETWORK = process.env.NETWORK || "sepolia";
    const DEPLOYMENTS_PATH = path.join(
      __dirname,
      "../deployments",
      `${NETWORK}.json`
    );
    const projectRoot = path.join(__dirname, "..");

    if (!RPC_URL || !PRIVATE_KEY)
      throw new Error("Missing RPC_URL or PRIVATE_KEY in .env");
    if (!fs.existsSync(DEPLOYMENTS_PATH))
      throw new Error("Deployments file missing: " + DEPLOYMENTS_PATH);

    const deployments = JSON.parse(fs.readFileSync(DEPLOYMENTS_PATH, "utf8"));
    const distributorAddress =
      deployments.AirdropDistributor ||
      deployments.Distributor ||
      deployments.AirdropDistributorAddress;
    const tokenAddress =
      deployments.MyToken || deployments.Token || deployments.TokenAddress;

    if (!distributorAddress)
      throw new Error("Distributor address not found in deployments file");
    if (!tokenAddress)
      throw new Error("Token address not found in deployments file");

    // locate distributor artifact
    const distributorArtifactFile = await findArtifact(projectRoot, [
      "Airdrop.sol/RandomAirdropDistributor.json",
      "RandomAirdropDistributor.json",
      "AirdropDistributor.json",
    ]);
    if (!distributorArtifactFile)
      throw new Error(
        "Distributor artifact not found. Run `npx hardhat compile`"
      );

    const distributorAbi = JSON.parse(
      fs.readFileSync(distributorArtifactFile, "utf8")
    ).abi;

    // locate token artifact
    const tokenArtifactFile = await findArtifact(projectRoot, [
      "MyToken.sol/MyToken.json",
      "MyToken.json",
      "ERC20.json",
    ]);
    if (!tokenArtifactFile)
      throw new Error("Token artifact not found. Run `npx hardhat compile`");

    const tokenAbi = JSON.parse(fs.readFileSync(tokenArtifactFile, "utf8")).abi;

    // provider & wallet
    const provider = new ethers.JsonRpcProvider(RPC_URL);
    const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
    console.log("Using signer:", wallet.address);
    console.log("Distributor address:", distributorAddress);
    console.log("Token address:", tokenAddress);

    // contract instances
    const distributor = new ethers.Contract(
      distributorAddress,
      distributorAbi,
      wallet
    );
    const token = new ethers.Contract(tokenAddress, tokenAbi, wallet);

    // read token balance
    const balance = await token.balanceOf(distributorAddress);
    if (balance === 0n) {
      console.log("Distributor has 0 tokens. Nothing to withdraw.");
      return;
    }

    console.log(
      `Token balance at distributor: ${ethers.formatUnits(balance, 18)} tokens`
    );
    console.log(`Withdrawing full balance: ${balance.toString()} wei`);

    // withdraw tokens
    const tx = await distributor.withdrawTokens(balance);
    console.log("Withdraw transaction submitted:", tx.hash);
    const receipt = await tx.wait();
    console.log(`✅ Withdraw executed in block ${receipt.blockNumber}`);
    console.log("Gas used:", receipt.gasUsed.toString());
  } catch (err) {
    console.error("ERROR:", err.message || err);
    process.exit(1);
  }
}

main();
