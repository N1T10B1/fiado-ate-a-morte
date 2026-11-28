/**
 * Presságios: dilemas curtos entre noites no contrato completo (D031). Cada um tem uma oferta
 * (aceitar) e sempre pode ser recusado. Efeitos deterministas; quando precisam de sorteio,
 * usam o PRNG de gameplay do estado. Textos ficam em src/ui/strings.ts.
 */
export const OMEN_IDS = ['candle_gift', 'creditor', 'confession', 'bone_auction', 'rumor', 'hungry_floor'] as const;
export type OmenId = (typeof OMEN_IDS)[number];

export const OMEN = {
  candleGiftCurse: 5,
  creditorCost: 6,
  creditorDiscount: 15,
  confessionCost: 8,
  confessionCurse: -12,
  boneAuctionCurse: 8,
  hungryFloorMultiplier: 3,
} as const;

export function isOmenId(v: unknown): v is OmenId {
  return typeof v === 'string' && (OMEN_IDS as readonly string[]).includes(v);
}
