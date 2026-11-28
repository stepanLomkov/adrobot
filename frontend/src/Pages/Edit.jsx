import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useBlocker, useParams } from "react-router-dom";
import { API_URL } from "../Consts";
import { OfferStreamCard } from "../components/OfferStreamCard";
import { isDifferentFromKt, recalculateShares } from "../utils/shareMath";

export function Edit() {
  const { id } = useParams();
  const [campaign, setCampaign] = useState(null);
  const [streams, setStreams] = useState([]);
  const [draftOffersByStream, setDraftOffersByStream] = useState({});
  const [allOffers, setAllOffers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [busyStreamId, setBusyStreamId] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState(null);

  const actionControllerRef = useRef(null);

  const offerNameMap = useMemo(() => {
    const map = {};
    allOffers.forEach((o) => {
      map[o.id] = o.name;
    });
    return map;
  }, [allOffers]);

  const applyEditorData = useCallback((editorData) => {
    setCampaign(editorData.campaign);
    setStreams(editorData.streams);
    const drafts = {};
    editorData.streams.forEach((s) => {
      drafts[s.id] = (s.local_offers || []).map((o) => ({ ...o }));
    });
    setDraftOffersByStream(drafts);
  }, []);

  const hasUnsavedChanges = useMemo(() => {
    return streams.some((stream) => {
      const draft = draftOffersByStream[stream.id] || [];
      return isDifferentFromKt(draft, stream.kt_offers);
    });
  }, [streams, draftOffersByStream]);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (!hasUnsavedChanges) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasUnsavedChanges && currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (blocker.state === "blocked") {
      const confirmed = window.confirm(
        "У вас есть несохранённые изменения (не отправлены в КТ). Покинуть страницу и потерять их?"
      );
      if (confirmed) {
        blocker.proceed();
      } else {
        blocker.reset();
      }
    }
  }, [blocker]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadInitial() {
      try {
        const [editorRes, offersRes] = await Promise.all([
          fetch(`${API_URL}/campaigns/${id}/editor`, { signal: controller.signal }),
          fetch(`${API_URL}/offers`, { signal: controller.signal }),
        ]);

        const editorData = await editorRes.json();
        const offersData = await offersRes.json();

        if (!editorRes.ok) throw new Error(editorData.detail || "Ошибка загрузки кампании");
        if (!offersRes.ok) throw new Error(offersData.detail || "Ошибка загрузки офферов");

        applyEditorData(editorData);
        setAllOffers(offersData);
      } catch (err) {
        if (err.name !== "AbortError") setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadInitial();

    return () => {
      controller.abort();
      actionControllerRef.current?.abort();
    };
  }, [id, applyEditorData]);

  const handleSyncFromKt = async () => {
    if (
      hasUnsavedChanges &&
      !window.confirm("Локальные несохранённые изменения будут перезаписаны данными из КТ. Продолжить?")
    ) {
      return;
    }

    actionControllerRef.current?.abort();
    const controller = new AbortController();
    actionControllerRef.current = controller;

    setSyncing(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/campaigns/${id}/editor`, { signal: controller.signal });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Ошибка загрузки данных из КТ");
      applyEditorData(data);
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message);
    } finally {
      if (!controller.signal.aborted) setSyncing(false);
    }
  };

  const handleAddOffer = (streamId, offerId) => {
    setDraftOffersByStream((prev) => {
      const current = prev[streamId] || [];
      if (current.some((o) => o.offer_id === offerId)) return prev;
      const next = [...current, { offer_id: offerId, share: 0, is_deleted: false, is_pinned: false }];
      return { ...prev, [streamId]: recalculateShares(next) };
    });
  };

  const handleSoftDelete = (streamId, offerId) => {
    setDraftOffersByStream((prev) => {
      const current = prev[streamId] || [];
      const activeCount = current.filter((o) => !o.is_deleted).length;
      if (activeCount <= 1) return prev;

      const next = current.map((o) =>
        o.offer_id === offerId ? { ...o, is_deleted: true, is_pinned: false, share: 0 } : o
      );
      return { ...prev, [streamId]: recalculateShares(next) };
    });
  };

  const handleRestore = (streamId, offerId) => {
    setDraftOffersByStream((prev) => {
      const next = (prev[streamId] || []).map((o) =>
        o.offer_id === offerId ? { ...o, is_deleted: false, is_pinned: false } : o
      );
      return { ...prev, [streamId]: recalculateShares(next) };
    });
  };

  const handleTogglePin = (streamId, offerId) => {
    setDraftOffersByStream((prev) => {
      const current = prev[streamId] || [];
      const target = current.find((o) => o.offer_id === offerId);
      if (!target || target.is_deleted) return prev;

      if (!target.is_pinned) {
        const unpinnedActiveCount = current.filter((o) => !o.is_deleted && !o.is_pinned).length;
        if (unpinnedActiveCount <= 1) return prev;
      }

      const next = current.map((o) => (o.offer_id === offerId ? { ...o, is_pinned: !o.is_pinned } : o));
      return { ...prev, [streamId]: next };
    });
  };

  const handleCancelChanges = (stream) => {
    setDraftOffersByStream((prev) => ({
      ...prev,
      [stream.id]: (stream.local_offers || []).map((o) => ({ ...o })),
    }));
  };

  const handlePushToKt = async (streamId) => {
    actionControllerRef.current?.abort();
    const controller = new AbortController();
    actionControllerRef.current = controller;

    setBusyStreamId(streamId);
    setError(null);
    try {
      const streamObj = streams.find((s) => s.id === streamId);
      const offersPayload = draftOffersByStream[streamId] || [];

      const res = await fetch(`${API_URL}/streams/${streamId}/push`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaign_id: Number(id),
          offers: offersPayload,
          expected_kt_offers: streamObj?.kt_offers || [],
        }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Ошибка пуша в КТ");

      const editorRes = await fetch(`${API_URL}/campaigns/${id}/editor`, { signal: controller.signal });
      const editorData = await editorRes.json();
      if (editorRes.ok) applyEditorData(editorData);
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message);
    } finally {
      if (!controller.signal.aborted) setBusyStreamId(null);
    }
  };

  if (loading) {
    return <div style={{ maxWidth: 850, margin: "40px auto", fontFamily: "sans-serif" }}>Загрузка...</div>;
  }

  return (
    <div style={{ maxWidth: 850, margin: "40px auto", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <Link to="/" style={{ textDecoration: "none", color: "#2563eb", fontSize: 14 }}>
            ← Назад к списку кампаний
          </Link>
          <h2 style={{ margin: "6px 0 0" }}>
            Редактор кампании #{id} {campaign ? `— ${campaign.name}` : ""}
          </h2>
        </div>

        <button
          type="button"
          onClick={handleSyncFromKt}
          disabled={syncing}
          style={{
            padding: "8px 14px",
            background: "#f3f4f6",
            border: "1px solid #d1d5db",
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          {syncing ? "Загрузка из КТ..." : "↻ Загрузить данные из КТ"}
        </button>
      </div>

      {error && (
        <div style={{ padding: 10, background: "#fee2e2", color: "#991b1b", marginBottom: 16, borderRadius: 6 }}>
          <strong>Ошибка:</strong> {error}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {streams.map((stream) => {
          const draftOffers = draftOffersByStream[stream.id] || [];
          const hasOffers = draftOffers.length > 0 || (stream.kt_offers && stream.kt_offers.length > 0);

          if (!hasOffers) {
            return (
              <div
                key={stream.id}
                style={{
                  padding: "12px 16px",
                  border: "1px solid #e5e7eb",
                  borderRadius: 8,
                  background: "#f9fafb",
                  display: "flex",
                  justifyContent: "space-between",
                  color: "#4b5563",
                }}
              >
                <span>
                  <strong>Поток #{stream.id}:</strong> {stream.name} ({stream.type})
                </span>
                <span>
                  {stream.schema === "redirect" ? `Редирект → ${stream.action_payload}` : "Без офферов"}
                </span>
              </div>
            );
          }

          return (
            <OfferStreamCard
              key={stream.id}
              stream={stream}
              draftOffers={draftOffers}
              allOffers={allOffers}
              offerNameMap={offerNameMap}
              isBusy={busyStreamId === stream.id}
              onAddOffer={handleAddOffer}
              onSoftDelete={handleSoftDelete}
              onRestore={handleRestore}
              onTogglePin={handleTogglePin}
              onCancelChanges={handleCancelChanges}
              onPushToKt={handlePushToKt}
            />
          );
        })}
      </div>
    </div>
  );
}

