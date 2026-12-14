function __sakura_cli_ids
    set -l cache "$HOME/.cache"
    if test -n "$XDG_CACHE_HOME"
        set cache "$XDG_CACHE_HOME"
    end
    set -l file "$cache/sakura-cli/ids"
    if test -r "$file"
        string match -r '^[a-f0-9]{10}$' < "$file"
    end
end

complete -c sakura-cli -f
complete -c sakura-cli -s h -l help -d '使い方を表示'
complete -c sakura-cli -l verbose -d '診断情報を表示'
complete -c sakura-cli -l no-color -d '色を無効化'
complete -c sakura-cli -n __fish_use_subcommand -s V -l version -d 'バージョンを表示'
complete -c sakura-cli -n __fish_use_subcommand -a 'login list show open logout config completion help'
complete -c sakura-cli -n '__fish_seen_subcommand_from help' -a 'login list show open logout config completion'
complete -c sakura-cli -n '__fish_seen_subcommand_from list' -l unread -d '未開封のみ表示'
complete -c sakura-cli -n '__fish_seen_subcommand_from list show' -l json -d 'JSONで出力'
complete -c sakura-cli -n '__fish_seen_subcommand_from show' -l no-pager -d 'ページャーを無効化'
complete -c sakura-cli -n '__fish_seen_subcommand_from show; and not string match -qr "^[a-f0-9]{10}\$" -- (commandline -opc)' -a '(__sakura_cli_ids)'
complete -c sakura-cli -n '__fish_seen_subcommand_from config; and not __fish_seen_subcommand_from path' -a path
complete -c sakura-cli -n '__fish_seen_subcommand_from completion; and not __fish_seen_subcommand_from zsh bash fish' -a 'zsh bash fish'
