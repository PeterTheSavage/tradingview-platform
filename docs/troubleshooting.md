# Troubleshooting

## Next.js dev errors: "Cannot find module 'react/jsx-runtime'" or "Unable to watch ... OS file watch limit reached"

Symptoms:
- Browser console shows errors like:
  - `Cannot find module 'react/jsx-runtime'`
- Server logs show:
  - `Module not found: Can't resolve 'react/jsx-runtime'`
  - `Unable to watch /path/to/node_modules/react` and `OS file watch limit reached`

Cause:
- Turbopack (Next.js dev server) uses inotify to watch many files. On Linux, default limits for file watchers can be too low, causing module resolution to fail in dev when the watcher cannot attach to critical folders like `react` or `react-dom`.

Fix:
1. Increase inotify limits (temporary for current session):
   ```bash
   sudo sysctl -w fs.inotify.max_user_watches=1048576
   sudo sysctl -w fs.inotify.max_user_instances=2048
   sudo sysctl -w fs.inotify.max_queued_events=32768
   ```
2. Persist the settings (optional):
   ```bash
   echo 'fs.inotify.max_user_watches=1048576' | sudo tee -a /etc/sysctl.conf
   echo 'fs.inotify.max_user_instances=2048' | sudo tee -a /etc/sysctl.conf
   echo 'fs.inotify.max_queued_events=32768' | sudo tee -a /etc/sysctl.conf
   sudo sysctl -p
   ```
3. Restart the Next.js dev servers (ports 3100 and 3200 in this repo).

Note:
- Our `scripts/setup.sh` will attempt to auto-tune these settings if possible.

## Port already in use (EADDRINUSE)

If `next dev` fails with `EADDRINUSE` on ports 3100 or 3200:
- Find and stop the running process:
  ```bash
  netstat -tulpn | grep -E ':3100|:3200'
  kill -9 <PID>
  ```
- Then re-run the dev server.

## Common cache issues

If you see strange build errors, try clearing caches:
```bash
rm -rf apps/*/.next
rm -rf node_modules
npm install
```

