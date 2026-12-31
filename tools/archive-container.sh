#!/bin/bash
# Archives a data folder of a stopped container, and proves that the archive can be restored.
#
#   archive-container.sh CONTAINER:/FOLDER TARGET_FOLDER
#
# It only reads from the container. Nothing is stopped, changed or deleted there. The archive may
# hold keys, so only you can read it. To restore one:
#
#   zstd -dc ARCHIVE.tar.zst | sudo tar -xp --numeric-owner -C FOLDER
#
# LEAVE_OUT is a folder inside it that is not worth keeping, such as `.cache`.
# KEEP_FREE_MIB is how much space must remain on the target disk, 1024 unless you set it.
set -euo pipefail
umask 077

die() { echo "Not archived: $*" >&2; exit 1; }

[ $# = 2 ] || die "usage: $0 CONTAINER:/FOLDER TARGET_FOLDER"
source=$1 target=$2 keep_free=${KEEP_FREE_MIB:-1024}
name=${source%%:*} folder=${source#*:} leave_out=${LEAVE_OUT:-}
[[ $source == *:/* && $folder != / ]] || die "name the folder as CONTAINER:/FOLDER"
for tool in docker zstd tar sqlite3 sha256sum; do command -v $tool >/dev/null || die "$tool is missing"; done

[[ $leave_out != /* && $leave_out != *..* ]] || die "LEAVE_OUT names a folder inside $folder"
# The whole folder as one tar stream, the same each time.
stream() {
    if [ -z "$leave_out" ]; then docker cp "$source" -; else docker cp "$source" - | tar --delete -f - "${folder##*/}/$leave_out"; fi
}

still() { [ "$(docker inspect -f '{{.State.Running}}' "$name" 2>/dev/null)" = false ]; }
still || die "$name must exist and be stopped, or its databases could be caught half written"

mkdir -p "$target"
archive=$target/$name-$(date +%Y-%m-%d).tar.zst
[ ! -e "$archive" ] || die "$archive is already there"
work=$(mktemp -d "$target/.archiving.XXXXXX")
# Folders without write permission can be restored, but not removed as they are.
trap 'chmod -R u+rwX "${work:?}" && rm -rf "${work:?}"' EXIT

echo "Reading $source${leave_out:+ without $leave_out}"
stream | tee >(wc -c >"$work/size") | sha256sum >"$work/before"
until [ -s "$work/size" ]; do sleep 0.1; done
mib=$(($(cat "$work/size") / 1048576 + 1))
# The archive and its test restore lie beside each other for a moment.
free=$(df -Pm "$target" | awk 'NR==2 {print $4}')
[ $((free - 2 * mib)) -ge "$keep_free" ] ||
    die "$((2 * mib)) MiB are needed for a moment, and only $free MiB are free with $keep_free to stay free"

echo "Packing $mib MiB"
stream | zstd -q -10 -T1 -o "$work/archive"
[ "$(zstd -dc "$work/archive" | sha256sum)" = "$(cat "$work/before")" ] || die "the folder changed while it was read"
still || die "$name was started meanwhile"

echo "Restoring it to test it"
mkdir "$work/restored"
zstd -dc "$work/archive" | tar -xp --no-same-owner -C "$work/restored"
# Everything but the owner, which only root can restore.
zstd -dc "$work/archive" | tar -d -C "$work/restored" 2>&1 | grep -vE ': (Uid|Gid) differs$' >"$work/differs" || true
[ ! -s "$work/differs" ] || { head "$work/differs" >&2; die "the restored files differ"; }
databases=0
# Opening a database tidies away the files beside it, so list everything first.
find "$work/restored" -type f -print0 >"$work/list"
while IFS= read -r -d '' file; do
    [ -e "$file" ] || continue
    [ "$(head -c 15 "$file" | tr -d '\0')" = "SQLite format 3" ] || continue
    [ "$(sqlite3 "$file" 'pragma integrity_check' 2>&1)" = ok ] || die "a database is damaged: ${file#"$work/restored/"}"
    databases=$((databases + 1))
done <"$work/list"
files=$(zstd -dc "$work/archive" | tar -t | grep -vc '/$' || true)

sync "$work/archive"
mv "$work/archive" "$archive"
(cd "$target" && sha256sum "${archive##*/}" >"${archive##*/}.sha256")
sync "$target"
echo "Archived and tested: $files files, $databases databases, $(($(stat -c %s "$archive") / 1048576 + 1)) MiB in $archive"
