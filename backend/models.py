from typing import List, Optional, Any
from pydantic import BaseModel


class UserRegister(BaseModel):
    email: str
    name: str
    password: str


class UserLogin(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class QuizGenerateRequest(BaseModel):
    topic_id: int
    num_questions: int = 3


class QuizAnswerItem(BaseModel):
    question_index: int
    selected_answer: str


class QuizSubmitRequest(BaseModel):
    topic_id: int
    questions: List[dict]
    answers: List[QuizAnswerItem]


class RevisionPlanRequest(BaseModel):
    days_available: int = 5
    hours_per_day: float = 2.0


class ChatRequest(BaseModel):
    topic_name: str
    question: str
