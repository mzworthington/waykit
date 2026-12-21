"""Wait for Dependabot pull-request checks, then squash-merge."""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class Check:
    name: str
    bucket: str
    workflow: str


class GitHub(Protocol):
    def list_checks(self, pr_url: str) -> Sequence[Check]: ...

    def squash_merge(self, pr_url: str) -> None: ...


def _run_gh(args: Sequence[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(list(args), capture_output=True, text=True, check=False)


class GhCli:
    def __init__(self, run: Callable[[Sequence[str]], subprocess.CompletedProcess[str]] | None = None) -> None:
        self._run = _run_gh if run is None else run

    def list_checks(self, pr_url: str) -> list[Check]:
        completed = self._run(["gh", "pr", "checks", pr_url, "--json", "name,bucket,workflow"])
        text = completed.stdout.strip()
        if not text:
            return []
        try:
            payload = json.loads(text)
        except json.JSONDecodeError as err:
            raise RuntimeError(f"gh pr checks returned invalid JSON (exit {completed.returncode})") from err
        if not isinstance(payload, list):
            return []
        return [
            Check(
                name=str(item.get("name", "")),
                bucket=str(item.get("bucket", "")),
                workflow=str(item.get("workflow", "")),
            )
            for item in payload
            if isinstance(item, dict)
        ]

    def squash_merge(self, pr_url: str) -> None:
        completed = self._run(["gh", "pr", "merge", "--squash", pr_url])
        if completed.returncode != 0:
            detail = completed.stderr.strip() or completed.stdout.strip()
            raise RuntimeError(detail or f"gh pr merge failed with exit {completed.returncode}")


def other_checks(checks: Sequence[Check]) -> list[Check]:
    return [
        check
        for check in checks
        if check.workflow != "Dependabot auto-merge" and check.name != "automerge"
    ]


def wait_and_merge(
    *,
    pr_url: str,
    github: GitHub,
    sleep: Callable[[float], None],
    appear_attempts: int = 30,
    wait_attempts: int = 360,
    appear_interval_seconds: float = 10,
    wait_interval_seconds: float = 15,
) -> int:
    reported: list[Check] = []
    for attempt in range(1, appear_attempts + 1):
        reported = other_checks(github.list_checks(pr_url))
        if reported:
            break
        print(f"No checks reported yet (attempt {attempt}/{appear_attempts})")
        if attempt < appear_attempts:
            sleep(appear_interval_seconds)
    if not reported:
        print("No checks appeared; refusing to merge")
        return 1

    for attempt in range(1, wait_attempts + 1):
        reported = other_checks(github.list_checks(pr_url))
        for check in reported:
            print(f"{check.bucket}\t{check.name}")
        if any(check.bucket in {"fail", "cancel"} for check in reported):
            print("Checks did not all pass; leaving pull request open")
            return 0
        if not any(check.bucket == "pending" for check in reported):
            github.squash_merge(pr_url)
            return 0
        print(f"Checks still pending (attempt {attempt}/{wait_attempts})")
        if attempt < wait_attempts:
            sleep(wait_interval_seconds)
    print("Timed out waiting for checks")
    return 1


def main(
    env: Mapping[str, str] | None = None,
    github: GitHub | None = None,
    sleep: Callable[[float], None] | None = None,
) -> int:
    values = os.environ if env is None else env
    pr_url = values.get("PR_URL", "")
    if not pr_url:
        print("PR_URL is required", file=sys.stderr)
        return 1
    client = github if github is not None else GhCli()
    pause = time.sleep if sleep is None else sleep
    print(f"Waiting for checks on {pr_url}")
    return wait_and_merge(pr_url=pr_url, github=client, sleep=pause)


if __name__ == "__main__":
    sys.exit(main())
