#!/usr/bin/env sh
# Lint staged Markdown with Vale and markdownlint-cli2. Install into the
# versioned hook (.husky/pre-commit or .githooks/pre-commit), not .git/hooks.
docs=$(git diff --cached --name-only --diff-filter=ACM | grep '\.md$' || true)

if [ -n "$docs" ]; then
  if command -v vale >/dev/null 2>&1; then
    echo "Running Vale against staged documentation..."
    printf '%s\n' "$docs" | tr '\n' '\0' | xargs -0 vale || {
      echo "Vale linting failed. Fix style issues before committing."
      exit 1
    }
  else
    echo "Vale is not installed; prose lint skipped. CI still runs it."
  fi

  if command -v markdownlint-cli2 >/dev/null 2>&1; then
    echo "Running markdownlint-cli2 against staged documentation..."
    printf '%s\n' "$docs" | tr '\n' '\0' | xargs -0 markdownlint-cli2 || {
      echo "markdownlint failed. Fix structure issues before committing."
      exit 1
    }
  else
    echo "markdownlint-cli2 is not installed; structure lint skipped. CI still runs it."
  fi
fi
