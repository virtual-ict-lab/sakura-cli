# shellcheck shell=bash
_sakura_cli() {
  local cur=${COMP_WORDS[COMP_CWORD]} cmd='' arg='' word id
  local cache=${XDG_CACHE_HOME:-$HOME/.cache}/sakura-cli/ids
  local -a candidates=(-h --help --verbose --no-color)
  COMPREPLY=()
  for word in "${COMP_WORDS[@]:1:COMP_CWORD-1}"; do
    [[ $word == -* ]] && continue
    if [[ -z $cmd ]]; then cmd=$word; else arg=$word; fi
  done

  case $cmd in
    '') candidates+=(login list show open logout config completion help -V --version) ;;
    list) candidates+=(--unread --json) ;;
    show)
      candidates+=(--json --no-pager)
      if [[ -z $arg && -r $cache ]]; then
        while IFS= read -r id; do
          [[ $id =~ ^[a-f0-9]{10}$ ]] && candidates+=("$id")
        done < "$cache"
      fi ;;
    config) [[ -z $arg ]] && candidates+=(path) ;;
    completion) [[ -z $arg ]] && candidates+=(zsh bash fish) ;;
    help) [[ -z $arg ]] && candidates+=(login list show open logout config completion) ;;
  esac
  for word in "${candidates[@]}"; do
    if [[ $word == "$cur"* ]]; then COMPREPLY+=("$word"); fi
  done
}
complete -F _sakura_cli sakura-cli
