#!/usr/bin/env bash

set -euo pipefail

pushd "$(dirname "${BASH_SOURCE[0]}")" > /dev/null

if nc -z localhost 8000 2>/dev/null; then
	echo 'Cannot run validation: port 8000 is already in use.' >&2
	exit 1
fi

# Track the server itself, not a version manager's node shim.
node_bin=$(node -p 'process.execPath')
"$node_bin" test_server.ts &
server_pid=$!

cleanup() {
	kill "$server_pid" 2>/dev/null || true
	wait "$server_pid" 2>/dev/null || true
}
trap cleanup EXIT

until nc -z localhost 8000 2>/dev/null; do
	if ! kill -0 "$server_pid" 2>/dev/null || (( SECONDS >= 10 )); then
		echo 'Validation server failed to start.' >&2
		exit 1
	fi
	sleep 0.1
done

./w3c.sh
