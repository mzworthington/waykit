#!/bin/sh
# Validate a commit subject that git already knows, before slow pre-commit checks.
# Git runs pre-commit before commit-msg, so an editor commit has no message yet
# and this script exits 0. commit-msg still checks that message afterward.
# Keep the rules in templates/git/commit-msg.
set -eu

COMMAND=
while [ $# -gt 0 ]; do
  case "$1" in
    --command)
      COMMAND=${2:-}
      shift 2
      ;;
    *)
      echo "Usage: commit-subject-first.sh [--command <git commit argv>]" >&2
      exit 2
      ;;
  esac
done

if [ -z "$COMMAND" ]; then
  pid=$$
  n=0
  while [ "$n" -lt 10 ] && [ -n "$pid" ] && [ "$pid" != 0 ] && [ "$pid" != 1 ]; do
    cmd=$(ps -ww -p "$pid" -o args= 2>/dev/null || true)
    case "$cmd" in
      *'git commit'*|*'git -C '*|*'git -c '*)
        case "$cmd" in
          *' commit'*)
            COMMAND=$cmd
            break
            ;;
        esac
        ;;
    esac
    pid=$(ps -ww -p "$pid" -o ppid= 2>/dev/null | tr -d ' ' || true)
    n=$((n + 1))
  done
fi

if [ -z "$COMMAND" ]; then
  exit 0
fi

set -f
# shellcheck disable=SC2086
set -- $COMMAND
set +f

seen_commit=0
msg=
file=
amend=0
taking=
while [ $# -gt 0 ]; do
  token=$1
  shift
  if [ "$seen_commit" -eq 0 ]; then
    if [ "$token" = commit ]; then
      seen_commit=1
    fi
    continue
  fi
  case "$token" in
    -m | --message)
      taking=msg
      ;;
    --message=*)
      msg=${token#--message=}
      taking=msg
      ;;
    -am)
      taking=msg
      ;;
    -am*)
      msg=${token#-am}
      taking=msg
      ;;
    -m*)
      msg=${token#-m}
      taking=msg
      ;;
    -F | --file)
      taking=file
      ;;
    --file=*)
      file=${token#--file=}
      taking=
      ;;
    --amend)
      amend=1
      taking=
      ;;
    -a | --all | -n | --no-verify | --dry-run | --allow-empty | -s | --signoff | -e | --edit | --reset-author | --allow-empty-message)
      taking=
      ;;
    --author=* | --date=* | --cleanup=* | --fixup=* | --squash=* | --reuse-message=* | --reedit-message=* | --template=* | --trailer=*)
      taking=
      ;;
    --author | --date | --cleanup | --fixup | --squash | -C | --reuse-message | -c | --reedit-message | -t | --template | --trailer)
      taking=skip
      ;;
    -*)
      taking=
      ;;
    *)
      if [ "$taking" = msg ]; then
        if [ -z "$msg" ]; then
          msg=$token
        else
          msg="$msg $token"
        fi
      elif [ "$taking" = file ]; then
        file=$token
        taking=
      elif [ "$taking" = skip ]; then
        taking=
      fi
      ;;
  esac
done

if [ "$seen_commit" -eq 0 ]; then
  exit 0
fi

case "$msg" in
  \"*)
    msg=${msg#\"}
    ;;
esac
case "$msg" in
  *\")
    msg=${msg%\"}
    ;;
esac

here=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
validator=$here/commit-msg
if [ ! -f "$validator" ]; then
  echo "Not a conventional commit: missing commit-msg checker." >&2
  exit 1
fi

if [ -n "$file" ]; then
  sh "$validator" "$file"
  exit $?
fi

if [ -n "$msg" ]; then
  tmp=$(mktemp)
  trap 'rm -f "$tmp"' EXIT
  printf '%s\n' "$msg" >"$tmp"
  sh "$validator" "$tmp"
  exit $?
fi

if [ "$amend" -eq 1 ]; then
  tmp=$(mktemp)
  trap 'rm -f "$tmp"' EXIT
  git log -1 --format=%B >"$tmp"
  sh "$validator" "$tmp"
  exit $?
fi

exit 0
