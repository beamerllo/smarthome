"""Модели запросов API."""
from pydantic import BaseModel


class RegisterPayload(BaseModel):
    name: str = ""
    email: str = ""
    password: str = ""


class LoginPayload(BaseModel):
    email: str = ""
    password: str = ""


class CartAddPayload(BaseModel):
    device_id: int
    quantity: int = 1


class CartBatchPayload(BaseModel):
    items: list[CartAddPayload]


class StatusPayload(BaseModel):
    status: str


class CartUpdatePayload(BaseModel):
    quantity: int


class FeedbackPayload(BaseModel):
    name: str = ""
    email: str = ""
    topic: str = ""
    message: str = ""
