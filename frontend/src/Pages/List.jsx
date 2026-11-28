import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API_URL } from "../Consts";

export function List() {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCampaigns() {
      try {
        const res = await fetch(`${API_URL}/campaigns`, {
          signal: controller.signal,
        });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.detail || "Не удалось загрузить список кампаний");
        }

        setCampaigns(data);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadCampaigns();

    return () => controller.abort();
  }, []);

  return (
    <div style={{ maxWidth: 800, margin: "40px auto", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h2 style={{ margin: 0 }}>Кампании Keitaro</h2>
        <Link
          to="/create"
          style={{
            padding: "8px 16px",
            background: "#2563eb",
            color: "#fff",
            textDecoration: "none",
            borderRadius: 6,
          }}
        >
          + Создать кампанию
        </Link>
      </div>

      {loading && <p>Загрузка кампаний...</p>}

      {error && (
        <div style={{ padding: 10, background: "#fee2e2", color: "#991b1b", marginBottom: 16 }}>
          <strong>Ошибка:</strong> {error}
        </div>
      )}

      {!loading && !error && campaigns.length === 0 && (
        <p style={{ color: "#666" }}>Кампаний пока нет. Нажмите «Создать кампанию», чтобы добавить первую.</p>
      )}

      {!loading && !error && campaigns.length > 0 && (
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #e5e7eb" }}>
              <th style={{ padding: "10px 8px" }}>ID</th>
              <th style={{ padding: "10px 8px" }}>Название</th>
              <th style={{ padding: "10px 8px" }}>Алиас</th>
              <th style={{ padding: "10px 8px" }}>Статус</th>
              <th style={{ padding: "10px 8px", textAlign: "right" }}>Действие</th>
            </tr>
          </thead>
          <tbody>
            {campaigns.map((campaign) => (
              <tr key={campaign.id} style={{ borderBottom: "1px solid #e5e7eb" }}>
                <td style={{ padding: "10px 8px" }}>{campaign.id}</td>
                <td style={{ padding: "10px 8px", fontWeight: 500 }}>{campaign.name}</td>
                <td style={{ padding: "10px 8px", color: "#6b7280" }}>{campaign.alias || "—"}</td>
                <td style={{ padding: "10px 8px" }}>{campaign.state}</td>
                <td style={{ padding: "10px 8px", textAlign: "right" }}>
                  <Link
                    to={`/${campaign.id}/edit`}
                    state={{ campaign }}
                    style={{
                      padding: "6px 12px",
                      background: "#f3f4f6",
                      color: "#111827",
                      textDecoration: "none",
                      borderRadius: 4,
                      border: "1px solid #d1d5db",
                    }}
                  >
                    Редактировать
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
