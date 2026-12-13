# RUNTIME PERFORMANCE REPORT — THE ARCANA CORPUS V3.0

## 1. Authoring Dataset vs. Compact Runtime Dataset
V3.0 strictly separates the **Authoring Dataset** (full editorial audit trails, reasoning metadata, holdout conversations) from the **Compact Runtime Dataset** (`runtime_dataset/`) designed for offline TypeScript/Node execution in Codex.

| Artifact | Size (MB) | Change vs. V3 Authoring | Change vs. V2 Content Packs |
|---|---:|---:|---:|
| V3.0 Authoring Core (34 JSONL files) | 68.43 MB | baseline | — |
| V2.0 Content Packs (legacy) | 36.36 MiB (38.12 MB) | — | baseline |
| **V3.0 Compact Runtime Dataset (`runtime_dataset/`)** | **14.87 MB** | **-78.27%** | **-59.1%** |

## 2. Semantic-Equivalence & Integrity Verification
- **Entries Verified**: 10,000 / 10,000
- **Semantic Equivalence Mismatches**: **0** (100% lossless round-trip verified via `scripts/build_runtime_dataset.py` & `runtime_dataset/decoder.mjs`)
- **Holdout Leakage**: 0 holdout conversations (`120` holdout conversations excluded from runtime dataset)
- **String Tables**: {"category": 8, "topic": 11, "intent": 44, "theme": 176, "context": 53, "position": 10, "card": 78, "concept": 353, "scope": 4}

## 3. Offline Reference Engine Latency (Node v18, Zero LLM API)
- **Universal Spread Stress Test (2,000 random 1..10-card spreads)**: Avg **0.714 ms**, Max **2.649 ms**
- **Response Quality Benchmark (320 cases)**: Avg **0.924 ms**
- **V1 vs V2 vs V3 Comparative Eval (150 cases)**: V3 Avg **0.988 ms**
