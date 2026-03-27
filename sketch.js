// Bounce - p5.js recreation
const CANVAS_W = 600, CANVAS_H = 400;
const TOP_BOUNDARY = 40;

let imgs = {}, snd = {};

// game state
let score = 0; let lives = 3;
let paused = true; let gameOver = false;
// audio and start guards
let audioUnlocked = false; // set after a real user interaction
let hasStartedGame = false; // false until the first playable round begins

const paddle = {w:70,h:20,x: (CANVAS_W-70)/2, y:380};
const PADDLE_HOLD_SPEED = 6;
const ball = {w:20,h:20,x:20,y:60,vx:2,vy:2};

const blocks = {
  top: {x:270,y:40,w:60,h:15,pts:50, img:null},
  left: {x:0,y:200,w:10,h:80,pts:25, img:null},
  right:{x:590,y:200,w:10,h:80,pts:25, img:null},
  tl: {x:0,y:40,w:10,h:10,pts:100, img:null},
  tr: {x:590,y:40,w:10,h:10,pts:100, img:null}
};

let missile = {w:60,h:80,x:0,y:-200,active:false,visible:false, activatedThisRound:false};

let musicMuted=false, sfxMuted=false;
let speedMultiplier = 1;
// held-key state for continuous paddle movement
let leftHeld = false, rightHeld = false;

// HUD icon source rectangles (sprite strip crop areas)
const MUSIC_SRC = {sx:217, sy:5, sw:58, sh:30};
const SFX_SRC   = {sx:296, sy:5, sw:67, sh:30};

// HUD destination rectangles on canvas
const MUSIC_HUD = {x:217, y:5, w:58, h:30};
const SFX_HUD   = {x:296, y:5, w:67, h:30};

function preload(){
  imgs.bg = loadImage('assets/images/background.png');
  imgs.paddle = loadImage('assets/images/bar.jpg');
  imgs.ball = loadImage('assets/images/bola.png');
  imgs.block = loadImage('assets/images/block.png');
  imgs.block2 = loadImage('assets/images/block2.png');
  imgs.block3 = loadImage('assets/images/block3.png');
  imgs.missile = loadImage('assets/images/missile.png');
  imgs.mutedm = loadImage('assets/images/mutedm.png');
  imgs.muteds = loadImage('assets/images/muteds.png');
  imgs.unmutedm = loadImage('assets/images/unmutedm.png');
  imgs.unmuteds = loadImage('assets/images/unmuteds.png');

  snd.song = loadSound('assets/audio/song.mp3');
  snd.point = loadSound('assets/audio/pointsound.mp3');
  snd.loselife = loadSound('assets/audio/loselife.mp3');
  snd.gameover = loadSound('assets/audio/gameover.mp3');
}

function setup(){
  const canvas = createCanvas(CANVAS_W, CANVAS_H);
  canvas.parent('game-holder');
  // p5 will use the in-place #p5_loading element inside #game-holder during preload.
  // No broad DOM cleanup required — keep setup minimal and let p5 manage loading element.
  imageMode(CORNER);
  rectMode(CORNER);
  textFont('Arial');
  resetRoundState();
}

function draw(){
  updateSpeed();
  drawBackground();
  drawHUD();

  if(!paused && !gameOver){
    updateBall();
    updateMissile();
  }

  drawBlocks();
  // update paddle position based on held keys before rendering
  updatePaddleMovement();
  drawPaddle();
  drawBall();
  drawMissile();

  if(paused){
    if(gameOver) drawGameOver();
    else drawPaused();
  }
}

// Move the paddle continuously when arrow keys are held.
function updatePaddleMovement(){
  if(gameOver) return;
  // if both held or neither held, keep stable behavior (no movement)
  if(leftHeld && !rightHeld){
    paddle.x -= PADDLE_HOLD_SPEED;
  } else if(rightHeld && !leftHeld){
    paddle.x += PADDLE_HOLD_SPEED;
  }
  // clamp to canvas
  paddle.x = constrain(paddle.x, 0, CANVAS_W - paddle.w);
}

function updateSpeed(){
  const s = score;
  if(s<100) speedMultiplier=1;
  else if(s<200) speedMultiplier=1.1;
  else if(s<300) speedMultiplier=1.2;
  else if(s<400) speedMultiplier=1.3;
  else if(s<500) speedMultiplier=1.4;
  else if(s<600) speedMultiplier=1.5;
  else if(s<700) speedMultiplier=1.6;
  else if(s<800) speedMultiplier=1.7;
  else if(s<900) speedMultiplier=1.8;
  else if(s<1000) speedMultiplier=1.9;
  else if(s<2000) speedMultiplier=2;
  else if(s<3000) speedMultiplier=3;
  else speedMultiplier=4;
}

function drawBackground(){
  if(imgs.bg) image(imgs.bg,0,0, CANVAS_W, CANVAS_H);
  else background(10,20,30);
}

function drawHUD(){
  noStroke(); fill(0,0,0,160); rect(0,0,CANVAS_W,TOP_BOUNDARY);
  fill(220); textSize(16); textAlign(LEFT, CENTER);
  text('Score: '+score, 12, TOP_BOUNDARY/2);
  textAlign(RIGHT, CENTER); text('Lives: '+lives, CANVAS_W-12, TOP_BOUNDARY/2);

  // draw HUD icon areas using sprite-strip crops; fall back to text if images missing
  // set CORNER mode for explicit dest rects
  imageMode(CORNER);

  // music icon
  const musicImg = getMusicHudImage();
  if(!drawHudButtonIcon(musicImg, MUSIC_SRC, MUSIC_HUD)){
    drawHudButtonFallback(musicMuted ? 'Music OFF' : 'Music ON', MUSIC_HUD);
  }

  // sfx icon
  const sfxImg = getSfxHudImage();
  if(!drawHudButtonIcon(sfxImg, SFX_SRC, SFX_HUD)){
    drawHudButtonFallback(sfxMuted ? 'SFX OFF' : 'SFX ON', SFX_HUD);
  }

  // hover cursor feedback
  if(isPointInRect(mouseX, mouseY, MUSIC_HUD) || isPointInRect(mouseX, mouseY, SFX_HUD)){
    cursor(HAND);
  } else {
    cursor(ARROW);
  }
}

function handleMusicHudToggle(x, y){
  if(isPointInRect(x, y, MUSIC_HUD)){
    const next = !musicMuted;
    setMusicMuted(next);
    // If unmuting, try to unlock/start audio only when appropriate.
    // Do NOT auto-start music while in game over state.
    if(!next && !audioUnlocked && !gameOver){
      unlockAudioIfNeeded().then(()=>{ if(!musicMuted && !gameOver) tryStartMusic(); }).catch(()=>{/* fail quietly */});
    }
    return true;
  }
  return false;
}

function drawPaddle(){
  if(imgs.paddle) image(imgs.paddle, paddle.x, paddle.y, paddle.w, paddle.h);
  else { fill(150); rect(paddle.x, paddle.y, paddle.w, paddle.h); }
}

function drawBall(){
  if(imgs.ball) image(imgs.ball, ball.x - ball.w/2, ball.y - ball.h/2, ball.w, ball.h);
  else { fill(255,50,50); ellipse(ball.x, ball.y, ball.w, ball.h); }
}

function drawBlocks(){
  // top (use block.png)
  if(imgs.block) image(imgs.block, blocks.top.x, blocks.top.y, blocks.top.w, blocks.top.h);
  else rect(blocks.top.x, blocks.top.y, blocks.top.w, blocks.top.h);
  // sides (use block2.png)
  if(imgs.block2) image(imgs.block2, blocks.left.x, blocks.left.y, blocks.left.w, blocks.left.h);
  else rect(blocks.left.x, blocks.left.y, blocks.left.w, blocks.left.h);
  if(imgs.block2) image(imgs.block2, blocks.right.x, blocks.right.y, blocks.right.w, blocks.right.h);
  else rect(blocks.right.x, blocks.right.y, blocks.right.w, blocks.right.h);
  // corners (use block3.png) with fallback rectangle if image missing
  if(imgs.block3) {
    image(imgs.block3, blocks.tl.x, blocks.tl.y, blocks.tl.w, blocks.tl.h);
  } else {
    fill(180,100,40); rect(blocks.tl.x, blocks.tl.y, blocks.tl.w, blocks.tl.h);
  }
  if(imgs.block3) {
    image(imgs.block3, blocks.tr.x, blocks.tr.y, blocks.tr.w, blocks.tr.h);
  } else {
    fill(180,100,40); rect(blocks.tr.x, blocks.tr.y, blocks.tr.w, blocks.tr.h);
  }
}

function drawMissile(){
  if(!missile.visible) return;
  if(imgs.missile) image(imgs.missile, missile.x, missile.y, missile.w, missile.h);
  else { fill(200,50,50); rect(missile.x, missile.y, missile.w, missile.h); }
}

function drawPaused(){
  push();
  noStroke(); fill(0,0,0,180); rect(20, 60, CANVAS_W-40, CANVAS_H-120, 8);
  fill(240); textAlign(CENTER, CENTER);
  textSize(28);
  if(!hasStartedGame) text('PRESS SPACE TO START', CANVAS_W/2, CANVAS_H/2 - 8);
  else text('PRESS SPACE TO CONTINUE', CANVAS_W/2, CANVAS_H/2 - 8);
  textSize(14); fill(200); text('Arrow keys move the paddle', CANVAS_W/2, CANVAS_H/2 + 22);
  pop();
}

function drawGameOver(){
  push();
  noStroke(); fill(0,0,0,200); rect(20, 60, CANVAS_W-40, CANVAS_H-120, 8);
  fill(255,180,60); textAlign(CENTER, CENTER);
  textSize(34); text('GAME OVER', CANVAS_W/2, CANVAS_H/2 - 6);
  textSize(16); fill(220); text('PRESS R TO RESTART', CANVAS_W/2, CANVAS_H/2 + 26);
  pop();
}

function updateBall(){
  ball.x += ball.vx * speedMultiplier;
  ball.y += ball.vy * speedMultiplier;

  // walls left/right
  if(ball.x - ball.w/2 <= 0){ ball.x = ball.w/2; ball.vx = abs(ball.vx); }
  if(ball.x + ball.w/2 >= CANVAS_W){ ball.x = CANVAS_W - ball.w/2; ball.vx = -abs(ball.vx); }

  // top boundary bounce at y=TOP_BOUNDARY
  if(ball.y - ball.h/2 <= TOP_BOUNDARY){ ball.y = TOP_BOUNDARY + ball.h/2; ball.vy = abs(ball.vy); }

  // single-collision-per-frame guard
  let collisionHandled = false;

  // priority 1: corner blocks
  if(!collisionHandled && rectCircleOverlap(blocks.tl, ball)){
    // invert both axes and push out
    ball.vx = -ball.vx; ball.vy = -ball.vy;
    ball.x += Math.sign(ball.vx || 1) * ball.w; ball.y += Math.sign(ball.vy || 1) * ball.h;
    score += blocks.tl.pts; playPoint(); collisionHandled = true;
  }
  if(!collisionHandled && rectCircleOverlap(blocks.tr, ball)){
    ball.vx = -ball.vx; ball.vy = -ball.vy;
    ball.x += Math.sign(ball.vx || 1) * ball.w; ball.y += Math.sign(ball.vy || 1) * ball.h;
    score += blocks.tr.pts; playPoint(); collisionHandled = true;
  }

  // priority 2: top block
  if(!collisionHandled && rectCircleOverlap(blocks.top, ball)){
    const midX = blocks.top.x + blocks.top.w/2;
    const dx = Math.abs(ball.x - midX);
    const dy = Math.abs(ball.y - (blocks.top.y + blocks.top.h/2));
    if(dx > dy){ // side-ish
      ball.vx = -ball.vx;
      ball.x += Math.sign(ball.vx || 1) * ball.w;
    } else { // more vertical
      ball.vy = -ball.vy;
      ball.y += Math.sign(ball.vy || 1) * ball.h;
    }
    // slight horizontal influence based on hit position
    const influence = (ball.x - midX) / (blocks.top.w/2);
    ball.vx += influence * 0.7;
    // clamp horizontal speed
    ball.vx = constrain(ball.vx, -6, 6);
    score += blocks.top.pts; playPoint(); collisionHandled = true;
  }

  // priority 3: side blocks
  if(!collisionHandled && rectCircleOverlap(blocks.left, ball)){
    ball.vx = abs(ball.vx) || 2; ball.x = blocks.left.x + blocks.left.w + ball.w/2 + 0.1;
    // if near top/bottom, allow slight vy change
    if(abs(ball.y - (blocks.left.y + blocks.left.h/2)) > blocks.left.h/2 - 4) ball.vy = -ball.vy;
    ball.vx = constrain(ball.vx, -6, 6);
    score += blocks.left.pts; playPoint(); collisionHandled = true;
  }
  if(!collisionHandled && rectCircleOverlap(blocks.right, ball)){
    ball.vx = -abs(ball.vx) || -2; ball.x = blocks.right.x - ball.w/2 - 0.1;
    if(abs(ball.y - (blocks.right.y + blocks.right.h/2)) > blocks.right.h/2 - 4) ball.vy = -ball.vy;
    ball.vx = constrain(ball.vx, -6, 6);
    score += blocks.right.pts; playPoint(); collisionHandled = true;
  }

  // priority 4: paddle
  if(!collisionHandled && circleRectCollides(ball.x, ball.y, ball.w/2, paddle.x, paddle.y, paddle.w, paddle.h)){
    // place ball just above paddle, reflect vertically
    ball.y = paddle.y - ball.h/2 - 0.1; ball.vy = -abs(ball.vy);
    // horizontal influence depending on where it hit
    const offset = (ball.x - (paddle.x + paddle.w/2)) / (paddle.w/2);
    ball.vx += offset * 2.2;
    // clamp horizontal velocity
    ball.vx = constrain(ball.vx, -6, 6);
    score += 10; playPoint(); collisionHandled = true;
  }

  // when score crosses threshold during active round, enable missile once
  if(!paused && !gameOver && score >= 100 && !missile.activatedThisRound){
    missile.activatedThisRound = true; missile.active = true; missile.visible = true; respawnMissile();
  }

  // bottom - lose life
  if(ball.y - ball.h/2 > CANVAS_H){
    loseLife();
  }
}

function updateMissile(){
  if(!missile.active) return;
  missile.y += 2 * speedMultiplier;
  if(missile.y > CANVAS_H){ respawnMissile(); }
  // collision with paddle
  if(rectsOverlap({x:missile.x,y:missile.y,w:missile.w,h:missile.h},{x:paddle.x,y:paddle.y,w:paddle.w,h:paddle.h} )){
    missile.visible = false; missile.active = false; loseLife();
  }
}

function keyPressed(){
  // arrow movement: prevent default scrolling
  if(keyCode === LEFT_ARROW){ leftHeld = true; return false; }
  if(keyCode === RIGHT_ARROW){ rightHeld = true; return false; }

  if(key === ' '){ // SPACE
    // If the game is over, do not start/continue from SPACE.
    if(gameOver) return false;
    // Lightweight audio start sequence: try to unlock audio if needed,
    // then start music if allowed. Do this on every SPACE press so
    // restarts can start music again. unlockAudioIfNeeded() is safe
    // to call repeatedly because it returns immediately when unlocked.
    unlockAudioIfNeeded().then(()=>{ if(!musicMuted) tryStartMusic(); }).catch(()=>{/* fail quietly */});
    const wasPaused = paused;
    paused = false;
    if(!hasStartedGame) hasStartedGame = true;
    // when starting a round, only activate missile if score threshold already met
    if(wasPaused && score >= 100){ missile.activatedThisRound = true; missile.active = true; missile.visible = true; respawnMissile(); }
    return false;
  }
  if(key === 'R' || key === 'r'){
    restartGame(); return false;
  }
  if(key === 'M' || key === 'm'){
    setMusicMuted(!musicMuted);
    return false;
  }
  if(key === 'S' || key === 's'){
    setSfxMuted(!sfxMuted); return false;
  }
}

function keyReleased(){
  // prevent browser defaults for game keys
  if(keyCode === LEFT_ARROW){ leftHeld = false; return false; }
  if(keyCode === RIGHT_ARROW){ rightHeld = false; return false; }
  if(key === ' ') return false;
}

function mousePressed(){
  // check HUD buttons first
  if(handleMusicHudToggle(mouseX, mouseY)) return false;
  if(isPointInRect(mouseX, mouseY, SFX_HUD)){
    setSfxMuted(!sfxMuted); return false;
  }
  return true;
}

function touchStarted(){
  // touches on mobile map to mouseX/mouseY in p5; be robust and also check touches array
  const tx = (typeof touchX !== 'undefined') ? touchX : mouseX;
  const ty = (typeof touchY !== 'undefined') ? touchY : mouseY;
  if(handleMusicHudToggle(tx, ty)) return false;
  if(isPointInRect(tx, ty, SFX_HUD)){
    setSfxMuted(!sfxMuted); return false;
  }
  return true;
}

function loseLife(){
  if(lives<=0) return;
  lives -= 1;
  // final life -> game over (play only gameover), otherwise play lose-life
  if(lives <= 0){
    // final life: do not reset the visual round state — show final moment behind overlay
    missile.active = false; missile.visible = false;
    triggerGameOver();
  } else {
    playLoseLife(); paused = true; resetRoundState(); missile.active = false; missile.visible = false; missile.activatedThisRound = false;
  }
}

function triggerGameOver(){
  if(!gameOver){
    gameOver = true; paused = true;
    // Ensure background music stops before the game-over SFX plays
    try{ if(snd.song && typeof snd.song.stop === 'function') snd.song.stop(); }catch(e){}
    playGameOver();
  }
}

function restartGame(){
  score = 0; lives = 3; gameOver = false; paused = true; hasStartedGame = false;
  // reset ball and missile
  ball.x = 20; ball.y = 60; ball.vx = 2; ball.vy = 2;
  paddle.x = (CANVAS_W-paddle.w)/2;
  missile.active = false; missile.visible = false; missile.y = -200; missile.activatedThisRound = false;
  try{ snd.song.stop(); }catch(e){}
  // After a full restart, resume background music only when audio is unlocked
  // and music is not muted. This keeps music from restarting during game over.
  if(audioUnlocked && !musicMuted){ tryStartMusic(); }
}

function resetRoundState(){
  ball.x = 20; ball.y = 60; ball.vx = 2; ball.vy = 2;
  paddle.x = (CANVAS_W - paddle.w)/2;
  // missile is controlled by round start and score events; keep it hidden while paused
  missile.active = false; missile.visible = false; missile.y = -200; missile.activatedThisRound = false;
}

function respawnMissile(){
  missile.x = random(60, 520); missile.y = -missile.h - random(20,200); missile.visible = true; missile.active = true;
}

// collision helpers
function rectCircleOverlap(r, c){
  // r: {x,y,w,h}, c: {x,y,w/2}
  const cx = c.x; const cy = c.y; const radius = c.w/2 || 0;
  const closestX = constrain(cx, r.x, r.x + r.w);
  const closestY = constrain(cy, r.y, r.y + r.h);
  const dx = cx - closestX; const dy = cy - closestY;
  return (dx*dx + dy*dy) <= (radius*radius + 0.01);
}

function circleRectCollides(cx, cy, r, rx, ry, rw, rh){
  const closestX = constrain(cx, rx, rx + rw);
  const closestY = constrain(cy, ry, ry + rh);
  const dx = cx - closestX; const dy = cy - closestY;
  return dx*dx + dy*dy <= r*r;
}

function rectsOverlap(a,b){ return !(a.x + a.w < b.x || a.x > b.x + b.w || a.y + a.h < b.y || a.y > b.y + b.h); }

// simple geometry helper
function isPointInRect(px, py, r){ return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h; }

// HUD helpers
function getMusicHudImage(){ return musicMuted ? imgs.mutedm : imgs.unmutedm; }
function getSfxHudImage(){ return sfxMuted ? imgs.muteds : imgs.unmuteds; }

// draw a cropped icon from a sprite strip into the destination rect
// Returns true if drawn, false if image not available
function drawHudButtonIcon(img, srcRect, dstRect){
  if(!img || !img.width) return false;
  try{
    // p5 image signature: image(img, dx, dy, dWidth, dHeight, sx, sy, sWidth, sHeight)
    image(
      img,
      dstRect.x,
      dstRect.y,
      dstRect.w,
      dstRect.h,
      srcRect.sx,
      srcRect.sy,
      srcRect.sw,
      srcRect.sh
    );
    return true;
  }catch(e){
    return false;
  }
}

function drawHudButtonFallback(label, dstRect){
  push();
  noStroke(); fill(0,0,0,140); rect(dstRect.x, dstRect.y, dstRect.w, dstRect.h, 4);
  fill(220); textSize(12); textAlign(CENTER, CENTER);
  text(label, dstRect.x + dstRect.w/2, dstRect.y + dstRect.h/2);
  pop();
}

// audio helpers
function tryStartMusic(){
  if(!snd.song || !audioUnlocked) return;
  // Never auto-start music when muted or during game over
  if(musicMuted || gameOver) return;
  if(!snd.song.isPlaying()){
    try{ snd.song.loop(); }catch(e){}
  }
  applyMusicMute();
}

function applyMusicMute(){
  if(!snd.song) return;
  if(musicMuted) snd.song.setVolume(0); else snd.song.setVolume(0.8);
}

// Central helper to change music mute state, update audio/visuals,
// and ensure music starts when unmuting if audio is already unlocked.
function setMusicMuted(nextMuted){
  musicMuted = !!nextMuted;
  applyMusicMute();
  // If unmuting and audio is already unlocked, start music — but
  // never auto-start while the game is in game-over state.
  if(!musicMuted && audioUnlocked && snd.song && typeof snd.song.isPlaying === 'function' && !snd.song.isPlaying() && !gameOver){
    tryStartMusic();
  }
}

// Toggle or set SFX muted state.
function setSfxMuted(nextMuted){
  sfxMuted = !!nextMuted;
}

function playPoint(){ if(!sfxMuted && snd.point && snd.point.isLoaded()) snd.point.play(); }
function playLoseLife(){ if(!sfxMuted && snd.loselife && snd.loselife.isLoaded()) snd.loselife.play(); }
function playGameOver(){ if(!sfxMuted && snd.gameover && snd.gameover.isLoaded()) snd.gameover.play(); }

// Attempt to unlock audio context if needed. Returns a Promise that
// resolves true when audio is unlocked, false otherwise. Only marks
// `audioUnlocked` true on real success. Does not auto-play music when
// `musicMuted` is true.
async function unlockAudioIfNeeded(){
  if(audioUnlocked) return true;
  // Prefer the p5.sound helper if available
  if(typeof userStartAudio === 'function'){
    try{
      await userStartAudio();
      audioUnlocked = true;
      return true;
    }catch(e){
      return false;
    }
  }
  // Fallback: if music is not muted, attempt to start the song as part
  // of the user gesture and mark unlocked on success. If music is
  // muted, do not attempt to auto-play — leave locked so a future
  // unmuted gesture can try.
  if(musicMuted) return false;
  try{
    if(snd.song && snd.song.isLoaded && snd.song.isLoaded()){
      snd.song.loop(); applyMusicMute(); audioUnlocked = true; return true;
    }
  }catch(e){ }
  return false;
}

// missile activation is handled by round start and score events in updateBall / keyPressed
