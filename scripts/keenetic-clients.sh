#!/bin/sh
# Entware. Without arguments, emit a private snapshot for local import.
set -eu
PATH=/opt/sbin:/opt/bin:$PATH
export PATH
umask 077
rci=http://127.0.0.1:79/rci/show/ip/hotspot
hosts=$(curl -q --noproxy '*' -fsS --max-time 5 "$rci" 2>/dev/null) || {
  # XKeen 2.2 uses a JSON file with comments. Never log the token.
  token=$(awk -F'"' '/^[[:space:]]*"rci_token"[[:space:]]*:/ {print $4;exit}' /opt/etc/xkeen/xkeen.json)
  case "$token" in ''|*[!A-Za-z0-9._~+/=-]*) exit 1 ;; esac
  hosts=$(printf 'X-Ndma-Tkn: %s\n' "$token" | curl -q --noproxy '*' -fsS --max-time 5 -H @- "$rci")
  unset token
}
snapshot=$(printf %s "$hosts" | jq -ce '
  def clean: if type == "string" then . else "" end;
  if (.host|type) != "array" then error("Missing hosts") else
    {updated: now, clients: [.host[] | select(.active == true and (.ip|type) == "string")
      | (.name|clean) as $name
      | {key: .ip, value: (if $name == "" then (.hostname|clean) else $name end)}
      | select(.value != "" and (.value|length) <= 128)] | from_entries}
  end')
if [ "$#" = 0 ]; then
  printf '%s\n' "$snapshot"
  exit
fi
if [ "$1" = --sync ]; then
  cfg=/opt/etc/mihomo/config.yaml
  controller=$(yq -r '."external-controller" // ""' "$cfg")
  case "$controller" in 0.0.0.0:*|127.0.0.1:*|:*) ;; *) exit 2 ;; esac
  port=$(printf %s "$controller" | cut -d: -f2)
  case "$port" in ''|*[!0-9]*) exit 2 ;; esac
  file=$(mktemp) || exit 1
  trap 'rm -f "$file"' EXIT
  printf %s "$snapshot" > "$file"
  yq -r '.secret // ""' "$cfg" | awk 'NR==1 && length($0) > 0 {print "Authorization: Bearer " $0}' |
    curl -q --noproxy '*' -fsS --max-time 8 -o /dev/null -H @- -H 'Content-Type: application/json' \
      -X PUT --data-binary "@$file" "http://127.0.0.1:$port/storage/zashboard-clients"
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
