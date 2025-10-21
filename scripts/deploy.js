require("dotenv").config();
const fs = require("fs");
const { ethers } = require("hardhat");

async function main() {
  const recipients = JSON.parse(fs.readFileSync("./recipients.json")).addresses;
  console.log("Loaded", recipients.length, "recipients");

  const desiredPerRecipient = process.env.DESIRED_PER_RECIPIENT || "2";
  const initialSupply = process.env.MYTOKEN_INITIAL_SUPPLY || "10000";

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  // Deploy ERC20
  const MyToken = await ethers.getContractFactory("MyToken");
  const token = await MyToken.deploy(ethers.parseUnits(initialSupply, 18));
  await token.waitForDeployment();
  console.log("Token deployed at:", token.target);

  // Deploy distributor
  const Distributor = await ethers.getContractFactory("AirdropDistributor");
  const distributor = await Distributor.deploy(token.target);
  await distributor.waitForDeployment();
  console.log("Distributor deployed at:", distributor.target);

  // Fund distributor
  const perRecipientWei = ethers.parseUnits(desiredPerRecipient, 18);
  const totalWei = perRecipientWei * BigInt(recipients.length);
  console.log(
    `Funding distributor with total ${ethers.formatUnits(totalWei, 18)} tokens`
  );
  const tx = await token.transfer(distributor.target, totalWei);
  await tx.wait();

  const distBal = await token.balanceOf(distributor.target);
  console.log("Distributor balance:", ethers.formatUnits(distBal, 18));

  // Call batchAirdrop
  console.log("Executing batchAirdrop...");
  const tx2 = await distributor.batchAirdrop(recipients);
  console.log(`⏳ Transaction submitted: ${tx2.hash}`);
  const receipt = await tx2.wait();
  console.log(`✅ Airdrop executed in block ${receipt.blockNumber}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
