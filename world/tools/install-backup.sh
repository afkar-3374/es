#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
config="$HOME/.config/sparkzz-zity"
units="$HOME/.config/systemd/user"
runner="$config/backup-runner"
node="$(command -v node)"
test -r "$config/render.env"
mkdir -p "$units" "$runner"
# Install a private copy so switching Git branches cannot change a scheduled job.
cp --parents tools/{scheduled-backup,town-recovery}.mjs server/{store,town,moderation,work,titles,vault,resident-auth}.mjs src/town/{catalog,island,titles,stops,zityPlots}.json src/town/economy.mjs "$runner"
cat > "$units/sparkzz-zity-backup.service" <<UNIT
[Unit]
Description=Back up and verify Sparkzz Zity

[Service]
Type=oneshot
UMask=0077
ExecStart="$node" --env-file="%h/.config/sparkzz-zity/render.env" "%h/.config/sparkzz-zity/backup-runner/tools/scheduled-backup.mjs"
TimeoutStartSec=15min
NoNewPrivileges=yes
UNIT
cat > "$units/sparkzz-zity-backup.timer" <<'UNIT'
[Unit]
Description=Daily encrypted Sparkzz Zity backup

[Timer]
OnCalendar=*-*-* 03:15:00 Asia/Kolkata
Persistent=true

[Install]
WantedBy=timers.target
UNIT
systemctl --user daemon-reload
systemctl --user start sparkzz-zity-backup.service
systemctl --user enable --now sparkzz-zity-backup.timer
systemctl --user list-timers sparkzz-zity-backup.timer
