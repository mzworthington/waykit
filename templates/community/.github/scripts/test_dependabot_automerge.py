from __future__ import annotations

import json
import subprocess
import unittest
from collections.abc import Sequence
from io import StringIO
from unittest.mock import patch

import dependabot_automerge as automerge

PR_URL = "https://github.com/example/repo/pull/1"


class FakeGitHub:
    def __init__(self, snapshots: list[list[automerge.Check]]) -> None:
        self._snapshots = list(snapshots)
        self.merged: list[str] = []

    def list_checks(self, pr_url: str) -> list[automerge.Check]:
        if not self._snapshots:
            return []
        if len(self._snapshots) == 1:
            return list(self._snapshots[0])
        return list(self._snapshots.pop(0))

    def squash_merge(self, pr_url: str) -> None:
        self.merged.append(pr_url)


def passing_check(name: str = "Verify", workflow: str = "CI") -> automerge.Check:
    return automerge.Check(name=name, bucket="pass", workflow=workflow)


class WaitAndMergeTests(unittest.TestCase):
    def test_squash_merges_when_every_other_check_has_passed(self) -> None:
        github = FakeGitHub([[passing_check()]])
        code = automerge.wait_and_merge(
            pr_url=PR_URL,
            github=github,
            sleep=lambda _seconds: None,
            appear_attempts=3,
            wait_attempts=3,
        )
        self.assertEqual(code, 0)
        self.assertEqual(github.merged, [PR_URL])

    def test_does_not_merge_when_only_the_automerge_job_has_reported(self) -> None:
        github = FakeGitHub(
            [[automerge.Check(name="automerge", bucket="pass", workflow="Dependabot auto-merge")]]
        )
        code = automerge.wait_and_merge(
            pr_url=PR_URL,
            github=github,
            sleep=lambda _seconds: None,
            appear_attempts=3,
            wait_attempts=3,
        )
        self.assertEqual(code, 1)
        self.assertEqual(github.merged, [])

    def test_leaves_the_pull_request_open_when_a_check_fails(self) -> None:
        github = FakeGitHub([[automerge.Check(name="Verify", bucket="fail", workflow="CI")]])
        code = automerge.wait_and_merge(
            pr_url=PR_URL,
            github=github,
            sleep=lambda _seconds: None,
            appear_attempts=3,
            wait_attempts=3,
        )
        self.assertEqual(code, 0)
        self.assertEqual(github.merged, [])

    def test_leaves_the_pull_request_open_when_a_check_is_cancelled(self) -> None:
        github = FakeGitHub([[automerge.Check(name="Verify", bucket="cancel", workflow="CI")]])
        code = automerge.wait_and_merge(
            pr_url=PR_URL,
            github=github,
            sleep=lambda _seconds: None,
            appear_attempts=3,
            wait_attempts=3,
        )
        self.assertEqual(code, 0)
        self.assertEqual(github.merged, [])

    def test_waits_while_checks_are_pending_then_squash_merges(self) -> None:
        github = FakeGitHub(
            [
                [automerge.Check(name="Verify", bucket="pending", workflow="CI")],
                [passing_check()],
            ]
        )
        code = automerge.wait_and_merge(
            pr_url=PR_URL,
            github=github,
            sleep=lambda _seconds: None,
            appear_attempts=3,
            wait_attempts=3,
        )
        self.assertEqual(code, 0)
        self.assertEqual(github.merged, [PR_URL])

    def test_times_out_without_merging_when_checks_stay_pending(self) -> None:
        github = FakeGitHub([[automerge.Check(name="Verify", bucket="pending", workflow="CI")]])
        code = automerge.wait_and_merge(
            pr_url=PR_URL,
            github=github,
            sleep=lambda _seconds: None,
            appear_attempts=3,
            wait_attempts=3,
        )
        self.assertEqual(code, 1)
        self.assertEqual(github.merged, [])

    def test_squash_merges_when_remaining_checks_passed_or_were_skipped(self) -> None:
        github = FakeGitHub(
            [
                [
                    passing_check(),
                    automerge.Check(name="Optional", bucket="skipping", workflow="CI"),
                ]
            ]
        )
        code = automerge.wait_and_merge(
            pr_url=PR_URL,
            github=github,
            sleep=lambda _seconds: None,
            appear_attempts=3,
            wait_attempts=3,
        )
        self.assertEqual(code, 0)
        self.assertEqual(github.merged, [PR_URL])

    def test_waits_for_other_checks_to_appear_before_merging(self) -> None:
        github = FakeGitHub(
            [
                [],
                [automerge.Check(name="automerge", bucket="pending", workflow="Dependabot auto-merge")],
                [passing_check()],
            ]
        )
        code = automerge.wait_and_merge(
            pr_url=PR_URL,
            github=github,
            sleep=lambda _seconds: None,
            appear_attempts=3,
            wait_attempts=3,
        )
        self.assertEqual(code, 0)
        self.assertEqual(github.merged, [PR_URL])

    def test_says_why_it_refused_when_no_other_checks_appeared(self) -> None:
        github = FakeGitHub(
            [[automerge.Check(name="automerge", bucket="pass", workflow="Dependabot auto-merge")]]
        )
        output = StringIO()
        with patch("sys.stdout", output):
            code = automerge.wait_and_merge(
                pr_url=PR_URL,
                github=github,
                sleep=lambda _seconds: None,
                appear_attempts=2,
                wait_attempts=2,
            )
        self.assertEqual(code, 1)
        self.assertIn("No checks appeared; refusing to merge", output.getvalue())


class CliTests(unittest.TestCase):
    def test_main_squash_merges_the_pull_request_from_the_environment(self) -> None:
        github = FakeGitHub([[passing_check()]])
        code = automerge.main(env={"PR_URL": PR_URL}, github=github, sleep=lambda _seconds: None)
        self.assertEqual(code, 0)
        self.assertEqual(github.merged, [PR_URL])

    def test_reads_checks_from_json_when_gh_reports_pending(self) -> None:
        payload = [{"name": "Verify", "bucket": "pending", "workflow": "CI"}]

        def run(args: Sequence[str]) -> subprocess.CompletedProcess[str]:
            return subprocess.CompletedProcess(list(args), 8, stdout=json.dumps(payload), stderr="")

        checks = automerge.GhCli(run=run).list_checks(PR_URL)
        self.assertEqual(checks, [automerge.Check(name="Verify", bucket="pending", workflow="CI")])


if __name__ == "__main__":
    unittest.main()
