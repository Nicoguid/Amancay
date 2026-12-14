'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Download, Upload, Plus, Undo2, LogOut, MapPin, Store, ClipboardList, Boxes, TriangleAlert } from 'lucide-react';
import { logout } from './actions';
import { MetricsTab } from './MetricsTab';
import { applyPercentage, lowStockLimit, matchesMassFilter, type MassFilter, type CsvProductRow } from '@/lib/productUtils';
import { useAdmin } from './AdminDataContext';
import type { PriceSnapshot } from './dataActions';
import type { OrderStatus, Product } from '@/lib/types';
import { PAYMENT_LABELS, SHIPPING_LABELS, STORE, formatPrice, normalizeText } from '@/lib/storeConfig';
import { useTodayHours } from '@/lib/useStoreHours';
import { MAX_PRICE, headerIndex, parseArNumber, parseArsPrice, parseCsv, toCsv } from '@/lib/csv';
import { ProductImage } from '@/components/ProductImage';
import { CategoriesTab, ProductEditor } from './CatalogEditor';

type Tab = 'prices' | 'products' | 'categories' | 'orders' | 'metrics';

const TABS: { id: Tab; label: string }[] = [
  { id: 'prices', label: 'Precios' },
  { id: 'products', label: 'Productos y stock' },
  { id: 'categories', label: 'Rubros' },
  { id: 'orders', label: 'Pedidos' },
  { id: 'metrics', label: 'Resumen' },
];

const STATUS_LABELS: Record<OrderStatus, string> = {
  pendiente: 'Pendiente de pago',
  pagado: 'Pagado',
  en_preparacion: 'En preparación',
  listo_para_retirar: 'Listo para retirar',
  despachado: 'Despachado',
  entregado: 'Entregado',
  cancelado: 'Cancelado (vuelve el stock)',
};


// Hora de Buenos Aires aunque el dispositivo esté configurado en otro huso.
const dateFormat = new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Argentina/Buenos_Aires' });

const card = 'card-rest rounded-lg bg-white p-5 sm:p-6';
const field = 'field text-sm';
const primaryBtn = 'btn btn-primary text-sm';
const secondaryBtn = 'btn btn-quiet text-sm';

const todayFormat = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Argentina/Buenos_Aires' });

/**
 * Líneas con stock bajo (cada variante o el producto simple), según la alerta de cada producto.
 * Con variantes, la alerta vale para cada una: "avisame con 2 o menos" de cada tamaño.
 */
function lowStockLines(products: Product[], alerts: Record<string, number>) {
  const lines: { key: string; sku: string; name: string; stock: number; limit: number }[] = [];
  for (const p of products) {
    if (!p.active) continue;
    const limit = lowStockLimit(alerts, p.id);
    if (p.variants?.length) {
      for (const v of p.variants) {
        if (v.stock <= limit) lines.push({ key: `${p.id}-${v.id}`, sku: v.sku, name: `${p.name} — ${v.name}`, stock: v.stock, limit });
      }
    } else if (p.stock <= limit) {
      lines.push({ key: p.id, sku: p.sku, name: p.name, stock: p.stock, limit });
    }
  }
  return lines.sort((a, b) => a.stock - b.stock);
}

export function AdminPanel() {
  const { products, orders, isHydrated, lowStockAlerts } = useAdmin();
  const [activeTab, setActiveTab] = useState<Tab>('prices');
  const pendingOrders = orders.filter((o) => o.status === 'pendiente' || o.status === 'en_preparacion').length;
  const readyOrders = orders.filter((o) => o.status === 'listo_para_retirar').length;
  const activeProducts = products.filter((p) => p.active);
  const activeCount = activeProducts.length;
  const materoCount = activeProducts.filter((p) => p.category === 'mates' || p.category === 'bombillas').length;
  const lowStock = lowStockLines(products, lowStockAlerts).length;
  const today = useTodayHours();

  return (
    <div className="min-h-screen bg-[var(--bg-page)] pb-16 text-[var(--ink-primary)]">
      {/* Cabecera del panel (Figma: "Panel de Control Interno"), con datos reales del navegador. */}
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8 lg:px-8">
        <header className="enter card-rest rounded-lg bg-white p-5 sm:p-7">
          <div className="flex flex-col items-start justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-[var(--ink-muted)]">
                {today && (
                  <span className={`tag ${today.isOpen ? 'tag-gold' : 'tag-quiet'}`}>
                    <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${today.isOpen ? 'bg-[var(--ink-on-gold)]' : 'bg-[var(--ink-muted)]'}`} />
                    {today.isOpen ? 'Local abierto' : 'Local cerrado'} · Hoy: {today.time}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {STORE.address}
                </span>
              </p>
              <h1 className="mt-2.5 font-display text-[30px] leading-tight tracking-[-0.02em] sm:text-[36px]">
                Panel del local{' '}
                {isHydrated && <span className="font-sans text-base font-medium text-[var(--ink-muted)]">· {todayFormat.format(new Date())}</span>}
              </h1>
              <p className="mt-1.5 text-[15px] text-[var(--ink-muted)]">Precios, stock y pedidos. Los cambios se guardan en la base y se ven en la tienda al instante.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/" className="btn btn-quiet text-sm">
                <Store className="h-4 w-4" aria-hidden="true" />
                Ver la tienda
              </Link>
              <form action={logout}>
                <button type="submit" className="btn btn-primary text-sm">
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Cerrar sesión
                </button>
              </form>
            </div>
          </div>

          {isHydrated && (
            <dl className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-btn bg-[var(--bg-subtle)] p-4">
                <dt className="flex items-center justify-between text-[12px] font-bold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                  Pedidos por atender
                  <span className="icon-tile h-9 w-9">
                    <ClipboardList className="h-4 w-4" aria-hidden="true" />
                  </span>
                </dt>
                <dd className="mt-1">
                  <span className="font-display text-[32px] leading-none tabular-nums">{pendingOrders}</span>
                  <span className="mt-1.5 block text-sm text-[var(--ink-muted)]">
                    <span className="font-semibold tabular-nums text-[var(--ink-gold)]">{readyOrders}</span> {readyOrders === 1 ? 'listo' : 'listos'} para retirar
                  </span>
                </dd>
              </div>
              <div className="rounded-btn bg-[var(--bg-subtle)] p-4">
                <dt className="flex items-center justify-between text-[12px] font-bold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                  Catálogo publicado
                  <span className="icon-tile h-9 w-9 bg-[var(--chip-strong)] text-[var(--ink-primary)]">
                    <Boxes className="h-4 w-4" aria-hidden="true" />
                  </span>
                </dt>
                <dd className="mt-1">
                  <span className="font-display text-[32px] leading-none tabular-nums">{activeCount}</span>{' '}
                  <span className="text-sm text-[var(--ink-muted)]">{activeCount === 1 ? 'producto' : 'productos'}</span>
                  <span className="mt-1.5 block text-sm text-[var(--ink-muted)]">
                    <span className="tabular-nums">{materoCount}</span> de mate · <span className="tabular-nums">{activeCount - materoCount}</span> de perfumería
                  </span>
                  <span aria-hidden="true" className="mt-2 flex h-1 overflow-hidden rounded-full bg-[var(--brand-gold)]">
                    <span className="bg-[var(--brand-espresso)]" style={{ width: `${activeCount ? (materoCount / activeCount) * 100 : 0}%` }} />
                  </span>
                </dd>
              </div>
              <div className="rounded-btn bg-[var(--bg-subtle)] p-4">
                <dt className="flex items-center justify-between text-[12px] font-bold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                  Stock bajo
                  <span className={`icon-tile h-9 w-9 ${lowStock > 0 ? 'bg-[#f6d9d3] text-[var(--amancay-wine)]' : 'bg-[var(--brand-olive-wash)] text-[var(--brand-olive)]'}`}>
                    <TriangleAlert className="h-4 w-4" aria-hidden="true" />
                  </span>
                </dt>
                <dd className="mt-1">
                  <span className={`font-display text-[32px] leading-none tabular-nums ${lowStock > 0 ? 'text-[var(--amancay-wine)]' : ''}`}>{lowStock}</span>{' '}
                  <span className="text-sm text-[var(--ink-muted)]">{lowStock === 1 ? 'línea' : 'líneas'}</span>
                  <span className="mt-1.5 block text-sm text-[var(--ink-muted)]">Según la alerta de cada producto. El detalle está en Resumen.</span>
                </dd>
              </div>
            </dl>
          )}
        </header>
      </div>

      <nav aria-label="Secciones del panel" className="sticky top-16 z-30 mt-4 bg-[var(--bg-page)]/95 backdrop-blur-md sm:top-[72px] lg:top-[117px]">
        <ul className="no-scrollbar mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-2.5 sm:px-6 lg:px-8">
          {TABS.map((tab) => (
            <li key={tab.id}>
              <button
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={activeTab === tab.id}
                className={`tap-interactive flex min-h-11 items-center gap-2 whitespace-nowrap rounded-btn px-4 text-sm font-semibold ${
                  activeTab === tab.id ? 'bg-[var(--brand-espresso)] text-white' : 'bg-[var(--chip)] text-[var(--ink-primary)] hover:bg-[var(--chip-strong)]'
                }`}
              >
                {tab.label}
                {tab.id === 'orders' && pendingOrders > 0 && (
                  <span className="rounded-full bg-[var(--brand-gold)] px-2 text-xs tabular-nums text-[var(--ink-on-gold)]">
                    {pendingOrders}
                    <span className="sr-only"> pendientes</span>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div key={activeTab} className="swap-in mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {!isHydrated ? (
          <p className="text-[var(--ink-muted)]">Cargando datos…</p>
        ) : activeTab === 'prices' ? (
          <PricesTab products={products} />
        ) : activeTab === 'products' ? (
          <ProductsTab products={products} />
        ) : activeTab === 'categories' ? (
          <CategoriesTab />
        ) : activeTab === 'orders' ? (
          <OrdersTab />
        ) : (
          <MetricsTabWithStock />
        )}
      </div>
    </div>
  );
}

// ---------------- Precios ----------------

function PricesTab({ products }: { products: Product[] }) {
  const { applyMassPercentageIncrease, restorePrices, importProductsFromCsvData, categories: CATEGORIES, suppliers, supplierNames } = useAdmin();
  const [busy, setBusy] = useState(false);
  const [filterType, setFilterType] = useState<MassFilter>('category');
  const [filterValue, setFilterValue] = useState<string>('mates');
  const [percentage, setPercentage] = useState('10');
  const [result, setResult] = useState<{ message: string; previous?: PriceSnapshot[]; error?: boolean } | null>(null);
  const [csvReport, setCsvReport] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const brands = useMemo(() => Array.from(new Set(products.map((p) => p.brand))).filter(Boolean).sort(), [products]);
  const pct = parseArNumber(percentage);
  const validPct = pct !== null && pct !== 0 && pct > -90 && pct < 500;
  const preview = useMemo(
    () => products.filter((p) => matchesMassFilter(p, filterType, filterValue, suppliers)),
    [products, filterType, filterValue, suppliers]
  );

  const apply = async () => {
    if (!validPct || pct === null || busy) return;
    setBusy(true);
    const res = await applyMassPercentageIncrease(filterType, filterValue, pct);
    setBusy(false);
    if (!res.ok) return setResult({ message: res.error, error: true });
    const { affectedCount, previous } = res.data;
    setResult({
      message: `Listo: ${affectedCount} ${affectedCount === 1 ? 'producto actualizado' : 'productos actualizados'} (${pct > 0 ? '+' : ''}${pct} %).`,
      previous,
    });
  };

  const exportCsv = () => {
    const rows: (string | number)[][] = [['ID', 'SKU', 'Nombre', 'Marca', 'Rubro', 'Precio', 'Stock']];
    for (const p of products) rows.push([p.id, p.sku, p.name, p.brand, p.category, p.price, p.stock]);
    const blob = new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `amancay_catalogo_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Una planilla de catálogo pesa unos pocos KB: algo enorme es un archivo equivocado.
    if (file.size > 2 * 1024 * 1024) {
      setCsvReport('El archivo pesa más de 2 MB. ¿Es la planilla correcta? Exportala de nuevo como CSV.');
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const rows = parseCsv(String(reader.result ?? ''));
      if (rows.length < 2) {
        setCsvReport('La planilla está vacía o no tiene encabezados.');
        return;
      }
      const [headers, ...data] = rows;
      const col = {
        id: headerIndex(headers, 'id'),
        sku: headerIndex(headers, 'sku', 'codigo'),
        name: headerIndex(headers, 'nombre', 'producto', 'articulo'),
        brand: headerIndex(headers, 'marca'),
        category: headerIndex(headers, 'rubro', 'categoria'),
        price: headerIndex(headers, 'precio'),
        stock: headerIndex(headers, 'stock'),
      };
      if (col.sku < 0 && col.id < 0) {
        setCsvReport('Falta la columna SKU o ID para saber qué producto actualizar.');
        return;
      }
      const parsed: CsvProductRow[] = [];
      const problems: string[] = [];
      data.forEach((row, i) => {
        const line = i + 2;
        const get = (index: number) => (index >= 0 ? row[index] ?? '' : '');
        const priceRaw = get(col.price);
        const stockRaw = get(col.stock);
        const price = priceRaw ? parseArsPrice(priceRaw) : undefined;
        const stock = stockRaw ? parseArNumber(stockRaw) : undefined;
        const categoryRaw = normalizeText(get(col.category));
        const category = CATEGORIES.find((c) => c.id === categoryRaw)?.id;
        if (price === null) {
          problems.push(`fila ${line}: precio "${priceRaw}" no válido (mayor a 0 y hasta ${formatPrice(MAX_PRICE)})`);
          return;
        }
        if (stock === null || (stock !== undefined && (stock < 0 || !Number.isInteger(stock)))) {
          problems.push(`fila ${line}: stock "${stockRaw}" no válido`);
          return;
        }
        if (categoryRaw && !category) {
          problems.push(`fila ${line}: rubro "${get(col.category)}" no existe`);
          return;
        }
        parsed.push({
          id: get(col.id) || undefined,
          sku: get(col.sku) || undefined,
          name: get(col.name) || undefined,
          brand: get(col.brand) || undefined,
          category,
          price: price ?? undefined,
          stock: stock ?? undefined,
        });
      });
      if (fileRef.current) fileRef.current.value = '';
      setCsvReport('Importando la planilla…');
      void importProductsFromCsvData(parsed).then((res) => {
        if (!res.ok) return setCsvReport(res.error);
        const { updated, created } = res.data;
        const parts = [`${updated} actualizados`, `${created} nuevos`];
        if (problems.length) parts.push(`${problems.length} filas salteadas (${problems.slice(0, 3).join('; ')}${problems.length > 3 ? '…' : ''})`);
        setCsvReport(`Planilla importada: ${parts.join(', ')}.`);
      });
    };
    reader.readAsText(file, 'utf-8');
  };

  return (
    <>
      <section aria-labelledby="ajuste-title" className={`${card} space-y-5`}>
        <div>
          <h2 id="ajuste-title" className="font-display text-2xl">
            Aumento por rubro, marca o proveedor
          </h2>
          <p className="text-[var(--ink-muted)]">Cuando el proveedor manda lista nueva. Los precios se redondean a $50.</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="mass-type" className="mb-1.5 block text-sm font-semibold">
              Aplicar a
            </label>
            <select
              id="mass-type"
              value={filterType}
              onChange={(e) => {
                const value = e.target.value as MassFilter;
                setFilterType(value);
                if (value === 'category') setFilterValue('mates');
                if (value === 'brand') setFilterValue(brands[0] ?? '');
                if (value === 'supplier') setFilterValue(supplierNames[0] ?? '');
              }}
              className={field}
            >
              <option value="category">Un rubro</option>
              <option value="brand">Una marca</option>
              <option value="supplier" disabled={supplierNames.length === 0}>
                {supplierNames.length ? 'Un proveedor' : 'Un proveedor (cargalo primero en cada producto)'}
              </option>
              <option value="all">Todo el catálogo</option>
            </select>
          </div>
          {filterType !== 'all' && (
            <div>
              <label htmlFor="mass-value" className="mb-1.5 block text-sm font-semibold">
                {filterType === 'category' ? 'Rubro' : filterType === 'brand' ? 'Marca' : 'Proveedor'}
              </label>
              <select id="mass-value" value={filterValue} onChange={(e) => setFilterValue(e.target.value)} className={field}>
                {(filterType === 'category'
                  ? CATEGORIES.map((c) => ({ v: c.id, l: c.label }))
                  : (filterType === 'brand' ? brands : supplierNames).map((b) => ({ v: b, l: b }))
                ).map(
                  (o) => (
                    <option key={o.v} value={o.v}>
                      {o.l}
                    </option>
                  )
                )}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="mass-pct" className="mb-1.5 block text-sm font-semibold">
              Porcentaje
            </label>
            <div className="flex gap-2">
              <input
                id="mass-pct"
              name="percentage"
              autoComplete="off"
                type="text"
                inputMode="decimal"
                value={percentage}
                onChange={(e) => setPercentage(e.target.value)}
                aria-invalid={!validPct || undefined}
                aria-describedby="mass-pct-hint"
                className={`${field} tabular-nums`}
              />
              <button type="button" onClick={apply} disabled={!validPct || preview.length === 0 || busy} aria-busy={busy} className={primaryBtn}>
                Aplicar
              </button>
            </div>
            <p id="mass-pct-hint" className="mt-1 text-sm text-[var(--ink-muted)]">
              Ej.: 12 para subir, −5 para bajar.
            </p>
          </div>
        </div>

        <div role="status">
          {result && (
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-md border bg-[var(--bg-page)] p-3 ${
                result.error ? 'border-[var(--amancay-wine)]' : 'border-[var(--amancay-emerald)]'
              }`}
            >
              <p className={`font-semibold ${result.error ? 'text-[var(--amancay-wine)]' : 'text-[var(--amancay-emerald)]'}`}>{result.message}</p>
              {result.previous && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await restorePrices(result.previous!);
                    setResult(res.ok ? { message: 'Se deshizo el último aumento.' } : { message: res.error, error: true });
                  }}
                  className={secondaryBtn}
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                  Deshacer
                </button>
              )}
            </div>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold">
            Vista previa: {preview.length} {preview.length === 1 ? 'producto' : 'productos'}
          </h3>
          <div className="max-h-96 overflow-auto rounded-md border border-[var(--amancay-border)]">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-[var(--bg-subtle)]">
                <tr>
                  <th scope="col" className="px-4 py-2.5">Producto</th>
                  <th scope="col" className="px-4 py-2.5 text-right">Precio actual</th>
                  <th scope="col" className="px-4 py-2.5 text-right">Precio nuevo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bg-subtle)]">
                {preview.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5">
                      {p.name}
                      <span className="block text-xs text-[var(--ink-muted)]">{p.sku}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatPrice(p.price)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[var(--amancay-emerald)]">
                      {validPct && pct !== null ? formatPrice(applyPercentage(p, pct).price) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section aria-labelledby="csv-title" className={`${card} space-y-4`}>
        <div>
          <h2 id="csv-title" className="font-display text-2xl">
            Planilla de precios
          </h2>
          <p className="text-[var(--ink-muted)]">
            Descargá el catálogo, cambiá precios o stock en Excel y volvé a subirlo. Se actualiza por SKU; las celdas vacías no se
            tocan.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={exportCsv} className={secondaryBtn}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Descargar planilla
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className={primaryBtn}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            Subir planilla
          </button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={handleCsvUpload} className="sr-only" tabIndex={-1} aria-hidden="true" />
        </div>
        <p role="status" className="text-sm">
          {csvReport}
        </p>
      </section>
    </>
  );
}

// ---------------- Productos ----------------

function ProductsTab({ products }: { products: Product[] }) {
  const { toggleProductActive, categories, suppliers, lowStockAlerts } = useAdmin();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  // null = cerrado; { product: null } = nuevo; { product } = editar
  const [editor, setEditor] = useState<{ product: Product | null } | null>(null);

  const list = products.filter((p) => {
    if (category !== 'all' && p.category !== category) return false;
    const q = normalizeText(search);
    return !q || normalizeText(`${p.name} ${p.brand} ${p.sku} ${suppliers[p.id] ?? ''}`).includes(q);
  });
  const rubro = (id: string) => categories.find((c) => c.id === id)?.label ?? id;

  return (
    <>
      <div className={`${card} flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between`}>
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <label htmlFor="prod-search" className="mb-1.5 block text-sm font-semibold">
              Buscar
            </label>
            <input
              id="prod-search"
              name="search"
              autoComplete="off"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nombre, marca, proveedor o código…"
              className={field}
            />
          </div>
          <div>
            <label htmlFor="prod-cat" className="mb-1.5 block text-sm font-semibold">
              Rubro
            </label>
            <select id="prod-cat" value={category} onChange={(e) => setCategory(e.target.value)} className={field}>
              <option value="all">Todos</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button type="button" onClick={() => setEditor({ product: null })} aria-haspopup="dialog" className={primaryBtn}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Nuevo producto
        </button>
      </div>

      <p className="text-sm text-[var(--ink-muted)]">
        Tocá un producto para cambiar fotos, precio, stock, descripción o borrarlo. {list.length} {list.length === 1 ? 'producto' : 'productos'}.
      </p>

      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {list.map((p) => {
          const lines = p.variants?.length ? p.variants : null;
          const limit = lowStockLimit(lowStockAlerts, p.id);
          const low = lines ? lines.some((v) => v.stock <= limit) : p.stock <= limit;
          return (
            <li key={p.id} className={`card-rest flex gap-3 rounded-lg bg-white p-3 ${p.active ? '' : 'opacity-70'}`}>
              <button
                type="button"
                onClick={() => setEditor({ product: p })}
                className="flex min-w-0 flex-1 gap-3 text-left"
                aria-haspopup="dialog"
              >
                <span className="h-20 w-20 shrink-0 overflow-hidden rounded-md bg-[var(--bg-sunken)]">
                  <ProductImage src={p.images[0]} alt="" width={80} height={80} className="photo-on-linen h-full w-full object-contain p-1" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold leading-snug">{p.name}</span>
                  <span className="block text-xs text-[var(--ink-muted)]">
                    {rubro(p.category)} · {p.brand}
                  </span>
                  {suppliers[p.id] && <span className="block text-xs text-[var(--ink-muted)]">Proveedor: {suppliers[p.id]}</span>}
                  <span className="mt-1 block text-sm font-semibold tabular-nums">
                    {lines && lines.length > 1 ? `Desde ${formatPrice(Math.min(...lines.map((v) => v.price)))}` : formatPrice(p.price)}
                  </span>
                  <span className={`block text-xs tabular-nums ${low ? 'font-semibold text-[var(--amancay-wine)]' : 'text-[var(--ink-muted)]'}`}>
                    Stock: {lines ? lines.map((v) => `${v.name} ${v.stock}`).join(' · ') : p.stock}
                  </span>
                </span>
              </button>
              <div className="flex shrink-0 flex-col items-end justify-between gap-2">
                <button
                  type="button"
                  onClick={() => void toggleProductActive(p.id)}
                  aria-pressed={p.active}
                  className={`min-h-9 rounded-btn px-3 text-xs font-semibold ${
                    p.active ? 'bg-[var(--amancay-emerald)] text-white' : 'border border-[var(--amancay-border)] bg-white text-[var(--ink-muted)]'
                  }`}
                >
                  {p.active ? 'Publicado' : 'Oculto'}
                  <span className="sr-only">: {p.name}</span>
                </button>
                <button type="button" onClick={() => setEditor({ product: p })} className={secondaryBtn}>
                  Editar<span className="sr-only"> {p.name}</span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {editor && <ProductEditor key={editor.product?.id ?? 'nuevo'} product={editor.product} open onClose={() => setEditor(null)} />}
    </>
  );
}

// ---------------- Pedidos ----------------

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pendiente: 'Sin cobrar',
  aprobado: 'Cobrado',
  rechazado: 'Rechazado',
  reembolsado: 'Reembolsado',
  reembolso_parcial: 'Reembolso parcial',
  cancelado: 'Cancelado',
  vencido: 'Vencido',
};

const WITHDRAWAL_LABELS = { recibido: 'Recibido', en_proceso: 'En proceso', reembolsado: 'Reembolsado', rechazado: 'Rechazado' } as const;

function WithdrawalsList() {
  const { withdrawals, setWithdrawalStatus } = useAdmin();
  const open = withdrawals.filter((w) => w.status === 'recibido' || w.status === 'en_proceso');
  if (withdrawals.length === 0) return null;
  return (
    <section aria-labelledby="arr-title" className={`${card} mb-6 space-y-3`}>
      <div>
        <h2 id="arr-title" className="font-display text-2xl">
          Botón de arrepentimiento{' '}
          <span className="font-sans text-base font-medium text-[var(--ink-muted)]">· {open.length} abiertos</span>
        </h2>
        <p className="text-sm text-[var(--ink-muted)]">
          Tenés que responder y devolver el total. El código se tiene que mandar por email dentro de las 24 h.
        </p>
      </div>
      <ul className="divide-y divide-[var(--bg-subtle)]">
        {withdrawals.slice(0, 30).map((w) => (
          <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div>
              <p className="font-semibold">
                {w.code} · pedido {w.orderNumber}{' '}
                {!w.orderId && <span className="tag tag-quiet">no coincide con un pedido</span>}
              </p>
              <p className="text-[var(--ink-muted)]">
                {w.fullName} · {w.email} · {dateFormat.format(new Date(w.createdAt))}
                {!w.emailSentAt && <span className="text-[var(--amancay-wine)]"> · email sin enviar</span>}
              </p>
            </div>
            <label className="flex items-center gap-2">
              <span className="sr-only">Estado del trámite {w.code}</span>
              <select
                value={w.status}
                onChange={(e) => void setWithdrawalStatus(w.id, e.target.value as keyof typeof WITHDRAWAL_LABELS)}
                className="rounded-md border border-[var(--amancay-border)] bg-white px-2 py-2 text-sm"
              >
                {(Object.keys(WITHDRAWAL_LABELS) as (keyof typeof WITHDRAWAL_LABELS)[]).map((k) => (
                  <option key={k} value={k}>
                    {WITHDRAWAL_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

function OrdersTab() {
  return (
    <>
      <WithdrawalsList />
      <OrdersTable />
    </>
  );
}

function OrdersTable() {
  const { orders, updateOrderStatus, refundOrder } = useAdmin();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ id: string; text: string; error?: boolean } | null>(null);

  if (orders.length === 0) return <p className={card}>Todavía no hay pedidos.</p>;

  const changeStatus = async (id: string, status: OrderStatus) => {
    setBusyId(id);
    const res = await updateOrderStatus(id, status);
    setBusyId(null);
    setNotice(res.ok ? null : { id, text: res.error, error: true });
  };

  const refund = async (id: string, number: string) => {
    if (!window.confirm(`¿Reembolsar el total del pedido ${number}? No se puede deshacer.`)) return;
    setBusyId(id);
    const res = await refundOrder(id);
    setBusyId(null);
    setNotice(res.ok ? { id, text: res.data.note } : { id, text: res.error, error: true });
  };

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--amancay-border)] bg-white">
      <table className="w-full min-w-[980px] text-left text-sm">
        <caption className="sr-only">Pedidos</caption>
        <thead className="bg-[var(--bg-subtle)]">
          <tr>
            <th scope="col" className="px-4 py-3">Pedido</th>
            <th scope="col" className="px-4 py-3">Fecha</th>
            <th scope="col" className="px-4 py-3">Cliente</th>
            <th scope="col" className="px-4 py-3">Entrega</th>
            <th scope="col" className="px-4 py-3">Pago</th>
            <th scope="col" className="px-4 py-3 text-right">Total</th>
            <th scope="col" className="px-4 py-3">Estado</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--bg-subtle)]">
          {orders.map((o) => {
            const paid = o.paymentStatus === 'aprobado';
            const busy = busyId === o.id;
            return (
              <tr key={o.id} className={o.status === 'cancelado' ? 'text-[var(--ink-muted)]' : undefined}>
                <td className="px-4 py-3 font-semibold">
                  {o.orderNumber}
                  <span className="block text-xs font-normal text-[var(--ink-muted)]">
                    {o.items.reduce((n, i) => n + i.quantity, 0)} u. · {o.items.map((i) => i.productName).join(', ').slice(0, 60)}
                  </span>
                </td>
                <td className="px-4 py-3 tabular-nums">{dateFormat.format(new Date(o.createdAt))}</td>
                <td className="px-4 py-3">
                  {o.customer.fullName}
                  <span className="block text-xs text-[var(--ink-muted)]">
                    {o.customer.phone} · {o.customer.email}
                  </span>
                  {o.consent?.length ? (
                    <span className="mt-0.5 block text-xs text-[var(--brand-olive)]">
                      Aceptó {o.consent.map((c) => `${c.doc} v${c.version}`).join(' y ')} · {dateFormat.format(new Date(o.consent[0].at))}
                    </span>
                  ) : (
                    <span className="mt-0.5 block text-xs text-[var(--ink-muted)]">Sin registro de consentimiento</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {SHIPPING_LABELS[o.shippingMethod]}
                  {o.shippingMethod !== 'pickup' && o.customer.address && (
                    <span className="block text-xs text-[var(--ink-muted)]">
                      {o.customer.address}, {o.customer.city} ({o.customer.postalCode})
                      {o.customer.dni ? ` · DNI ${o.customer.dni}` : ''}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {PAYMENT_LABELS[o.paymentMethod] ?? o.paymentMethod}
                  <span className={`block text-xs ${paid ? 'text-[var(--brand-olive)]' : 'text-[var(--ink-muted)]'}`}>
                    {PAYMENT_STATUS_LABELS[o.paymentStatus ?? 'pendiente']}
                    {o.expiresAt && o.status !== 'cancelado' && ` · vence ${dateFormat.format(new Date(o.expiresAt))}`}
                  </span>
                  {paid && o.status !== 'cancelado' && (
                    <button
                      type="button"
                      onClick={() => refund(o.id, o.orderNumber)}
                      disabled={busy}
                      className="mt-1 text-xs font-semibold text-[var(--amancay-wine)] underline underline-offset-2"
                    >
                      Reembolsar<span className="sr-only"> el pedido {o.orderNumber}</span>
                    </button>
                  )}
                </td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums">
                  {formatPrice(o.total)}
                  {!!o.paymentSurcharge && (
                    <span className="block text-xs font-normal text-[var(--ink-muted)]">incluye {formatPrice(o.paymentSurcharge)} de recargo MP</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <label htmlFor={`status-${o.id}`} className="sr-only">
                    Estado del pedido {o.orderNumber}
                  </label>
                  <select
                    id={`status-${o.id}`}
                    value={o.status}
                    disabled={busy || o.status === 'cancelado'}
                    aria-busy={busy}
                    onChange={(e) => {
                      const next = e.target.value as OrderStatus;
                      if (next === 'cancelado' && !window.confirm(`¿Cancelar el pedido ${o.orderNumber}? El stock vuelve al catálogo.`)) return;
                      void changeStatus(o.id, next);
                    }}
                    className="rounded-md border border-[var(--amancay-border)] bg-white px-2 py-2 text-sm text-[var(--ink-primary)]"
                  >
                    {(Object.keys(STATUS_LABELS) as OrderStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                  {notice?.id === o.id && (
                    <p role={notice.error ? 'alert' : 'status'} className={`mt-1 max-w-[220px] text-xs ${notice.error ? 'text-[var(--amancay-wine)]' : 'text-[var(--brand-olive)]'}`}>
                      {notice.text}
                    </p>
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

// ---------------- Resumen ----------------

function MetricsTabWithStock() {
  const { products, lowStockAlerts } = useAdmin();
  return <MetricsTab lowStock={lowStockLines(products, lowStockAlerts)} />;
}
