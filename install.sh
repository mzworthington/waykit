#!/bin/sh
# Bootstrap Waykit: clone or reuse a checkout, link ~/.agents, put wk on PATH.
# curl -fsSL https://raw.githubusercontent.com/mzworthington/waykit/main/install.sh | sh
# POSIX sh (dash, busybox ash, macOS /bin/sh). Do not require bash.
set -eu

GITHUB_REPO="${KIT_GITHUB_REPO:-mzworthington/waykit}"
KIT_DIR="${KIT_DIR:-}"
GIT_REF="${KIT_REF:-main}"
INSTALL_MCP="${INSTALL_MCP:-1}"
INSTALL_EXTERNAL_SKILLS="${INSTALL_EXTERNAL_SKILLS:-0}"
SKILL_PROFILE="${SKILL_PROFILE:-core}"
FORCE_LINK=0
MIN_NODE_MAJOR=22

usage() {
  cat <<'EOF'
Waykit installer

  curl -fsSL https://raw.githubusercontent.com/mzworthington/waykit/main/install.sh | sh
  curl -fsSL .../install.sh | sh -s -- [options]

From a Waykit checkout:
  ./install.sh [options]

Puts wk on PATH (~/.local/bin), links ~/.agents, installs the core profile,
and installs the default MCP profile.

The core profile is debug, spec, TDD, cross-functional quality, review, pre-commit, and ship/verify.
Cloudflare, PostHog, infrastructure-as-code, and evals stay off until you add a pack:
  wk skills cloudflare --install
Full set (explicit):
  wk skills full --install

Then, in an app repo:
  wk init . --mcp default --hook

Options:
  --dir <path>     Clone destination (default: $HOME/.local/share/waykit)
  --ref <git-ref>  Branch or tag to clone (default: main)
  --skills <name>  Skill profile to install (default: core). Use full for every skill.
  --force-link     Move an existing ~/.agents aside and link this checkout
  -h, --help       Show this help

Environment:
  KIT_DIR                    Same as --dir
  KIT_REF                    Same as --ref
  KIT_GITHUB_REPO            GitHub owner/repo (default: mzworthington/waykit)
  SKILL_PROFILE              Same as --skills (default: core)
  INSTALL_MCP                Set to 0 to skip MCP compose
  INSTALL_EXTERNAL_SKILLS    Set to 1 to sync Cloudflare/Vercel skills
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    --dir)
      KIT_DIR="${2:-}"
      if [ -z "${KIT_DIR}" ]; then
        echo "error: --dir requires a path" >&2
        exit 1
      fi
      shift 2
      ;;
    --ref)
      GIT_REF="${2:-}"
      if [ -z "${GIT_REF}" ]; then
        echo "error: --ref requires a branch or tag" >&2
        exit 1
      fi
      shift 2
      ;;
    --skills)
      SKILL_PROFILE="${2:-}"
      if [ -z "${SKILL_PROFILE}" ]; then
        echo "error: --skills requires a profile" >&2
        exit 1
      fi
      shift 2
      ;;
    --force-link)
      FORCE_LINK=1
      shift
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

is_kit_checkout() {
  _dir="$1"
  [ -f "${_dir}/bin/kit.ts" ] && [ -f "${_dir}/package.json" ] && [ -f "${_dir}/AGENTS.md" ]
}

# Piped stdin (curl | sh): $0 is the shell name, not this file.
resolve_self_dir() {
  _source=$0
  case "${_source}" in
    - | sh | */sh | dash | */dash | bash | */bash | zsh | */zsh | ksh | */ksh) return 1 ;;
  esac
  if [ ! -f "${_source}" ]; then
    return 1
  fi
  _dir=$(CDPATH= cd -- "$(dirname -- "${_source}")" && pwd) || return 1
  printf '%s\n' "${_dir}"
}

resolve_agents_checkout() {
  _target="${HOME}/.agents"
  if [ ! -e "${_target}" ]; then
    return 1
  fi
  _resolved=$(CDPATH= cd -- "${_target}" && pwd) || return 1
  if is_kit_checkout "${_resolved}"; then
    printf '%s\n' "${_resolved}"
    return 0
  fi
  return 1
}

need_cmd() {
  _name="$1"
  if ! command -v "${_name}" >/dev/null 2>&1; then
    echo "error: ${_name} is required to install kit" >&2
    exit 1
  fi
}

ensure_node() {
  need_cmd node
  _major=$(node -p 'process.versions.node.split(".")[0]')
  if [ -z "${_major}" ] || [ "${_major}" -lt "${MIN_NODE_MAJOR}" ]; then
    echo "error: Node ${MIN_NODE_MAJOR}+ is required (found $(node -v))" >&2
    exit 1
  fi
}

required_pnpm_version() {
  _pkg="$1/package.json"
  _ver=$(sed -n 's/.*"packageManager"[[:space:]]*:[[:space:]]*"pnpm@\([^"]*\)".*/\1/p' "${_pkg}" | head -n 1)
  if [ -z "${_ver}" ]; then
    echo "error: ${_pkg} packageManager must name a pnpm version" >&2
    exit 1
  fi
  printf '%s\n' "${_ver}"
}

ensure_pnpm() {
  _need="$1"
  if ! command -v pnpm >/dev/null 2>&1; then
    if command -v corepack >/dev/null 2>&1; then
      echo "Enabling pnpm ${_need} via corepack"
      corepack enable >/dev/null 2>&1 || true
      corepack prepare "pnpm@${_need}" --activate
    else
      echo "error: pnpm ${_need} is required. Install Node ${MIN_NODE_MAJOR}+ (includes corepack) or: npm install -g pnpm@${_need}" >&2
      exit 1
    fi
  fi
  _found=$(cd / && pnpm --version) || {
    echo "error: pnpm ${_need} is required (could not read pnpm --version)" >&2
    exit 1
  }
  _found=$(printf '%s' "${_found}" | tr -d '[:space:]')
  if [ "${_found}" != "${_need}" ]; then
    echo "error: pnpm ${_need} is required (found ${_found})" >&2
    exit 1
  fi
}

ensure_deps() {
  _repo_dir="$1"
  ensure_node
  ensure_pnpm "$(required_pnpm_version "${_repo_dir}")"
  echo "Installing kit dependencies in ${_repo_dir}"
  (cd "${_repo_dir}" && pnpm install)
}

clone_or_update() {
  _dest="$1"
  _url="https://github.com/${GITHUB_REPO}.git"
  if [ -d "${_dest}/.git" ]; then
    _origin=$(git -C "${_dest}" remote get-url origin 2>/dev/null || true)
    case "${_origin}" in
      *"${GITHUB_REPO}"*|*"mzworthington/waykit"*|*"mzworthington/agent-lifecycle-kit"*) ;;
      *)
        echo "error: ${_dest} origin is ${_origin:-unset}, expected ${GITHUB_REPO}" >&2
        exit 1
        ;;
    esac
    echo "Updating ${_dest} (${GIT_REF})"
    git -C "${_dest}" fetch --depth 1 origin "${GIT_REF}"
    git -C "${_dest}" checkout -q "${GIT_REF}"
    git -C "${_dest}" pull --ff-only origin "${GIT_REF}"
    return 0
  fi
  if [ -e "${_dest}" ]; then
    echo "error: ${_dest} exists and is not a kit git checkout. Pass --dir to pick another path." >&2
    exit 1
  fi
  mkdir -p "$(dirname -- "${_dest}")"
  echo "Cloning ${_url} (${GIT_REF}) into ${_dest}"
  git clone --depth 1 --branch "${GIT_REF}" "${_url}" "${_dest}"
}

prepare_profile_view() {
  _repo_dir="$1"
  _target="$2"
  mkdir -p "${_target}/skills"
  for _name in AGENTS.md CLAUDE.md CODING_PHILOSOPHY.md SOPs docs templates ontology mcps models; do
    if [ ! -e "${_repo_dir}/${_name}" ] && [ ! -L "${_repo_dir}/${_name}" ]; then
      continue
    fi
    _link="${_target}/${_name}"
    if [ -L "${_link}" ]; then
      rm -f "${_link}"
    elif [ -e "${_link}" ]; then
      echo "WARN: leaving ${_link} in place"
      continue
    fi
    ln -s "${_repo_dir}/${_name}" "${_link}"
  done
  printf '%s\n' "${_repo_dir}" > "${_target}/.waykit-checkout"
  echo "Prepared ${_target} -> ${_repo_dir} (installed skills live in ${_target}/skills)"
}

link_agents() {
  _repo_dir="$1"
  _target="${HOME}/.agents"
  _repo_real=$(realpath "${_repo_dir}")
  if [ -e "${_target}" ] || [ -L "${_target}" ]; then
    _target_real=$(realpath "${_target}")
    if [ "${_target_real}" = "${_repo_real}" ]; then
      echo "OK: ${_target} is this checkout"
      return 0
    fi
    if [ "${FORCE_LINK}" = "1" ]; then
      _aside="${_target}.aside"
      if [ -e "${_aside}" ] || [ -L "${_aside}" ]; then
        echo "error: ${_aside} already exists; move it before --force-link" >&2
        return 1
      fi
      mv "${_target}" "${_aside}"
      ln -s "${_repo_dir}" "${_target}"
      echo "Moved ${_target_real} aside to ${_aside}"
      echo "Linked ${_target} -> ${_repo_dir}"
      return 0
    fi
    if [ -f "${_target}/.waykit-checkout" ] && [ ! -L "${_target}" ]; then
      prepare_profile_view "${_repo_dir}" "${_target}"
      return 0
    fi
    echo "WARN: leaving ${_target} in place (${_target_real})"
    echo "      checkout is ${_repo_dir} (${_repo_real})"
    return 0
  fi

  prepare_profile_view "${_repo_dir}" "${_target}"
}

ensure_system_config() {
  _repo_dir="$1"
  if [ ! -f "${_repo_dir}/system/config.json" ]; then
    cp "${_repo_dir}/system/config.example.json" "${_repo_dir}/system/config.json"
    echo "Created system/config.json from example (edit project name as needed)"
  fi
}

install_mcp_profile() {
  _repo_dir="$1"
  if [ "${INSTALL_MCP}" != "1" ]; then
    echo "Skipping MCP install (INSTALL_MCP=${INSTALL_MCP})"
    return 0
  fi

  _kit="${_repo_dir}/bin/kit"
  if [ ! -x "${_kit}" ]; then
    echo "WARN: ${_kit} missing or not executable; skipping MCP install"
    return 0
  fi

  echo ""
  echo "Installing default MCP profile for Cursor, Claude Code, Copilot, and Antigravity"
  "${_kit}" mcp default --install || {
    echo "WARN: MCP compose/install failed; continue and run wk mcp default --install"
    return 0
  }
  echo "Set GITHUB_PERSONAL_ACCESS_TOKEN in the environment that launches the host for the GitHub MCP."
  echo "More profiles: collab | personal | lab | devtools | cloud | project-example"
  echo "  wk mcp collab --install"
  echo "  wk mcp personal --install   # Bitwarden/LinkedIn/Polyglot/Obsidian (local)"
  echo "  wk mcp lab --install        # Raspberry Pi over SSH (local)"
  echo "  wk mcp default --install --host claude   # one host only"
  echo "Project-scoped: wk mcp project-example --project"
  echo "Skip later with: INSTALL_MCP=0 ./install.sh"
}

install_skill_profile() {
  _repo_dir="$1"
  _profile="$2"
  _kit="${_repo_dir}/bin/kit"
  if [ ! -x "${_kit}" ]; then
    echo "WARN: ${_kit} missing or not executable; skipping skill profile"
    return 0
  fi

  echo ""
  echo "Installing the ${_profile} skill profile"
  "${_kit}" skills "${_profile}" --install || {
    echo "WARN: skill profile install failed; run wk skills ${_profile} --install"
    return 0
  }
}

install_external_skills() {
  _repo_dir="$1"
  if [ "${INSTALL_EXTERNAL_SKILLS}" != "1" ]; then
    echo "Skipping external skills (set INSTALL_EXTERNAL_SKILLS=1 to sync Cloudflare/Vercel skills)"
    return 0
  fi

  _kit="${_repo_dir}/bin/kit"
  if [ ! -x "${_kit}" ]; then
    echo "WARN: ${_kit} missing or not executable; skipping external skills"
    return 0
  fi

  echo ""
  echo "Syncing external skills from skills/external.lock.json"
  "${_kit}" sync --install || {
    echo "WARN: external skills sync failed; run wk sync --install manually"
    return 0
  }
}

export_ide_rules() {
  _repo_dir="$1"
  _kit="${_repo_dir}/bin/kit"
  if [ -x "${_kit}" ]; then
    echo ""
    echo "Exporting Multi-IDE host pointers from templates/host-pointer.md..."
    "${_kit}" export-rules || true
  fi
}

install_cli_bin() {
  _repo_dir="$1"
  _target_bin="${HOME}/.local/bin"
  if [ ! -d "${_target_bin}" ] && [ -d "${HOME}/bin" ]; then
    _target_bin="${HOME}/bin"
  fi
  mkdir -p "${_target_bin}"
  ln -sf "${_repo_dir}/bin/kit" "${_target_bin}/wk"
  for _alias in kit agent-kit; do
    if [ -L "${_target_bin}/${_alias}" ]; then
      rm -f "${_target_bin}/${_alias}"
    fi
  done
  echo "Linked CLI: ${_target_bin}/wk -> ${_repo_dir}/bin/kit"
  case ":${PATH}:" in
    *":${_target_bin}:"*) ;;
    *)
      echo ""
      echo "Add ${_target_bin} to PATH, then open a new shell:"
      echo "  export PATH=\"${_target_bin}:\$PATH\""
      ;;
  esac
}

install_shell_completions() {
  _repo_dir="$1"
  _kit="${_repo_dir}/bin/kit"
  if [ ! -x "${_kit}" ]; then
    return 0
  fi
  echo ""
  echo "Installing live shell completions (stub stays valid across wk upgrades)"
  "${_kit}" completion install || {
    echo "WARN: completion install failed; run wk completion install"
    return 0
  }
}

bootstrap_checkout() {
  _repo_dir="$1"
  ensure_deps "${_repo_dir}"
  link_agents "${_repo_dir}"
  ensure_system_config "${_repo_dir}"
  export_ide_rules "${_repo_dir}"
  install_mcp_profile "${_repo_dir}"
  install_skill_profile "${_repo_dir}" "${SKILL_PROFILE}"
  install_external_skills "${_repo_dir}"
  install_cli_bin "${_repo_dir}"
  install_shell_completions "${_repo_dir}"

  echo ""
  echo "Waykit is ready."
  echo "CLI: wk (or pnpm wk from this repo)"
  echo "Skill profile: ${SKILL_PROFILE}"
  if [ "${SKILL_PROFILE}" = "core" ]; then
    echo "Core profile: debug, spec, TDD, cross-functional quality, review, pre-commit, and ship/verify."
    echo "Add a pack: wk skills cloudflare --install"
    echo "Full set: wk skills full --install"
  fi
  echo "In an app repo:"
  echo "  wk init . --mcp default --hook"
  echo "External skills: INSTALL_EXTERNAL_SKILLS=1 ./install.sh  or  wk sync --install"
}

SELF_DIR=$(resolve_self_dir || true)

if [ -n "${SELF_DIR}" ] && is_kit_checkout "${SELF_DIR}"; then
  bootstrap_checkout "${SELF_DIR}"
  exit 0
fi

need_cmd git
ensure_node

DEST="${KIT_DIR}"
if [ -z "${DEST}" ]; then
  DEST=$(resolve_agents_checkout || true)
fi
if [ -z "${DEST}" ]; then
  if [ -d "${HOME}/.local/share/agent-lifecycle-kit/.git" ] && [ ! -d "${HOME}/.local/share/waykit/.git" ]; then
    DEST="${HOME}/.local/share/agent-lifecycle-kit"
  else
    DEST="${HOME}/.local/share/waykit"
  fi
fi

clone_or_update "${DEST}"
if ! is_kit_checkout "${DEST}"; then
  echo "error: ${DEST} is not a kit checkout after clone" >&2
  exit 1
fi
exec sh "${DEST}/install.sh"
