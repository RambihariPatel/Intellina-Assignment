# GapFinder AI — AI-Powered Diagnostic Study Assistant

> **Intellina Assignment / Hackathon PS 2026 Reference Implementation**  
> *"Unlike standard chatbots that wait passively for a student to ask questions, GapFinder acts like a study doctor. It ingests course materials, tests understanding with grounded questions, diagnoses exact knowledge gaps, and prescribes an adaptive, time-bound revision plan."*

🌐 **Live Application URL:** [https://intellina-assignment-rizz.onrender.com](https://intellina-assignment-rizz.onrender.com)  
📂 **GitHub Repository:** [https://github.com/RambihariPatel/Intellina-Assignment.git](https://github.com/RambihariPatel/Intellina-Assignment.git)  
🔑 **Demo Credentials:** `student@demo.com` / `demo123`

---

## 🎯 Final Outcome & Core Capabilities

- **User Authentication & Persistent Profiles:** Pre-seeded demo account (`student@demo.com` / `demo123`), persistent SQLite database for documents, syllabus topics, quiz scores, and evolving revision schedules.
- **Document Ingestion & Topic Mapping:** Uploads PDFs and text files (Syllabus, Study Material / Notes, Past Exam Papers). Automatically extracts syllabus hierarchy and links past-paper questions to compute exam weightage.
- **Strict 2-Stage RAG Engine:** Complete architectural separation between **Stage A (Deterministic ChromaDB Vector Retrieval)** and **Stage B (Constrained Synthesis via Google Gemini / Grounded Extractive fallback)**. Every single claim and question cites the exact source file and page.
- **Diagnostic Quiz & Evaluator:** Grounded MCQs displaying source badges (e.g. `Physics_Notes.txt, Page 1`). Automated answer grading with source-grounded explanations.
- **Gap Report (The Core Output):** Medical-style diagnostic report classifying topics into:
  - 🔴 **Weak Tier:** Accuracy < 50% or unattempted high-weightage topics
  - 🟡 **Medium Tier:** Accuracy 50% – 79%
  - 🟢 **Strong Tier:** Accuracy ≥ 80% (Ready for exam)
  - Concise diagnostic findings pinpointing the exact concept missed.
- **Adaptive Revision Plan:** Automatically prioritized using:
  $$\text{Priority} = (1 - \text{Accuracy}) \times \text{Exam\_Weightage}$$
  Generates a day-by-day timetable tailored to the student's available hours and exam timeline. Dynamically updates when the student retakes quizzes.
- **Grounded "Explain This Topic" Tutor:** Side-panel assistant strictly constrained to uploaded study notes (zero outside hallucinations).
- **Progress Tracking Dashboard:** Attempt-over-attempt score growth visualization (e.g. *Attempt 1: 50% → Attempt 2: 100%*).
- **RAG Architecture Inspector:** Live diagnostic modal allowing judges to query the vector store directly and inspect Stage A chunks and metadata.

---

## 🏗️ System Architecture & RAG Pipeline

```
+---------------------------------------------------------------------------------+
|                                 STUDENT INPUTS                                  |
|   • Syllabus (PDF/TXT)    • Study Notes / Chapters    • Past Exam Papers (PDF)  |
+---------------------------------------------------------------------------------+
                                        │
                                        ▼
+---------------------------------------------------------------------------------+
|                       INGESTION & METADATA TAGGING                              |
|   • PyMuPDF page-by-page parsing                                                |
|   • 600-char overlapping chunking with heading & page metadata                  |
|   • ChromaDB vector indexing (user-isolated collections)                        |
+---------------------------------------------------------------------------------+
                                        │
                    ┌───────────────────┴───────────────────┐
                    ▼                                       ▼
       [STAGE A: DETERMINISTIC RETRIEVAL]       [TOPIC MAP & WEIGHTAGE ENGINE]
       • Vector similarity search in ChromaDB    • Syllabus hierarchy extraction
       • Strict filter: doc_type = "notes"       • Past-paper question keyword matching
       • Extracts top-k chunks + citations       • Calculates Topic Exam Weightage
                    │                                       │
                    └───────────────────┬───────────────────┘
                                        ▼
+---------------------------------------------------------------------------------+
|                       [STAGE B: CONSTRAINED GENERATION]                         |
|   • LLM prompt receives ONLY Stage A retrieved chunks                           |
|   • Internet lookups forbidden; must cite exact file & page                     |
|   • Outputs: Diagnostic Quizzes, Medical-Style Gap Analysis, Explanations       |
+---------------------------------------------------------------------------------+
                                        │
                                        ▼
+---------------------------------------------------------------------------------+
|                     GAP REPORT & ADAPTIVE STUDY TREATMENT                       |
|   • Sort topics: Weak (<50%), Medium (50-79%), Strong (80%+)                   |
|   • Priority = (1 - Accuracy) * Exam_Weightage                                  |
|   • Time-bound Daily Revision Schedule                                          |
+---------------------------------------------------------------------------------+
```

---

## ⚡ Quickstart Guide

### 1. Prerequisites
- Python 3.10+
- Node.js 18+
- (Optional) Google Gemini API key. If not provided, GapFinder runs smoothly in local grounded extractive mode, and users can input their API key dynamically in the UI.

### 2. Backend Setup
```bash
# Navigate to backend directory
cd backend

# Create & activate virtual environment (Windows PowerShell)
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Install dependencies
pip install -r requirements.txt

# Start FastAPI server
python -m uvicorn main:app --reload --port 8000
```
Backend API interactive documentation is available at: `http://localhost:8000/docs`

### 3. Frontend Setup
```bash
# In a separate terminal, navigate to frontend
cd frontend

# Install packages
npm install

# Start Vite development server
npm run dev
```
Open `http://localhost:5173` in your browser.

> **Single-Server Production Mode:** You can also run `npm run build` inside `frontend/`. The FastAPI backend will automatically serve the built SPA directly at `http://localhost:8000/` without needing a separate frontend server!

---

## 🔑 Demo Login Credentials

The application auto-seeds a sample course pack (Thermodynamics, Electromagnetism, Quantum Mechanics with syllabus, study notes, and past paper questions) upon first launch:

| Field | Value |
|---|---|
| **Email** | `student@demo.com` |
| **Password** | `demo123` |

*You can also register a new account anytime with any email and password.*

---

## 📁 Repository Structure

```
Intellina-Assignment/
├── backend/
│   ├── main.py                  # FastAPI entry point, CORS, routes & SPA static mount
│   ├── database.py              # SQLite models (User, Document, Topic, QuizAttempt, RevisionPlan)
│   ├── models.py                # Pydantic validation schemas
│   ├── auth.py                  # JWT authentication & bcrypt password hashing
│   ├── ingestion.py             # PyMuPDF parser, chunker & ChromaDB vector upsert
│   ├── rag_engine.py            # Separated Stage A (Retrieval) and Stage B (Generation)
│   ├── diagnostic.py            # Topic mapping, quiz generation, grading, gap classification
│   ├── seed_demo.py             # Demo user & course pack seeder
│   └── requirements.txt         # Backend Python dependencies
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Login.jsx        # Demo login & registration page
│   │   │   ├── Upload.jsx       # Document ingestion & topic map manager
│   │   │   ├── Quiz.jsx         # Grounded diagnostic quiz with source citations
│   │   │   ├── GapReport.jsx    # Core output: Weak/Medium/Strong diagnosis
│   │   │   ├── RevisionPlan.jsx # Time-bound adaptive study schedule
│   │   │   └── Dashboard.jsx    # Attempt-over-attempt score growth charts
│   │   ├── components/
│   │   │   ├── TopicChat.jsx    # Strictly grounded "Explain this topic" sidebar
│   │   │   └── RAGInspectorModal.jsx # Live Stage A vs Stage B inspection tool for judges
│   │   ├── api.js               # Centralized fetch wrapper with JWT & API key headers
│   │   ├── App.jsx              # Main tab navigation and layout
│   │   └── index.css            # Tailwind CSS styling
│   ├── package.json
│   └── vite.config.js
├── storage/
│   ├── uploads/                 # Uploaded files
│   ├── chroma_db/               # Persistent ChromaDB vector store
│   └── study_app.db             # Relational SQLite database
├── .env.example
├── .gitignore
└── README.md
```

---

## 🧪 Testing the Core Diagnostic Loop

1. **Sign In:** Use the pre-seeded credentials `student@demo.com` / `demo123`.
2. **Review Course Ingestion:** Go to **Course Ingestion** to see the 3 seeded sample documents and the 3 auto-mapped syllabus topics with their exam weightage.
3. **Take Diagnostic Quiz:** Switch to **Diagnostic Quiz**, pick *Thermodynamics*, and click **Start Diagnostic Quiz**. Notice the source citations (`Physics_Notes.txt, Page 1`) tagged to each question.
4. **Submit & Inspect Diagnosis:** Submit answers to view immediate accuracy, right/wrong feedback, cited explanations, and the generated medical-style diagnostic reason.
5. **Inspect Gap Report:** Go to **Gap Report** to observe the topic automatically classified into Weak, Medium, or Strong.
6. **Adaptive Revision Plan:** Navigate to **Revision Plan**, adjust days until exam (e.g., 5 days) and daily hours (e.g., 2 hrs), and watch the algorithm prioritize weak, high-weightage topics first.
7. **Retest & Adapt:** Take another quiz on the weak topic, score higher, and see the Gap Report and Revision Plan automatically adjust!
8. **Explain Topic & RAG Inspector:** Click **Explain Topic** on the navbar to chat with the strictly grounded tutor, or open **RAG Inspector** to inspect vector retrieval for any query.

---

## 🚀 Live Deployment Guide

The application is structured for instant 1-click cloud deployment:

### Deploying to Render / Railway / Fly.io:
1. Push this repository to GitHub:
   ```bash
   git push -u origin main
   ```
2. In Render / Railway, create a new **Web Service** connected to your repository.
3. **Build Command:**
   ```bash
   cd frontend && npm install && npm run build && cd ../backend && pip install -r requirements.txt
   ```
4. **Start Command:**
   ```bash
   cd backend && python -m uvicorn main:app --host 0.0.0.0 --port $PORT
   ```
5. Environment Variables:
   - `GEMINI_API_KEY`: *(Your Google Gemini API Key)*
   - `JWT_SECRET_KEY`: *(Any secure random string)*
   - `DATABASE_URL`: `sqlite:///./storage/study_app.db`

Because FastAPI mounts and serves `frontend/dist`, both the frontend and backend run seamlessly together on a single web service.
