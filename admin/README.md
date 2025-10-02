# RASAPIYASA Restaurant Admin Panel

This is the admin panel for the RASAPIYASA Restaurant Management System. It provides interfaces for managing inventory, menu items, reservations, orders, and more.

## Features

- **Dashboard**: Overview of key metrics and recent activities
- **Inventory Management**: Track and manage inventory items
- **Menu Management**: Create and update menu items with inventory linkage
- **Reservation System**: Manage table reservations and waitlist
- **Order Processing**: Process and track customer orders
- **Kitchen Management**: Handle kitchen stock issues
- **Table Management**: View and manage restaurant tables
- **Settings**: System configuration and email templates

## Getting Started

### Prerequisites

- Node.js (v14.0.0 or later)
- npm (v6.0.0 or later)
- RASAPIYASA Server running on port 5000

### Installation

1. Clone the repository
2. Navigate to the admin directory:
   ```
   cd admin
   ```
3. Install dependencies:
   ```
   npm install
   ```
4. Start the development server:
   ```
   npm start
   ```
   This will start the admin panel on port 3001.

### Building for Production

To build the admin panel for production:

```
npm run build
```

The build artifacts will be stored in the `build/` directory.

## Usage

1. Access the admin panel at `http://localhost:3001`
2. Login with your admin credentials
3. Navigate through the sidebar to access different management features

## Default Admin Credentials

For development and testing purposes, you can register a new admin user through the API:

```
POST /api/auth/register
```

with the following JSON body:
```json
{
  "username": "admin",
  "email": "admin@example.com",
  "password": "adminpassword"
}
```

## License

This project is part of the RASAPIYASA Restaurant Management System.

## Acknowledgments

- Built with React, Bootstrap, and various React libraries
- Icons by Feather Icons
- Charts by Chart.js 