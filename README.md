# JIT Campus Connect

JIT Campus Connect is a full-stack college management and student services portal for Jyothy Institute of Technology. It centralizes admissions, student records, fee payments, and leave applications for students and administrators.

## Features

### Students

- Register and sign in
- Submit admission applications
- View application and admission status
- View fee information and payment history
- Submit leave applications
- Track leave approval status

### Administrators

- Sign in with administrator privileges
- View dashboard statistics
- Manage student admissions
- Approve or reject admissions
- Monitor fee payments
- Approve or reject leave applications
- Manage student account roles

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML5, CSS3, JavaScript, jQuery |
| Backend | Node.js and Express |
| Database | MySQL |
| Authentication | Scrypt password hashing and HMAC session tokens |
| PHP alternative | PHP, PDO, and MySQL |

## Project Structure

```text
public/
  index.html
  css/style.css
  js/app.js

src/
  db/mysqlClient.js
  routes/portalRoutes.js
  utils/

php-backend/
  api/portal.php
  config/db.php
  mysql_schema.sql

data/
  portal-db.json

server.js
package.json
README.md
```

## Prerequisites

- Node.js 18 or newer
- npm
- MySQL 8 or newer
- macOS, Linux, or Windows

## Database Setup

Start MySQL:

```bash
brew services start mysql
```

Create the database and tables:

```bash
mysql -u root < php-backend/mysql_schema.sql
```

Create and configure the application database user:

```bash
mysql -u root
```

```sql
CREATE USER IF NOT EXISTS 'jit_user'@'127.0.0.1'
IDENTIFIED BY 'jit_pass123';

GRANT ALL PRIVILEGES ON jit_college_portal.*
TO 'jit_user'@'127.0.0.1';

FLUSH PRIVILEGES;
EXIT;
```

The database user credentials are development defaults. Use secure credentials before deployment.

## Installation

```bash
npm install
```

## Running the Application

```bash
MYSQL_HOST=127.0.0.1 \
MYSQL_PORT=3306 \
MYSQL_DB=jit_college_portal \
MYSQL_USER=jit_user \
MYSQL_PASS=jit_pass123 \
npm start
```

Open the application at:

```text
http://localhost:3500
```

The application uses MySQL exclusively. It reports a database connection error rather than falling back to local JSON storage when MySQL is unavailable.

## Demo Accounts

| Role | Email | Password |
|---|---|---|
| Administrator | admin@jyothyit.ac.in | Admin@123 |
| Student | aarav.sharma@jyothyit.ac.in | Student@123 |

## Database Tables

- `PortalUsers`
- `Students`
- `StudentProfiles`
- `Admissions`
- `FeePayments`
- `LeaveApplications`

## Main API Endpoints

### Public

- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`

### Protected

- `GET /api/auth/me`
- `GET /api/dashboard`
- `GET /api/admissions`
- `POST /api/admissions`
- `PUT /api/admissions/:applicationNumber`
- `DELETE /api/admissions/:applicationNumber`
- `GET /api/payments`
- `POST /api/payments`
- `GET /api/leaves`
- `POST /api/leaves`
- `PUT /api/leaves/:leaveId/status`
- `DELETE /api/leaves/:leaveId`

## Security Notes

Before deployment:

- Replace all default database passwords
- Set a strong `SESSION_SECRET` environment variable
- Enable HTTPS
- Restrict MySQL access to trusted application hosts
- Configure database backups
- Add API rate limiting and production logging
- Use environment-specific configuration

## Future Improvements

- Document uploads
- Email and SMS notifications
- Exam schedules
- Attendance management
- Academic results
- Real payment gateway integration
- Role-based permissions
- Reports and data exports
- Automated tests
- React or Vue frontend
