# 🚆 RailWay | Train Ticket Booking System

<p align="center">
  A Full-Stack Railway Ticket Booking Platform
  <br />
  Search Trains • Book Tickets • Manage Railway Operations
</p>

<p align="center">
  <a href="https://railway-ticket-booking-5z8k.vercel.app/">
    <img src="https://img.shields.io/badge/🚀_VISIT_LIVE_WEBSITE-Click_Here-success?style=for-the-badge&logo=vercel&logoColor=white" alt="Visit Live Website" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/raihankabir1952/railway_ticket_booking">GitHub Repository</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/Express.js-5-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express.js" />
  <img src="https://img.shields.io/badge/MongoDB-Database-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/TypeScript-Language-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
</p>

---
---

## 📸 Project Screenshots

### 🏠 Homepage
![Homepage](./web/screenshots/homepage.png)

### 🚆 Train Search
![Train Search](./web/screenshots/train-search.png)

### 💺 Seat Selection
![Seat Selection](./web/screenshots/seat-selection.png)

### 👤 Passenger Dashboard
![Passenger Dashboard](./web/screenshots/passenger-dashboard.png)

### 🙋🏽‍♂️ Operator Dashboard
![Operator Dashboard](./web/screenshots/operator-dashboard.png)

### ⚙️ Admin Dashboard
![Admin Dashboard](./web/screenshots/admin-dashboard.png)

### 💳 Payment
![Payment](./web/screenshots/payment.png)

### 📰 My Tickets
![My Tickets](./web/screenshots/my-ticket.png)

### 🚆 All Train
![All Train](./web/screenshots/all_train.png)

---

## 📌 Project Overview

RailWay is a full-stack train ticket booking platform designed to simplify railway ticket reservations and railway operations.

Users can search for available trains, check schedules, select seats, book tickets, and complete payments through an integrated payment gateway.

The platform also provides dedicated dashboards for passengers, operators, and administrators to manage their respective activities.

## ✨ Key Features

### 👤 Authentication & User Management
- Secure authentication using Better Auth.
- User registration and login.
- Role-based access control.
- Separate dashboards for different user roles.
- User profile management.

### 🚆 Train & Schedule Management
- Browse available trains.
- Search trains based on travel information.
- View train schedules and details.
- Manage train information and schedules.
- Manage coach and seat inventory.

### 🎫 Ticket Booking
- Search available journeys.
- View available coaches and seats.
- Select seats for booking.
- Calculate ticket prices.
- Create and manage bookings.
- View booking information.

### 💳 Payment Integration
- Integrated SSLCommerz payment gateway.
- Secure payment processing.
- Payment success and failure handling.
- Payment status tracking.

### 📊 Dashboard & Railway Operations
- Passenger dashboard.
- Operator dashboard.
- Admin dashboard.
- Role-based management features.
- Booking and railway operation management.

### 🤖 AI Integration
- Gemini API integration for AI-powered functionality.

## 👥 User Roles

| Role | Responsibilities |
|---|---|
| PASSENGER | Search trains, book tickets, make payments and manage bookings. |
| OPERATOR | Manage assigned railway operations and related activities. |
| ADMIN | Manage users and oversee railway platform operations. |

## 🛠️ Technology Stack

### Frontend
- Next.js 16
- React
- TypeScript
- Tailwind CSS
- Shadcn UI

### Backend
- Node.js
- Express.js 5
- TypeScript
- MongoDB Native Driver
- Better Auth

### Database
- MongoDB

### Payment Gateway
- SSLCommerz

### AI Integration
- Google Gemini API

### Deployment
- Vercel

## 🏗️ Project Architecture

The application follows a separate frontend and backend architecture.

- **Frontend:** Next.js application responsible for the user interface and client-side interactions.
- **Backend:** Express.js REST API responsible for business logic, authentication, and data management.
- **Database:** MongoDB stores application data.
- **Authentication:** Better Auth manages user authentication and sessions.

### Architecture Diagram

Explore the project architecture:

<p align="center">
  <a href="https://gitdiagram.com/raihankabir1952/railway_ticket_booking">
    <img src="https://img.shields.io/badge/📐_EXPLORE_PROJECT_ARCHITECTURE-View_Diagram-blue?style=for-the-badge" alt="Explore Project Architecture" />
  </a>
</p>

## 📂 Project Structure

```text
railway_ticket_booking/
│
├── api/                       # Backend application
│   └── src/
│       ├── config/            # Database configuration
│       ├── lib/               # Shared libraries and authentication
│       ├── middlewares/       # API middlewares
│       ├── modules/           # Backend feature modules
│       ├── routes/            # API routes
│       └── index.ts           # Backend entry point
│
├── web/                       # Frontend application
│   ├── app/                   # Next.js App Router pages
│   ├── components/            # Reusable UI components
│   ├── hooks/                 # Custom React hooks
│   ├── lib/                   # Utilities and configurations
│   └── public/                # Static assets
│
└── README.md
```

## ⚙️ Installation & Setup

Follow these steps to run the project locally.

### 1. Clone the Repository

```bash
git clone https://github.com/raihankabir1952/railway_ticket_booking.git

cd railway_ticket_booking
```

### 2. Backend Setup

```bash
cd api

npm install
```

Create a `.env` file inside the `api` directory:

```env
PORT=5000

# Set MONGODB_URI (or DATABASE_URL), OR both DB_USER and DB_PASSWORD.
DB_USER=your_mongodb_username
DB_PASSWORD=your_mongodb_password
MONGODB_DB_NAME=railwayDB

BETTER_AUTH_SECRET=your_better_auth_secret
BETTER_AUTH_URL=http://localhost:5000

API_BASE_URL=http://localhost:5000
WEB_URL=http://localhost:3000
FRONTEND_URL=http://localhost:3000

SSLCOMMERZ_STORE_ID=your_store_id
SSLCOMMERZ_STORE_PASSWORD=your_store_password
SSLCOMMERZ_STORE_IS_LIVE=false

GEMINI_API_KEY=your_gemini_api_key
```

The full backend variable list (including optional JWT overrides) is in
`api/.env.example`.

Start the backend server:

```bash
npm run dev
```

Backend runs at:

```text
http://localhost:5000
```

### 3. Frontend Setup

Open another terminal:

```bash
cd web

npm install
```

Create a `.env.local` file inside the `web` directory:

```env
BACKEND_URL=http://localhost:5000
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

See `web/.env.example` for the same variables. For production, point the URLs
at the deployed frontend and backend origins; do not use localhost values in
Vercel environment variables.

Start the frontend development server:

```bash
npm run dev
```

Frontend runs at:

```text
http://localhost:3000
```

## 🌐 Live Deployment

| Application | URL |
|---|---|
| Frontend | [RailWay Live Website](https://railway-ticket-booking-5z8k.vercel.app/) |
| Backend | [RailWay API](https://railway-ticket-booking-one.vercel.app/) |
| GitHub | [Source Code](https://github.com/raihankabir1952/railway_ticket_booking) |
| Architecture | [GitDiagram](https://gitdiagram.com/raihankabir1952/railway_ticket_booking) |

## 🔐 Security

- Better Auth-managed authentication and sessions.
- Role-based access control.
- Protected backend API routes.
- Environment variables for sensitive configuration.
- Server-side validation for application operations.
- Secure payment gateway integration.

## 🚀 Future Improvements

- Real-time seat availability updates.
- Email notifications for booking and payment updates.
- Improved booking history and reporting.
- Enhanced railway operation management.
- More advanced AI-powered features.

## 👨‍💻 Developer

**Md Raihan Kabir**

BSc in Computer Science & Engineering

- GitHub: [raihankabir1952](https://github.com/raihankabir1952)
- Portfolio: [Visit Portfolio](https://raihan-s-portfolio-seven.vercel.app/)

---

<p align="center">
  Made with ❤️ by Raihan
</p>
