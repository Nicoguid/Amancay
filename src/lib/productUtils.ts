import type { Product, ProductCategory, ProductVariant } from './types';

/*
 * Funciones puras sobre productos. Viven acá (y no en StoreContext, que es 'use client')
 * para que las puedan usar tanto el servidor como el navegador.
 */

export type MassFilter = 'all' | 'category' | 'brand' | 'supplier';

export interface CsvProductRow {
  sku?: string;
  id?: string;
  name?: string;
  brand?: string;
  category?: ProductCategory;
  price?: number;
  stock?: number;
}

/** Alerta de stock bajo cuando el producto no tiene una propia: 5 unidades o menos. */
export const DEFAULT_LOW_STOCK = 5;

/** Cantidad con la que el panel avisa para un producto (la suya o la general). */
export function lowStockLimit(alerts: Record<string, number>, productId: string): number {
  return alerts[productId] ?? DEFAULT_LOW_STOCK;
}

export const roundTo50 = (value: number) => Math.round(value / 50) * 50;

/** Las variantes valen precio base + modificador; el stock del producto es la suma de sus variantes. */
export function normalizeProduct(product: Product): Product {
  if (!product.variants || product.variants.length === 0) return product;
  const variants = product.variants.map((v) => ({
    ...v,
    price: Math.max(0, product.price + (v.priceModifier ?? 0)),
    stock: Math.max(0, Math.floor(v.stock)),
  }));
  return { ...product, variants, stock: variants.reduce((sum, v) => sum + v.stock, 0) };
}

export function availableStock(product: Product, variant?: ProductVariant): number {
  return variant ? variant.stock : product.stock;
}

/** Precio mínimo y máximo (para mostrar "Desde $X" cuando las variantes tienen precios distintos). */
export function priceRange(product: Product): { min: number; max: number } {
  const prices = product.variants?.length ? product.variants.map((v) => v.price) : [product.price];
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

/** Mismo nombre de proveedor o marca aunque cambien mayúsculas o espacios. */
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** `suppliers` (id -> proveedor) solo hace falta para filtrar por proveedor: lo pasa el panel. */
export function matchesMassFilter(product: Product, filterType: MassFilter, filterValue: string, suppliers: Record<string, string> = {}) {
  if (filterType === 'all') return true;
  if (filterType === 'category') return product.category === filterValue;
  if (filterType === 'supplier') return !!suppliers[product.id] && sameName(suppliers[product.id], filterValue);
  return sameName(product.brand, filterValue);
}

/** Mismo cálculo para la vista previa y para el aumento real. */
export function applyPercentage(product: Product, percentage: number): Product {
  const factor = 1 + percentage / 100;
  return normalizeProduct({
    ...product,
    price: roundTo50(product.price * factor),
    originalPrice: product.originalPrice ? roundTo50(product.originalPrice * factor) : undefined,
    variants: product.variants?.map((v) => ({ ...v, priceModifier: roundTo50((v.priceModifier ?? 0) * factor) })),
  });
}
