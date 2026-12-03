# Kidoo — Nursery Management Dashboard

A web-based administrative interface that helps nursery staff manage accounts, classes, and students, monitor daily alerts, and organize relationships between parents and their children. It brings essential operational tasks together in a single dashboard, with pages and actions available according to the administrator's permissions.

> **Note:** This repository contains the frontend only. The interface connects to API services for authentication, data retrieval, and updates. Therefore, the backend server must be running and its URL must be configured before using real data.

## Administrator Overview

From the sidebar, administrators can access the following sections:

| Section | Features |
|---|---|
| **Dashboard** | Displays a summary for a selected date range, including the number of students, teachers, and parents; temperature alerts; unrecorded meals; classes without teachers; parents without linked children; and expired administrator invitations. It also provides meal-record tracking by class. |
| **Accounts** | View administrator, teacher, and parent accounts; search and filter by role and status; create accounts; send or resend invitations; update email addresses; and activate or deactivate accounts. Deactivating an account does not delete its records. |
| **Admins & Privileges** | Create administrator accounts, review their status, permissions, and audit logs, and update their permissions. The default administrator is protected from modification, and administrators cannot grant permissions they do not possess. |
| **Classes** | Create and edit classes, assign or change teachers, remove teacher assignments, archive or reactivate classes, and navigate to each class's student list. The system supports only one assigned teacher per class at a time. |
| **Students** | View and filter students by class, add students, review their information and linked parents, and transfer them to another class. |
| **Parent Links** | Search for parent accounts and review the children linked to each account. Create or remove parent-child relationships while specifying the relationship type. A child can be linked to more than one parent. |

### Login and Account Activation

- Administrator login using a username or email address and password.
- Account activation through an invitation link, with account details displayed before creating a password.
- Password strength and confirmation validation, with handling for expired or invalid invitations.
- Protection of administrative pages against unauthenticated access, automatic access-token refresh when needed, and session termination when token renewal fails.
- Administrative pages are displayed according to the user's permissions, and sensitive pages verify permissions before loading data.

> Teachers and parents use the dedicated Kidoo application. This interface is intended for nursery administration.

## Technologies

- **React 19** and **React Router** for building the interface and navigating between pages.
- **Create React App** for the development environment and production builds.
- **Fetch API** for communicating with the backend, including authentication and retrying requests after refreshing the access token.
- **React Testing Library** and **Jest** for testing.

## Local Setup

### Requirements

- Node.js and npm.
- A valid API URL and an available backend server.

### Installation

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Create a `.env` file in the project root and configure the API URL:

   ```env
   REACT_APP_API_BASE_URL=https://your-api.example.com
   ```

   Replace the value with the actual backend URL. Do not store secret keys or credentials in frontend environment variables, as values embedded in the browser application can be accessed by users.

3. Start the development server:

   ```bash
   npm start
   ```

   The application usually opens at `http://localhost:3000`.

## Available Scripts

| Command | Description |
|---|---|
| `npm start` | Run the application locally. |
| `npm test -- --watchAll=false` | Run the tests once. |
| `npm run build` | Create a production build in the `build/` directory. |

## Frontend Structure

```text
src/
├── api/                 # API clients and requests
├── components/           # Pages and shared components
├── context/              # Authentication and account management state
├── data/                 # Frontend data transformations and formatting
├── features/
│   ├── auth/             # Authentication and invitation services
│   └── dashboard/        # Dashboard data and summary
├── hook/                 # Shared hooks
└── loading/              # Loading components
```

### Application Routes

| Route | Page |
|---|---|
| `/login` | Login |
| `/activate` and `/activate/:token` | Invitation-based account activation |
| `/dashboard` | Dashboard |
| `/accounts` | Accounts |
| `/admins` | Administrators and permissions |
| `/classes` | Classes |
| `/students` and `/students/:studentId` | Students |
| `/parentlinks` | Parent-child relationships |

## Integration Notes

- The backend URL is read from `REACT_APP_API_BASE_URL`.
- Protected data requests use the access token stored in the session and attempt to refresh it when it expires.
- Account creation and invitations, permission management, classes, students, and parent-child relationships depend on the availability of the corresponding API endpoints and the user's permissions on the backend.
- This repository does not include the backend server or database. Please refer to their configuration and documentation in the separate backend repository.
