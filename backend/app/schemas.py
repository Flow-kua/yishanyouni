from datetime import date
from typing import Annotated, Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

Category = Literal["上衣", "裤子", "鞋", "帽子", "外套", "配饰", "其他"]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Identifier = Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{32}$")]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


T = TypeVar("T")


class Envelope(BaseModel, Generic[T]):
    data: T
    message: str = "操作成功"


class ErrorDetail(BaseModel):
    code: str
    message: str | None = None
    fields: list[dict] | None = None


class ErrorEnvelope(BaseModel):
    data: None = None
    message: str
    error: ErrorDetail


class ClothingOut(BaseModel):
    id: str
    owner_id: str
    name: str
    category: Category
    color: str
    image_ref: str
    image_url: str
    recognition_status: str
    recognition_provider: str
    created_at: str
    updated_at: str
    deleted_at: str | None = None


class Suggestions(BaseModel):
    name: str
    category: Category
    color: str
    notice: str | None = None


class DraftOut(BaseModel):
    image_ref: str
    image_url: str
    status: Literal["succeeded", "failed"]
    provider: str
    is_mock: bool
    suggestions: Suggestions
    error: str | None


class StoryOut(BaseModel):
    id: str
    owner_id: str
    outfit_id: str
    title: str
    content: str
    date: str
    created_at: str
    updated_at: str


class TaskOut(BaseModel):
    id: str
    owner_id: str
    outfit_id: str
    status: Literal["pending", "processing", "succeeded", "failed"]
    provider: str
    is_mock: bool
    result_ref: str | None
    result_url: str | None
    error: str | None
    created_at: str
    updated_at: str


class OutfitItemOut(BaseModel):
    outfit_id: str
    clothing_id: str
    name: str
    category: Category
    color: str
    image_ref: str
    image_url: str
    position: int
    deleted_at: str | None


class OutfitOut(BaseModel):
    id: str
    owner_id: str
    style: str
    created_at: str
    items: list[OutfitItemOut]
    story: StoryOut | None
    tryon_task: TaskOut | None


class Source(BaseModel):
    title: str
    url: str


class RecommendationOut(BaseModel):
    session_id: str
    content: str
    clothing_ids: list[str]
    reason: str
    style: str
    sources: list[Source]
    provider: str
    is_mock: bool
    context_rounds: int


class MessageOut(BaseModel):
    role: Literal["user", "assistant"]
    content: str
    created_at: str


class SessionOut(BaseModel):
    id: str
    owner_id: str
    created_at: str
    messages: list[MessageOut]


class ClothingCreate(Input):
    image_ref: Identifier
    name: Text
    category: Category
    color: Text


class ClothingPatch(Input):
    name: Text | None = None
    category: Category | None = None
    color: Text | None = None

    @field_validator("name", "category", "color", mode="before")
    @classmethod
    def non_null(cls, value):
        if value is None:
            raise ValueError("字段不能为 null")
        return value


class OutfitCreate(Input):
    clothing_ids: list[Identifier] = Field(min_length=1, max_length=20)
    style: str = Field(default="", max_length=100)

    @field_validator("clothing_ids")
    @classmethod
    def unique(cls, ids):
        if len(ids) != len(set(ids)):
            raise ValueError("不能重复选择同一件衣物")
        return ids


class StoryCreate(Input):
    outfit_id: Identifier


class StoryPatch(Input):
    title: str = Field(max_length=120)
    content: str = Field(max_length=10000)
    date: date


class TryOnCreate(Input):
    outfit_id: Identifier


class StylistInput(Input):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    selected_ids: list[Identifier] = Field(default_factory=list, max_length=20)
    session_id: Identifier | None = None
    context_rounds: int | None = Field(default=None, ge=1, le=20)

    @field_validator("selected_ids")
    @classmethod
    def unique(cls, ids):
        if len(ids) != len(set(ids)):
            raise ValueError("不能重复选择衣物")
        return ids
