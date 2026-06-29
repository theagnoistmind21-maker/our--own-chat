/**
 * Our Private Space - Private Node.js WebSocket & HTTP Backend Server
 * Technology Stack: Node.js, Express, ws (WebSockets), SQLite3
 */

const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();

const app = express();

// Add this route
app.get("/", (req, res) => {
    res.send("Chat server is running");
});
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'our_private_space.db');

app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Ensure upload directory exists
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

// Initialize SQLite database
const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
        console.error('Database connection error:', err.message);
    } else {
        console.log('Connected to private database.');
        initDatabase();
    }
});

function initDatabase() {
    db.serialize(() => {
        // Users Table
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT UNIQUE,
            password TEXT,
            nickname TEXT,
            avatar_path TEXT,
            bio TEXT,
            is_online INTEGER DEFAULT 0
        )`);

        // Messages Table
        db.run(`CREATE TABLE IF NOT EXISTS messages (
            id TEXT PRIMARY KEY,
            sender_id TEXT,
            receiver_id TEXT,
            text TEXT,
            type TEXT,
            timestamp INTEGER,
            reply_to_id TEXT,
            reply_to_text TEXT,
            file_name TEXT,
            file_size TEXT,
            status TEXT DEFAULT 'SENT',
            is_deleted INTEGER DEFAULT 0
        )`);

        // Seed the two fixed user profiles if empty
        db.get("SELECT COUNT(*) as count FROM users", (err, row) => {
            if (row && row.count === 0) {
                const aaravPin = "1111"; // Aarav's passcode PIN
                const diyaPin = "2222";  // Diya's passcode PIN
                
                db.run("INSERT INTO users (id, username, password, nickname, bio) VALUES (?, ?, ?, ?, ?)", 
                    ["user_1", "aarav", aaravPin, "Aarav 💑", "Forever yours, from another city."]);
                db.run("INSERT INTO users (id, username, password, nickname, bio) VALUES (?, ?, ?, ?, ?)", 
                    ["user_2", "diya", diyaPin, "Diya ❤️", "No matter the distance, we are one."]);
                console.log("Seeded default private couple accounts Aarav & Diya.");
            }
        });
    });
}

// --- REST API Endpoints ---

// Simple Health Check
app.get('/api/health', (req, res) => {
    res.json({ status: 'healthy', name: 'Our Private Space Backend' });
});

// Secure Log-In check
app.post('/api/login', (req, res) => {
    const { username, pin } = req.body;
    db.get("SELECT * FROM users WHERE username = ? AND password = ?", [username, pin], (err, user) => {
        if (err) {
            return res.status(500).json({ error: 'Server database error' });
        }
        if (!user) {
            return res.status(401).json({ error: 'Incorrect credentials' });
        }
        res.json({ success: true, user: { id: user.id, username: user.username, nickname: user.nickname, bio: user.bio } });
    });
});

// Get Messages History
app.get('/api/messages', (req, res) => {
    db.all("SELECT * FROM messages ORDER BY timestamp ASC", [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: 'Server database error' });
        }
        // Convert integer is_deleted to boolean
        const formatted = rows.map(m => ({
            ...m,
            replyToId: m.reply_to_id,
            replyToText: m.reply_to_text,
            fileName: m.file_name,
            fileSize: m.file_size,
            isDeleted: m.is_deleted === 1
        }));
        res.json(formatted);
    });
});

// --- Real-time WebSocket Messaging Hub ---

const activeClients = new Map(); // maps userId -> ws connection

wss.on('connection', (ws) => {
    let currentUserId = null;

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            console.log('Received WebSocket Message:', data.type || data);

            switch (data.type) {
                case 'REGISTER':
                    // Map this connection to user
                    currentUserId = data.userId;
                    activeClients.set(currentUserId, ws);
                    db.run("UPDATE users SET is_online = 1 WHERE id = ?", [currentUserId]);
                    
                    // Broadcast online status
                    broadcastToPartner(currentUserId, { type: 'STATUS', userId: currentUserId, isOnline: true });
                    break;

                case 'CHAT_MESSAGE':
                    // Save message to SQLite database
                    const msg = data.payload;
                    db.run(`INSERT INTO messages 
                        (id, sender_id, receiver_id, text, type, timestamp, reply_to_id, reply_to_text, file_name, file_size, status) 
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [msg.id, msg.senderId, msg.receiverId, msg.text, msg.type, msg.timestamp, msg.replyToId, msg.replyToText, msg.fileName, msg.fileSize, 'SENT']
                    );

                    // Forward to partner if active
                    const partnerWs = activeClients.get(msg.receiverId);
                    if (partnerWs && partnerWs.readyState === WebSocket.OPEN) {
                        partnerWs.send(JSON.stringify({ type: 'CHAT_MESSAGE', payload: msg }));
                        // update status to DELIVERED
                        db.run("UPDATE messages SET status = 'DELIVERED' WHERE id = ?", [msg.id]);
                    }
                    break;

                case 'TYPING':
                    // Forward typing indicator to partner
                    const typingTarget = activeClients.get(data.receiverId);
                    if (typingTarget && typingTarget.readyState === WebSocket.OPEN) {
                        typingTarget.send(JSON.stringify({ type: 'TYPING', isTyping: data.isTyping }));
                    }
                    break;

                case 'READ_RECEIPT':
                    // Update read receipt status
                    db.run("UPDATE messages SET status = 'READ' WHERE id = ?", [data.messageId]);
                    const receiptTarget = activeClients.get(data.senderId);
                    if (receiptTarget && receiptTarget.readyState === WebSocket.OPEN) {
                        receiptTarget.send(JSON.stringify({ type: 'READ_RECEIPT', messageId: data.messageId }));
                    }
                    break;

                case 'DELETE_MESSAGE':
                    // Mark message deleted in database
                    db.run("UPDATE messages SET is_deleted = 1, text = 'Message was deleted' WHERE id = ?", [data.messageId]);
                    const deleteTarget = activeClients.get(data.receiverId);
                    if (deleteTarget && deleteTarget.readyState === WebSocket.OPEN) {
                        deleteTarget.send(JSON.stringify({ type: 'DELETE_MESSAGE', messageId: data.messageId }));
                    }
                    break;
            }
        } catch (e) {
            console.error('WebSocket parsing error:', e.message);
        }
    });

    ws.on('close', () => {
        if (currentUserId) {
            activeClients.delete(currentUserId);
            db.run("UPDATE users SET is_online = 0 WHERE id = ?", [currentUserId]);
            broadcastToPartner(currentUserId, { type: 'STATUS', userId: currentUserId, isOnline: false });
        }
    });
});

function broadcastToPartner(senderId, packet) {
    const partnerId = senderId === 'user_1' ? 'user_2' : 'user_1';
    const partnerWs = activeClients.get(partnerId);
    if (partnerWs && partnerWs.readyState === WebSocket.OPEN) {
        partnerWs.send(JSON.stringify(packet));
    }
}

// Start Server
server.listen(PORT, () => {
    console.log(`Our Private Space Server listening on port ${PORT}`);
});
