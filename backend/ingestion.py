import os
import re
import uuid
import fitz  # PyMuPDF
import chromadb

CHROMA_DB_PATH = os.getenv("CHROMA_DB_PATH", "./storage/chroma_db")
chroma_client = chromadb.PersistentClient(path=CHROMA_DB_PATH)


def get_user_collection(user_id: int):
    """Return or create a user-isolated ChromaDB collection."""
    return chroma_client.get_or_create_collection(name=f"user_{user_id}_materials")


def _detect_section_heading(text: str) -> str:
    """Heuristically extract the first heading-like line in a chunk."""
    for line in text.splitlines():
        clean = line.strip()
        if 3 <= len(clean) <= 80 and not clean.endswith("."):
            if clean.isupper() or re.match(r"^(Chapter|Section|Unit|Module|Topic|\d+\.)\s+", clean, re.I):
                return clean
    return "General"


def extract_chunks_with_metadata(file_path: str, filename: str, doc_type: str, user_id: int) -> list[dict]:
    """Extract text page-by-page from PDF or TXT and split into overlapping 600-char chunks."""
    chunks = []
    ext = os.path.splitext(filename)[1].lower()

    if ext == ".pdf":
        doc = fitz.open(file_path)
        pages = [(i + 1, doc[i].get_text("text").strip()) for i in range(len(doc))]
        doc.close()
    else:
        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            raw_text = f.read().strip()
        # Split long txt into virtual pages of ~2500 chars
        pages = []
        if raw_text:
            for idx in range(0, len(raw_text), 2500):
                pages.append((idx // 2500 + 1, raw_text[idx : idx + 2500]))

    step = 500
    chunk_size = 600
    for page_num, text in pages:
        if not text:
            continue
        for i in range(0, len(text), step):
            chunk_text = text[i : i + chunk_size].strip()
            if len(chunk_text) < 20:
                continue
            heading = _detect_section_heading(chunk_text)
            chunks.append({
                "id": f"u{user_id}_{uuid.uuid4().hex[:12]}",
                "text": chunk_text,
                "metadata": {
                    "user_id": str(user_id),
                    "filename": filename,
                    "doc_type": doc_type,  # "syllabus" | "notes" | "past_paper"
                    "page": page_num,
                    "section_heading": heading,
                },
            })
    return chunks


def ingest_file_to_chroma(file_path: str, filename: str, doc_type: str, user_id: int) -> int:
    """Extract chunks and upsert them into the user's ChromaDB collection."""
    chunks = extract_chunks_with_metadata(file_path, filename, doc_type, user_id)
    if not chunks:
        return 0

    collection = get_user_collection(user_id)
    collection.upsert(
        ids=[c["id"] for c in chunks],
        documents=[c["text"] for c in chunks],
        metadatas=[c["metadata"] for c in chunks],
    )
    return len(chunks)
