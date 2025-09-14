"use strict";

let gl, program, canvas;
let a_position, a_color, u_translate, u_scale;
let posBuffer, colorBuffer;

const NUM_LANES = 5;
const CARS_PER_LANE = 2;
const MAX_TICKS = 10;
const LANES_Y = [-0.6, -0.3, 0.0, 0.3, 0.6]; 
const LANE_HH = 0.12;

// arekstrar stuff
const LANE_COLLISION_GATE = LANE_HH * 0.85;       
const HB = { frogX: 0.65, frogY: 0.40, carX: 0.70, carY: 0.50 }; 

// Fríða besti froskur landsins
const friða = { x: 0.0, y: -0.9, w: 0.08, h: 0.08, speed: 0.045 };

// hitbox fyrir bílana
function makeCar(y, dir, speed, spawnX) {
  return {
    x: spawnX, y,
    w: 0.16,                 // var 0.18 
    h: LANE_HH * 0.60,       // var 0.75 
    speed: speed * dir,
    dir
  };
}

// Litanyta
function colorArray(n, r,g,b) {
  const a = new Float32Array(n*3);
  for (let i=0;i<n;i++){ a[i*3]=r; a[i*3+1]=g; a[i*3+2]=b; }
  return a;
}

const rectVerts = new Float32Array([
  -0.5,-0.5,  0.5,-0.5,  0.5, 0.5,
  -0.5,-0.5,  0.5, 0.5, -0.5, 0.5
]);
const triVerts = new Float32Array([
   0.0,  0.6,  -0.6, -0.6,  0.6, -0.6
]);

let cars = [];
let score = 0;
let lives = 3;
const keys = {};

// setup
window.onload = function init() {
  canvas = document.getElementById("gl-canvas");
  gl = WebGLUtils.setupWebGL(canvas);
  if(!gl){ alert("WebGl finnst ekki"); return; }

  program = initShaders(gl, "vertex-shader", "fragment-shader");
  gl.useProgram(program);

  a_position = gl.getAttribLocation(program, "a_position");
  a_color    = gl.getAttribLocation(program, "a_color");
  u_translate= gl.getUniformLocation(program, "u_translate");
  u_scale    = gl.getUniformLocation(program, "u_scale");

  posBuffer = gl.createBuffer();
  colorBuffer = gl.createBuffer();
  gl.clearColor(0.92, 0.95, 1.0, 1.0);

  window.addEventListener('keydown', e => { keys[e.key] = true; });
  window.addEventListener('keyup',   e => { keys[e.key] = false; });
  window.addEventListener('blur', clearKeys);
  document.getElementById("resetBtn").addEventListener('click', softReset);

  buildCars();
  buildTicks();
  updateHUD();

  requestAnimationFrame(loop);
};

function buildCars(){
  cars = [];
  for(let li=0; li<NUM_LANES; li++){
    const y = LANES_Y[li];
    const dir = (li % 2 === 0) ? +1 : -1;
    for(let k=0; k<CARS_PER_LANE; k++){
      const baseSpeed = 0.008 + 0.005*Math.random();
      const gap = 0.8 + Math.random()*0.8;
      const spawnX = dir>0 ? (-1.2 - k*gap) : (1.2 + k*gap);
      cars.push(makeCar(y, dir, baseSpeed, spawnX));
    }
  }
}

function buildTicks(){
  const bar = document.getElementById("strik");
  bar.innerHTML = "";
  for(let i=0;i<MAX_TICKS;i++){
    const d = document.createElement("div");
    d.className = "tick";
    bar.appendChild(d);
  }
  fillTicks(score);
}
function fillTicks(n){
  const ticks = document.querySelectorAll("#strik .tick");
  ticks.forEach((el,i)=>el.classList.toggle("full", i < n));
}

function clearKeys(){
  for (const k in keys) keys[k] = false;
}

function softReset(){
  score = 0; lives = 3;
  friða.x = 0.0; friða.y = -0.9;
  clearKeys();
  buildCars();
  fillTicks(score);
  updateHUD();
}

function updateHUD(){
  document.getElementById("score").textContent = score;
  document.getElementById("lives").textContent = lives;
}

function loop(){
  update();
  render();
  requestAnimationFrame(loop);
}

function update(){
  if (keys["ArrowLeft"])  friða.x -= friða.speed;
  if (keys["ArrowRight"]) friða.x += friða.speed;
  if (keys["ArrowUp"])    friða.y += friða.speed;
  if (keys["ArrowDown"])  friða.y -= friða.speed;

  friða.x = Math.max(-1+friða.w, Math.min(1-friða.w, friða.x));
  friða.y = Math.max(-1+friða.h, Math.min(1-friða.h, friða.y));

  // bílahreyfing
  for (let c of cars){
    c.x += c.speed;
    if (c.dir>0 && c.x - c.w > 1.2)   c.x = -1.2 - Math.random()*0.8;
    if (c.dir<0 && c.x + c.w < -1.2)  c.x =  1.2 + Math.random()*0.8;

    // arekstrar func
    if (laneAwareAABB(friða, c)){
      lives -= 1;
      friða.x = 0.0; friða.y = -0.9;
      clearKeys();
      updateHUD();
      if (lives <= 0){ gameOver(); return; }
    }
  }

  //  Jey stig
  if (friða.y >= (1 - friða.h)){
    score += 1;
    fillTicks(score);
    friða.x = 0.0; friða.y = -0.9;
    clearKeys();
    updateHUD();
    if (score >= MAX_TICKS){ gameOver(true); }
  }
}

function gameOver(won=false){ 
  clearKeys();
  alert(won ? "TIL HAMINGJU! 10/10 Stig, þú átt skilið TÖL105M bol" : "Game Over");
  softReset();
}

function laneAwareAABB(a,b){
  if (Math.abs(a.y - b.y) > LANE_COLLISION_GATE) return false;
  const aw = a.w * HB.frogX, ah = a.h * HB.frogY;
  const bw = b.w * HB.carX,  bh = b.h * HB.carY;
  return Math.abs(a.x-b.x) < (aw+bw) && Math.abs(a.y-b.y) < (ah+bh);
}

// leikjar svæðið
function render(){
  gl.clear(gl.COLOR_BUFFER_BIT);

  for(let i=0;i<NUM_LANES;i++){
    drawRect(0.0, LANES_Y[i], 1.0, LANE_HH, [0.85,0.85,0.85]);
  }

  for (let i=0;i<cars.length;i++){
    const c = cars[i];
    const base = [0.8, 0.2 + 0.2*(i%3), 0.2];
    drawRect(c.x, c.y, c.w, c.h, base);
  }

  drawTri(friða.x, friða.y, friða.w, friða.h, [0.1,0.7,0.2]);
}

function bindAndDraw(verts, colors, translate, scale, mode){
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STREAM_DRAW);
  gl.vertexAttribPointer(a_position, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(a_position);

  gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, colors, gl.STREAM_DRAW);
  gl.vertexAttribPointer(a_color, 3, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(a_color);

  gl.uniform2f(u_translate, translate[0], translate[1]);
  gl.uniform2f(u_scale, scale[0], scale[1]);

  gl.drawArrays(mode, 0, verts.length/2);
}
function drawRect(cx,cy,hw,hh,rgb){
  bindAndDraw(rectVerts, colorArray(6, rgb[0],rgb[1],rgb[2]), [cx,cy], [hw,hh], gl.TRIANGLES);
}
function drawTri(cx,cy,hw,hh,rgb){
  bindAndDraw(triVerts,  colorArray(3, rgb[0],rgb[1],rgb[2]), [cx,cy], [hw,hh], gl.TRIANGLES);
}
