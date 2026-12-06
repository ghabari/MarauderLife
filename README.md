# Marauder Life

**Central State University Campus Life App**

Marauder Life is a mobile application designed to improve the student experience at Central State University by bringing campus dining information and campus services into one convenient platform.

## Project Overview

Students can use Marauder Life to explore cafeteria menus, rate food, share reviews, and check the availability of campus services. The goal is to make campus information easier to access while encouraging student engagement and feedback.

## Features

### 1. Campus Dining
- View breakfast, lunch, and dinner menus.
- Browse available cafeteria food items.
- Rate food on a 1–5 star scale.
- Submit written food reviews.
- View average ratings and student recommendations.

### 2. Campus Services
- View campus service availability.
- Check operating hours for campus facilities.
- Follow services to keep track of them.
- Receive in-app alerts when followed services change status.

### 3. Administrator Mode
- Change campus service availability.
- Update services between Open and Closed.
- View updated service information.

### 4. Home Dashboard
- Access the main application features.
- View campus service statuses.
- Navigate between application sections.

## Technologies Used

| Technology | Purpose |
|---|---|
| React Native | Mobile application interface |
| Expo | Mobile development and testing |
| JavaScript | Frontend application logic |
| Python | Backend programming |
| Flask | Backend API |
| SQLite | Database management |
| Git & GitHub | Version control and collaboration |

## Project Structure

```text
MarauderLife/
├── App.js
├── app.json
├── package.json
├── assets/
├── backend/
│   ├── app.py
│   └── marauderlife.db
├── README.md
└── .gitignore
```

## Getting Started

### Prerequisites
- Node.js and npm
- Python 3
- Expo Go (for development testing)
- Visual Studio Code

### Frontend Setup

1. Clone the repository:

```bash
git clone https://github.com/YOUR-USERNAME/MarauderLife.git
```

2. Navigate into the project:

```bash
cd MarauderLife
```

3. Install dependencies:

```bash
npm install
```

4. Start Expo:

```bash
npx expo start
```

5. Scan the QR code using Expo Go.

### Backend Setup

1. Navigate to the backend directory:

```bash
cd backend
```

2. Create a virtual environment:

```bash
python3 -m venv venv
```

3. Activate the environment:

```bash
source venv/bin/activate
```

4. Install backend dependencies:

```bash
pip install flask flask-cors
```

5. Start the Flask server:

```bash
python app.py
```

**Note:** The frontend API address must point to the computer running Flask. The phone and computer must be connected to the same Wi-Fi network during local testing.

## Database

Marauder Life uses SQLite to store application information, including:

- Dining menu items
- Food ratings
- Student reviews
- Campus service statuses
- Followed campus services

## Future Improvements

- Real push notifications for campus service updates.
- Student accounts and authentication.
- Campus news and announcements.
- Lost and found functionality.
- Improved administrator permissions.
- Deployment as a standalone iOS application.

## Project Purpose

This project was developed as part of the CPS 4420 Software Engineering course at Central State University.

**Marauder Life — Your campus, all in one place.**
