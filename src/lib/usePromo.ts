import { isPromoActive } from './storeConfig';

/**
 * La promo de cuotas en el local es fija (miércoles, viernes y sábados) y no depende
 * de la fecha, así que se muestra igual en el servidor y en el navegador.
 * Se pausa con PROMO.enabled en storeConfig.ts.
 */
export function usePromoActive(): boolean {
  return isPromoActive();
}
