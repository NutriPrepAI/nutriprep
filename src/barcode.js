import { keys, round } from "./model.js";

export function nutritionNumber(value) {
  if (value == null || (typeof value !== "number" && typeof value !== "string") || String(value).trim() === "") return "";
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : "";
}

// OFF uses _100g keys for values per 100 g OR 100 ml, according to the product label.
export function productUnit(product) {
  const unit = String(product.product_quantity_unit || "").trim().toLowerCase();
  if (["ml", "cl", "dl", "l", "fl oz"].includes(unit)) return "mL";
  if (["g", "kg", "mg", "oz", "lb"].includes(unit)) return "g";
  const size = String(product.quantity || product.serving_size || "");
  return /\d\s*(?:ml|cl|dl|l|fl\.?\s*oz)\b/i.test(size) ? "mL" : "g";
}
export function barcodeProduct(code, product) {
  if (!product || typeof product !== "object" || !String(product.product_name || "").trim())
    throw Error("Product not found. Check the barcode or enter manually.");
  const n = product.nutriments || {};
  let cal = nutritionNumber(n["energy-kcal_100g"]);
  if (cal === "") {
    const kj = nutritionNumber(n["energy-kj_100g"] ?? n.energy_100g);
    if (kj !== "") cal = kj / 4.184;
  }
  const values = {
    cal,
    protein: nutritionNumber(n.proteins_100g),
    carbs: nutritionNumber(n.carbohydrates_100g),
    fat: nutritionNumber(n.fat_100g),
    fibre: nutritionNumber(n.fiber_100g),
  };
  return {
    name: String(product.product_name).trim(),
    barcode: code,
    barcodeUnit: productUnit(product),
    barcodeQuantity: 100,
    barcodeBase: values,
    ...scaleBarcode(values, 100),
    image: product.image_front_small_url,
  };
}
export function scaleBarcode(base, amount) {
  return Object.fromEntries(keys.map(k => {
    const n = nutritionNumber(base[k]);
    return [k, n === "" || !(Number(amount) > 0) ? "" : round(n * Number(amount) / 100)];
  }));
}
export function validBarcode(code) {
  return /^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(code);
}
export function portionLabel(m) {
  return m.barcodeQuantity > 0 && ["g","mL"].includes(m.barcodeUnit)
    ? m.barcodeQuantity + " " + m.barcodeUnit
    : (m.servings || 1) + " serving" + ((m.servings || 1) > 1 ? "s" : "");
}
