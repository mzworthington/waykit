---
name: lang-hcl
description: >-
  Enforces HCL and Terraform expression conventions: validation blocks, sensitive
  marking, provider pinning, readable module interfaces, and fmt/lint discipline.
  Use when writing or reviewing .tf, .tfvars, or Terraform module HCL.
kind: profile
phase: stack
triggers:
  - hcl
  - terraform hcl
  - .tf
  - tfvars
  - terraform expression
depends-on:
  - profile-iac
tools:
  - read
  - write
  - shell
disable-model-invocation: false
---
# HCL / Terraform Expression Standards

Apply when authoring HCL for Terraform. Platform security and CAF rules come from [profile-iac](../profile-iac/SKILL.md). Delivery patterns from [framework-terraform](../framework-terraform/SKILL.md). Waykit hexagonal / clean-code rules still apply to how modules compose: thin interfaces, explicit dependencies, no secret leakage ([CODING_PHILOSOPHY.md](../../CODING_PHILOSOPHY.md) §4).

## Architecture

- **Root vs modules** - Roots compose; reusable modules expose a minimal variable/output surface. Do not bury environment-specific values inside shared modules.
- **Explicit wiring** - Prefer resource references over hidden `depends_on`. Pass aliased providers into modules when multi-region/account.
- **Vertical capability modules** - Group by capability (`network`, `iam`, `data`) rather than one mega-`main.tf` when the module grows.
- **State boundaries** - Remote state consumers see only intentional outputs; do not export raw secrets or entire resource objects "just in case".

## Style and structure

- Run `terraform fmt` - committed code is formatted.
- One resource or logical group per file when modules grow large (`iam.tf`, `network.tf`).
- Use `locals` for derived values; avoid repeating expressions.
- Prefer `for_each` over `count` when resource identity matters.
- Use `dynamic` blocks only when the alternative duplicates many near-identical resources.

## Variables and outputs

- Every input variable has `description` and `type`.
- Use `validation` blocks for enums, regex, and numeric bounds - fail at plan, not runtime.
- Mark sensitive values: `sensitive = true` on variables and outputs that carry secrets or tokens.
- Outputs are minimal - expose only what downstream modules or remote state consumers need.
- No default secrets. Defaults for secrets must be `null` and supplied via env or secret store.

```hcl
variable "environment" {
  description = "Deployment environment (dev, staging, prod)."
  type        = string
  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "environment must be dev, staging, or prod."
  }
}
```

## Providers and versions

- `terraform` block pins `required_version` and every `required_providers` entry.
- Commit `.terraform.lock.hcl` - do not delete on upgrade without intentional provider bump PR.
- Configure providers in root; pass aliased providers into modules explicitly when multi-region/account.

## Security in HCL

- No hardcoded API keys, passwords, or private keys in `.tf` / `.tfvars` committed to git.
- Use `aws_iam_policy_document` / cloud equivalents to build least-privilege JSON - avoid hand-written policy JSON strings.
- Prefer `lifecycle { prevent_destroy = true }` on prod stateful resources (KMS, RDS, log buckets).
- `ignore_changes` only with a ticket or ADR id on the lifecycle block (scanner annotation), not a paragraph restating the resource.

## Expressions

- Use explicit comparisons; avoid clever one-liners that obscure intent.
- Handle `null` and empty collections safely - no unguarded `tolist` on optional attributes.
- Prefer explicit references so `depends_on` is rare; if required, cover the graph constraint in a `terraform test` rather than a comment.

## Testing defaults

| Layer | Default |
|-------|---------|
| Format / validate | `terraform fmt -check`, `terraform validate` |
| Static security | tfsec or Checkov on module root |
| Unit | `terraform test` (native tests) or Terratest when Go harness exists |
| Plan gate | `terraform plan` with locked providers in CI |

## Anti-patterns

| Refuse | Do instead |
|--------|------------|
| Implementation before a failing plan/test | `terraform test` / plan gate → green → next case |
| Secrets hardcoded in `.tf` / committed `.tfvars` | `sensitive = true`; env / secret store; null defaults |
| `count` when identity matters | `for_each` keyed by stable id |
| Hand-written IAM JSON strings | `aws_iam_policy_document` (or cloud equivalent) |
| Unpinned providers / deleted lockfile | `required_providers` + commit `.terraform.lock.hcl` |
| Outputs that dump every attribute | Minimal outputs for real consumers |
| `ignore_changes` without a ticket/ADR marker | Annotate with the decision id; prefer fixing drift |
| Clever nested ternary expressions | Named `locals` + explicit comparisons |
| Coverage % as the goal | Behavior catalog / plan assertions |
| Tests that snapshot module source instead of plan behavior | Assert planned resources, outputs, and policy results |

## Anti-patterns

| Refuse | Do instead |
|--------|------------|
| Unformatted HCL in commits | `terraform fmt` before push |
| `count` when resource identity matters | `for_each` with stable keys |
| Variables without `type` / `description` | Typed inputs + `validation` blocks |
| Defaulted secrets in variables | `default = null`; inject via env or secret store |
| Hardcoded API keys in `.tf` / `.tfvars` | Secret store + `sensitive = true` |
| Hand-written IAM JSON strings | `aws_iam_policy_document` (or cloud equivalent) |
| Deleting `.terraform.lock.hcl` casually | Commit the lock; bump providers in an intentional PR |
| Mega-`main.tf` for a large module | Split by capability (`iam.tf`, `network.tf`) |
| Exporting raw secrets via outputs | Minimal outputs; mark sensitive |
