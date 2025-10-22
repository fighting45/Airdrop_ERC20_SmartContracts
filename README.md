1- Run:

```
npm install
```

**Configure Environment Variables**:

- Copy `.env.example` to `.env`:
  ```bash
  cp .env.example .env
  ```
- Fill in the actual values in `.env` (see Configuration Details below)

**Update Recipient Addresses**:

- Edit `addresses.json` to include the list of recipient addresses for the airdrop

## Configuration Details

### Environment Variables (.env)

The `.env` file contains sensitive information and should never be committed to version control. It includes:

- `PRIVATE_KEY`: Your Ethereum wallet private key (without the 0x prefix). Obtain this from your wallet (e.g., MetaMask).
- `AIRDROP_TOKENS `: amount of tokens to distribute randomly amongst recepients.
- `INITIAL_SUPPLY`: Initital supply for minting ERC20 tokens to owner address.
- `SEPOLIA_RPC_URL`: Your Sepolia RPC endpoint URL (e.g., from Infura or Alchemy).

### Recipient Addresses (addresses.json)

The `addresses.json` file contains:

- `addresses`: An array of Ethereum addresses to receive the airdrop. Maximum 1000 addresses supported.

## Usage Instructions

run the following to deploy the contracts.

```bash
npx hardhat run scripts/deploy.js --network sepolia
```

To perform random airdrop to recepient addresses run:

```bash
node scripts/airdrop.js
```

To withdraw reamining balance from the airdrop contract to the owner wallet

```bash
node scripts/withdrawRemaining.js
```

These script will:

- Load your configuration
- Connect to Sepolia
- Deploy necessary contracts and transfer funds
- Output the airdrop transaction hash and wait for confirmation
- Withdraw remaining funds from the airdrop contract

  Expected output:

```
Loaded x recipients
Deployer: x
Token deployed at: x
Distributor deployed at: x
Funding distributor with total x.0 tokens
Distributor balance: x.0
Executing batchAirdrop...
⏳ Transaction submitted: x
✅ Airdrop executed in block x
```

### Verify Transaction

After running the transfer script, verify the transaction on Sepolia Etherscan:

1. Go to https://sepolia.etherscan.io/
2. Search for your transaction hash
3. Confirm the transfer details
