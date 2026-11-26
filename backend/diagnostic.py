import json
import re
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from database import Topic, QuizAttempt, RevisionPlan
from rag_engine import (
    retrieve_topic_context,
    get_all_chunks_by_type,
    generate_with_gemini,
)


def _safe_parse_json(raw: Optional[str], default: Any) -> Any:
    if not raw:
        return default
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        return json.loads(cleaned)
    except Exception:
        return default


def classify_topic_status(accuracy: Optional[float], exam_weightage: float = 1.0) -> str:
    if accuracy is None:
        return "Weak" if exam_weightage >= 1.5 else "Unattempted"
    if accuracy < 0.50:
        return "Weak"
    if accuracy < 0.80:
        return "Medium"
    return "Strong"


def build_topic_map_and_weightage(
    db: Session,
    user_id: int,
    api_key: Optional[str] = None,
) -> List[Topic]:
    """
    Step 3: Extract hierarchical Syllabus Topics & Subtopics, then match
    Past Paper questions to topics via keyword/vector similarity to compute
    past_paper_frequency and exam_weightage.
    """
    syllabus_chunks = get_all_chunks_by_type(user_id, "syllabus")
    if not syllabus_chunks:
        return db.query(Topic).filter(Topic.user_id == user_id).all()

    syllabus_text = "\n\n".join([c["content"] for c in syllabus_chunks[:12]])
    prompt = f"""Extract a clean list of main syllabus topics and their subtopics from the syllabus text below.
Return ONLY valid JSON as an array of objects with keys: "name" (string) and "subtopics" (array of strings).
Limit to 3 to 8 core topics.

Syllabus Text:
{syllabus_text}
"""
    raw_json = generate_with_gemini(prompt, api_key=api_key, json_mode=True)
    extracted = _safe_parse_json(raw_json, None)

    if not isinstance(extracted, list) or not extracted:
        # Deterministic fallback parser for syllabus lines
        extracted = []
        current_topic = None
        for line in syllabus_text.splitlines():
            clean = line.strip()
            if not clean:
                continue
            if re.match(r"^(Unit|Module|Chapter|\d+\.)\s+", clean, re.I) or clean.endswith(":"):
                name = re.sub(r"^(?:Unit|Module|Chapter)\s*\d*\s*[:\-]?\s*", "", clean, flags=re.I)
                name = re.sub(r"^\d+\.\s*", "", name).rstrip(":").strip()
                if name and len(name) > 2:
                    current_topic = {"name": name[:80], "subtopics": []}
                    extracted.append(current_topic)
            elif current_topic and (clean.startswith("-") or clean.startswith("•") or clean.startswith("*")):
                sub = clean.lstrip("-•* ").strip()
                if sub:
                    current_topic["subtopics"].append(sub[:80])
        if not extracted:
            extracted = [{"name": "Core Course Concepts", "subtopics": ["Fundamentals", "Applications"]}]

    # Past-paper frequency mapping
    past_chunks = get_all_chunks_by_type(user_id, "past_paper")
    past_text = "\n".join([c["content"] for c in past_chunks])
    past_lines = [l.strip() for l in past_text.splitlines() if len(l.strip()) > 15]

    # Clear old topics for fresh map (or preserve existing attempts if names match)
    existing_by_name = {
        t.name.lower(): t for t in db.query(Topic).filter(Topic.user_id == user_id).all()
    }

    saved_topics: List[Topic] = []
    for item in extracted:
        t_name = str(item.get("name", "Unnamed Topic")).strip()
        subtopics = item.get("subtopics", [])
        if not isinstance(subtopics, list):
            subtopics = []

        # Count past paper matches using topic + subtopic keywords
        keywords = [w.lower() for w in re.findall(r"[A-Za-z]{4,}", t_name)]
        for s in subtopics:
            keywords.extend([w.lower() for w in re.findall(r"[A-Za-z]{4,}", str(s))])
        keywords = list(set(keywords))

        freq = 0
        for line in past_lines:
            low = line.lower()
            if any(kw in low for kw in keywords):
                freq += 1

        weightage = round(1.0 + min(freq, 10) * 0.25, 2)

        existing = existing_by_name.get(t_name.lower())
        if existing:
            existing.subtopics_json = json.dumps(subtopics)
            existing.past_paper_frequency = freq
            existing.exam_weightage = weightage
            existing.status = classify_topic_status(existing.latest_accuracy, weightage)
            saved_topics.append(existing)
        else:
            new_topic = Topic(
                user_id=user_id,
                name=t_name,
                subtopics_json=json.dumps(subtopics),
                past_paper_frequency=freq,
                exam_weightage=weightage,
                latest_accuracy=None,
                status=classify_topic_status(None, weightage),
                diagnostic_reason="Not yet tested. Take a diagnostic quiz to evaluate.",
            )
            db.add(new_topic)
            saved_topics.append(new_topic)

    db.commit()
    for t in saved_topics:
        db.refresh(t)
    return saved_topics


def generate_diagnostic_quiz(
    user_id: int,
    topic: Topic,
    num_questions: int = 3,
    api_key: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Step 5: Strictly separated 2-stage RAG quiz generation.
    Stage A: Retrieve top-4 chunks from 'notes' for this topic.
    Stage B: Generate grounded MCQs with exact citations.
    """
    retrieved_blocks = retrieve_topic_context(
        user_id=user_id,
        query=topic.name,
        doc_type="notes",
        top_k=4,
    )

    if not retrieved_blocks:
        return {
            "topic_id": topic.id,
            "topic_name": topic.name,
            "questions": [],
            "retrieved_chunks": [],
            "error": "No study material ('notes') found for this topic. Please upload Study Material first.",
        }

    context_str = "\n\n".join(
        [f"[Source: {b['citation']} | Section: {b['section_heading']}]\n{b['content']}" for b in retrieved_blocks]
    )

    prompt = f"""You are a diagnostic exam generator. Create {num_questions} multiple-choice questions on "{topic.name}".

STRICT RULES:
1. Base your questions ONLY on the Context provided below. Do NOT use outside knowledge.
2. Include the exact citation (e.g. "{retrieved_blocks[0]['citation']}") for every question.
3. Return ONLY valid JSON as an array of objects with keys:
   - "question": string
   - "options": array of 4 distinct option strings
   - "correct_answer": string (must match one of the 4 options exactly)
   - "explanation": string (citing the source)
   - "citation": string

Context:
{context_str}
"""

    raw_json = generate_with_gemini(prompt, api_key=api_key, json_mode=True)
    questions = _safe_parse_json(raw_json, None)

    if not isinstance(questions, list) or not questions:
        # Deterministic grounded fallback using retrieved chunks
        questions = []
        for idx, block in enumerate(retrieved_blocks[:num_questions]):
            sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", block["content"]) if len(s.strip()) > 30]
            fact = sentences[0] if sentences else block["content"][:160]
            questions.append({
                "question": f"According to {block['citation']}, which statement accurately reflects {topic.name}?",
                "options": [
                    fact[:140],
                    f"{topic.name} has no relationship to {block['section_heading']} concepts.",
                    "This principle only applies in zero-energy isolated vacuums.",
                    "None of the uploaded study notes mention this concept.",
                ],
                "correct_answer": fact[:140],
                "explanation": f"Directly stated in {block['citation']}: \"{fact[:180]}\"",
                "citation": block["citation"],
            })

    return {
        "topic_id": topic.id,
        "topic_name": topic.name,
        "questions": questions[:num_questions],
        "retrieved_chunks": retrieved_blocks,
    }


def evaluate_quiz_submission(
    db: Session,
    user_id: int,
    topic: Topic,
    questions: List[Dict[str, Any]],
    answers: List[Dict[str, Any]],
    api_key: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Step 5 & 6: Grade quiz, generate cited explanations, store QuizAttempt,
    and update Topic's latest_accuracy, status (Weak/Medium/Strong), and diagnostic_reason.
    """
    answer_map = {a["question_index"]: a["selected_answer"] for a in answers}
    graded_questions = []
    correct_count = 0
    missed_questions = []

    for idx, q in enumerate(questions):
        selected = answer_map.get(idx, "")
        correct = q.get("correct_answer", "")
        is_correct = selected.strip() == correct.strip()
        if is_correct:
            correct_count += 1
        else:
            missed_questions.append(q.get("question", ""))

        graded_questions.append({
            **q,
            "selected_answer": selected,
            "is_correct": is_correct,
        })

    total = max(len(questions), 1)
    accuracy = round(correct_count / total, 4)
    status = classify_topic_status(accuracy, topic.exam_weightage)

    # Generate concise medical-style diagnostic reason
    if accuracy >= 0.80:
        reason = f"Strong mastery ({correct_count}/{total} correct). Core concepts in {topic.name} are well understood."
    elif missed_questions:
        prompt = (
            f"A student scored {correct_count}/{total} on '{topic.name}'. "
            f"They missed: {'; '.join(missed_questions[:3])}. "
            f"Write a 1-sentence medical-style diagnostic reason explaining what specific concept they need to fix."
        )
        llm_reason = generate_with_gemini(prompt, api_key=api_key, json_mode=False)
        reason = llm_reason.strip() if llm_reason else (
            f"Missed {total - correct_count}/{total} questions on {topic.name}; review cited sections for core definitions and applications."
        )
    else:
        reason = f"Scored {int(accuracy * 100)}% on {topic.name}."

    attempt = QuizAttempt(
        user_id=user_id,
        topic_id=topic.id,
        topic_name=topic.name,
        score=correct_count,
        total_questions=total,
        accuracy=accuracy,
        questions_json=json.dumps(graded_questions),
    )
    db.add(attempt)

    topic.latest_accuracy = accuracy
    topic.status = status
    topic.diagnostic_reason = reason
    db.commit()
    db.refresh(attempt)
    db.refresh(topic)

    return {
        "attempt_id": attempt.id,
        "topic_id": topic.id,
        "topic_name": topic.name,
        "score": correct_count,
        "total_questions": total,
        "accuracy": accuracy,
        "status": status,
        "diagnostic_reason": reason,
        "graded_questions": graded_questions,
    }


def generate_adaptive_revision_plan(
    db: Session,
    user_id: int,
    days_available: int,
    hours_per_day: float,
    api_key: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Step 7: Compute Priority = (1 - Accuracy) * Exam_Weightage for all topics,
    sort descending, and build a time-bound daily study schedule.
    """
    topics = db.query(Topic).filter(Topic.user_id == user_id).all()
    if not topics:
        return {"days_available": days_available, "hours_per_day": hours_per_day, "schedule": [], "priority_list": []}

    priority_list = []
    for t in topics:
        acc = t.latest_accuracy if t.latest_accuracy is not None else 0.0
        priority = round((1.0 - acc) * t.exam_weightage, 3)
        priority_list.append({
            "topic_id": t.id,
            "topic_name": t.name,
            "accuracy": acc,
            "exam_weightage": t.exam_weightage,
            "status": t.status,
            "priority_score": priority,
        })

    priority_list.sort(key=lambda x: x["priority_score"], reverse=True)

    # Distribute topics across days proportional to priority
    schedule = []
    active_topics = [p for p in priority_list if p["priority_score"] > 0] or priority_list
    for day in range(1, max(days_available, 1) + 1):
        t_item = active_topics[(day - 1) % len(active_topics)]
        schedule.append({
            "day": day,
            "focus_topic": t_item["topic_name"],
            "hours": hours_per_day,
            "priority_score": t_item["priority_score"],
            "status": t_item["status"],
            "action_plan": (
                f"Review weak concepts in {t_item['topic_name']} (Weightage: {t_item['exam_weightage']}x), "
                f"study cited notes, and complete a 3-question re-test."
            ),
        })

    plan_payload = {
        "days_available": days_available,
        "hours_per_day": hours_per_day,
        "priority_list": priority_list,
        "schedule": schedule,
    }

    plan_row = RevisionPlan(
        user_id=user_id,
        days_available=days_available,
        hours_per_day=hours_per_day,
        plan_json=json.dumps(plan_payload),
    )
    db.add(plan_row)
    db.commit()
    return plan_payload
