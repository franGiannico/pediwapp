import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../../api/client.js';
import { formatMoney } from '../../utils/format.js';

// Pestaña "Ocultos": productos sin publicar en Tiendanube. Desde acá se eligen
// cuáles mostrar igual en la app interna (y se pueden volver a quitar).
export default function HiddenProducts({ onExpired }) {
  const [filter, setFilter] = useState('hidden'); // 'hidden' | 'shown'
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState(''); // búsqueda ya "estabilizada" (con demora)
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(null); // { text, withoutPrice }

  const fail = useCallback(
    (err) => {
      if (err.status === 401) onExpired();
      else setError(err.message || 'Ocurrió un error');
    },
    [onExpired]
  );

  // Espera a que termine de escribir antes de buscar.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setOffset(0);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(
    (opts = {}) => {
      setLoading(true);
      setError('');
      return adminApi
        .hiddenProducts({ q: query, filter, offset, refresh: Boolean(opts.refresh) })
        .then(setData)
        .catch(fail)
        .finally(() => setLoading(false));
    },
    [query, filter, offset, fail]
  );

  useEffect(() => {
    load();
  }, [load]);

  function changeFilter(next) {
    if (next === filter) return;
    setFilter(next);
    setOffset(0);
    setSelected(new Set());
    setMessage(null);
  }

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const pageIds = data ? data.items.map((i) => i.id) : [];
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id));

  function togglePage() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  }

  function selectAllResults() {
    if (data) setSelected(new Set(data.allIds));
  }

  async function handleAction() {
    if (!selected.size) return;
    setBusy(true);
    setError('');
    setMessage(null);
    const ids = Array.from(selected);
    try {
      if (filter === 'hidden') {
        const res = await adminApi.showHidden(ids);
        const n = res.count;
        setMessage({
          text: `${n} ${n === 1 ? 'producto ahora se muestra' : 'productos ahora se muestran'} en la app.`,
          withoutPrice: res.withoutPrice || [],
        });
      } else {
        const res = await adminApi.hideShown(ids);
        const n = res.count;
        setMessage({ text: `${n} ${n === 1 ? 'producto volvió' : 'productos volvieron'} a quedar oculto${n === 1 ? '' : 's'}.`, withoutPrice: [] });
      }
      setSelected(new Set());
      await load();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  const total = data ? data.total : 0;
  const pageSize = data ? data.pageSize : 50;
  const from = total ? offset + 1 : 0;
  const to = Math.min(offset + pageSize, total);

  return (
    <div>
      <section className="admin-card">
        <h2>Productos ocultos en Tiendanube</h2>
        <p className="muted small">
          Acá están los productos que no están publicados en Tiendanube. Elegí los que quieras ofrecer en la app y tocá “Mostrar en la app”: se van a ver igual
          que los demás. Para que aparezcan tienen que tener precio en la lista de precios del Excel.
        </p>

        <div className="hidden-filters">
          <div className="seg" role="tablist" aria-label="Qué productos ver">
            <button type="button" role="tab" aria-selected={filter === 'hidden'} className={filter === 'hidden' ? 'active' : ''} onClick={() => changeFilter('hidden')}>
              Ocultos{data ? ` (${data.counts.hidden})` : ''}
            </button>
            <button type="button" role="tab" aria-selected={filter === 'shown'} className={filter === 'shown' ? 'active' : ''} onClick={() => changeFilter('shown')}>
              Ya en la app{data ? ` (${data.counts.shown})` : ''}
            </button>
          </div>
          <input
            type="search"
            className="hidden-search"
            placeholder="Buscar por nombre o SKU"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Buscar productos"
          />
          <button type="button" className="admin-secondary" onClick={() => load({ refresh: true })} disabled={loading || busy}>
            Actualizar desde Tiendanube
          </button>
        </div>

        {error && <p className="admin-error">{error}</p>}
        {message && (
          <div className="admin-success">
            {message.text}
            {message.withoutPrice.length > 0 && (
              <p className="admin-warning-inline">
                Ojo: {message.withoutPrice.length === 1 ? 'este no tiene' : `estos ${message.withoutPrice.length} no tienen`} precio en el Excel y todavía no se
                {message.withoutPrice.length === 1 ? ' ve' : ' ven'} en la app: {message.withoutPrice
                  .slice(0, 5)
                  .map((p) => `${p.name} (${p.sku || 'sin SKU'})`)
                  .join(', ')}
                {message.withoutPrice.length > 5 ? ` y ${message.withoutPrice.length - 5} más` : ''}. Cargalos en el Excel de precios para que se vean.
              </p>
            )}
          </div>
        )}

        <div className="hidden-toolbar">
          <label className="hidden-check">
            <input type="checkbox" checked={allOnPageSelected} onChange={togglePage} disabled={!pageIds.length} />
            <span>Elegir los de esta página</span>
          </label>
          {data && total > pageIds.length && selected.size < total && (
            <button type="button" className="link-btn" onClick={selectAllResults}>
              Elegir los {total} resultados
            </button>
          )}
          {selected.size > 0 && (
            <button type="button" className="link-btn" onClick={() => setSelected(new Set())}>
              Quitar la selección
            </button>
          )}
          <span className="muted small hidden-count">{selected.size} {selected.size === 1 ? 'elegido' : 'elegidos'}</span>
          <button type="button" className="admin-primary" onClick={handleAction} disabled={!selected.size || busy}>
            {busy ? 'Guardando...' : filter === 'hidden' ? 'Mostrar en la app' : 'Volver a ocultar'}
          </button>
        </div>

        {loading && !data ? (
          <p className="muted">Cargando...</p>
        ) : data && data.items.length === 0 ? (
          <p className="muted">
            {query
              ? 'No hay productos que coincidan con la búsqueda.'
              : filter === 'hidden'
                ? 'No hay productos ocultos para mostrar.'
                : 'Todavía no elegiste ningún producto oculto para mostrar.'}
          </p>
        ) : (
          data && (
            <ul className={`hidden-list ${loading ? 'is-loading' : ''}`}>
              {data.items.map((p) => (
                <li key={p.id} className={selected.has(p.id) ? 'selected' : ''}>
                  <label>
                    <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
                    {p.image ? <img src={p.image} alt="" loading="lazy" /> : <span className="hidden-noimg" />}
                    <span className="hidden-info">
                      <span className="hidden-name">{p.name}</span>
                      <span className="muted small">
                        SKU: {p.sku || 'sin SKU'}
                        {p.categories.length ? ` · ${p.categories.slice(0, 2).join(', ')}` : ''}
                      </span>
                    </span>
                    <span className="hidden-meta">
                      {p.price ? <strong>${formatMoney(p.price)}</strong> : p.noPrice ? <span className="warn-text">Sin precio en el Excel</span> : <span className="muted">—</span>}
                      <span className="muted small">{p.stock === null || p.stock === undefined ? 'Sin control de stock' : `Stock: ${p.stock}`}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )
        )}

        {data && total > pageSize && (
          <div className="hidden-pager">
            <button type="button" className="admin-secondary" onClick={() => setOffset(Math.max(0, offset - pageSize))} disabled={offset === 0 || loading}>
              Anterior
            </button>
            <span className="muted small">
              {from}–{to} de {total}
            </span>
            <button type="button" className="admin-secondary" onClick={() => setOffset(offset + pageSize)} disabled={to >= total || loading}>
              Siguiente
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
