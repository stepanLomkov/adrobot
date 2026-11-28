import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { API_URL } from "../Consts";

export function Create() {
  const [offers, setOffers] = useState([]);
  const [domains, setDomains] = useState([]);
  const [groups, setGroups] = useState([]);
  const [sources, setSources] = useState([]);

  const [form, setForm] = useState({
    name: "",
    country_code: "",
    offer_id: "",
    domain_id: "",
    group_id: "",
    traffic_source_id: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [createdResult, setCreatedResult] = useState(null);

  const submitControllerRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDictionaries() {
      try {
        const [offersRes, domainsRes, groupsRes, sourcesRes] = await Promise.all([
          fetch(`${API_URL}/offers`, { signal: controller.signal }),
          fetch(`${API_URL}/domains`, { signal: controller.signal }),
          fetch(`${API_URL}/groups`, { signal: controller.signal }),
          fetch(`${API_URL}/traffic-sources`, { signal: controller.signal }),
        ]);

        if (!offersRes.ok || !domainsRes.ok || !groupsRes.ok || !sourcesRes.ok) {
          throw new Error("Не удалось загрузить справочники с бэкенда");
        }

        setOffers(await offersRes.json());
        setDomains(await domainsRes.json());
        setGroups(await groupsRes.json());
        setSources(await sourcesRes.json());
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      }
    }

    loadDictionaries();

    return () => {
      controller.abort();
      submitControllerRef.current?.abort();
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === "country_code" ? value.toUpperCase() : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    submitControllerRef.current?.abort();
    const controller = new AbortController();
    submitControllerRef.current = controller;

    setError(null);
    setCreatedResult(null);
    setLoading(true);

    try {
      const payload = {
        name: form.name,
        country_code: form.country_code,
        offer_id: form.offer_id ? Number(form.offer_id) : null,
        domain_id: form.domain_id ? Number(form.domain_id) : null,
        group_id: form.group_id ? Number(form.group_id) : null,
        traffic_source_id: form.traffic_source_id ? Number(form.traffic_source_id) : null,
      };

      const res = await fetch(`${API_URL}/campaigns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const data = await res.json();

      if (!res.ok) {
        if (Array.isArray(data.detail)) {
          const messages = data.detail.map((item) => {
            const field = item.loc[item.loc.length - 1];
            return `${field}: ${item.msg}`;
          });
          throw new Error(messages.join(" | "));
        }
        throw new Error(data.detail || "Ошибка при создании кампании");
      }

      setCreatedResult(data);
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message);
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  };

  return (
    <div style={{ maxWidth: 480, margin: "40px auto", fontFamily: "sans-serif" }}>
      <div style={{ marginBottom: 16 }}>
        <Link to="/" style={{ textDecoration: "none", color: "#2563eb" }}>
          ← Назад к списку кампаний
        </Link>
      </div>

      <h2>Создаватор кампаний Keitaro</h2>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label>
          Название кампании:
          <input
            type="text"
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="Например: Test GM"
            style={{ width: "100%", padding: 6 }}
          />
        </label>

        <label>
          Гео-код страны (2 заглавные буквы, ISO):
          <input
            type="text"
            name="country_code"
            maxLength={2}
            value={form.country_code}
            onChange={handleChange}
            placeholder="GM"
            style={{ width: "100%", padding: 6 }}
          />
        </label>

        <label>
          Оффер:
          <select name="offer_id" value={form.offer_id} onChange={handleChange} style={{ width: "100%", padding: 6 }}>
            <option value="">-- Выберите оффер --</option>
            {offers.map((o) => (
              <option key={o.id} value={o.id}>
                [{o.id}] {o.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Домен:
          <select name="domain_id" value={form.domain_id} onChange={handleChange} style={{ width: "100%", padding: 6 }}>
            <option value="">-- Выберите домен --</option>
            {domains.map((d) => (
              <option key={d.id} value={d.id}>
                [{d.id}] {d.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Группа:
          <select name="group_id" value={form.group_id} onChange={handleChange} style={{ width: "100%", padding: 6 }}>
            <option value="">-- Выберите группу --</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                [{g.id}] {g.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Источник трафика:
          <select
            name="traffic_source_id"
            value={form.traffic_source_id}
            onChange={handleChange}
            style={{ width: "100%", padding: 6 }}
          >
            <option value="">-- Выберите источник --</option>
            {sources.map((s) => (
              <option key={s.id} value={s.id}>
                [{s.id}] {s.name}
              </option>
            ))}
          </select>
        </label>

        <button type="submit" disabled={loading} style={{ padding: 10, cursor: "pointer" }}>
          {loading ? "Создание..." : "Создать кампанию"}
        </button>
      </form>

      {error && (
        <div style={{ marginTop: 16, padding: 10, background: "#fee2e2", color: "#991b1b" }}>
          <strong>Ошибка:</strong> {error}
        </div>
      )}

            {createdResult && (
        <div style={{ marginTop: 16, padding: 12, background: "#dcfce7", color: "#166534", borderRadius: 6 }}>
          <div>
            <strong>Кампания создана!</strong> ID: {createdResult.campaign.id}
          </div>
          <div>Поток 1 (Geo): ID {createdResult.geo_stream.id}</div>
          <div>Поток 2 (Offers): ID {createdResult.offer_stream.id}</div>

          <div style={{ marginTop: 10 }}>
            <Link
              to={`/${createdResult.campaign.id}/edit`}
              state={{ campaign: createdResult.campaign }}
              style={{
                display: "inline-block",
                padding: "6px 12px",
                background: "#166534",
                color: "#fff",
                textDecoration: "none",
                borderRadius: 4,
              }}
            >
              Перейти к редактированию офферов →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
