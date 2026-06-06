# NotifyMe - Project Overview

NotifyMe is a premium, high-performance desktop reminder and notification application built with **Electron**, **React**, and **Vite**. It features a stunning glassmorphism UI, customizable notification themes, and advanced recurrence patterns.

---

## 🚀 Key Features

### 📅 Advanced Reminders
- **Daily Reminders**: Set specific times for daily tasks.
- **Calendar Events**: One-time or recurring events tied to specific dates.
- **Custom Recurrence**: Select specific days of the week for recurring notifications.
- **Snooze Support**: Postpone notifications directly from the popup.

### 🔔 Smart Notifications
- **Custom Audio**: Upload and use your own audio files for alerts.
- **Action Paths**:
  - **Local Path**: Automatically open a specific file or folder when a notification is clicked.
  - **URL Support**: Open a web link in your default browser upon clicking.
- **Persistent Popups**: Specialized on-screen popups that stay on top until dismissed.

### 🎨 Visual Excellence
- **Glassmorphism UI**: Modern, sleek interface with blur effects and vibrant gradients.
- **Thematic Consistency**: Multiple themes (Glass, Dark, Professional) for notifications.
- **System Tray Integration**: Runs quietly in the background with a custom tray menu.

---

## 🏗️ Architecture & Tech Stack

### Frontend (Renderer Process)
- **Framework**: React 19 + TypeScript
- **Styling**: Tailwind CSS 4.0
- **Animations**: Framer Motion
- **Icons**: Lucide React
- **State Management**: React Hooks + LocalStorage for persistence.

### Backend (Main Process)
- **Core**: Electron
- **IPC Handlers**: Manages window actions, file system access, and system-level notifications.
- **Media Protocol**: Custom `media://` protocol for secure local audio file playback.

### Build Tools
- **Vite**: Ultra-fast hot-reloading and bundling.
- **Electron Builder**: Packages the application for production distribution.

---

## 📁 Project Structure

```text
notify/
├── electron/               # Main process code
│   ├── main.ts             # Entry point, window management, IPC
│   ├── preload.ts          # IPC bridge (Context Bridge)
│   └── popup.ts            # Logic for notification popup windows
├── src/                    # Frontend (React) code
│   ├── App.tsx             # Main dashboard and logic
│   ├── components/         # Reusable UI components (CustomPopup, etc.)
│   ├── hooks/              # Custom React hooks
│   └── utils/              # Helper functions
├── .github/workflows/      # CI/CD (GitHub Actions)
└── DEPLOYMENT.md           # DevOps & Rollback documentation
```

---

## 🔄 How it Works (IPC Flow)

1.  **Trigger**: The `App.tsx` logic checks for due reminders every second.
2.  **Request**: When a reminder is due, it sends a `show-notification` IPC message to the Main Process.
3.  **Action**: 
    - The Main Process displays a standard System Notification.
    - It creates a new `BrowserWindow` for the **On-Screen Popup** (`CustomPopup.tsx`).
4.  **Interaction**: If a user clicks an "Action Path" (Local or Web) in the popup, it sends an `open-action-path` request back to the Main Process, which uses Electron's `shell` module to open the target.

---

## 🛠️ Development

### Setup
```bash
npm install
```

### Run Locally
```bash
npm run dev
```

### Build for Production
```bash
npm run build
```

---

