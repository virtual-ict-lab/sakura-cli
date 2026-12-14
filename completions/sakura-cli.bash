# shellcheck shell=bash
_sakura_cli() {
  local value
  COMPREPLY=()
  while IFS=$'\t' read -r value _; do
    [[ $value == :* ]] && break
    COMPREPLY+=("$value")
  done < <(sakura-cli complete -- "${COMP_WORDS[@]:1:COMP_CWORD}" 2>/dev/null)
}
complete -F _sakura_cli sakura-cli
