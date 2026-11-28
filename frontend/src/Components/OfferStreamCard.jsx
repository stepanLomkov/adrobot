import { useState } from "react";
import { isDifferentFromKt } from "../utils/shareMath";

export function OfferStreamCard({
  stream,
  draftOffers,
  allOffers,
  offerNameMap,
  isBusy,
  onAddOffer,
  onSoftDelete,
  onRestore,
  onTogglePin,
  onCancelChanges,
  onPushToKt,
}) {
  const [selectedOfferId, setSelectedOfferId] = useState("");

  const isLocallyDirty = JSON.stringify(draftOffers) !== JSON.stringify(stream.local_offers || []);
  const diffWithKt = isDifferentFromKt(draftOffers, stream.kt_offers);

  const activeOffers = draftOffers.filter((o) => !o.is_deleted);
  const unpinnedActiveCount = activeOffers.filter((o) => !o.is_pinned).length;
  const totalShare = activeOffers.reduce((sum, o) => sum + Number(o.share), 0);

  const existingIds = new Set(draftOffers.map((o) => o.offer_id));
  const availableOffersToAdd = allOffers.filter((o) => !existingIds.has(o.id));

  const handleAddClick = () => {
    if (!selectedOfferId) return;
    onAddOffer(stream.id, Number(selectedOfferId));
    setSelectedOfferId("");
  };

  return (
    <div
      style={{
        padding: 16,
        border: diffWithKt ? "2px solid #f59e0b" : "1px solid #e5e7eb",
        background: diffWithKt ? "#fefce8" : "#ffffff",
        borderRadius: 8,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div>
          <strong>
            Поток #{stream.id}: {stream.name}
          </strong>{" "}
          <span style={{ fontSize: 13, color: "#6b7280" }}>
            (Сумма весов: <strong>{totalShare}%</strong>)
          </span>
          {diffWithKt && (
            <span style={{ marginLeft: 8, fontSize: 12, color: "#b45309", fontWeight: 600 }}>
              • Есть расхождение с КТ
            </span>
          )}
        </div>

        {diffWithKt && (
          <div style={{ display: "flex", gap: 8 }}>
            {isLocallyDirty && (
              <button
                type="button"
                onClick={() => onCancelChanges(stream)}
                disabled={isBusy}
                style={{
                  padding: "6px 12px",
                  background: "#ffffff",
                  border: "1px solid #d1d5db",
                  borderRadius: 4,
                  cursor: "pointer",
                }}
              >
                Отмена
              </button>
            )}
            <button
              type="button"
              onClick={() => onPushToKt(stream.id)}
              disabled={isBusy || (activeOffers.length > 0 && totalShare !== 100)}
              style={{
                padding: "6px 14px",
                background: "#d97706",
                color: "#fff",
                border: "none",
                borderRadius: 4,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {isBusy ? "Отправка..." : "Пуш в КТ"}
            </button>
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <select
          value={selectedOfferId}
          onChange={(e) => setSelectedOfferId(e.target.value)}
          style={{ flex: 1, padding: 6 }}
        >
          <option value="">-- Выберите оффер для добавления --</option>
          {availableOffersToAdd.map((o) => (
            <option key={o.id} value={o.id}>
              [{o.id}] {o.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleAddClick}
          disabled={!selectedOfferId}
          style={{ padding: "6px 14px", cursor: "pointer" }}
        >
          + Добавить оффер
        </button>
      </div>

      <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
        <thead>
          <tr style={{ borderBottom: "1px solid #d1d5db", fontSize: 13, color: "#4b5563" }}>
            <th style={{ padding: "8px 6px", width: 80 }}>ID</th>
            <th style={{ padding: "8px 6px" }}>Оффер</th>
            <th style={{ padding: "8px 6px", width: 140 }}>Вес / Пин</th>
            <th style={{ padding: "8px 6px", width: 120, textAlign: "right" }}>Действие</th>
          </tr>
        </thead>
        <tbody>
          {draftOffers.map((offer) => {
            const isDeleted = offer.is_deleted;
            const canPin = !isDeleted && (offer.is_pinned || unpinnedActiveCount > 1);
            const canDelete = !isDeleted && activeOffers.length > 1;

            return (
              <tr
                key={offer.offer_id}
                style={{
                  borderBottom: "1px solid #e5e7eb",
                  background: isDeleted ? "#f3f4f6" : "transparent",
                  color: isDeleted ? "#9ca3af" : "#111827",
                }}
              >
                <td style={{ padding: "8px 6px" }}>{offer.offer_id}</td>
                <td style={{ padding: "8px 6px", textDecoration: isDeleted ? "line-through" : "none" }}>
                  {offerNameMap[offer.offer_id] || `Offer #${offer.offer_id}`}
                </td>
                <td style={{ padding: "8px 6px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ minWidth: 42, fontWeight: 500 }}>
                      {isDeleted ? "0%" : `${offer.share}%`}
                    </span>
                    <button
                      type="button"
                      title={
                        offer.is_pinned
                          ? "Открепить вес"
                          : canPin
                          ? "Закрепить вес (пин)"
                          : "Нельзя закрепить все офферы"
                      }
                      disabled={!canPin}
                      onClick={() => onTogglePin(stream.id, offer.offer_id)}
                      style={{
                        padding: "4px 6px",
                        cursor: canPin ? "pointer" : "not-allowed",
                        background: offer.is_pinned ? "#dbeafe" : "#f9fafb",
                        border: offer.is_pinned ? "1px solid #2563eb" : "1px solid #d1d5db",
                        borderRadius: 4,
                        opacity: canPin ? 1 : 0.4,
                      }}
                    >
                      📌
                    </button>
                  </div>
                </td>
                                <td style={{ padding: "8px 6px", textAlign: "right" }}>
                  {isDeleted ? (
                    <button
                      type="button"
                      onClick={() => onRestore(stream.id, offer.offer_id)}
                      style={{
                        padding: "4px 10px",
                        background: "#e0f2fe",
                        color: "#0369a1",
                        border: "1px solid #bae6fd",
                        borderRadius: 4,
                        cursor: "pointer",
                      }}
                    >
                      Вернуть
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canDelete}
                      title={canDelete ? "Удалить оффер" : "Нельзя удалить последний активный оффер"}
                      onClick={() => onSoftDelete(stream.id, offer.offer_id)}
                      style={{
                        padding: "4px 10px",
                        background: "#fee2e2",
                        color: "#991b1b",
                        border: "1px solid #fecaca",
                        borderRadius: 4,
                        cursor: canDelete ? "pointer" : "not-allowed",
                        opacity: canDelete ? 1 : 0.4,
                      }}
                    >
                      Удалить
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
