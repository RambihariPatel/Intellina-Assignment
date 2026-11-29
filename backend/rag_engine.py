import os
import json
from typing import Optional, List, Dict, Any
from google import genai
from google.genai import types
from ingestion import get_user_collection


def resolve_api_key(override_key: Optional[str] = None) -> Optional[str]:
    key = (override_key or os.getenv("GEMINI_API_KEY") or "").strip()
    # Strip any accidental wrapping quotes
    key = key.strip("'\"")
    if not key or key.lower() in ("your_gemini_api_key_here", "dummy", "placeholder", "none", "null", "false"):
        return None
    if len(key) < 15:  # Valid Google API keys are ~39 characters starting with AIza
        return None
    return key


# ==============================================================================
# STAGE A: RETRIEVAL ONLY (Deterministic Vector Search — No LLM Generation)
# ==============================================================================
def retrieve_topic_context(
    user_id: int,
    query: str,
    doc_type: str = "notes",
    top_k: int = 4,
) -> List[Dict[str, Any]]:
    """
    Stage A of RAG: Purely deterministic semantic search over ChromaDB.
    Filters strictly by user collection and doc_type.
    """
    collection = get_user_collection(user_id)
    if collection.count() == 0:
        return []

    try:
        results = collection.query(
            query_texts=[query],
            n_results=min(top_k, collection.count()),
            where={"doc_type": doc_type},
        )
    except Exception:
        return []

    docs = results.get("documents", [[]])[0]
    metas = results.get("metadatas", [[]])[0]
    distances = results.get("distances", [[]])[0] if results.get("distances") else [0.0] * len(docs)

    retrieved_blocks = []
    for doc, meta, dist in zip(docs, metas, distances):
        filename = meta.get("filename", "Unknown")
        page = meta.get("page", 1)
        section = meta.get("section_heading", "General")
        retrieved_blocks.append({
            "content": doc,
            "filename": filename,
            "page": page,
            "section_heading": section,
            "citation": f"{filename}, Page {page}",
            "distance": round(float(dist), 4),
        })
    return retrieved_blocks


def get_all_chunks_by_type(user_id: int, doc_type: str) -> List[Dict[str, Any]]:
    """Fetch all stored chunks for a given doc_type (e.g. 'syllabus' or 'past_paper')."""
    collection = get_user_collection(user_id)
    if collection.count() == 0:
        return []
    try:
        results = collection.get(where={"doc_type": doc_type})
    except Exception:
        return []

    docs = results.get("documents") or []
    metas = results.get("metadatas") or []
    blocks = []
    for doc, meta in zip(docs, metas):
        blocks.append({
            "content": doc,
            "filename": meta.get("filename", "Unknown"),
            "page": meta.get("page", 1),
            "section_heading": meta.get("section_heading", "General"),
            "citation": f"{meta.get('filename', 'Unknown')}, Page {meta.get('page', 1)}",
        })
    return blocks


# ==============================================================================
# STAGE B: GROUNDED GENERATION (Uses strictly the output of Stage A)
# ==============================================================================
def generate_with_gemini(
    prompt: str,
    api_key: Optional[str] = None,
    json_mode: bool = False,
) -> Optional[str]:
    """
    Stage B of RAG: Constrained synthesis using Google Gemini.
    Returns None if no valid API key is configured or if an API error occurs.
    """
    resolved_key = resolve_api_key(api_key)
    if not resolved_key:
        return None

    try:
        client = genai.Client(api_key=resolved_key)
        config = types.GenerateContentConfig(
            temperature=0.2,
            response_mime_type="application/json" if json_mode else "text/plain",
        )
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
            config=config,
        )
        return response.text
    except Exception as e:
        print(f"[Gemini API Warning] {e}. Falling back to deterministic grounded synthesis.")
        return None


def answer_topic_question(
    user_id: int,
    topic_name: str,
    question: str,
    api_key: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Grounded 'Explain this topic' assistant:
    1. Stage A: Retrieve top-4 chunks from Study Material ('notes')
    2. Stage B: Synthesize answer strictly from retrieved chunks with citations.
    """
    query = f"{topic_name}: {question}"
    retrieved_blocks = retrieve_topic_context(user_id=user_id, query=query, doc_type="notes", top_k=4)

    if not retrieved_blocks:
        return {
            "answer": "Your uploaded study materials do not contain notes covering this topic yet. Please upload relevant Study Material (notes/textbook) first.",
            "citations": [],
            "retrieved_chunks": [],
            "mode": "grounded_empty",
        }

    context_str = "\n\n".join(
        [f"[Source: {b['citation']} | Section: {b['section_heading']}]\n{b['content']}" for b in retrieved_blocks]
    )

    prompt = f"""You are a strictly grounded Study Doctor assistant.
Answer the student's question about "{topic_name}" using ONLY the provided Context below.

STRICT RULES:
1. Use ONLY the provided Context. Do NOT use outside internet knowledge.
2. If the answer is not in the Context, state clearly: "The uploaded study material does not cover this."
3. Cite the exact filename and page number in brackets like [Filename.pdf, Page 2] for every claim.
4. Keep the explanation clear, concise, and student-friendly.

Context:
{context_str}

Student Question: {question}
"""

    llm_output = generate_with_gemini(prompt, api_key=api_key, json_mode=False)
    citations = list(dict.fromkeys([b["citation"] for b in retrieved_blocks]))

    if llm_output:
        return {
            "answer": llm_output,
            "citations": citations,
            "retrieved_chunks": retrieved_blocks,
            "mode": "gemini_rag",
        }

    # Deterministic grounded fallback when no Gemini API key is configured
    snippets = "\n\n".join([f"• **[{b['citation']}]**: {b['content']}" for b in retrieved_blocks[:2]])
    return {
        "answer": (
            f"Based strictly on your uploaded study material for **{topic_name}** "
            f"(running in local extractive mode — add a Gemini API key for full AI synthesis):\n\n{snippets}"
        ),
        "citations": citations,
        "retrieved_chunks": retrieved_blocks,
        "mode": "local_extractive_fallback",
    }
