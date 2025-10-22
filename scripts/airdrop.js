// scripts/airdrop.js
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

function findArtifactFile(artifactsDir, targetName) {
  const stack = [artifactsDir];
  while (stack.length) {
    const dir = stack.pop();
    if (!fs.existsSync(dir)) continue;
    const items = fs.readdirSync(dir);
    for (const it of items) {
      const full = path.join(dir, it);
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        stack.push(full);
      } else if (stat.isFile()) {
        if (it === targetName || it.endsWith(targetName)) {
          return full;
        }
      }
    }
  }
  return null;
}

async function main() {
  try {
    const RPC_URL = process.env.SEPOLIA_RPC_URL;
    const PRIVATE_KEY = process.env.PRIVATE_KEY;
    const NETWORK = "sepolia";
    const DEPLOYMENTS_PATH = path.join(
      __dirname,
      "../deployments",
      `${NETWORK}.json`
    );

    if (!RPC_URL || !PRIVATE_KEY)
      throw new Error("Missing RPC_URL or PRIVATE_KEY in .env");

    // recipients
    const recipientsPath = path.join(__dirname, "../recipients.json");
    if (!fs.existsSync(recipientsPath))
      throw new Error("recipients.json not found at " + recipientsPath);
    const recipients = JSON.parse(fs.readFileSync(recipientsPath)).addresses;
    console.log("Loaded", recipients.length, "recipients");

    // deployments file (addresses)
    if (!fs.existsSync(DEPLOYMENTS_PATH))
      throw new Error(`Deployments file not found: ${DEPLOYMENTS_PATH}`);
    const deployments = JSON.parse(fs.readFileSync(DEPLOYMENTS_PATH, "utf8"));
    const tokenAddress =
      deployments.MyToken || deployments.Token || deployments.TokenAddress;
    const distributorAddress =
      deployments.AirdropDistributor ||
      deployments.Distributor ||
      deployments.AirdropDistributorAddress;
    if (!tokenAddress || !distributorAddress) {
      console.log("Found deployments file contents:", deployments);
      throw new Error(
        "Token or Distributor address not found in deployments file. Check keys."
      );
    }

    // locate artifacts folder (project root/artifacts)
    const projectRoot = path.join(__dirname, ".."); // adjust if script sits elsewhere
    const artifactsDir = path.join(projectRoot, "artifacts");
    if (!fs.existsSync(artifactsDir)) {
      throw new Error(
        `Artifacts directory not found at expected location: ${artifactsDir}\nRun: npx hardhat compile`
      );
    }

    // try to find artifacts robustly
    const tokenArtifactFile =
      findArtifactFile(artifactsDir, "MyToken.json") ||
      findArtifactFile(artifactsDir, "MyToken.sol/MyToken.json");
    const distributorArtifactFile =
      findArtifactFile(artifactsDir, "AirdropDistributor.json") ||
      findArtifactFile(
        artifactsDir,
        "AirdropDistributor.sol/AirdropDistributor.json"
      );

    if (!tokenArtifactFile || !distributorArtifactFile) {
      console.error("Could not find expected artifact files under artifacts/");
      console.error("Searched artifacts dir:", artifactsDir);
      // list a few artifact files for debugging
      const list = [];
      function listArtifacts(dir, depth = 0) {
        if (depth > 3) return;
        if (!fs.existsSync(dir)) return;
        for (const it of fs.readdirSync(dir)) {
          const p = path.join(dir, it);
          if (fs.statSync(p).isDirectory()) listArtifacts(p, depth + 1);
          else list.push(path.relative(projectRoot, p));
        }
      }
      listArtifacts(artifactsDir, 0);
      console.error("Sample artifact files found (relative to project root):");
      list.slice(0, 40).forEach((f) => console.error("  -", f));
      throw new Error(
        "Artifact files missing. Try: npx hardhat compile (run from project root)."
      );
    }

    console.log("Token artifact:", tokenArtifactFile);
    console.log("Distributor artifact:", distributorArtifactFile);

    const tokenAbi = JSON.parse(fs.readFileSync(tokenArtifactFile, "utf8")).abi;
    const distributorAbi = JSON.parse(
      fs.readFileSync(distributorArtifactFile, "utf8")
    ).abi;

    // provider & signer
    const provider = new ethers.JsonRpcProvider(RPC_URL);
    const wallet = new ethers.Wallet(PRIVATE_KEY, provider);

    // contract instances
    const token = new ethers.Contract(tokenAddress, tokenAbi, wallet);
    const distributor = new ethers.Contract(
      distributorAddress,
      distributorAbi,
      wallet
    );

    // sanity checks
    const owner = await (async () => {
      try {
        return await distributor.owner();
      } catch (e) {
        return null;
      }
    })();
    if (owner) console.log("Distributor owner:", owner);

    const distBalBefore = await token.balanceOf(distributorAddress);
    console.log(
      "Distributor token balance (before):",
      ethers.formatUnits(distBalBefore, 18)
    );

    // FUNDING - parse AIRDROP_TOKENS (expect human units or raw)
    let totalWeiRaw = process.env.AIRDROP_TOKENS;

    totalWeiRaw = ethers.parseUnits(totalWeiRaw, 18).toString();

    totalWeiRaw = BigInt(totalWeiRaw);

    console.log(
      "Funding distributor with total:",
      ethers.formatUnits(totalWeiRaw, 18)
    );

    const tx = await token.transfer(distributorAddress, totalWeiRaw);
    console.log("Funding tx submitted:", tx.hash);
    await tx.wait();
    console.log("Funding tx mined.");

    const distBal = await token.balanceOf(distributorAddress);
    console.log(
      "Distributor balance (after funding):",
      ethers.formatUnits(distBal, 18)
    );

    // Call batchAirdrop
    console.log("Executing batchAirdrop...");
    // optional: estimate gas and chunk if needed (omitted here)
    const tx2 = await distributor.batchAirdrop(recipients);
    console.log(`⏳ Transaction submitted: ${tx2.hash}`);
    const receipt = await tx2.wait();
    console.log(`✅ Airdrop executed in block ${receipt.blockNumber}`);
  } catch (err) {
    console.error("ERROR:", err.message || err);
    process.exit(1);
  }
}

main();
