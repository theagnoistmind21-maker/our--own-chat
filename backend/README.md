# Our Private Space - Private Backend Hub

This folder contains the private real-time WebSocket & REST backend service for **"Our Private Space"** couple messaging application. Since you and your girlfriend live in different cities, this server acts as the secure bridge to route and synchronize your private chats, shared media attachments, diaries, and live statuses over the internet.

---

## 🚀 Key Technical Features
- **Real-Time Delivery Engine**: Built using lightweight WebSockets (`ws`) to achieve instant message delivery, live typing indicator status updates, and read confirmations.
- **SQLite Database Integration**: Transparently persist chat history and profile changes.
- **Secure Dual-User Architecture**: Strictly limited to two pre-seeded credentials (Aarav & Diya) to enforce absolute privacy.
- **REST APIs**: Simple JSON endpoints for log-in checks and initial offline backup syncs.

---

## 🛠️ Local Server Setup Instructions

1. **Install Prerequisites**: Ensure you have [Node.js](https://nodejs.org/) installed on your machine.
2. **Navigate to Backend**:
   ```bash
   cd backend
   ```
3. **Install Dependencies**:
   ```bash
   npm install
   ```
4. **Launch the Server**:
   ```bash
   npm start
   ```
   The backend will start running on **`http://localhost:3000`** and WebSocket will be available at **`ws://localhost:3000`**.

---

## ☁️ Internet Deployment (For long-distance cities)

To make the app work through the internet, deploy this folder to a cloud platform like **Render**, **Fly.io**, or **Heroku**:

### Deploying to Render (Free Tier)
1. Push this code repo to your GitHub account.
2. Go to [Render](https://render.com/) and create a new **Web Service**.
3. Select your repository and choose the **`backend`** root folder.
4. Set the build and start commands:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
5. Render will deploy your service and provide a public URL like:
   - HTTPS API: `https://your-app-name.onrender.com`
   - WebSocket URL: `wss://your-app-name.onrender.com`

---

## 📲 APK Generation & Android Setup

To run this app on your and your girlfriend's Android phones:

1. **Configure Connection**:
   - Open **Settings** inside the app.
   - Enter your deployed Render public WebSocket URL (e.g. `wss://your-app-name.onrender.com`).
   - Turn off **Simulation Mode**.

2. **Generate Android APK**:
   - In Google AI Studio, open the **Project Settings** or side panel.
   - Select **Export as ZIP** or **Generate APK**.
   - Copy the generated `.apk` installer file to both of your Android devices.
   - Install the APK, secure your login PIN, and start sharing your private love space!
