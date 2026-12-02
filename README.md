# SCUM Universal MiniMap 1.0.0 — Squad preview

Windows Tauri source based on v0.9.0. No Steam authentication. Only use where the game/server permits tracking and position sharing.

## Cloudflare (team leader, once)
1. Install Node.js 20+, open terminal in `cloudflare`, run `npm install`, `npx wrangler login`.
2. Run `node generate-tokens.mjs`. Keep member-tokens.json private, never commit it. Give each of 10 people only their own token.
3. Run `npx wrangler deploy`, then `npx wrangler secret put MEMBER_TOKENS`. Paste the single-line JSON from member-tokens.json when prompted. Deploy again if needed.
4. Share the resulting HTTPS workers.dev URL with teammates. SQLite Durable Object uses WebSocket hibernation. To revoke a token, replace it in the secret; existing connections may persist until closed/reconnected.
5. Build launcher via existing GitHub Actions workflow. Each player opens Squad tab, enters URL, identical game server label, nickname and individual token, clicks connect. Tokens are not persisted; URL/name/server are. Disconnect stops sharing. No Steam login. Start local tracking in launcher and verify F11 works in game.

## Performance and limitations
- Target local capture 100ms; 15ms F11 hold, up to 65ms fresh clipboard wait. Windows clipboard sequence number prevents reuse of old samples. Clipboard text is overwritten by fast tracking; do not use when copying sensitive data. Actual rate depends on game and OS.
- Local map overlay interpolates positions over 100ms via requestAnimationFrame; frame rate is not guaranteed. Squad markers interpolate positions, heading updates on receipt. Main map uses direct marker updates. Routes sampled at 1s and persisted at 5s; abrupt exit can lose recent points. Legacy interval setting is disabled.
- Squad sends changed positions at up to 10Hz, unchanged heartbeat 1Hz. Stale remote positions disappear after about 3.5–4.5s. No remote location history. Game server label is user-supplied, not verified. No automatic game squad verification. Token holders can spoof their own coordinates. No end-to-end encryption beyond TLS. Cloudflare quotas may be exceeded; check usage. No automatic deployment performed.
- TAB toggle inherited from v0.9; ESC may desync. Squad requires main launcher webview to stay alive. No Windows build or live SCUM test performed in this environment.
"# map_Location_Squad" 

## Internal minimap controls
PgUp/PgDn: zoom (hold to repeat); Home: reset; Insert: toggle; Tab: inventory toggle. Capture key is configurable in Advanced settings and must match SCUM Input.ini. Legacy hotkeys containing the capture key are disabled to prevent conflicts. Squad endpoint and server are fixed; existing member tokens remain valid. Windows build and in-game testing required.
