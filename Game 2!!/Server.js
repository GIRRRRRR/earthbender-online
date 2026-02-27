const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

const PORT = process.env.PORT || 3000;

const TICK = 1000 / 60;
const SPEED = 5;

let players = {};
let enemies = [];
let rocks = [];
let walls = [];

/* ---------------- PLAYER CONNECTION ---------------- */

io.on("connection", (socket) => {
    console.log("Player connected:", socket.id);

    players[socket.id] = {
        id: socket.id,
        x: 300,
        y: 400,
        hp: 100,
        input: { left: false, right: false }
    };

    socket.on("input", (input) => {
        if (players[socket.id]) {
            players[socket.id].input = input;
        }
    });

    socket.on("earthbend", () => {
        const p = players[socket.id];
        if (!p) return;

        rocks.push({
            x: p.x,
            y: p.y,
            dx: 10,
            owner: socket.id
        });
    });

    socket.on("earthwall", () => {
        const p = players[socket.id];
        if (!p) return;

        const wall = {
            id: Math.random().toString(36),
            x: p.x + 50,
            y: p.y,
            width: 40,
            height: 80,
            hp: 100,
            life: 300 // frames (~5 seconds)
        };

        walls.push(wall);
    });

    socket.on("disconnect", () => {
        delete players[socket.id];
    });
});

/* ---------------- ENEMY SPAWN ---------------- */

function spawnEnemy() {
    enemies.push({
        id: Math.random().toString(36),
        x: Math.random() * 800 + 100,
        y: 400,
        hp: 60
    });
}

setInterval(spawnEnemy, 5000);

/* ---------------- GAME LOOP ---------------- */

function gameLoop() {

    // Move players
    for (let id in players) {
        let p = players[id];

        if (p.input.left) p.x -= SPEED;
        if (p.input.right) p.x += SPEED;
    }

    // Move rocks
    rocks = rocks.filter(r => r.x < 2000);

    rocks.forEach(r => {
        r.x += r.dx;

        enemies.forEach(e => {
            if (Math.abs(r.x - e.x) < 30) {
                e.hp -= 20;
                r.x = 9999; // mark for removal
            }
        });
    });

    // Enemy AI
    enemies = enemies.filter(e => e.hp > 0);

    enemies.forEach(e => {

        let closest = null;
        let minDist = Infinity;

        for (let id in players) {
            let p = players[id];
            let dist = Math.abs(p.x - e.x);
            if (dist < minDist) {
                minDist = dist;
                closest = p;
            }
        }

        if (closest) {
            if (closest.x < e.x) e.x -= 2;
            else e.x += 2;

            if (Math.abs(closest.x - e.x) < 30) {
                closest.hp -= 0.2;
            }
        }
    });

    // Walls
    walls = walls.filter(w => w.hp > 0 && w.life > 0);

    walls.forEach(w => {
        w.life--;

        enemies.forEach(e => {
            if (Math.abs(e.x - w.x) < 30) {
                w.hp -= 1;
                e.x -= 3;
            }
        });
    });

    io.emit("state", {
        players,
        enemies,
        rocks,
        walls
    });
}

setInterval(gameLoop, TICK);

server.listen(PORT, () => {
    console.log("Server running on port", PORT);
});