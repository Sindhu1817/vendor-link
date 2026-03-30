# VendorLink — Smart Supply Chain Management Platform

**Developed by Sindhu Gandi**

A full-stack real-time supply chain management platform connecting Vendors and Suppliers with emergency request broadcasting, live chat, location-based matching, and a professional dashboard.

---

## 🚀 Features

| Feature | Details |
|---|---|
| **Vendor Login / Supplier Login** | Separate role-based accounts with JWT auth |
| **JWT Authentication** | Secure token-based login, 7-day sessions |
| **Nearby Request Matching** | MongoDB 2dsphere geospatial queries within 50km |
| **Voice / Text Emergency Requests** | Record voice or type text requests |
| **2-Minute Accept/Reject Logic** | Countdown timer with auto-expiry |
| **Real-Time Chat** | Socket.IO based vendor-supplier messaging |
| **Request Status Tracking** | Timeline: Pending → Broadcasted → Accepted → In Progress → Completed |
| **Order History** | Full completed/cancelled order log |
| **Dashboard** | Stats, recent activity, quick actions |

---

## 🛠️ Tech Stack

- **Frontend**: Vanilla HTML/CSS/JS (Professional, no frameworks needed)
- **Backend**: Node.js + Express
- **Database**: MongoDB + Mongoose
- **Real-Time**: Socket.IO v4
- **Auth**: JWT (jsonwebtoken + bcryptjs)
- **Location**: MongoDB 2dsphere geospatial indexing

---

## 📁 Project Structure

```
vendorlink/
├── backend/
│   ├── models/
│   │   ├── User.js          # User schema (vendor/supplier)
│   │   ├── Request.js       # Emergency request schema
│   │   └── Chat.js          # Chat + messages schema
│   ├── routes/
│   │   ├── auth.js          # Register, login, profile
│   │   ├── requests.js      # CRUD + accept/reject logic
│   │   ├── chat.js          # Chat rooms + messages
│   │   └── dashboard.js     # Stats & analytics
│   ├── middleware/
│   │   └── auth.js          # JWT protect + role guards
│   ├── socket/
│   │   └── socketHandler.js # Real-time event handlers
│   ├── server.js            # Express + Socket.IO entry
│   ├── .env.example         # Environment template
│   └── package.json
└── frontend/
    └── public/
        ├── index.html        # SPA entry point
        ├── css/
        │   ├── variables.css
        │   ├── base.css
        │   ├── components.css
        │   ├── auth.css
        │   ├── dashboard.css
        │   ├── requests.css
        │   ├── chat.css
        │   └── animations.css
        └── js/
            ├── api.js        # API client + toast system
            ├── socket.js     # Socket.IO client manager
            ├── auth.js       # Login/register UI
            ├── dashboard.js  # Dashboard rendering
            ├── requests.js   # Request management
            ├── chat.js       # Chat UI
            └── app.js        # Main app controller
```

---

## ⚙️ Setup & Installation

### Prerequisites
- **Node.js** v16+
- **MongoDB** (local or MongoDB Atlas)

### Step 1 — Install Backend Dependencies

```bash
cd backend
npm install
```

### Step 2 — Configure Environment

```bash
cp .env.example .env
```

Edit `.env`:
```
PORT=5000
MONGO_URI=mongodb://localhost:27017/vendorlink
JWT_SECRET=your_super_secret_key_here
JWT_EXPIRE=7d
CLIENT_URL=http://localhost:5000
```

### Step 3 — Start the Server

```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

### Step 4 — Open the App

Visit: **http://localhost:5000**

---

## 🔌 API Endpoints

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get current user |
| PUT | `/api/auth/profile` | Update profile |
| PUT | `/api/auth/location` | Update GPS location |

### Requests
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/requests` | Create emergency request |
| GET | `/api/requests` | List requests (role-based) |
| GET | `/api/requests/:id` | Get request detail |
| PUT | `/api/requests/:id/accept` | Supplier accepts (2-min window) |
| PUT | `/api/requests/:id/reject` | Supplier rejects |
| PUT | `/api/requests/:id/status` | Update status |
| GET | `/api/requests/history/all` | Order history |

### Chat
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/chat` | All user's chats |
| GET | `/api/chat/:requestId` | Get chat with messages |
| POST | `/api/chat/:requestId/message` | Send message |

### Dashboard
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/dashboard/stats` | Role-based stats |

---

## 🔴 Real-Time Events (Socket.IO)

| Event | Direction | Description |
|---|---|---|
| `new_request` | Server → Supplier | Emergency request broadcasted |
| `request_accepted` | Server → Vendor | Supplier accepted request |
| `request_status_update` | Server → Partner | Status changed |
| `new_message` | Server → Chat room | New chat message |
| `user_typing` | Server → Partner | Typing indicator |
| `join_chat` | Client → Server | Join chat room |
| `update_location` | Client → Server | Update GPS |

---

## 🎨 Design

- **Font**: Syne (display) + DM Sans (body)
- **Theme**: Deep navy primary (#0f4c81) + amber accent (#f4a023)
- **Layout**: Fixed sidebar + sticky topbar SPA
- **Responsive**: Mobile-friendly with sidebar toggle

---

## 👤 Author

**Developed by Sindhu Gandi**

---

## 📄 License

MIT License — Free to use and modify.
