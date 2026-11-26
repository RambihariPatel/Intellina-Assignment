import os
import json
from sqlalchemy.orm import Session
from database import User, Document, Topic, QuizAttempt
from auth import hash_password
from ingestion import ingest_file_to_chroma
from diagnostic import build_topic_map_and_weightage

SAMPLE_SYLLABUS = """Unit 1: Thermodynamics
- Zeroth and First Law of Thermodynamics
- Adiabatic and Isothermal Processes
- Entropy and Second Law

Unit 2: Electromagnetism
- Gauss's Law and Electric Flux
- Faraday's Law of Electromagnetic Induction
- Lenz's Law and Eddy Currents

Unit 3: Quantum Mechanics
- Photoelectric Effect and Work Function
- De Broglie Wavelength
- Heisenberg Uncertainty Principle
"""

SAMPLE_NOTES = """Chapter 1: Thermodynamics
The First Law of Thermodynamics states that energy cannot be created or destroyed, only transformed: dU = dQ - dW.
In an adiabatic process, no heat enters or leaves the system (dQ = 0), so any work done by the gas reduces its internal energy (dU = -dW).
In an isothermal process, temperature remains constant, meaning internal energy change dU = 0 for an ideal gas, and heat added equals work done (dQ = dW).
Entropy is a measure of disorder in a system. According to the Second Law of Thermodynamics, the total entropy of an isolated system never decreases over time.

Chapter 2: Electromagnetism
Gauss's Law relates the electric flux through a closed surface to the enclosed electric charge: Phi = Q_enclosed / epsilon_0.
Faraday's Law of Induction states that a changing magnetic flux induces an electromotive force (EMF) proportional to the rate of change of flux: EMF = -dPhi_B / dt.
Lenz's Law gives the direction of the induced current: it always opposes the change in magnetic flux that produced it, conserving energy.

Chapter 3: Quantum Mechanics
The Photoelectric Effect demonstrates that light consists of discrete packets of energy called photons, where E = hf.
Electrons are emitted from a metal surface only if the incident photon frequency exceeds the threshold frequency, regardless of light intensity.
De Broglie proposed that matter exhibits wave-particle duality with wavelength lambda = h / p.
The Heisenberg Uncertainty Principle states that position and momentum cannot both be measured simultaneously with arbitrary precision: dx * dp >= h / (4 * pi).
"""

SAMPLE_PAST_PAPER = """Past Exam Paper 2025
Q1. Derive the work done during an adiabatic expansion and explain why temperature drops when dQ = 0.
Q2. State the First Law of Thermodynamics and apply it to an isothermal ideal gas expansion.
Q3. Explain Faraday's Law of Electromagnetic Induction and how Lenz's Law satisfies conservation of energy.
Q4. Calculate the maximum kinetic energy of photoelectrons when light above the threshold frequency strikes a metal.
Q5. Why does increasing light intensity increase photocurrent but not maximum kinetic energy?
"""


def seed_demo_data(db: Session):
    demo_email = "student@demo.com"
    user = db.query(User).filter(User.email == demo_email).first()
    if not user:
        user = User(
            email=demo_email,
            name="Rambihari (Demo Student)",
            hashed_password=hash_password("demo123"),
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    # Seed sample course pack if user has no documents yet
    existing_docs = db.query(Document).filter(Document.user_id == user.id).count()
    if existing_docs == 0:
        os.makedirs("./storage/uploads", exist_ok=True)
        samples = [
            ("Physics_Syllabus.txt", "syllabus", SAMPLE_SYLLABUS),
            ("Physics_Notes.txt", "notes", SAMPLE_NOTES),
            ("Past_Exam_2025.txt", "past_paper", SAMPLE_PAST_PAPER),
        ]
        for fname, dtype, content in samples:
            fpath = os.path.join("./storage/uploads", f"demo_{user.id}_{fname}")
            with open(fpath, "w", encoding="utf-8") as f:
                f.write(content)
            chunk_count = ingest_file_to_chroma(fpath, fname, dtype, user.id)
            db.add(Document(
                user_id=user.id,
                filename=fname,
                doc_type=dtype,
                file_path=fpath,
                chunk_count=chunk_count,
            ))
        db.commit()
        build_topic_map_and_weightage(db, user.id)
