from datetime import date
from typing import Annotated, Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

Category = Literal["上衣", "下装", "鞋", "帽子", "外套", "配饰", "袜子", "连衣裙", "其他"]
SubCategory = Literal["长裤", "短裤", "短裙", "长裙", "手链", "项链", "腰带", "腿链", "脚链", "戒指"]
Material = Literal["棉", "牛仔", "羊毛", "丝绸", "皮革", "合成纤维", "针织", "亚麻", "麻", "羽绒", "金属", "珍珠", "水晶", "其他"]
Pattern = Literal["纯色", "条纹", "格纹", "印花", "拼接", "波点", "字母", "Logo", "刺绣", "其他"]
StyleTag = Literal["休闲", "通勤", "运动", "街头", "正式", "复古", "甜美", "极简", "国风", "民族", "学院"]
SeasonTag = Literal["春", "夏", "秋", "冬"]
OccasionTag = Literal["日常", "通勤", "约会", "运动", "正式", "度假", "户外"]
Fit = Literal["修身", "合身", "宽松", "廓形", "直筒", "阔腿", "其他"]
ColorGroup = Literal["黑", "白", "灰", "红", "橙", "黄", "绿", "蓝", "紫", "棕", "粉", "多色"]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Identifier = Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{32}$")]
DateType = date  # 供字段名恰为 date 的模型使用，避免类体内 name shadow


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class AvatarConfigPut(Input):
    config: dict


class AvatarConfigOut(BaseModel):
    id: str
    owner_id: str
    config: dict
    updated_at: str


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
    sub_category: SubCategory | None = None
    color: str
    image_ref: str
    image_url: str
    recognition_status: str
    recognition_provider: str
    material: Material | None = None
    pattern: Pattern | None = None
    style: list[StyleTag] | None = None
    season: list[SeasonTag] | None = None
    occasion: list[OccasionTag] | None = None
    fit: Fit | None = None
    color_group: ColorGroup | None = None
    created_at: str
    updated_at: str
    deleted_at: str | None = None


class Suggestions(BaseModel):
    name: str
    category: Category
    sub_category: SubCategory | None = None
    color: str
    material: Material | None = None
    pattern: Pattern | None = None
    style: list[StyleTag] | None = None
    season: list[SeasonTag] | None = None
    occasion: list[OccasionTag] | None = None
    fit: Fit | None = None
    color_group: ColorGroup | None = None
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
    card_image_ref: str | None = None
    created_at: str
    updated_at: str
    favorite: bool = False
    mood: Literal[1, 2, 3] | None = None
    character: Literal["niannian", "xiaoshan"] | None = None
    status: Literal["generating", "ready", "failed"] = "ready"
    image_url: str | None = None


class StoryGenerationOut(BaseModel):
    id: str
    owner_id: str
    story_id: str
    status: Literal["pending", "processing", "succeeded", "failed"]
    provider: str
    is_mock: bool
    title: str | None = None
    content: str | None = None
    card_image_ref: str | None = None
    card_image_url: str | None = None
    error: str | None = None
    created_at: str
    updated_at: str


class TaskOut(BaseModel):
    id: str
    owner_id: str
    outfit_id: str
    status: Literal["pending", "processing", "succeeded", "failed"]
    provider: str
    is_mock: bool
    gender: Literal["male", "female"] | None = None
    clothing_ids: list[str] | None = None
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
    sub_category: SubCategory | None = None
    color: Text
    material: Material | None = None
    pattern: Pattern | None = None
    style: list[StyleTag] | None = None
    season: list[SeasonTag] | None = None
    occasion: list[OccasionTag] | None = None
    fit: Fit | None = None
    color_group: ColorGroup | None = None


class ClothingPatch(Input):
    name: Text | None = None
    category: Category | None = None
    sub_category: SubCategory | None = None
    color: Text | None = None
    material: Material | None = None
    pattern: Pattern | None = None
    style: list[StyleTag] | None = None
    season: list[SeasonTag] | None = None
    occasion: list[OccasionTag] | None = None
    fit: Fit | None = None
    color_group: ColorGroup | None = None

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
    title: str | None = Field(default=None, max_length=120)
    content: str | None = Field(default=None, max_length=10000)
    date: DateType | None = None
    favorite: bool | None = None
    mood: Literal[1, 2, 3] | None = None
    character: Literal["niannian", "xiaoshan"] | None = None


class StoryAdoptIn(Input):
    generation_id: Identifier


class CardImageOut(BaseModel):
    story_id: str
    status: Literal["generating", "ready", "failed"]
    character: Literal["niannian", "xiaoshan"] | None = None
    image_ref: str | None = None
    image_url: str | None = None


class StoryGenerationCreate(Input):
    prompt: Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)] | None = None


class TryOnCreate(Input):
    outfit_id: Identifier
    gender: Literal["male", "female"] = "female"
    clothing_ids: Annotated[list[Identifier], Field(min_length=1, max_length=20)] | None = None

    @field_validator("clothing_ids")
    @classmethod
    def unique(cls, ids):
        if ids is not None and len(ids) != len(set(ids)):
            raise ValueError("不能重复选择同一件衣物")
        return ids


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
