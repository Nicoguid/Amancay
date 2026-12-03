import 'server-only';
import { db, dbConfigured } from './supabase';

/**
 * Proveedor de cada producto (id -> proveedor). Es un dato interno: solo lo usan el panel y sus
 * acciones. El catálogo de la tienda (catalog.ts) no lo copia al armar cada producto, así que
 * nunca llega al navegador de un cliente.
 */
export async function getSuppliers(): Promise<Record<string, string>> {
  if (!dbConfigured()) return {};
  const { data, error } = await db().from('products').select('id, supplier').not('supplier', 'is', null);
  if (error) throw new Error(`No se pudieron leer los proveedores: ${error.message}`);
  return Object.fromEntries(data.filter((r) => r.supplier).map((r) => [r.id, r.supplier as string]));
}
