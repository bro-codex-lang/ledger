# Ledger

Ledger is a GenLayer evidence desk for claims that need a durable verdict. Users open a claim, add supporting and challenging material, request an AI-assisted verdict, and can submit one final recheck when new evidence appears.

## What It Does

- Creates public claim records with title, category, claim text, and context.
- Stores support notes and challenge notes against each claim.
- Uses a GenLayer intelligent contract to produce a structured verdict.
- Supports a final recheck flow for corrected or newly supplied evidence.
- Shows recent claims, status, scores, reasoning, and missing evidence.

## Contract

The frontend is hardcoded to this GenLayer contract identifier:

```text
0xffe871496ae0d0553466e67d8b9b5e118c5f41e23af0f7f3a685c483278ee4fa
```

Contract source:

```text
contract/Ledger.py
```

## Frontend

```bash
npm run dev
npm run build
```

## Contract Functions Used

| Function | Description |
|---|---|
| `create_claim` | Opens a claim record |
| `submit_evidence` | Adds supporting and challenging evidence |
| `issue_verdict` | Produces the first AI-assisted verdict |
| `request_recheck` | Adds recheck reason and new material |
| `issue_final_verdict` | Produces final verdict |
| `get_claim` | Reads a claim by id |
| `get_recent_claims` | Reads recent public claims |
| `get_my_claims` | Reads ids opened by a signer |
| `get_claim_count` | Reads total claim count |
