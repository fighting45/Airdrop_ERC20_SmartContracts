require("dotenv").config();
const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const initialSupply = process.env.MYTOKEN_INITIAL_SUPPLY || "10000";

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  // Deploy ERC20
  const MyToken = await ethers.getContractFactory("MyToken");
  const token = await MyToken.deploy(ethers.parseUnits(initialSupply, 18));
  await token.waitForDeployment();
  console.log("Token deployed at:", token.target);

  // Deploy distributor
  const Distributor = await ethers.getContractFactory(
    "RandomAirdropDistributor"
  );
  const distributor = await Distributor.deploy(token.target);
  await distributor.waitForDeployment();
  console.log("Distributor deployed at:", distributor.target);

  const dir = path.join(__dirname, "../deployments");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const data = {
    network: "sepolia",
    MyToken: token.target,
    AirdropDistributor: distributor.target,
  };
  fs.writeFileSync("./deployments/sepolia.json", JSON.stringify(data, null, 2));

  console.log("Contracts deployed & saved:", data);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
