# Virtual Assistant

An AI-powered voice-enabled Virtual Assistant built with the MERN stack (React, Express, MongoDB, Node.js), browser Web Speech APIs, Cloudinary, and the Google Gemini API. Users can register/sign in, customize their assistant's name and avatar, speak commands prefixed by the assistant's name, receive spoken voice responses, and trigger browser actions (Google Search, YouTube Search/Play, Calculator, Weather, Instagram, Facebook, Date/Time).

---

## Features

- **Wake-Word Voice Recognition:** Continuously listens via the browser `SpeechRecognition` / `webkitSpeechRecognition` API and activates when the configured `assistantName` is spoken.
- **Natural Voice Replies (TTS):** Speaks AI responses aloud using the browser `SpeechSynthesis` API with voice fallback and click-to-unlock handling if browser autoplay blocks speech.
- **AI Intent Classification & Responses:** Uses Google Gemini (`generateContent`) to classify commands into structured JSON intents (`general`, `google-search`, `youtube-search`, `youtube-play`, `get-time`, `get-date`, `get-day`, `get-month`, `calculator-open`, `instagram-open`, `facebook-open`, `weather-show`) alongside a short voice-friendly reply.
- **Browser Action Automation:** Opens Google search queries, YouTube search results, calculator, weather, Instagram, or Facebook directly in new tabs based on the detected intent.
- **Assistant Customization & History:** Choose a preset avatar or upload a custom image (stored via Multer + Cloudinary), set a custom assistant name, and view command history.
- **Cookie-Based JWT Authentication:** Sign up, sign in, and log out with `bcryptjs` password hashing and `httpOnly` JWT cookies.

---

## Architecture Flow

### System Architecture

```mermaid
flowchart TD
    User["User (Microphone & Speakers)"] -->|Voice Input| WebSpeech["Web Speech API (SpeechRecognition)"]
    WebSpeech -->|"Transcript with assistantName"| ReactApp["React Frontend (Home.jsx & UserContext.jsx)"]
    ReactApp -->|"POST /api/user/asktoassistant (withCredentials)"| ExpressAPI["Express Backend (index.js)"]
    ExpressAPI -->|Verify JWT Cookie| AuthMW["isAuth Middleware (isAuth.js)"]
    AuthMW --> Controller["User Controller (user.controllers.js)"]
    Controller -->|"Load User & Save History"| MongoDB[("MongoDB Atlas (User Model)")]
    Controller -->|Prompt + Command| GeminiClient["Gemini Service (gemini.js)"]
    GeminiClient -->|HTTPS POST| GeminiAPI["Google Gemini API (generateContent)"]
    GeminiAPI -->|"Structured JSON (type, userInput, response)"| Controller
    Controller -->|"Format Date/Time or Forward Intent"| ReactApp
    ReactApp -->|"Speak Response"| TTS["Web Speech Synthesis (SpeechSynthesisUtterance)"]
    TTS -->|Audio Output| User
    ReactApp -->|"Open Search / App URL"| BrowserTabs["New Browser Tab"]
```

### Voice Request Sequence

```mermaid
sequenceDiagram
    participant U as User
    participant FE as "Frontend (Home.jsx)"
    participant BE as "Backend (/api/user/asktoassistant)"
    participant DB as "MongoDB (User)"
    participant AI as "Google Gemini API"

    U->>FE: Speaks "<assistantName> <question>"
    FE->>FE: Match wake word & pause SpeechRecognition
    FE->>BE: POST /api/user/asktoassistant { command }
    BE->>BE: isAuth verifies JWT cookie -> req.userId
    BE->>DB: Find user & append command to history
    BE->>AI: POST generateContent with intent prompt
    AI-->>BE: JSON { type, userInput, response }
    BE-->>FE: Return processed response JSON
    FE->>FE: Speak response via SpeechSynthesis
    FE->>FE: Execute browser action if applicable
    FE->>FE: Restart SpeechRecognition after TTS ends
```

### Step-by-Step Flow

1. **Authentication & Setup:**
   - Users sign up (`/api/auth/signup`) or sign in (`/api/auth/signin`), receiving an `httpOnly` JWT cookie (`token`).
   - On app load, `UserContext.jsx` fetches `/api/user/current` to restore the session.
   - If `assistantName` or `assistantImage` is not yet configured, `App.jsx` redirects to `/customize` → `/customize2`, which saves the chosen name and avatar (uploading custom files via Multer to Cloudinary) through `POST /api/user/update`.
2. **Listening & Wake-Word Detection (`frontend/src/pages/Home.jsx`):**
   - `SpeechRecognition` runs continuously in `Home.jsx` with a single debounced restart scheduler (`scheduleRestart`) to avoid duplicate start loops on `no-speech`/`onend`.
   - When `onresult` detects `userData.assistantName` in the transcript, recognition pauses and calls `getGeminiResponse(transcript)`.
3. **Intent Parsing & Response Generation (`backend/`):**
   - `isAuth` validates the JWT cookie and attaches `req.userId`.
   - `askToAssistant` persists the command to `user.history` in MongoDB and delegates to `geminiResponse()` in `backend/gemini.js`.
   - `geminiResponse()` calls `GEMINI_API_URL` and returns a JSON payload containing `type`, `userInput`, and `response`.
   - Date/time intents (`get-date`, `get-time`, `get-day`, `get-month`) are formatted on the server with `moment`; search/open/general intents are returned directly.
4. **Voice Output & Actions:**
   - `Home.jsx` speaks `data.response` using `window.speechSynthesis`, opens any matching external tab (`google-search`, `youtube-search`, `youtube-play`, `calculator-open`, `instagram-open`, `facebook-open`, `weather-show`), and restarts `SpeechRecognition` once speaking finishes.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 6, React Router DOM 7, Tailwind CSS 4, Axios, React Icons, Web Speech API (`SpeechRecognition` & `SpeechSynthesis`) |
| **Backend** | Node.js, Express 5, Mongoose 8, JWT (`jsonwebtoken`), `bcryptjs`, `cookie-parser`, `cors`, `dotenv`, `moment`, `multer` |
| **Database & Storage** | MongoDB Atlas, Cloudinary |
| **AI Integration** | Google Gemini REST API (`generateContent`) |

---

## Project Structure

```text
.
├── .gitignore
├── README.md
├── backend/
│   ├── config/
│   │   ├── cloudinary.js       # Cloudinary upload helper
│   │   ├── db.js               # MongoDB connection
│   │   └── token.js            # JWT token generator
│   ├── controllers/
│   │   ├── auth.controllers.js # SignUp, Login, LogOut
│   │   └── user.controllers.js # Current user, update assistant, askToAssistant
│   ├── middlewares/
│   │   ├── isAuth.js           # JWT cookie verification middleware
│   │   └── multer.js           # Disk upload middleware for avatar images
│   ├── models/
│   │   └── user.model.js       # User schema (name, email, password, assistant, history)
│   ├── routes/
│   │   ├── auth.routes.js      # /api/auth/*
│   │   └── user.routes.js      # /api/user/*
│   ├── gemini.js               # Gemini API client & prompt builder
│   ├── index.js                # Express app entrypoint
│   └── package.json
└── frontend/
    ├── src/
    │   ├── assets/             # Preset assistant images & animations
    │   ├── components/
    │   │   └── Card.jsx        # Avatar selection card
    │   ├── context/
    │   │   └── UserContext.jsx # Auth state & API helpers
    │   ├── pages/
    │   │   ├── Customize.jsx   # Avatar selection / upload page
    │   │   ├── Customize2.jsx  # Assistant name setup page
    │   │   ├── Home.jsx        # Voice assistant interface
    │   │   ├── SignIn.jsx      # Sign-in page
    │   │   └── SignUp.jsx      # Sign-up page
    │   ├── App.jsx             # Route configuration
    │   └── main.jsx
    ├── index.html
    ├── package.json
    └── vite.config.js
```

---

## API Endpoints

### Auth (`/api/auth`)
- `POST /api/auth/signup` — Create a new user account and set JWT cookie
- `POST /api/auth/signin` — Authenticate user and set JWT cookie
- `GET /api/auth/logout` — Clear JWT cookie

### User & Assistant (`/api/user`, protected by `isAuth`)
- `GET /api/user/current` — Get authenticated user details
- `POST /api/user/update` — Update `assistantName` and `assistantImage` (supports file upload)
- `POST /api/user/asktoassistant` — Process voice command via Gemini and return intent + spoken response

---

## Environment Variables

Create `backend/.env` with your own credentials (never commit `.env`):

```env
PORT=8000
MONGODB_URL=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<db_name>
JWT_SECRET=<your_jwt_secret>
FRONTEND_URL=http://localhost:5173
CLOUDINARY_CLOUD_NAME=<your_cloud_name>
CLOUDINARY_API_KEY=<your_api_key>
CLOUDINARY_API_SECRET=<your_api_secret>
GEMINI_API_KEY=<your_gemini_api_key>
GEMINI_API_URL=https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=<your_gemini_api_key>
```

For production frontend builds (e.g. Render Static Site), set `frontend/.env` or your hosting environment variable:

```env
VITE_SERVER_URL=https://your-backend-url.onrender.com
```

---

## Local Setup & Running

### 1. Clone the repository
```bash
git clone https://github.com/AarkeshSharma79/Virtual_Assistant.git
cd Virtual_Assistant
```

### 2. Start the Backend
```bash
cd backend
npm install
npm run dev
```
The backend starts on `http://localhost:8000`.

### 3. Start the Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in Chrome or Edge, allow microphone permissions, and say your assistant's name followed by your question.
