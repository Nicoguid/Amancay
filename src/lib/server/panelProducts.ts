import 'server-only';
import { db, dbConfigured } from './supabase';

/**
 * Datos internos de cada producto que solo usa el panel: proveedor y alerta de stock bajo.
 * El catálogo de la tienda (catalog.ts) no los copia al armar cada producto, así que nunca
 * llegan al navegador de un cliente.
 */
export type PanelProductInfo = {
  /** id -> proveedor */
  suppliers: Record<string, string>;
  /** id -> avisar con esta cantidad o menos (solo los que tienen un valor propio) */
  lowStockAlerts: Record<string, number>;
};

export async function getPanelProductInfo(): Promise<PanelProductInfo> {
  if (!dbConfigured()) return { suppliers: {}, lowStockAlerts: {} };
  const { data, error } = await db().from('products').select('id, supplier, low_stock_alert');
  if (error) throw new Error(`No se pudieron leer los datos internos de los productos: ${error.message}`);
  const suppliers: Record<string, string> = {};
  const lowStockAlerts: Record<string, number> = {};
  for (const row of data) {
    if (row.supplier) suppliers[row.id] = row.supplier;
    if (row.low_stock_alert != null) lowStockAlerts[row.id] = row.low_stock_alert;
  }
  return { suppliers, lowStockAlerts };
}
