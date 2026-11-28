from pydantic import BaseModel, Field


class CampaignCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    country_code: str = Field(..., pattern=r"^[A-Z]{2}$", description="Код страны ISO alpha-2 в верхнем регистре")
    offer_id: int = Field(..., gt=0)
    domain_id: int = Field(..., gt=0)
    group_id: int = Field(..., gt=0)
    traffic_source_id: int = Field(..., gt=0)


class StreamOfferItem(BaseModel):
    offer_id: int = Field(..., gt=0)
    share: int = Field(..., ge=0, le=100)
    is_deleted: bool = False
    is_pinned: bool = False


class KtOfferSnapshot(BaseModel):
    offer_id: int
    share: int
    state: str = "active"

class StreamPushRequest(BaseModel):
    campaign_id: int = Field(..., gt=0)
    offers: list[StreamOfferItem]
    expected_kt_offers: list[KtOfferSnapshot] = []

