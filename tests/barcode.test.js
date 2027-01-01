import test from "node:test";
import assert from "node:assert/strict";
import { barcodeProduct, productUnit, portionLabel, scaleBarcode, validBarcode } from "../src/barcode.js";
test("barcode nutrition handles grams, liquids, zero, unknown and kJ", () => {
  const p=barcodeProduct("3017620422003", { product_name:"Nutella", quantity:"400 g", nutriments:{"energy-kcal_100g":539,proteins_100g:6.3,carbohydrates_100g:57.5,fat_100g:30.9,fiber_100g:0} });
  assert.equal(p.barcodeUnit,"g");
  assert.deepEqual(scaleBarcode(p.barcodeBase, 25), {cal:134.8,protein:1.6,carbs:14.4,fat:7.7,fibre:0});
  const milk=barcodeProduct("1234567890123", {product_name:"Milk",product_quantity_unit:"ml",nutriments:{"energy-kj_100g":209.2,proteins_100g:3.5,carbohydrates_100g:5,fat_100g:1,fiber_100g:""}});
  assert.equal(milk.barcodeUnit,"mL");
  assert.deepEqual(scaleBarcode(milk.barcodeBase,250),{cal:125,protein:8.8,carbs:12.5,fat:2.5,fibre:""});
  assert.equal(productUnit({quantity:"1 L"}),"mL");
  assert.equal(portionLabel({barcodeQuantity:250,barcodeUnit:"mL"}),"250 mL");
  assert.throws(()=>barcodeProduct("12345678",{}));
  assert.equal(validBarcode("123456789"),false);
});
