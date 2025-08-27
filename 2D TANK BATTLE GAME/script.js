const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const tileSize = 40;
const rows = canvas.height / tileSize;
const cols = canvas.width / tileSize;

let maze = [];

function generateMaze() {
  maze = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => Math.random() < 0.2 ? 1 : 0)
  );

  // Clear spawn zones
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      maze[y][x] = 0;
      maze[rows - 1 - y][cols - 1 - x] = 0;
    }
  }
}

generateMaze();

class Tank {
  constructor(x, y, color, keys, isPlayer2 = false) {
    this.x = x;
    this.y = y;
    this.angle = 0;
    this.color = color;
    this.speed = 2;
    this.size = 20;
    this.keys = keys;
    this.bullets = [];
    this.specialCooldown = 0;
    this.isPlayer2 = isPlayer2;
  }

  update(keysDown, mousePos) {
    let dx = 0;
    let dy = 0;

    if (keysDown[this.keys.up]) dy = -1;
    if (keysDown[this.keys.down]) dy = 1;
    if (keysDown[this.keys.left]) dx = -1;
    if (keysDown[this.keys.right]) dx = 1;

    let newX = this.x + dx * this.speed;
    let newY = this.y + dy * this.speed;

    if (!this.collidesWithWall(newX, this.y)) this.x = newX;
    if (!this.collidesWithWall(this.x, newY)) this.y = newY;

    // Update angle
    if (this.isPlayer2 && mousePos) {
      this.angle = Math.atan2(mousePos.y - this.y, mousePos.x - this.x);
    } else if (dx !== 0 || dy !== 0) {
      this.angle = Math.atan2(dy, dx);
    }

    // Cooldown
    if (this.specialCooldown > 0) this.specialCooldown--;
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // Body
    ctx.fillStyle = this.color;
    ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);

    // Cannon
    ctx.fillStyle = "orange";
    ctx.fillRect(0, -5, this.size, 10);
    ctx.restore();

    // Bullets
    for (let bullet of this.bullets) bullet.draw();
  }

  fire() {
    const cannonX = this.x + Math.cos(this.angle) * this.size;
    const cannonY = this.y + Math.sin(this.angle) * this.size;
    this.bullets.push(new Bullet(cannonX, cannonY, this.angle, this));
  }

  fireSpecial() {
    if (this.specialCooldown > 0) return;
    this.specialCooldown = 100;

    for (let a = -0.5; a <= 0.5; a += 0.25) {
      const angle = this.angle + a;
      const bx = this.x + Math.cos(angle) * this.size;
      const by = this.y + Math.sin(angle) * this.size;
      this.bullets.push(new Bullet(bx, by, angle, this, true));
    }
  }

  collidesWithWall(x, y) {
    const left = Math.floor((x - this.size / 2) / tileSize);
    const right = Math.floor((x + this.size / 2) / tileSize);
    const top = Math.floor((y - this.size / 2) / tileSize);
    const bottom = Math.floor((y + this.size / 2) / tileSize);

    return (
      maze[top]?.[left] === 1 ||
      maze[top]?.[right] === 1 ||
      maze[bottom]?.[left] === 1 ||
      maze[bottom]?.[right] === 1
    );
  }
}

class Bullet {
  constructor(x, y, angle, owner, piercing = false) {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.speed = 5;
    this.size = 5;
    this.owner = owner;
    this.piercing = piercing;
    this.alive = true;
  }

  update() {
    this.x += Math.cos(this.angle) * this.speed;
    this.y += Math.sin(this.angle) * this.speed;

    if (this.collidesWithWall()) this.alive = false;

    // Check if hit other tank
    const other = this.owner === player1 ? player2 : player1;
    const dx = other.x - this.x;
    const dy = other.y - this.y;
    if (Math.hypot(dx, dy) < other.size / 2) {
      this.alive = false;
      respawn(other);
    }
  }

  draw() {
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fillStyle = this.piercing ? "lime" : "white";
    ctx.fill();
  }

  collidesWithWall() {
    const tx = Math.floor(this.x / tileSize);
    const ty = Math.floor(this.y / tileSize);
    return maze[ty]?.[tx] === 1;
  }
}

function respawn(tank) {
  if (tank === player1) {
    tank.x = tileSize * 1.5;
    tank.y = tileSize * 1.5;
  } else {
    tank.x = canvas.width - tileSize * 1.5;
    tank.y = canvas.height - tileSize * 1.5;
  }
}

const keysDown = {};
let mousePos = null;

document.addEventListener("keydown", (e) => (keysDown[e.key] = true));
document.addEventListener("keyup", (e) => (keysDown[e.key] = false));
canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  mousePos = {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
  };
});
canvas.addEventListener("mousedown", (e) => {
  if (e.button === 0) player2.fire();
  else if (e.button === 2) player2.fireSpecial();
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

const player1 = new Tank(tileSize * 1.5, tileSize * 1.5, "blue", {
  up: "w",
  down: "s",
  left: "a",
  right: "d",
});
const player2 = new Tank(canvas.width - tileSize * 1.5, canvas.height - tileSize * 1.5, "red", {
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
}, true);

function drawMaze() {
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (maze[y][x] === 1) {
        ctx.fillStyle = "#555";
        ctx.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
      }
    }
  }
}

function update() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawMaze();

  player1.update(keysDown);
  player2.update(keysDown, mousePos);

  for (let p of [player1, player2]) {
    for (let b of p.bullets) b.update();
    p.bullets = p.bullets.filter((b) => b.alive);
    p.draw();
  }

  requestAnimationFrame(update);
}

document.addEventListener("keydown", (e) => {
  if (e.key === " ") player1.fire();
  if (e.key === "k") player1.fireSpecial();
});

update();
