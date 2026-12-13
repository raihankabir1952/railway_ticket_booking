# 🚆 RailWay | Train Ticket Booking System

<p align="center">
  A Full-Stack Railway Ticket Booking Platform
  <br />
  Search Trains • Book Tickets • Manage Railway Operations
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/Express.js-5-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express.js" />
  <img src="https://img.shields.io/badge/MongoDB-Database-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/TypeScript-Language-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
</p>

---

## 📖 About The Project

**RailWay** is a full-stack web-based railway ticket booking platform designed to make train ticket management easier, faster, and more accessible.

The platform provides a complete railway management experience with separate dashboards and functionalities for Passengers, Train Operators, and Administrators.

Passengers can search for trains, book tickets, and manage their bookings. Operators can manage trains, routes, schedules, and bookings, while Administrators oversee users and railway operations.

The application follows a modular backend architecture and a modern frontend structure to keep the system maintainable and scalable.

## ✨ Key Features

### 🔐 Authentication & Authorization
- Secure user authentication with Better Auth.
- Role-based access control.
- Dedicated dashboards for three user roles.
- Protected routes and authenticated API operations.

### 🚉 Train Management
- Search trains by departure and destination stations.
- View detailed train information and routes.
- Manage train information and operational status.
- Configure train operating days.
- Manage routes, stops, and schedules.

### 🎫 Booking Management
- Create train ticket bookings.
- Quantity-based ticket booking.
- Temporary booking reservation with a 10-minute payment hold.
- Automatic expiration of unpaid bookings.
- Manage booking history and ticket information.

### 💳 Payment Integration
- SSLCommerz payment gateway integration.
- Sandbox payment configuration.
- Payment initiation and verification.
- Payment status management.
- Booking confirmation after successful payment.

### 📊 Dashboard & Analytics
- Role-based dashboard interfaces.
- Booking summaries and statistics.
- Revenue analytics.
- Monthly booking statistics.
- Top revenue-generating trains.

### 🏢 Operator Management
- Add and manage trains.
- Manage train schedules.
- View passenger bookings.
- Submit station requests.
- Monitor booking and revenue statistics.

### 🛡️ Admin Management
- Manage users and operators.
- Monitor trains and bookings.
- Review and approve station requests.
- View platform-level analytics.

### 🤖 AI Railway Assistant
- AI-powered railway information assistant.
- Google Gemini API integration.
- Role-aware conversational context.
- Conversation history support.
- General railway assistance.

---

## 🛠️ Technology Stack

### Frontend

<p>
  <img src="https://skillicons.dev/icons?i=nextjs,react,typescript,tailwind" alt="Next.js, React, TypeScript, Tailwind CSS" />
</p>

- **Next.js 16** – React framework and App Router.
- **React 19** – Component-based UI development.
- **TypeScript** – Type-safe development.
- **Tailwind CSS 4** – Utility-first styling.
- **shadcn/ui** – Reusable UI components.
- **Framer Motion** – UI animations.
- **Lucide React** – Icons.
- **Sonner** – Toast notifications.

### Backend

<p>
  <img src="https://skillicons.dev/icons?i=nodejs,express,typescript" alt="Node.js, Express.js, TypeScript" />
</p>

- **Node.js** – JavaScript runtime.
- **Express 5** – Backend API framework.
- **TypeScript** – Backend development.
- **MongoDB Native Driver** – Database operations.
- **Better Auth** – Authentication.
- **CORS** – Cross-origin resource sharing.

### Database

<p>
  <img src="https://skillicons.dev/icons?i=mongodb" alt="MongoDB" />
</p>

- **MongoDB Atlas** – Cloud database.
- **MongoDB Native Driver** – Database queries and operations.

### Payment Integration

<p>
  <img src="https://img.shields.io/badge/SSLCommerz-Payment%20Gateway-35C77A?style=for-the-badge" alt="SSLCommerz" />
</p>

### AI Integration

<p>
  <img src="https://img.shields.io/badge/Google%20Gemini-AI%20Integration-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Google Gemini" />
</p>

### Development Tools

<p>
  <img src="https://skillicons.dev/icons?i=git,github,postman,vscode" alt="Git, GitHub, Postman, VS Code" />
</p>

---

## 🏗️ Project Architecture

The project uses a separate frontend and backend architecture within a single repository.

```text
railway_ticket_booking/
│
├── api/
│   └── src/
│       ├── config/
│       ├── lib/
│       ├── middlewares/
│       ├── modules/
│       │   ├── auth/
│       │   ├── train/
│       │   ├── booking/
│       │   ├── payment/
│       │   ├── availability/
│       │   ├── stations/
│       │   ├── users/
│       │   └── ...
│       ├── app.ts
│       └── server.ts
│
├── web/
│   ├── app/
│   ├── components/
│   ├── hooks/
│   ├── lib/
│   └── ...
│
├── docs/
├── .gitignore
└── README.md
```

### Architecture Highlights

- Modular backend structure.
- Separate controllers, services, models, and routes.
- Reusable frontend components.
- Next.js App Router.
- Centralized authentication and authorization.
- MongoDB Native Driver without Mongoose.

---

## 👥 User Roles

| Role | Responsibilities |
|---|---|
| **PASSENGER** | Train search, bookings, tickets, and payments |
| **OPERATOR** | Train management, schedules, bookings, and station requests |
| **ADMIN** | User management, station approval, and platform administration |

Each role has a dedicated dashboard with access to authorized features.

---

## 🔄 Booking & Payment Workflow

```text
Search Trains
     |
     ▼
Select Train
     |
     ▼
Create Booking
     |
     ▼
10-Minute Booking Hold
     |
     ▼
SSLCommerz Checkout
     |
     ▼
Payment Verification
     |
     ▼
Booking Confirmation
```

- A temporary booking hold prevents the booking from remaining pending indefinitely.
- Successful payment confirms the booking.
- Unpaid bookings expire after the hold period.

---

## ⚙️ Getting Started

Follow these steps to run the project locally.

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- MongoDB Atlas account
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/raihankabir1952/railway_ticket_booking.git

cd railway_ticket_booking
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd api
npm install
```

Create a `.env` file inside the `api` directory:

```env
DB_USER=your_mongodb_username
DB_PASSWORD=your_mongodb_password

BETTER_AUTH_SECRET=your_better_auth_secret
BETTER_AUTH_URL=http://localhost:5000

SSLCOMMERZ_STORE_ID=your_store_id
SSLCOMMERZ_STORE_PASSWORD=your_store_password
SSLCOMMERZ_STORE_IS_LIVE=false

API_BASE_URL=http://localhost:5000
WEB_URL=http://localhost:3000

GEMINI_API_KEY=your_gemini_api_key
```

Start the backend development server:

```bash
npm run dev
```

Backend URL:

```text
http://localhost:5000
```

### 3. Frontend Setup

Open another terminal:

```bash
cd web
npm install
```

Configure the frontend environment variables according to the existing API configuration.

Start the frontend development server:

```bash
npm run dev
```

Frontend URL:

```text
http://localhost:3000
```

---

## 🎨 UI Design System

The application uses a consistent color palette across its dashboard interfaces.

| Color | Hex Code | Usage |
|---|---|---|
| Primary Navy | `#142B45` | Primary UI |
| Accent Green | `#35C77A` | Actions and highlights |
| Background | `#F4F7FA` | Page background |

The interface is designed to provide a clean, responsive, and user-friendly experience across desktop and mobile devices.

---

## 🔒 Security Considerations

- Keep API credentials and environment variables private.
- Never commit `.env` files to the repository.
- Protect sensitive API endpoints with authentication and authorization.
- Validate incoming data on the backend.
- Perform payment verification on the server side.
- Never trust client-provided role information for authorization.

---

## 🧪 Available Scripts

### Backend (`api`)

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Compile TypeScript |
| `npm start` | Start compiled server |
| `npm run typecheck` | Run TypeScript checks |
| `npm test` | Run backend tests |

### Frontend (`web`)

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production application |
| `npm start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript checks |

---

## 🚧 Project Status

RailWay is an actively developed full-stack project.

Core modules include:

- Authentication and authorization.
- Train and route management.
- Booking management.
- Role-based dashboards.
- Analytics.
- AI railway assistant.

Payment integration and production deployment are still under testing.

---

## 👨‍💻 Developer

<p align="left">
  <strong>Md Raihan Kabir</strong>
  <br />
  Full-Stack Web Developer
</p>

<p align="left">
  <a href="https://github.com/raihankabir1952">
    <img src="https://img.shields.io/badge/GitHub-raihankabir1952-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub" />
  </a>
  <a href="https://raihan-s-portfolio-seven.vercel.app/">
    <img src="https://img.shields.io/badge/Portfolio-Visit-35C77A?style=for-the-badge&logo=vercel&logoColor=white" alt="Portfolio" />
  </a>
</p>

---

<p align="center">
  ⭐ If you find this project interesting, feel free to explore the repository.
  <br /><br />
  <strong>Built with ❤️ using Next.js, Express.js, and MongoDB.</strong>
</p>
