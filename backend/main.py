import os
import sys

# Ensure backend directory is in sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import json
import shutil
from contextlib import asynccontextmanager
from typing import Optional
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from database import init_db, get_db, SessionLocal, User, Document, Topic, QuizAttempt, RevisionPlan
from models import (
    UserRegister,
    UserLogin,
    TokenResponse,
    QuizGenerateRequest,
    QuizSubmitRequest,
    RevisionPlanRequest,
    ChatRequest,
)
from auth import hash_password, verify_password, create_access_token, get_current_user
from ingestion import ingest_file_to_chroma
from rag_engine import retrieve_topic_context, answer_topic_question, resolve_api_key
from diagnostic import (
    build_topic_map_and_weightage,
    generate_diagnostic_quiz,
    evaluate_quiz_submission,
    generate_adaptive_revision_plan,
)
from seed_demo import seed_demo_data


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        seed_demo_data(db)
    except Exception as e:
        print(f"[Lifespan Notice] Seeding warning: {e}")
    finally:
        db.close()
    yield


app = FastAPI(
    title="GapFinder AI — Diagnostic Study Assistant",
    description="AI-powered study doctor with strict 2-stage RAG, citations, gap diagnosis, and adaptive revision planning.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check(x_gemini_api_key: Optional[str] = Header(default=None)):
    return {
        "status": "ok",
        "gemini_configured": resolve_api_key(x_gemini_api_key) is not None,
    }


# ------------------------------------------------------------------------------
# Auth Endpoints
# ------------------------------------------------------------------------------
@app.post("/api/auth/register", response_model=TokenResponse)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user = User(
        email=payload.email,
        name=payload.name,
        hashed_password=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token({"sub": str(user.id)})
    return TokenResponse(
        access_token=token,
        user={"id": user.id, "email": user.email, "name": user.name},
    )


@app.post("/api/auth/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token({"sub": str(user.id)})
    return TokenResponse(
        access_token=token,
        user={"id": user.id, "email": user.email, "name": user.name},
    )


@app.get("/api/auth/me")
def get_me(current_user: User = Depends(get_current_user)):
    return {"id": current_user.id, "email": current_user.email, "name": current_user.name}


# ------------------------------------------------------------------------------
# Document Ingestion & Topic Map
# ------------------------------------------------------------------------------
@app.get("/api/documents")
def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    docs = db.query(Document).filter(Document.user_id == current_user.id).order_by(Document.uploaded_at.desc()).all()
    return [
        {
            "id": d.id,
            "filename": d.filename,
            "doc_type": d.doc_type,
            "chunk_count": d.chunk_count,
            "uploaded_at": d.uploaded_at.isoformat() if d.uploaded_at else None,
        }
        for d in docs
    ]


@app.post("/api/documents/upload")
async def upload_document(
    file: UploadFile = File(...),
    doc_type: str = Form(...),  # "syllabus" | "notes" | "past_paper"
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    x_gemini_api_key: Optional[str] = Header(default=None),
):
    if doc_type not in ("syllabus", "notes", "past_paper"):
        raise HTTPException(status_code=400, detail="doc_type must be 'syllabus', 'notes', or 'past_paper'")

    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in (".pdf", ".txt"):
        raise HTTPException(status_code=400, detail="Only .pdf and .txt files are supported")

    upload_dir = os.getenv("UPLOAD_DIR", "./storage/uploads")
    os.makedirs(upload_dir, exist_ok=True)
    safe_name = os.path.basename(file.filename or "document.txt")
    dest_path = os.path.join(upload_dir, f"u{current_user.id}_{safe_name}")

    with open(dest_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    chunk_count = ingest_file_to_chroma(dest_path, safe_name, doc_type, current_user.id)
    doc = Document(
        user_id=current_user.id,
        filename=safe_name,
        doc_type=doc_type,
        file_path=dest_path,
        chunk_count=chunk_count,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    # Rebuild topic map automatically when syllabus or past_paper is uploaded
    if doc_type in ("syllabus", "past_paper"):
        build_topic_map_and_weightage(db, current_user.id, api_key=x_gemini_api_key)

    return {
        "id": doc.id,
        "filename": doc.filename,
        "doc_type": doc.doc_type,
        "chunk_count": doc.chunk_count,
    }


@app.post("/api/topics/rebuild")
def rebuild_topics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    x_gemini_api_key: Optional[str] = Header(default=None),
):
    topics = build_topic_map_and_weightage(db, current_user.id, api_key=x_gemini_api_key)
    return {"count": len(topics)}


@app.get("/api/topics")
def list_topics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    topics = db.query(Topic).filter(Topic.user_id == current_user.id).order_by(Topic.exam_weightage.desc()).all()
    return [
        {
            "id": t.id,
            "name": t.name,
            "subtopics": json.loads(t.subtopics_json or "[]"),
            "past_paper_frequency": t.past_paper_frequency,
            "exam_weightage": t.exam_weightage,
            "latest_accuracy": t.latest_accuracy,
            "status": t.status,
            "diagnostic_reason": t.diagnostic_reason,
        }
        for t in topics
    ]


# ------------------------------------------------------------------------------
# Diagnostic Quiz & Evaluation
# ------------------------------------------------------------------------------
@app.post("/api/quiz/generate")
def generate_quiz(
    payload: QuizGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    x_gemini_api_key: Optional[str] = Header(default=None),
):
    topic = db.query(Topic).filter(Topic.id == payload.topic_id, Topic.user_id == current_user.id).first()
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")
    return generate_diagnostic_quiz(
        user_id=current_user.id,
        topic=topic,
        num_questions=payload.num_questions,
        api_key=x_gemini_api_key,
    )


@app.post("/api/quiz/submit")
def submit_quiz(
    payload: QuizSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    x_gemini_api_key: Optional[str] = Header(default=None),
):
    topic = db.query(Topic).filter(Topic.id == payload.topic_id, Topic.user_id == current_user.id).first()
    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")
    answers_dicts = [a.model_dump() for a in payload.answers]
    return evaluate_quiz_submission(
        db=db,
        user_id=current_user.id,
        topic=topic,
        questions=payload.questions,
        answers=answers_dicts,
        api_key=x_gemini_api_key,
    )


# ------------------------------------------------------------------------------
# Gap Report & Adaptive Revision Plan
# ------------------------------------------------------------------------------
@app.get("/api/gap-report")
def get_gap_report(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    topics = db.query(Topic).filter(Topic.user_id == current_user.id).all()
    order = {"Weak": 0, "Medium": 1, "Unattempted": 2, "Strong": 3}
    sorted_topics = sorted(
        topics,
        key=lambda t: (order.get(t.status, 4), -(t.exam_weightage or 1.0)),
    )
    items = [
        {
            "id": t.id,
            "name": t.name,
            "subtopics": json.loads(t.subtopics_json or "[]"),
            "past_paper_frequency": t.past_paper_frequency,
            "exam_weightage": t.exam_weightage,
            "latest_accuracy": t.latest_accuracy,
            "status": t.status,
            "diagnostic_reason": t.diagnostic_reason,
        }
        for t in sorted_topics
    ]
    summary = {
        "weak_count": sum(1 for t in items if t["status"] == "Weak"),
        "medium_count": sum(1 for t in items if t["status"] == "Medium"),
        "strong_count": sum(1 for t in items if t["status"] == "Strong"),
        "unattempted_count": sum(1 for t in items if t["status"] == "Unattempted"),
    }
    return {"summary": summary, "topics": items}


@app.post("/api/revision-plan/generate")
def create_revision_plan(
    payload: RevisionPlanRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    x_gemini_api_key: Optional[str] = Header(default=None),
):
    return generate_adaptive_revision_plan(
        db=db,
        user_id=current_user.id,
        days_available=payload.days_available,
        hours_per_day=payload.hours_per_day,
        api_key=x_gemini_api_key,
    )


@app.get("/api/revision-plan/latest")
def get_latest_revision_plan(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plan = (
        db.query(RevisionPlan)
        .filter(RevisionPlan.user_id == current_user.id)
        .order_by(RevisionPlan.created_at.desc())
        .first()
    )
    if not plan:
        return generate_adaptive_revision_plan(db, current_user.id, days_available=5, hours_per_day=2.0)
    return json.loads(plan.plan_json)


# ------------------------------------------------------------------------------
# Grounded Chat & Progress Dashboard & RAG Inspector
# ------------------------------------------------------------------------------
@app.post("/api/chat")
def grounded_topic_chat(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    x_gemini_api_key: Optional[str] = Header(default=None),
):
    return answer_topic_question(
        user_id=current_user.id,
        topic_name=payload.topic_name,
        question=payload.question,
        api_key=x_gemini_api_key,
    )


@app.get("/api/dashboard")
def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    attempts = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.user_id == current_user.id)
        .order_by(QuizAttempt.created_at.asc())
        .all()
    )
    topics = db.query(Topic).filter(Topic.user_id == current_user.id).all()
    docs = db.query(Document).filter(Document.user_id == current_user.id).count()

    history = [
        {
            "attempt_id": a.id,
            "topic_name": a.topic_name,
            "score": a.score,
            "total_questions": a.total_questions,
            "accuracy_pct": round(a.accuracy * 100, 1),
            "created_at": a.created_at.isoformat() if a.created_at else None,
        }
        for a in attempts
    ]
    return {
        "total_documents": docs,
        "total_topics": len(topics),
        "total_attempts": len(attempts),
        "history": history,
    }


@app.get("/api/rag-inspector")
def rag_inspector(
    query: str,
    doc_type: str = "notes",
    current_user: User = Depends(get_current_user),
):
    """Exposes Stage A (Retrieval) directly so judges can verify separation from Stage B."""
    chunks = retrieve_topic_context(user_id=current_user.id, query=query, doc_type=doc_type, top_k=4)
    return {"stage": "Stage A: Deterministic Vector Retrieval", "query": query, "doc_type": doc_type, "chunks": chunks}


# Serve built React frontend in production if present
FRONTEND_DIST = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))
if os.path.isdir(FRONTEND_DIST):
    app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND_DIST, "assets")), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        index_file = os.path.join(FRONTEND_DIST, "index.html")
        if os.path.isfile(index_file):
            return FileResponse(index_file)
        raise HTTPException(status_code=404, detail="Frontend not built")
