#!/usr/bin/env python3
"""
DEFCON ATLAS — Source Registry Validation Script
CI gate to validate sources/registry.yaml integrity and licensing constraints.
"""
import sys
from pathlib import Path
import yaml

def validate_registry(registry_path: str = "sources/registry.yaml") -> bool:
    path = Path(registry_path)
    if not path.exists():
        print(f"Error: {registry_path} not found")
        return False

    with open(path, "r", encoding="utf-8") as f:
        data = yaml.safe_load(f)

    sources = data.get("sources", [])
    if not sources:
        print("Error: No sources found in registry")
        return False

    required = ["id", "name", "category", "tier", "access_method", "commercial_use", "status"]
    valid_tiers = {"P0", "P1", "P2"}
    valid_statuses = {"ACTIVE", "BLOCKED", "DEGRADED", "STALE", "UNVERIFIED"}
    valid_commercial = {True, False, "unknown", "true", "false"}

    for idx, src in enumerate(sources):
        src_id = src.get("id", f"index_{idx}")
        for field in required:
            if field not in src:
                print(f"Error: Source '{src_id}' missing required field: {field}")
                return False

        if src["tier"] not in valid_tiers:
            print(f"Error: Source '{src_id}' has invalid tier: {src['tier']}")
            return False

        if src["status"] not in valid_statuses:
            print(f"Error: Source '{src_id}' has invalid status: {src['status']}")
            return False

        if src["commercial_use"] not in valid_commercial:
            print(f"Error: Source '{src_id}' has invalid commercial_use: {src['commercial_use']}")
            return False

    non_commercial_mode = data.get("non_commercial_mode", True)
    if not non_commercial_mode:
        for src in sources:
            if src["status"] == "ACTIVE" and src["commercial_use"] in [False, "false"]:
                print(f"Error: Active source '{src['id']}' has commercial_use=false in commercial deployment mode!")
                return False

    print(f"Successfully validated {len(sources)} sources in {registry_path}.")
    return True

if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) > 1 else "sources/registry.yaml"
    success = validate_registry(target)
    sys.exit(0 if success else 1)
