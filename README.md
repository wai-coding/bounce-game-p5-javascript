# Bounce

Javascript recreation of my original Java/Processing game.
The project is a compact, static site that runs in any modern browser and includes the original visual and audio assets adapted for the web.

## Features
- 2D arcade gameplay recreated for the browser
- Score and lives system with progressive speed scaling
- Missile hazard unlocked after 100 points
- Music and sound effect toggles
- Original visual and audio assets adapted for the web

## Gameplay
Keep the ball in play using the paddle. Score points by colliding with blocks, avoid losing lives, and manage increasing speed and the missile hazard as points accumulate.

## Controls
- Space — start / continue
- Left Arrow — move left (hold to continue moving)
- Right Arrow — move right (hold to continue moving)
- R — restart
- M — toggle music
- S — toggle sound effects
- Click/tap the HUD icons — toggle music and SFX

## Tech Stack
- HTML
- CSS
- JavaScript
- p5.js
- p5.sound

## Project Structure
- `index.html` — main page
- `style.css` — styles and layout
- `sketch.js` — game code (p5.js)
- `assets/images` — visual assets used by the game
- `assets/audio` — audio assets used by the game

## Run Locally
1. Open the project folder in VS Code or your editor of choice.
2. Serve it with a static server (Live Server extension or a small CLI server):

```bash
# Python 3
python -m http.server 8000

# or, if you have Node.js installed
npx serve -s .
```

3. Open the served URL (for example `http://localhost:8000`) and press Space to start the game.

Note: Browsers require a user interaction before audio can play; audio starts after you press Space.

## Deployment
This project is ready for static hosting (Netlify, GitHub Pages, etc.) — no build step required.

