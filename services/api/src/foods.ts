export type FoodRecord = {
  fdcId: number
  name: string
  dataType: string
  energyKcal: number
  proteinG: number
  carbohydrateG: number
  fatG: number
}

/**
 * Instant local reference catalog (per 100 g, USDA-reference values).
 * Enables <2 ms responses for everyday foods and offline resilience,
 * while Open Food Facts + USDA FoodData Central handle specialty/branded searches.
 */
export const COMMON_FOODS: FoodRecord[] = [
  { fdcId: 900001, name: 'Banana, raw', dataType: 'Quick Reference', energyKcal: 89, proteinG: 1.1, carbohydrateG: 22.8, fatG: 0.3 },
  { fdcId: 900002, name: 'Apple, raw with skin', dataType: 'Quick Reference', energyKcal: 52, proteinG: 0.3, carbohydrateG: 13.8, fatG: 0.2 },
  { fdcId: 900003, name: 'Oats, rolled dry', dataType: 'Quick Reference', energyKcal: 389, proteinG: 16.9, carbohydrateG: 66.3, fatG: 6.9 },
  { fdcId: 900004, name: 'Rice, white cooked', dataType: 'Quick Reference', energyKcal: 130, proteinG: 2.7, carbohydrateG: 28.2, fatG: 0.3 },
  { fdcId: 900005, name: 'Rice, brown cooked', dataType: 'Quick Reference', energyKcal: 112, proteinG: 2.6, carbohydrateG: 23.5, fatG: 0.9 },
  { fdcId: 900006, name: 'Lentils / Dal, cooked', dataType: 'Quick Reference', energyKcal: 116, proteinG: 9.0, carbohydrateG: 20.1, fatG: 0.4 },
  { fdcId: 900007, name: 'Chickpeas (Chana), cooked', dataType: 'Quick Reference', energyKcal: 164, proteinG: 8.9, carbohydrateG: 27.4, fatG: 2.6 },
  { fdcId: 900008, name: 'Egg, whole boiled', dataType: 'Quick Reference', energyKcal: 155, proteinG: 12.6, carbohydrateG: 1.1, fatG: 10.6 },
  { fdcId: 900009, name: 'Egg whites, cooked', dataType: 'Quick Reference', energyKcal: 52, proteinG: 10.9, carbohydrateG: 0.7, fatG: 0.2 },
  { fdcId: 900010, name: 'Chicken breast, grilled', dataType: 'Quick Reference', energyKcal: 165, proteinG: 31.0, carbohydrateG: 0.0, fatG: 3.6 },
  { fdcId: 900011, name: 'Paneer (cottage cheese)', dataType: 'Quick Reference', energyKcal: 265, proteinG: 18.3, carbohydrateG: 1.2, fatG: 20.8 },
  { fdcId: 900012, name: 'Tofu, firm', dataType: 'Quick Reference', energyKcal: 144, proteinG: 17.3, carbohydrateG: 2.8, fatG: 8.7 },
  { fdcId: 900013, name: 'Greek yogurt, plain', dataType: 'Quick Reference', energyKcal: 59, proteinG: 10.2, carbohydrateG: 3.6, fatG: 0.4 },
  { fdcId: 900014, name: 'Soy yogurt, plain', dataType: 'Quick Reference', energyKcal: 66, proteinG: 4.5, carbohydrateG: 6.2, fatG: 2.3 },
  { fdcId: 900015, name: 'Milk, whole', dataType: 'Quick Reference', energyKcal: 61, proteinG: 3.2, carbohydrateG: 4.8, fatG: 3.3 },
  { fdcId: 900016, name: 'Soy milk, unsweetened', dataType: 'Quick Reference', energyKcal: 33, proteinG: 2.9, carbohydrateG: 1.6, fatG: 1.8 },
  { fdcId: 900017, name: 'Avocado, raw', dataType: 'Quick Reference', energyKcal: 160, proteinG: 2.0, carbohydrateG: 8.5, fatG: 14.7 },
  { fdcId: 900018, name: 'Almonds, raw', dataType: 'Quick Reference', energyKcal: 579, proteinG: 21.2, carbohydrateG: 21.6, fatG: 49.9 },
  { fdcId: 900019, name: 'Peanuts, roasted', dataType: 'Quick Reference', energyKcal: 585, proteinG: 23.7, carbohydrateG: 21.5, fatG: 49.7 },
  { fdcId: 900020, name: 'Peanut butter, smooth', dataType: 'Quick Reference', energyKcal: 588, proteinG: 25.1, carbohydrateG: 20.0, fatG: 50.4 },
  { fdcId: 900021, name: 'Chia seeds', dataType: 'Quick Reference', energyKcal: 486, proteinG: 16.5, carbohydrateG: 42.1, fatG: 30.7 },
  { fdcId: 900022, name: 'Pumpkin seeds', dataType: 'Quick Reference', energyKcal: 559, proteinG: 30.2, carbohydrateG: 10.7, fatG: 49.1 },
  { fdcId: 900023, name: 'Whole wheat roti / chapati', dataType: 'Quick Reference', energyKcal: 264, proteinG: 8.8, carbohydrateG: 51.4, fatG: 2.7 },
  { fdcId: 900024, name: 'Idli, steamed', dataType: 'Quick Reference', energyKcal: 146, proteinG: 4.6, carbohydrateG: 29.8, fatG: 0.7 },
  { fdcId: 900025, name: 'Poha (flattened rice cooked)', dataType: 'Quick Reference', energyKcal: 158, proteinG: 3.1, carbohydrateG: 30.5, fatG: 2.6 },
  { fdcId: 900026, name: 'Sambar, lentil vegetable', dataType: 'Quick Reference', energyKcal: 68, proteinG: 3.2, carbohydrateG: 10.4, fatG: 1.6 },
  { fdcId: 900027, name: 'Whole wheat bread', dataType: 'Quick Reference', energyKcal: 252, proteinG: 12.5, carbohydrateG: 42.7, fatG: 3.5 },
  { fdcId: 900028, name: 'Quinoa, cooked', dataType: 'Quick Reference', energyKcal: 120, proteinG: 4.4, carbohydrateG: 21.3, fatG: 1.9 },
  { fdcId: 900029, name: 'Sweet potato, baked', dataType: 'Quick Reference', energyKcal: 90, proteinG: 2.0, carbohydrateG: 20.7, fatG: 0.2 },
  { fdcId: 900030, name: 'Broccoli, steamed', dataType: 'Quick Reference', energyKcal: 35, proteinG: 2.4, carbohydrateG: 7.2, fatG: 0.4 },
  { fdcId: 900031, name: 'Spinach, raw', dataType: 'Quick Reference', energyKcal: 23, proteinG: 2.9, carbohydrateG: 3.6, fatG: 0.4 },
  { fdcId: 900032, name: 'Salmon, baked', dataType: 'Quick Reference', energyKcal: 206, proteinG: 22.1, carbohydrateG: 0.0, fatG: 12.4 },
  { fdcId: 900033, name: 'Soy chunks (TVP dry)', dataType: 'Quick Reference', energyKcal: 345, proteinG: 52.0, carbohydrateG: 33.0, fatG: 0.5 },
  { fdcId: 900034, name: 'Whey protein powder', dataType: 'Quick Reference', energyKcal: 390, proteinG: 78.0, carbohydrateG: 8.0, fatG: 5.0 },
  { fdcId: 900035, name: 'Strawberries, fresh', dataType: 'Quick Reference', energyKcal: 32, proteinG: 0.7, carbohydrateG: 7.7, fatG: 0.3 },
  { fdcId: 900036, name: 'Blueberries, fresh', dataType: 'Quick Reference', energyKcal: 57, proteinG: 0.7, carbohydrateG: 14.5, fatG: 0.3 },
  { fdcId: 900037, name: 'Mango, raw', dataType: 'Quick Reference', energyKcal: 60, proteinG: 0.8, carbohydrateG: 15.0, fatG: 0.4 },
  { fdcId: 900038, name: 'Orange, raw', dataType: 'Quick Reference', energyKcal: 47, proteinG: 0.9, carbohydrateG: 11.8, fatG: 0.1 },
  { fdcId: 900039, name: 'Cucumber, raw', dataType: 'Quick Reference', energyKcal: 15, proteinG: 0.7, carbohydrateG: 3.6, fatG: 0.1 },
  { fdcId: 900040, name: 'Tomato, raw', dataType: 'Quick Reference', energyKcal: 18, proteinG: 0.9, carbohydrateG: 3.9, fatG: 0.2 },
  { fdcId: 900041, name: 'Olive oil', dataType: 'Quick Reference', energyKcal: 884, proteinG: 0.0, carbohydrateG: 0.0, fatG: 100.0 },
  { fdcId: 900042, name: 'Dark chocolate (70%+)', dataType: 'Quick Reference', energyKcal: 598, proteinG: 7.8, carbohydrateG: 45.9, fatG: 42.6 },
]

export function searchLocalFoods(query: string): FoodRecord[] {
  const q = query.trim().toLowerCase()
  if (q.length < 2) return []
  const tokens = q.split(/\s+/).filter(Boolean)
  const scored: Array<{ item: FoodRecord; score: number }> = []
  for (const item of COMMON_FOODS) {
    const name = item.name.toLowerCase()
    if (!tokens.every((t) => name.includes(t))) continue
    const starts = name.startsWith(q) ? 3 : name.split(/[,\s/()]+/).some((w) => w.startsWith(q)) ? 2 : 1
    scored.push({ item, score: starts })
  }
  return scored
    .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name))
    .slice(0, 8)
    .map((entry) => entry.item)
}

export async function searchOpenFoodFacts(query: string, signal?: AbortSignal): Promise<FoodRecord[]> {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=6&fields=code,product_name,nutriments,brands`
  const response = await fetch(url, {
    headers: { 'User-Agent': 'WellnessLoop/1.0 (https://wellnessloop.local)' },
    signal,
  })
  if (!response.ok) throw new Error(`Open Food Facts returned ${response.status}`)
  const payload = (await response.json()) as { products?: Array<Record<string, any>> }
  const items: FoodRecord[] = []
  for (const product of payload.products ?? []) {
    const rawName = String(product?.product_name ?? '').trim()
    const codeStr = String(product?.code ?? '').replace(/\D/g, '').slice(0, 14)
    const fdcId = Number(codeStr)
    const n = product?.nutriments ?? {}
    const energyKcal = Number(n['energy-kcal_100g'] ?? n['energy-kcal'] ?? (n['energy_100g'] ? Number(n['energy_100g']) / 4.184 : 0))
    if (!rawName || !Number.isSafeInteger(fdcId) || fdcId <= 0 || !Number.isFinite(energyKcal) || energyKcal <= 0) continue
    const brand = String(product?.brands ?? '').split(',')[0]?.trim()
    const name = brand && !rawName.toLowerCase().includes(brand.toLowerCase()) ? `${rawName} (${brand})` : rawName
    items.push({
      fdcId,
      name: name.slice(0, 120),
      dataType: 'Open Food Facts',
      energyKcal: Number(energyKcal.toFixed(1)),
      proteinG: Number((Number(n.proteins_100g ?? 0) || 0).toFixed(1)),
      carbohydrateG: Number((Number(n.carbohydrates_100g ?? 0) || 0).toFixed(1)),
      fatG: Number((Number(n.fat_100g ?? 0) || 0).toFixed(1)),
    })
  }
  return items
}
