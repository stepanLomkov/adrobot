from typing import Any
import httpx
from fastapi import HTTPException
from app.config import settings


class KeitaroClient:
    def __init__(self) -> None:
        self.base_url = settings.keitaro_api_url.rstrip("/")
        self.headers = {
            "Api-Key": settings.keitaro_api_key,
            "Content-Type": "application/json",
        }

    async def _request(self, method: str, path: str, **kwargs) -> Any:
        url = f"{self.base_url}{path}"
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                response = await client.request(method, url, headers=self.headers, **kwargs)
        except httpx.RequestError as exc:
            raise HTTPException(
                status_code=502,
                detail=f"Не удалось связаться с Keitaro API: {exc}",
            )

        if response.status_code >= 400:
            try:
                error_data = response.json()
                message = error_data.get("message") or error_data.get("error") or response.text
            except ValueError:
                message = response.text

            raise HTTPException(
                status_code=response.status_code,
                detail=f"Ошибка Keitaro [{method} {path}]: {message}",
            )

        return response.json() if response.content else None

    # Справочники
    async def get_offers(self) -> list[dict]:
        return await self._request("GET", "/offers")

    async def get_domains(self) -> list[dict]:
        return await self._request("GET", "/domains")

    async def get_groups(self) -> list[dict]:
        return await self._request("GET", "/groups", params={"type": "campaigns"})

    async def get_traffic_sources(self) -> list[dict]:
        return await self._request("GET", "/traffic_sources")

    # Кампании и потоки
    async def get_campaigns(self) -> list[dict]:
        return await self._request("GET", "/campaigns")

    async def get_campaign(self, campaign_id: int) -> dict:
        return await self._request("GET", f"/campaigns/{campaign_id}")

    async def create_campaign(self, payload: dict) -> dict:
        return await self._request("POST", "/campaigns", json=payload)

    async def delete_campaign(self, campaign_id: int) -> None:
        await self._request("DELETE", f"/campaigns/{campaign_id}")

    async def get_campaign_streams(self, campaign_id: int) -> list[dict]:
        return await self._request("GET", f"/campaigns/{campaign_id}/streams")

    async def create_stream(self, payload: dict) -> dict:
        return await self._request("POST", "/streams", json=payload)

    async def update_stream(self, stream_id: int, payload: dict) -> dict:
        return await self._request("PUT", f"/streams/{stream_id}", json=payload)

    async def get_stream(self, stream_id: int) -> dict:
        return await self._request("GET", f"/streams/{stream_id}")

keitaro = KeitaroClient()
