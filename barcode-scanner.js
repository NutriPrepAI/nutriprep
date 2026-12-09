// barcode-scanner.js
// Replace the entire existing file with this code.
// Camera scanning requires internet and camera permission.
// Live iPhone camera compatibility still needs testing.

(() => {
  "use strict";

  function init() {
    const form = document.getElementById("meal");

    if (!form || !window.npVault || !form.onsubmit) {
      setTimeout(init, 500);
      return;
    }

    if (document.getElementById("npBarcode")) return;

    const panel = document.createElement("section");
    panel.id = "npBarcode";

    panel.innerHTML = `
      <h2>Barcode Scanner</h2>
      <p>Scan packaged foods using your camera.</p>

      <button type="button" id="npBarcodeCamera"
        style="width:100%;margin-bottom:12px">
        📷 Scan Barcode
      </button>

      <div id="npBarcodeCameraArea" hidden>
        <div id="npBarcodeCameraReader"
          style="width:100%;overflow:hidden;border-radius:16px">
        </div>

        <button type="button" id="npBarcodeCameraStop"
          style="width:100%;margin-top:10px">
          Stop Camera
        </button>
      </div>

      <p id="npBarcodeCameraStatus" role="status"></p>

      <label>
        Enter barcode manually
        <input id="npCode"
          inputmode="numeric"
          maxlength="14"
          placeholder="Enter barcode number">
      </label>

      <button type="button" id="npLookup"
        style="width:100%;margin-top:10px">
        Find Product
      </button>

      <p id="npBarcodeStatus" role="status"></p>

      <div id="npProduct" hidden>
        <h3 id="npProductName"></h3>

        <label>
          Serving size (g)
          <input id="npServing"
            type="number"
            min="1"
            max="5000"
            step="any"
            value="100">
        </label>

        <div id="npValues"
          style="margin:16px 0;line-height:1.8">
        </div>

        <button type="button" id="npUse"
          style="width:100%">
          Use in Meal Form
        </button>
      </div>

      <small>
        Source: Open Food Facts.
        Check nutrition against the package label.
        Missing values must be entered manually.
      </small>
    `;

    form.closest("section").before(panel);

    const $ = id => document.getElementById(id);

    let scanner = null;
    let busy = false;
    let active = false;

    const area = $("npBarcodeCameraArea");
    const status = $("npBarcodeCameraStatus");
    const start = $("npBarcodeCamera");

    async function stop() {
      if (busy) return;

      busy = true;

      try {
        if (scanner && active) {
          await scanner.stop();
        }

        active = false;

        if (scanner) scanner.clear();

        scanner = null;
        area.hidden = true;
        start.disabled = false;

      } catch (error) {
        status.textContent =
          "Camera could not close. Reload the app.";
      } finally {
        busy = false;
      }
    }

    function library() {
      if (window.Html5Qrcode) {
        return Promise.resolve();
      }

      return new Promise((resolve, reject) => {
        const script = document.createElement("script");

        script.src =
          "https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js";

        script.onload = resolve;

        script.onerror = () => {
          script.remove();

          reject(
            new Error(
              "Scanner library unavailable. Check your internet connection."
            )
          );
        };

        document.head.append(script);
      });
    }

    start.onclick = async () => {
      if (busy || active) return;

      busy = true;
      start.disabled = true;
      status.textContent = "Opening camera...";

      try {
        await library();

        area.hidden = false;

        const formats =
          window.Html5QrcodeSupportedFormats;

        scanner = new window.Html5Qrcode(
          "npBarcodeCameraReader",
          {
            formatsToSupport: [
              formats.EAN_13,
              formats.EAN_8,
              formats.UPC_A,
              formats.UPC_E
            ],
            verbose: false
          }
        );

        await scanner.start(
          {
            facingMode: "environment"
          },
          {
            fps: 10,

            qrbox: (width, height) => ({
              width: Math.floor(width * 0.85),
              height: Math.floor(height * 0.45)
            })
          },

          async code => {
            if (
              !active ||
              busy ||
              !/^\d{8,14}$/.test(code)
            ) {
              return;
            }

            await stop();

            $("npCode").value = code;

            status.textContent =
              "Barcode detected: " + code;

            $("npLookup").click();
          },

          () => {}
        );

        active = true;

        status.textContent =
          "Align the barcode inside the camera frame.";

      } catch (error) {
        area.hidden = true;
        start.disabled = false;

        status.textContent =
          "Unable to open camera: " + (error?.message || String(error));

        try {
          scanner?.clear();
        } catch {}

        scanner = null;

      } finally {
        busy = false;

        if (document.hidden && active) {
          stop();
        }
      }
    };

    $("npBarcodeCameraStop").onclick = stop;

    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) stop();
      }
    );

    new MutationObserver(() => {
      if (document.getElementById("food")?.hidden) {
        stop();
      }
    }).observe(
      document.getElementById("food"),
      {
        attributes: true,
        attributeFilter: ["hidden"]
      }
    );

    let product = null;

    const fields = {
      cal: "energy-kcal_100g",
      protein: "proteins_100g",
      carbs: "carbohydrates_100g",
      fat: "fat_100g",
      fibre: "fiber_100g"
    };

    const labels = {
      cal: "Calories (kcal)",
      protein: "Protein (g)",
      carbs: "Carbs (g)",
      fat: "Fat (g)",
      fibre: "Fibre (g)"
    };

    function values() {
      const grams = Number($("npServing").value);

      if (
        !product ||
        !Number.isFinite(grams) ||
        grams <= 0 ||
        grams > 5000
      ) {
        return null;
      }

      return Object.fromEntries(
        Object.entries(fields).map(([key, field]) => {
          const raw = product.nutriments?.[field];

          let number =
            raw == null || raw === ""
              ? NaN
              : Number(raw);

          if (
            key === "cal" &&
            !Number.isFinite(number)
          ) {
            const kj =
              product.nutriments?.["energy-kj_100g"];

            if (kj != null && kj !== "") {
              number = Number(kj) / 4.184;
            }
          }

          return [
            key,
            Number.isFinite(number) && number >= 0
              ? Math.round(number * grams / 100 * 10) / 10
              : null
          ];
        })
      );
    }

    function render() {
      const nutrition = values();

      $("npValues").textContent = nutrition
        ? Object.entries(nutrition)
            .map(([key, number]) =>
              labels[key] + ": " + (number ?? "Unknown")
            )
            .join(" · ")
        : "Enter a valid serving size.";

      $("npUse").disabled = !nutrition;
    }

    $("npServing").oninput = render;

    $("npLookup").onclick = async () => {
      const code = $("npCode").value.trim();

      if (!/^\d{8,14}$/.test(code)) {
        $("npBarcodeStatus").textContent =
          "Enter 8–14 barcode digits.";

        return;
      }

      product = null;

      $("npProduct").hidden = true;
      $("npLookup").disabled = true;

      $("npBarcodeStatus").textContent =
        "Looking up product...";

      try {
        const response = await fetch(
          "https://world.openfoodfacts.org/api/v2/product/" +
          code +
          ".json?fields=product_name,brands,nutriments,serving_quantity",
          {
            signal: AbortSignal.timeout(20000)
          }
        );

        if (response.status === 404) {
          throw new Error(
            "Product not found. Enter nutrition from the label manually."
          );
        }

        if (!response.ok) {
          throw new Error(
            "Lookup unavailable. Try again later."
          );
        }

        const data = await response.json();

        if (data.status !== 1 || !data.product) {
          throw new Error(
            "Product not found. Enter nutrition manually."
          );
        }

        product = data.product;

        $("npProductName").textContent = [
          product.product_name || "Packaged food",
          product.brands
        ].filter(Boolean).join(" · ");

        $("npServing").value = 100;
        $("npProduct").hidden = false;

        $("npBarcodeStatus").textContent =
          "Product found. Review nutrition and serving size.";

        render();

      } catch (error) {
        $("npBarcodeStatus").textContent =
          error.message || "Lookup failed.";

      } finally {
        $("npLookup").disabled = false;
      }
    };

    $("npUse").onclick = () => {
      const nutrition = values();

      if (!nutrition) return;

      if (
        !confirm(
          "Replace the current meal entry with this product?"
        )
      ) {
        return;
      }

      $("name").value =
        (product.product_name || "Packaged food") +
        " (" + $("npServing").value + " g)";

      for (
        const [key, number] of Object.entries(nutrition)
      ) {
        $(key).value = number ?? "";

        $(key).dispatchEvent(
          new Event("input", { bubbles: true })
        );
      }

      $("npBarcodeStatus").textContent =
        "Transferred. Fill any missing nutrition from the label before saving.";

      form.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    };
  }

  init();
})();
