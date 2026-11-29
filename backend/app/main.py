from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.keitaro_client import keitaro
from app.models import StreamOfferState
from app.schemas import CampaignCreate, StreamPushRequest

app = FastAPI(title="Adrobot Keitaro API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _normalize_kt_offers(kt_offers: list[dict]) -> list[dict]:
    return sorted(
        [
            {"offer_id": int(o["offer_id"]), "share": int(o["share"])}
            for o in kt_offers
            if o.get("state", "active") == "active"
        ],
        key=lambda x: x["offer_id"],
    )


async def _merge_kt_with_local_db(campaign_id: int, streams: list[dict], db: AsyncSession) -> None:
    """Синхронизирует актуальные офферы из КТ с локальной БД, сохраняя удалённые для восстановления."""
    db_res = await db.execute(
        select(StreamOfferState).where(StreamOfferState.keitaro_campaign_id == campaign_id)
    )
    existing_rows = db_res.scalars().all()
    existing_by_key = {(r.keitaro_stream_id, r.offer_id): r for r in existing_rows}
    seen_keys = set()

    for stream in streams:
        sid = stream["id"]
        for o in stream.get("offers") or []:
            if o.get("state", "active") != "active":
                continue
            oid = int(o["offer_id"])
            share = int(o["share"])
            key = (sid, oid)
            seen_keys.add(key)

            if key in existing_by_key:
                row = existing_by_key[key]
                row.share = share
                row.is_deleted = False
            else:
                db.add(
                    StreamOfferState(
                        keitaro_campaign_id=campaign_id,
                        keitaro_stream_id=sid,
                        offer_id=oid,
                        share=share,
                        is_deleted=False,
                        is_pinned=False,
                    )
                )

    for key, row in existing_by_key.items():
        if key not in seen_keys:
            row.is_deleted = True
            row.share = 0
            row.is_pinned = False

    await db.commit()


# --- Справочники ---
@app.get("/api/offers")
async def get_offers():
    return await keitaro.get_offers()


@app.get("/api/domains")
async def get_domains():
    return await keitaro.get_domains()


@app.get("/api/groups")
async def get_groups():
    return await keitaro.get_groups()


@app.get("/api/traffic-sources")
async def get_traffic_sources():
    return await keitaro.get_traffic_sources()


# --- Часть 1: Список и Создаватор кампаний ---
@app.get("/api/campaigns")
async def get_campaigns():
    return await keitaro.get_campaigns()


@app.post("/api/campaigns")
async def create_campaign(data: CampaignCreate):
    country = data.country_code.upper()

    created_campaign = await keitaro.create_campaign({
        "name": data.name,
        "domain_id": data.domain_id,
        "group_id": data.group_id,
        "traffic_source_id": data.traffic_source_id,
        "state": "active",
    })
    cid = created_campaign["id"]

    try:
        geo_stream = await keitaro.create_stream({
            "campaign_id": cid,
            "name": f"Geo {country}",
            "type": "regular",
            "position": 1,
            "schema": "redirect",
            "action_type": "http",
            "action_payload": "https://google.com",
            "filters": [{"name": "country", "mode": "accept", "payload": [country]}],
        })

        offer_stream = await keitaro.create_stream({
            "campaign_id": cid,
            "name": "Offers",
            "type": "default",
            "position": 2,
            "schema": "landings",
            "offers": [{"offer_id": data.offer_id, "share": 100, "state": "active"}],
        })
    except Exception:
        # Компенсирующий откат: удаляем пустую кампанию в КТ, если один из потоков не создался
        try:
            await keitaro.delete_campaign(cid)
        except Exception:
            pass
        raise

    return {
        "campaign": created_campaign,
        "geo_stream": geo_stream,
        "offer_stream": offer_stream,
    }


# --- Часть 2: Редактор кампании и офферов ---
@app.get("/api/campaigns/{campaign_id}/editor")
async def get_campaign_editor(campaign_id: int, db: AsyncSession = Depends(get_db)):
    campaign = await keitaro.get_campaign(campaign_id)
    streams = await keitaro.get_campaign_streams(campaign_id)

    # При каждом открытии синхронизируемся с КТ как с источником истины
    await _merge_kt_with_local_db(campaign_id, streams, db)

    result_streams = []
    for stream in streams:
        sid = stream["id"]
        kt_offers = stream.get("offers") or []

        db_res = await db.execute(
            select(StreamOfferState).where(StreamOfferState.keitaro_stream_id == sid).order_by(StreamOfferState.id)
        )
        local_rows = db_res.scalars().all()

        local_offers = [
            {
                "offer_id": r.offer_id,
                "share": 0 if r.is_deleted else r.share,
                "is_deleted": r.is_deleted,
                "is_pinned": r.is_pinned,
            }
            for r in local_rows
        ]

        result_streams.append({
            **stream,
            "local_offers": local_offers,
            "kt_offers": kt_offers,
        })

    return {"campaign": campaign, "streams": result_streams}


@app.put("/api/streams/{stream_id}/push")
async def push_stream_offers(stream_id: int, data: StreamPushRequest, db: AsyncSession = Depends(get_db)):
    active_offers = [o for o in data.offers if not o.is_deleted]
    if active_offers:
        total = sum(o.share for o in active_offers)
        if total != 100:
            raise HTTPException(
                status_code=400,
                detail=f"Сумма весов активных офферов должна быть 100% (сейчас: {total}%)",
            )

    # Защита от конкурентного редактирования (Optimistic Lock)
    current_kt_stream = await keitaro.get_stream(stream_id)
    actual_kt_norm = _normalize_kt_offers(current_kt_stream.get("offers") or [])
    expected_kt_norm = _normalize_kt_offers([o.model_dump() for o in data.expected_kt_offers])

    if actual_kt_norm != expected_kt_norm:
        raise HTTPException(
            status_code=409,
            detail="Конфликт версий: поток в Keitaro был изменён параллельно. Нажмите «Загрузить данные из КТ», чтобы получить актуальное состояние.",
        )

    kt_payload = {
        "offers": [
            {"offer_id": o.offer_id, "share": o.share, "state": "active"}
            for o in active_offers
        ]
    }
    updated_stream = await keitaro.update_stream(stream_id, kt_payload)

    await db.execute(delete(StreamOfferState).where(StreamOfferState.keitaro_stream_id == stream_id))
    for o in data.offers:
        db.add(
            StreamOfferState(
                keitaro_campaign_id=data.campaign_id,
                keitaro_stream_id=stream_id,
                offer_id=o.offer_id,
                share=0 if o.is_deleted else o.share,
                is_deleted=o.is_deleted,
                is_pinned=False if o.is_deleted else o.is_pinned,
            )
        )
    await db.commit()

    return updated_stream
