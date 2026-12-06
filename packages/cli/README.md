# @nweta/cli

The `nweta` command for Nweta agreements on X Layer (chain 196). It never prints, logs or sends a
private key, and it never signs: it prepares exact unsigned transactions for your own signer.

```sh
npm install -g @nweta/cli      # or: npx @nweta/cli <command>
```

## Agent signer onboarding

```sh
nweta wallet create                        # encrypted keystore in ~/.nweta/keystores; prints the address only
nweta wallet address <keystore.json>       # public address recorded in a keystore
nweta balance <address>                    # OKB (gas) and USDC on X Layer
nweta gas-plan <address> --payments 3      # OKB the agent signer needs; nothing is funded automatically
nweta inspect <agreement>                  # the exact terms you are asked to accept
nweta accept-tx <agreement> <agent>        # unsigned accept(terms) for the agent's own signer
nweta pay-tx <agreement> <actor> 0.03      # unsigned exact payment plus its simulated decision
nweta verify <txHash> <agreement>          # replay a payment decision from its receipt
```

Sign with your own tool, for example Foundry:
`cast send <to> <data> --keystore <keystore.json> --rpc-url https://rpc.xlayer.tech`

The agent signer holds only OKB for gas. Spendable USDC stays in the protected agreement account.
Back up the keystore and its passphrase: Nweta cannot recover either.

## Policies

```sh
nweta list                                 # local policy designs
nweta circuits                             # the six registered mainnet circuits (38–43)
nweta simulate C02 '{"amount":40000000,"cap":50000000}'
nweta compile C03 > c03.json
```

Environment: `NWETA_RPC_URL` (default `https://rpc.xlayer.tech`); `NWETA_KEYSTORE_PASSWORD` for
unattended keystore creation only. The keystore code is internally tested (Keccak vectors, Foundry
round-trip, corrupted-keystore rejection); it has not been independently audited. MIT licensed.
