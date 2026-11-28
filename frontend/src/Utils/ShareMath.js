export function recalculateShares(offersList) {
  const active = offersList.filter((o) => !o.is_deleted);
  if (active.length === 0) {
    return offersList.map((o) => ({ ...o, share: 0, is_pinned: false }));
  }

  const pinned = active.filter((o) => o.is_pinned);
  let safeList = [...offersList];
  if (pinned.length === active.length) {
    const lastActiveId = active[active.length - 1].offer_id;
    safeList = safeList.map((o) =>
      o.offer_id === lastActiveId ? { ...o, is_pinned: false } : o
    );
  }

  const pinnedSum = safeList
    .filter((o) => !o.is_deleted && o.is_pinned)
    .reduce((sum, o) => sum + Number(o.share), 0);

  const remaining = Math.max(0, 100 - pinnedSum);
  const unpinnedActive = safeList.filter((o) => !o.is_deleted && !o.is_pinned);
  const count = unpinnedActive.length;

  const base = count > 0 ? Math.floor(remaining / count) : 0;
  const rem = count > 0 ? remaining % count : 0;
  let unpinnedIdx = 0;

  return safeList.map((o) => {
    if (o.is_deleted) return { ...o, share: 0, is_pinned: false };
    if (o.is_pinned) return o;
    const share = base + (unpinnedIdx < rem ? 1 : 0);
    unpinnedIdx += 1;
    return { ...o, share };
  });
}

export function isDifferentFromKt(localOffers, ktOffers) {
  const activeLocal = localOffers
    .filter((o) => !o.is_deleted)
    .map((o) => ({ offer_id: Number(o.offer_id), share: Number(o.share) }))
    .sort((a, b) => a.offer_id - b.offer_id);

  const activeKt = (ktOffers || [])
    .filter((o) => (o.state || "active") === "active")
    .map((o) => ({ offer_id: Number(o.offer_id), share: Number(o.share) }))
    .sort((a, b) => a.offer_id - b.offer_id);

  if (activeLocal.length !== activeKt.length) return true;
  return activeLocal.some(
    (item, i) => item.offer_id !== activeKt[i].offer_id || item.share !== activeKt[i].share
  );
}
