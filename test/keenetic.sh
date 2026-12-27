#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
curl() {
  printf '%s\n' '{"host":[
    {"active":true,"ip":"192.168.1.2","name":"Ноутбук","hostname":"pc","mac":"private"},
    {"active":true,"ip":"192.168.1.3","name":"","hostname":"tv"},
    {"active":false,"ip":"192.168.1.4","name":"old"},
    {"active":true,"ip":"192.168.1.5"}
  ]}'
}
( . ./scripts/keenetic-clients.sh ) | jq -e ' .clients == {"192.168.1.2":"Ноутбук","192.168.1.3":"tv"} and (.updated > now-5)'
