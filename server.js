const express = require('express');
const { createServer } = require('http');
const { WebSocketServer } = require('ws');
const Database = require('better-sqlite3');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PASSWORD = process.env.CHAT_PASSWORD || 'changeme';

const db = new Database(path.join(__dirname, 'messages.db'));
db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user TEXT NOT NULL,
    text TEXT NOT NULL,
    ts INTEGER NOT NULL
  )
`);

const insertMsg = db.prepare('INSERT INTO messages (user, text, ts) VALUES (?, ?, ?)');
const recentMsgs = db.prepare('SELECT user, text, ts FROM messages ORDER BY id DESC LIMIT 100');

const app = express();
app.use(express.static(path.join(__dirname, 'public')));

const server = createServer(app);
const wss = new WebSocketServer({ server });

const clients = new Set();

wss.on('connection', (ws) => {
  let authed = false;
  let user = null;

  ws.on('message', (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }

    if (!authed) {
      if (
        msg.type === 'auth' &&
        msg.password === PASSWORD &&
        typeof msg.user === 'string' &&
        msg.user.trim()
      ) {
        authed = true;
        user = msg.user.trim().slice(0, 32);
        ws.send(JSON.stringify({ type: 'auth_ok' }));
        const history = recentMsgs.all().reverse();
        ws.send(JSON.stringify({ type: 'history', messages: history }));
        clients.add(ws);
      } else {
        ws.send(JSON.stringify({ type: 'auth_fail' }));
        ws.close();
      }
      return;
    }

    if (msg.type === 'msg' && typeof msg.text === 'string' && msg.text.trim()) {
      const text = msg.text.slice(0, 2000);
      const ts = Date.now();
      insertMsg.run(user, text, ts);
      const out = JSON.stringify({ type: 'msg', user, text, ts });
      for (const c of clients) {
        if (c.readyState === 1) c.send(out);
      }
    }
  });

  ws.on('close', () => clients.delete(ws));
});

server.listen(PORT, () => {
  console.log(`Chat running on http://localhost:${PORT}`);
});
