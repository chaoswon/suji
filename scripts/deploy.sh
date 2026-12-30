#!/bin/sh
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
SERVER_DIR="$ROOT_DIR/server"
KNOWN_HOSTS="$ROOT_DIR/.deploy/flyos_known_hosts"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/id_ed25519}"
SSH_TARGET="chaos@debian-root-hotspot"
SSH_OPTIONS="-i $SSH_KEY -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$KNOWN_HOSTS -o PasswordAuthentication=no -o KbdInteractiveAuthentication=no"

test -f "$KNOWN_HOSTS"
test -f "$SSH_KEY"

find "$SERVER_DIR/dist" -type f -delete 2>/dev/null || true
find "$SERVER_DIR/dist" -depth -type d -empty -delete 2>/dev/null || true
(cd "$SERVER_DIR" && npm test)

release_name="suji-server-release-$(date -u +%Y%m%d_%H%M%S).tar.gz"
release_dir=$(mktemp -d)
release_path="$release_dir/$release_name"
trap 'rm -rf "$release_dir"' EXIT
tar -czf "$release_path" -C "$SERVER_DIR" dist package.json package-lock.json prisma

remote_release="/home/chaos/releases/$release_name"
scp $SSH_OPTIONS "$release_path" "$SSH_TARGET:$remote_release"
ssh $SSH_OPTIONS "$SSH_TARGET" "sudo -n /usr/local/sbin/suji-deploy '$remote_release'"
ssh $SSH_OPTIONS "$SSH_TARGET" "curl --fail --silent --show-error --max-time 10 http://127.0.0.1:3102/api/health"
ssh -o BatchMode=yes -o StrictHostKeyChecking=yes chaos-cloud "curl --fail --silent --show-error --resolve suji.chaoswon.club:443:117.72.183.165 --max-time 15 https://suji.chaoswon.club/api/health"
