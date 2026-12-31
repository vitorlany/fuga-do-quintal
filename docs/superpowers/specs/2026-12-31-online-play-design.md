# Jogar pela internet: design

Approved by the user on 2026-12-31. Game: `prototypes/fuga-do-quintal/`.

## Why
The game is live on Vercel, and the user wants to send a link to a friend and race together from anywhere.
The link used to need `server.js`, which only runs at home through `jogar.bat`.

## Goals
- The live site offers "Convidar pelo link", on computers and phones.
- The friend opens the link, both choose a dog, and the race starts.
- When no connection is possible the game says so, about 15 seconds after trying.
- `jogar.bat` keeps working as before.

## Non-goals
More than two players, public matchmaking, accounts, a relay server.

## Approaches
| Approach | Trade-off |
|---|---|
| **PeerJS public server (chosen by the user)** | No account. Direct connections only, so some networks fail. |
| Cloudflare room server | Could relay when a direct connection fails. Needs an account. |
| Vercel functions and a database | One provider. Connections are cut every 5 minutes. |

## How
- `online.js` offers the same small interface as a WebSocket, so `net.js` keeps its race sync, reconnects and
  lag handling. The seat rules of `server.js` run in the host's browser.
- The PeerJS server only introduces the two browsers. The reliable PeerJS channel takes the place of the
  WebSocket, and the existing unordered channel carries the race.
- PeerJS is in `vendor/` and is loaded only when someone opens a room or an invitation.
- Online codes have 8 characters, because the public server is shared and short codes can be guessed.
- Finding addresses uses public STUN servers (Google and Cloudflare).

## Limits
- PeerJS's free relay no longer exists in DNS (checked 2026-12-31): blocked networks cannot play.
- Each player's browser can see the other's IP address.
- The host must keep the page open. If the PeerJS server is down, no new room opens.

## Checks
Two separate browsers: join, full race, reload on both sides, full room, wrong code. Then `jogar.bat` again.
