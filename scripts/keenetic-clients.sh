#!/bin/sh
# Entware. Without arguments, emit a private snapshot for local import.
set -eu
hosts=$(curl -q --noproxy '*' -fsS --max-time 5 http://127.0.0.1:79/rci/show/ip/hotspot)
snapshot=$(printf %s "$hosts" | jq -ce '
  def clean: if type == "string" then . else "" end;
  if (.host|type) != "array" then error("Missing hosts") else
    {updated: now, clients: [.host[] | select(.active == true and (.ip|type) == "string")
      | (.name|clean) as $name
      | {key: .ip, value: (if $name == "" then (.hostname|clean) else $name end)}
      | select(.value != "")] | from_entries}
  end')
if [ "$#" = 0 ]; then
  printf '%s\n' "$snapshot"
  exit
fi
# Use a private curl header file. Never pass a bearer token on the command line.
[ "$#" = 2 ] && [ -r "$2" ] || exit 2
case "$1" in https://*) ;; *) exit 2 ;; esac
url="${1%/}/storage/zashboard-clients"
request() { curl -q --noproxy '*' -sS --max-time 8 -o /dev/null -w '%{http_code}' "$@" "$url"; }
[ "$(request)" = 401 ] || { echo 'Requires an authenticated controller' >&2; exit 1; }
code=$(printf %s "$snapshot" | request -H "@$2" -H 'Content-Type: application/json' -X PUT --data-binary @-)
case "$code" in 200|204) ;; *) echo "Update failed ($code)" >&2; exit 1 ;; esac
