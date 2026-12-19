# Suwaiq BR 2.14.0

## Gunplay

Everyone has 200 health. VIPER and PULSE bullets deal 24, EMBER 40 and TALON 80. Bots fire VIPER rounds. Bullets take time to arrive: VIPER 880 m/s, EMBER 800, TALON 760 and PULSE 400, so lead moving targets at range. Gravity pulls bullets down and sights are zeroed at 100 m, so aim higher beyond that. At 250 m the drop is about 0.24 m for VIPER, 0.29 m for EMBER, 0.32 m for TALON and 1.15 m for PULSE. Bot rounds fly straight and land at once because bots fire from 55 m or less. Headshots deal about double or more. Numbers beside the crosshair show each hit (red for headshots) and the top bar shows your match total, including damage absorbed by armor online. Shots spread inside a cone that grows while moving, jumping or firing continuously and shrinks when crouched, prone or aiming. The crosshair shows its current size. Part of each kick stays, so pull down during long bursts. Keep maxHealth and the headshot table in realism.js and the weapon power and speed in store.js aligned with match.php.

Surface relief and weapon reflections run on Balanced and High graphics on desktop, and only on High on touch devices. Soldiers reflect the sky on High.

## Teams and revives

Select the mode beside the map. Squads is the default, with four players per squad on Red Canyon or Erangle. Solo keeps the free-for-all rules. Choose 2v2, 3v3 or 4v4 for two teams without reinforcement waves. Offline fills all other slots with bots. Online requires two people to launch. Friends join team 1 until full, then team 2. Use Switch Team before launch to move to an open slot. Bots fill the remaining places.

Teammates have mint markers. Friendly fire is off. If a teammate is still standing, losing all health knocks you down for up to 24 seconds. While knocked, use the stick or movement keys to crawl toward cover or a teammate. Stay within 3 m of a downed ally with a clear path and tap Revive or press F. After 3 seconds they return with 40 health. Tap again to cancel. Bots can rescue allies automatically. A squad with nobody standing is eliminated. Knockdowns count as kills only after elimination. A player's match ends on elimination, even if a surviving teammate continues.

## Career

Open Career in the lobby for statistics, missions and the last 50 completed matches. Records and totals are stored with the local wallet. Solo and online results count. Leaving early earns nothing. Reach 5, 10 and 20 eliminations in a single match for 50, 100 and 200 mission points plus 15, 30 and 60 bonus coins respectively. Rewards stack and reset each match. Choose Erangle for the 20 target.

## Rejoining a match

Reopen the game at the same address in the same browser profile and choose Rejoin. Later keeps the option in the lobby. Leave Match forfeits the round. Online matches continue while you are away. Brief interruptions retry automatically. If you are still alive and the round is active, you can rejoin within 120 seconds of your last connection. Solo play pauses and checkpoints locally every second and when hiding the page. Use the Home button or Save & Exit in the pause menu to keep a solo match for later. Online, the Home button opens the choices to rejoin later or leave. On phones, starting a match enters full screen where the browser supports it. iPhone browsers do not, so add the game to the Home Screen there. Clearing browser data removes saved rounds.


Erangle has 100 total entrants, including you and any friends. Solo starts with 49 bots. An online room supports 2–8 people and fills the first 50 places with bots. Additional groups of 20, 15, 10 and 5 enter at 0:45, 2:00, 3:15 and 4:30. The wave counter shows cumulative entrants. Alive counts only current survivors. Eliminated players stay out. Red Canyon retains its previous match sizes.

Your footsteps play as you move on the ground. Sprinting is faster and louder, crouching is quieter, and going prone or jumping stops the steps. Adjust Effects volume in Settings or use the lobby mute button.

Select the map name under the lobby title or above Create Room. Red Canyon is 200 m across. Erangle is an original 1 km island with nine villages, 36 cottages, nine two-story houses, nine three-story houses and 243 starting pickups. The host’s selection determines the map for all players, including invited friends. Solo play remembers the local selection. On Erangle, tap the minimap or press M to toggle the island chart. The safe zone starts closing after 45 seconds. In taller buildings, the staircase runs up the west wall. Walk back along the main hallway to reach the next flight. Shots can register across the island when the path is clear.

Run `node export-erangle.mjs` after changing erangle-layout.js to regenerate the server snapshot erangle.json.


Each loadout item has its own camera kick and recovery. Character hits flash orange, armor flashes blue, hard surfaces spark, and dirt throws up dust. Scenery marks fade after five seconds. Online effects follow the latest accepted shot per player in each server update.

Choose **العربية** or **English** in the lobby or under Settings → Language. The first visit follows your browser language (Arabic or English). Switching reloads the lobby and saves your preference on this device. The PWA caches the Cairo variable font for offline play. Its SIL Open Font License is in cairo-license.txt. Player names still use Latin letters, digits and underscores.

Open http://127.0.0.1:8088/ on the host PC. Choose Offline or Play Solo for bots, or Online for a private match with friends. This is a local prototype with browser profiles and no public matchmaking.

## Install and play offline

Open the game in a regular browser window and choose Install Game. If there is no prompt, use the browser's Install app or Add to Home Screen command. The app needs HTTPS or a local loopback address for offline caching. An HTTP LAN address on a phone is suitable for browser play only. Let the first download complete before disconnecting. Solo runs from the cached files. Select Check for Update in the lobby to download a newer version, then Update Now to restart into it. Multiplayer and friends require the PHP server.

Drag the character to rotate it, or focus the preview and use the left and right arrows. The character matches the online player model. The kill feed shows recent eliminations and their causes.

Settings offers 60, 90, 120 and Unlimited FPS. The default is 60. Unlimited removes the game's cap. Browser refresh timing, display and hardware still limit actual FPS. The bottom-left readout shows measured rendered frames and a smoothed round trip in milliseconds to the multiplayer API. Solo has no network latency measurement.

When updating cached game files, update the asset list and cache version in sw.js. Close all game tabs and the installed app after downloading an update so the new worker can activate.

## Loadout, shop and inventory

Select either loadout card in the lobby to choose one primary (Viper AR or Pulse SMG) and one secondary (Talon SR or Ember DMR). All four are free. Sights are remembered per weapon. The backpack shows the two equipped weapons. Each round starts with two Nova grenades and two smoke charges. Hold G or the orbit button to preview Nova?s arc and landing marker. Move the mouse or drag on the button to adjust, then release to throw. Nova counts down for eight seconds after release. Press H or tap the cloud for smoke. Nova creates a short area effect that can also damage your character. Smoke obscures the scene for about eight seconds and blocks bot targeting.

Shop lets you preview character colors and gun finishes. Buy & Equip spends the displayed number of coins. Inventory lists the skins you own, and re-equipping them is free. Gun finishes apply across the four weapons. Skins are cosmetic and appear to other players in online rooms.

Each browser profile starts with 150 coins. A completed match awards 10 + 5 ? eliminations + 30 for a win. Leaving early gives no reward. Choose Earn for up to three arithmetic rewards per UTC day at 10 coins each. Coins have no real-world value. Your balance, purchases, loadout and challenge progress use local browser storage, including offline. Clearing site data resets them. They do not sync between devices.

## Player profile

Select the badge at the top left of the lobby or open Friends and select Profile. Your player ID stays the same when you change your name. Copy it to share with friends. Select a country to show its flag or select Not selected to clear it. Choose a JPG, PNG or WebP photo up to 10 MB. The game prepares a square 256-pixel preview and saves only the resized photo when you select Save Changes.

Your name, country and photo are stored on the game server. Your name, player ID, country and photo are shown to friends, people with a pending friend request and players in your room. Friends can find you by name or player ID. Your last saved profile is cached for offline viewing. Edits require a server connection. The level display uses the existing local XP, with five XP per level.

The profile schema is included in setup.php. On an older dedicated game database, run php migrate-profile.php once before using this version. The migration adds columns without resetting player IDs or friend links. The server needs PHP GD for photo uploads.

## Play with friends

1. On the same PC, use separate browser profiles or a regular window and an incognito window. Separate tabs in one profile share an identity.
2. To use phones on your own trusted network, start the LAN listener described below and open the LAN address on each device. The host can use the loopback link.
3. Select your player badge and rename your Scout profile. Names allow 3–16 letters, digits and underscores. The identity cookie belongs to that browser and hostname. Clearing it loses access to the profile. Levels and settings stay in browser storage.
4. Open Friends, enter an exact name or player ID and select Add. The other player opens Friends and accepts. Select Invite next to an online friend to open a waiting room automatically. Invite Friends in the room lets you add more players. Keep the room open. Invitations expire after 60 seconds or when the sender leaves, the room fills or play starts. Recipients can join or decline in the lobby or Friends. Closing the room dialog leaves the room. Friends can also join directly from the list.
5. Select Create Room and share the six-character code. Others can enter it under Online without first becoming friends. Keep the lobby open while waiting. The host selects Start Match. A five-second countdown precedes play. Click the scene on desktop to capture the mouse.
6. The online match keeps running in the menu. Choose Rejoin Later for a short break. Choosing Leave Match forfeits the round. A disconnected player can return within two minutes if still alive. Each new round uses a new room.

## Player card and voice chat

Tap a name in the room, the friends list, the match player list or the match menu to open that player's card. Level and career stats are not shown because they are stored only on each player's own device.

In an online room, turn on the speaker to listen and the microphone to talk. The microphone is always off until you turn it on. Everyone in the waiting room hears each other. In a team match, only teammates do. Open a player's card to mute them. In a match, T toggles the microphone and Y the speaker. Voice needs HTTPS or localhost.

Sound goes directly between players' devices, so players in a voice chat can technically see each other's IP address. A public Google STUN server helps the devices find each other and also sees their addresses. Some mobile and company networks block direct connections and need a paid or self-hosted TURN relay. To add one, create dustfall-db/voice.php outside the web folder:

    <?php return [['urls'=>'stun:stun.example.com'],['urls'=>'turn:turn.example.com:3478','username'=>'NAME','credential'=>'SECRET']];

## Local server

The installed game uses XAMPP MariaDB 10.4 on loopback port 3317. Its separate data directory is D:\xampp\dustfall-db. The database and app account are already configured. The stock XAMPP instance on 3306 is not required. Keep the game database directory outside the web root.

After a restart, run the following in PowerShell if the dedicated database is stopped. Leave its terminal open.

    D:\xampp\mysql\bin\mysqld.exe --defaults-file=D:\xampp\dustfall-db\my.ini --bind-address=127.0.0.1 --skip-name-resolve --console

In a second terminal, run the following if the localhost game server is stopped.

    Set-Location D:\xampp\htdocs\pubg
    php -S 127.0.0.1:8088 router.php

For other devices on your own trusted LAN, start a separate game listener in the project directory. The host Ethernet address during development was 192.168.100.15. Substitute the current private IPv4 address if it changes.

    Set-Location D:\xampp\htdocs\pubg
    php -S 192.168.100.15:8088 router.php

Open http://192.168.100.15:8088/ on devices on that subnet. The router is limited to the same IPv4 /24 and game assets. Network isolation or firewall rules may prevent device access. No firewall or port-forwarding rules were changed. Keep this HTTP development server private. Stop a foreground listener with Ctrl+C.

On a fresh installation only, create the separate data directory first with D:\xampp\mysql\bin\mysql_install_db.exe --datadir=D:\xampp\dustfall-db --port=3317 then start the dedicated database and run php setup.php once from the game directory. Setup assumes this directory structure, a fresh local instance and PHP 8.2 with pdo_mysql.

## Shared hosting (cPanel)

Use PHP 8.2 with pdo_mysql and GD. Create a MySQL database and a user with all privileges on it, then run this once from the game folder and type the password when asked:

    php setup.php hosting DATABASE USER

It creates the tables and saves the connection in dustfall-db/game.php, two folders above the game. With the game in ~/public_html/example.com that is ~/dustfall-db/game.php, outside the web folder. Updates can replace every game file, including api.php, because no settings are stored in them. The lobby's update check works even if the hosting caches old files.

## Controls

- Desktop — WASD to move, Shift to sprint, mouse to look, left click to fire, right click to zoom, 1 and 2 to switch, R to reload, B or Tab for the backpack, Q to cycle sights, Space to jump, C to crouch, Z to go prone, P or Escape for the menu, L for the online player list.
- Touch — left stick to move, drag the scene or right fire button to look, either crosshair to fire, target to zoom, circular arrow to reload, weapon panels to switch. Tap the backpack beside Pause to manage equipment, or tap the sight name to cycle it. Double arrows toggle sprint. Up, down and lying figures control jumping, crouching and prone.
- Online player list - shows each friend's ping, or whether they lost connection, left or are out. It opens for the first seconds of a match. Tap the ping display or press L to open or close it.
- Settings — adjust sensitivity, volume, quality, auto reload, auto sprint, button size and opacity. Edit Touch Layout lets you drag controls. Save portrait and landscape separately. Reset restores the current orientation.
- Walk over gold cases for one magazine of each equipped weapon, blue for 50 armor and green for a medkit. Carry up to five medkits and select Use in the backpack to restore up to 45 HP. Armor absorbs enemy damage. Zone damage bypasses armor. Health regenerates after six seconds without damage. Solo bots also drop ammo. The white circle shows the safe zone.

## Backpack and optics

The selected weapon and sight have gold borders. Select either weapon, then choose Red Dot, Holo, 2?, 3?, 6? or 8?. All six are available from spawn. The two unmagnified sights use different reticles. Sight choices persist on this device separately for each weapon. The ammo display shows loaded rounds followed by reserves. Reload is available from the backpack when rounds are missing and reserves are available. Switching weapons cancels a reload.

The backpack pauses solo matches. Online matches continue, including incoming damage and zone movement.

## Implementation and limits

PHP and MariaDB store profiles, friend relationships and live room snapshots. The server resolves hits, shared map loot, HP, armor, zone damage and results. Movement and ammunition are client managed. The server uses short HTTP polling, intended for trusted small groups. No account recovery, competitive anti-cheat or Internet hosting is included. arena.json mirrors static collision and pickup data from game.js. Keep both aligned when changing the map.

Original sound synthesis is in audio.js. The lobby illustration was generated with AI. Three.js r160, its geometry utilities, flag-icons, Lucide icons, Anton and Barlow Condensed are bundled with their licenses.
