from typing import Literal

from pydantic import BaseModel, Field

Password = Field(min_length=8, max_length=128)


class LoginBody(BaseModel):
    username: str = Field(min_length=1, max_length=40)
    password: str = Field(min_length=1, max_length=128)


class PasswordBody(BaseModel):
    current: str = Field(min_length=1, max_length=128)
    new: str = Password


class UserBody(BaseModel):
    username: str = Field(pattern=r"^[A-Za-z0-9._-]{3,40}$")
    name: str = Field(min_length=1, max_length=80)
    role: Literal["authority", "superintendent", "observer", "investigator"]
    centre_id: str | None = None
    password: str = Password


class UserPatch(BaseModel):
    active: bool | None = None
    password: str | None = Field(None, min_length=8, max_length=128)


class CreateBody(BaseModel):
    centres: int = Field(5, ge=2, le=5)


class KeyBody(BaseModel):
    key: str = Field(min_length=8, max_length=16)


class TraceTextBody(BaseModel):
    text: str = Field(min_length=1, max_length=20000)
