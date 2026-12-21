# Vale of Banners

A browser strategy game in the style of a classic AOS map: two teams of five heroes, each hero buys soldiers at barracks that march down three lanes. Destroy the enemy castle to win.

Play: https://freundschaft.github.io/vale-of-banners/

## Online play (up to 10 players)

1. One player enters a name and presses **Host a game**, then sends the 5-letter code or the invite link to friends.
2. Friends open the link (or enter the code) and press **Join**. Everyone picks a seat and a hero; empty seats are played by the AI.
3. The host presses **Start the battle**.

In the game: Enter chats with your team, Shift+Enter with everyone. P pauses for everyone (3 pauses per player). If a player drops out, the AI plays their hero until they come back with **Rejoin**. If the host leaves, the others can finish the battle against the AI.

Players connect directly to the host with WebRTC (PeerJS). The PeerJS cloud server only introduces the players; it sees a random game code and no names. As in any peer-to-peer game, the players' computers can see each other's IP address. Every player runs the whole game and only commands are sent (lockstep), so the host's computer and connection matter most.

## Code

No build step: open `index.html` through any static web server.

- `game.js`: game rules (deterministic, fixed 30 ticks a second) and the interface
- `render3d.js`: three.js drawing, `icons.js`: icons
- `net.js`: lockstep networking (host collects commands into turns, checks every copy stays identical, repairs a drifted copy, rejoin by snapshot)
- `lobby.js`: the online lobby
