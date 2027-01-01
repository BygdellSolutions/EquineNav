import uuid

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.money import PercentOut, RewardPercentIn

MAX_VISITS = 100


class RuleWrite(BaseModel):
    model_config = ConfigDict(extra="forbid")

    visits: int = Field(ge=1, le=MAX_VISITS)
    percent: RewardPercentIn


class RuleRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    item_id: uuid.UUID
    visits: int
    percent: PercentOut


class CardRead(BaseModel):
    item_id: uuid.UUID
    item_name: str
    visits: int
    percent: PercentOut
    starting: int  # the number typed from a paper card
    starting_saved: bool  # typed once; only switching the card off and on again opens it
    stamps: int  # permanent stamps: completed visits since the last reward, plus the starting number
    reward_waiting: bool


class SubjectCards(BaseModel):
    enabled: bool
    cards: list[CardRead]


class ListedCards(BaseModel):
    subject_id: uuid.UUID
    cards: list[CardRead]


class SubjectWrite(BaseModel):
    model_config = ConfigDict(extra="forbid")

    enabled: bool


class StartWrite(BaseModel):
    model_config = ConfigDict(extra="forbid")

    starting: int = Field(ge=0, le=MAX_VISITS)
