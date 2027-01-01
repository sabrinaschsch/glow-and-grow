const GlowNutrition = (() => {

    const nutrientKeys = [
        "calories",
        "protein",
        "carbs",
        "fat",
        "fiber"
    ];

    function today() {

        const date = new Date();

        return [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");

    }

    function createId() {
        return crypto.randomUUID();
    }

    function numberOrNull(value) {

        if (
            value === null ||
            value === undefined ||
            value === ""
        ) {
            return null;
        }

        const number = Number(value);

        return Number.isFinite(number) && number >= 0
            ? number
            : null;

    }

    function normalizeText(text) {

        return String(text || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim();

    }

    function readName(value) {

        if (typeof value === "string") {
            return value;
        }

        if (Array.isArray(value)) {

            const german = value.find(
                item => item.lang === "de"
            );

            const english = value.find(
                item => item.lang === "en"
            );

            return german?.text ||
                german?.value ||
                english?.text ||
                english?.value ||
                value[0]?.text ||
                value[0]?.value ||
                "";

        }

        if (value && typeof value === "object") {

            return value.de ||
                value.en ||
                value.main ||
                "";

        }

        return "";

    }

    function readBrands(value) {

        if (Array.isArray(value)) {

            return value
                .map(brand =>
                    String(brand)
                        .replace(/^[a-z]{2}:/i, "")
                        .replace(/-/g, " ")
                )
                .join(", ");

        }

        return String(value || "");

    }

    function normalizeProduct(product) {

        const n = product.nutriments || {};

        const unit =
            product.nutrition_data_per === "100ml" ||
            product.product_quantity_unit === "ml" ||
            product.product_quantity_unit === "l"
                ? "ml"
                : "g";

        return {

            id: "off-" + product.code,

            barcode: String(product.code || ""),

            name:
                readName(product.product_name_de) ||
                readName(product.product_name) ||
                "Unbekanntes Produkt",

            brand: readBrands(product.brands),

            image:
                product.image_front_small_url ||
                product.image_front_url ||
                "",

            quantity: product.quantity || "",

            servingSize: product.serving_size || "",

            servingQuantity:
                numberOrNull(product.serving_quantity),

            unit,

            countries:
                product.countries_tags ||
                product.countries ||
                [],

            nutrients: {

                calories:
                    numberOrNull(n["energy-kcal_100g"]),

                protein:
                    numberOrNull(n.proteins_100g),

                carbs:
                    numberOrNull(n.carbohydrates_100g),

                fat:
                    numberOrNull(n.fat_100g),

                fiber:
                    numberOrNull(n.fiber_100g)

            },

            source: "Open Food Facts"

        };

    }

    function matchesSearch(food, query) {

        const text = normalizeText(
            food.name + " " + (food.brand || "")
        );

        const words = normalizeText(query)
            .split(/\s+/)
            .filter(Boolean);

        return words.every(
            word => text.includes(word)
        );

    }

    async function getRecentFoods() {

        return await GlowDB.load(
            "recentFoods",
            []
        );

    }

    async function rememberFood(food) {

        let foods = await getRecentFoods();

        foods = foods.filter(
            item => item.id !== food.id
        );

        foods.unshift(food);

        await GlowDB.save(
            "recentFoods",
            foods.slice(0, 100)
        );

    }

    async function getCachedProduct(barcode) {

        const cache = await GlowDB.load(
            "productCache",
            {}
        );

        return cache[barcode] || null;

    }

    async function cacheProduct(food) {

        if (!food.barcode) {
            return;
        }

        const cache = await GlowDB.load(
            "productCache",
            {}
        );

        cache[food.barcode] = food;

        const keys = Object.keys(cache);

        if (keys.length > 300) {

            delete cache[keys[0]];

        }

        await GlowDB.save(
            "productCache",
            cache
        );

    }

    async function fetchProduct(barcode) {

        const cached = await getCachedProduct(
            barcode
        );

        if (cached) {
            return cached;
        }

        const response = await fetch(

            "https://world.openfoodfacts.org/api/v2/product/" +
            encodeURIComponent(barcode) +
            ".json"

        );

        if (response.status === 404) {
            return null;
        }

        if (!response.ok) {

            throw new Error(
                "Produktabfrage fehlgeschlagen: " +
                response.status
            );

        }

        const data = await response.json();

        if (
            data.status !== 1 ||
            !data.product
        ) {
            return null;
        }

        const food = normalizeProduct(
            data.product
        );

        await cacheProduct(food);

        return food;

    }

    function getBrands(foods) {

        const brands = new Set();

        foods.forEach(food => {

            String(food.brand || "")
                .split(",")
                .map(brand => brand.trim())
                .filter(Boolean)
                .forEach(brand =>
                    brands.add(brand)
                );

        });

        return Array.from(brands).sort(
            (a, b) => a.localeCompare(b, "de")
        );

    }

    function filterByBrand(foods, brand) {

        if (!brand) {
            return foods;
        }

        return foods.filter(food =>

            normalizeText(food.brand)
                .includes(normalizeText(brand))

        );

    }

    async function searchFoods(
        query,
        brand = "",
        page = 1
    ) {

        query = String(query || "").trim();
        brand = String(brand || "").trim();

        if (
            query.length < 2 &&
            brand.length < 2
        ) {
            return [];
        }

        const customFoods = await getCustomFoods();
        const favorites = await getFavorites();
        const recentFoods = await getRecentFoods();

        const cache = await GlowDB.load(
            "productCache",
            {}
        );

        const localFoods = [

            ...customFoods,
            ...favorites,
            ...recentFoods,
            ...Object.values(cache)

        ].filter(food =>

            matchesSearch(food, query) &&
            (
                !brand ||
                normalizeText(food.brand)
                    .includes(normalizeText(brand))
            )

        );

        const params = new URLSearchParams({

            q: query || brand,

            langs: "de",

            page_size: "50",

            page: String(page)

        });

        let onlineFoods = [];

        try {

            const response = await fetch(

                "https://search.openfoodfacts.org/search?" +
                params.toString()

            );

            if (!response.ok) {

                throw new Error(
                    "Fehlercode: " +
                    response.status
                );

            }

            const data = await response.json();

            const hits = Array.isArray(data.hits)
                ? data.hits
                : [];

            onlineFoods = hits

                .filter(product =>

                    product.code &&
                    product.obsolete !== true

                )

                .map(normalizeProduct);

            onlineFoods = filterByBrand(
                onlineFoods,
                brand
            );

            onlineFoods.sort((a, b) => {

                const aGerman =
                    a.countries.includes("en:germany");

                const bGerman =
                    b.countries.includes("en:germany");

                return Number(bGerman) -
                    Number(aGerman);

            });

        } catch (error) {

            if (localFoods.length === 0) {

                throw new Error(

                    "Online-Suche momentan nicht verfügbar. " +
                    error.message

                );

            }

        }

        const combined = [

            ...localFoods,
            ...onlineFoods

        ];

        return Array.from(

            new Map(

                combined.map(food => [
                    food.id,
                    food
                ])

            ).values()

        );

    }

    async function getFoodDetails(food) {

        if (!food.barcode) {
            return food;
        }

        if (
            food.nutrients.calories !== null &&
            food.image
        ) {
            return food;
        }

        const detailedFood = await fetchProduct(
            food.barcode
        );

        return detailedFood || food;

    }

    async function findBarcode(barcode) {

        barcode = String(barcode).trim();

        if (!/^\d{8,14}$/.test(barcode)) {

            throw new Error(
                "Ungültiger Barcode."
            );

        }

        return await fetchProduct(barcode);

    }

    function calculatePortion(food, amount) {

        amount = Number(amount);

        if (
            !Number.isFinite(amount) ||
            amount <= 0
        ) {

            throw new Error(
                "Bitte gib eine gültige Menge ein."
            );

        }

        const result = {};

        for (const key of nutrientKeys) {

            const value = numberOrNull(
                food.nutrients[key]
            );

            result[key] = value === null

                ? null

                : Math.round(
                    value * amount * 100 / (food.nutritionBasis || 100)
                ) / 100;

        }

        return result;

    }

    function getPortions(food) {
        if(food.nutritionBasis === 1) return [0.5,1,1.5,2].map(amount=>({amount,label:amount.toLocaleString('de-DE')+' Portion(en)'}));

        const portions = [

            {
                label: "100 " + food.unit,
                amount: 100
            }

        ];

        const serving = numberOrNull(
            food.servingQuantity
        );

        if (serving !== null && serving > 0) {

            portions.push({

                label:
                    "1 Portion (" +
                    serving + " " +
                    food.unit + ")",

                amount: serving

            });

        }

        const quantity = String(
            food.quantity || ""
        ).trim();

        const match = quantity.match(

            /^(\d+(?:[.,]\d+)?)\s*(g|ml|kg|l)$/i

        );

        if (match) {

            let amount = Number(
                match[1].replace(",", ".")
            );

            let unit = match[2].toLowerCase();

            if (unit === "kg") {

                amount *= 1000;
                unit = "g";

            }

            if (unit === "l") {

                amount *= 1000;
                unit = "ml";

            }

            if (
                unit === food.unit &&
                amount > 0
            ) {

                portions.push({

                    label:
                        "1 Packung (" +
                        amount + " " +
                        unit + ")",

                    amount

                });

                portions.push({

                    label:
                        "½ Packung (" +
                        amount / 2 + " " +
                        unit + ")",

                    amount: amount / 2

                });

            }

        }

        return portions;

    }

    async function getEntries(date = today()) {

        return await GlowDB.load(

            "nutrition-" + date,

            []

        );

    }

    async function addEntry({

        date = today(),

        meal,

        food,

        amount, planMealId = null
    }) {

        const entries = await getEntries(date);
        if(planMealId){const existing=entries.find(e=>e.planMealId===planMealId);if(existing)return existing;}

        const entry = {

            id: createId(),
            planMealId,

            date,

            meal,

            food,

            amount: Number(amount),

            nutrients: calculatePortion(
                food,
                amount
            )

        };

        entries.push(entry);

        await GlowDB.save(

            "nutrition-" + date,

            entries

        );

        await rememberFood(food);

        return entry;

    }

    async function updateEntry(date, id, changes) {

        const entries = await getEntries(date);

        const index = entries.findIndex(

            entry => entry.id === id

        );

        if (index === -1) {

            throw new Error(
                "Eintrag nicht gefunden."
            );

        }

        const entry = entries[index];

        if (changes.amount !== undefined) {

            entry.amount = Number(
                changes.amount
            );

        }

        if (changes.meal !== undefined) {

            entry.meal = changes.meal;

        }

        entry.nutrients = calculatePortion(

            entry.food,

            entry.amount

        );

        await GlowDB.save(

            "nutrition-" + date,

            entries

        );

        return entry;

    }

    async function deleteEntry(date, id) {

        const entries = await getEntries(date);

        await GlowDB.save(

            "nutrition-" + date,

            entries.filter(
                entry => entry.id !== id
            )

        );

    }

    async function copyEntry(fromDate, id, toDate) {

        const entries = await getEntries(
            fromDate
        );

        const entry = entries.find(

            item => item.id === id

        );

        if (!entry) {

            throw new Error(
                "Eintrag nicht gefunden."
            );

        }

        return await addEntry({

            date: toDate,

            meal: entry.meal,

            food: entry.food,

            amount: entry.amount

        });

    }

    async function getDailyTotals(date = today()) {

        const entries = await getEntries(date);

        const totals = {};

        const incomplete = {};

        for (const key of nutrientKeys) {

            totals[key] = 0;

            incomplete[key] = false;

        }

        for (const entry of entries) {

            for (const key of nutrientKeys) {

                const value = numberOrNull(

                    entry.nutrients[key]

                );

                if (value === null) {

                    incomplete[key] = true;

                } else {

                    totals[key] += value;

                }

            }

        }

        for (const key of nutrientKeys) {

            totals[key] =

                Math.round(
                    totals[key] * 10
                ) / 10;

        }

        return {

            totals,

            incomplete,

            entries

        };

    }

    async function getCustomFoods() {

        return await GlowDB.load(

            "customFoods",

            []

        );

    }

    async function saveCustomFood(food) {

        if (
            !food.name ||
            !food.name.trim()
        ) {

            throw new Error(
                "Bitte gib einen Produktnamen ein."
            );

        }

        const nutrients = {};

        for (const key of nutrientKeys) {

            nutrients[key] = numberOrNull(

                food.nutrients[key]

            );

        }

        if (nutrients.calories === null) {

            throw new Error(

                "Bitte gib die Kalorien pro 100 g oder ml an."

            );

        }

        const foods = await getCustomFoods();

        const newFood = {

            id: food.id || createId(),

            name: food.name.trim(),

            brand: food.brand || "",

            barcode: food.barcode || "",

            image: food.image || "",

            quantity: food.quantity || "",

            servingSize: food.servingSize || "",

            servingQuantity:
                numberOrNull(food.servingQuantity),

            unit:
                food.unit === "ml" ? "ml" : "g",

            nutrients,

            source: "Eigenes Lebensmittel"

        };

        const index = foods.findIndex(

            item => item.id === newFood.id

        );

        if (index >= 0) {

            foods[index] = newFood;

        } else {

            foods.push(newFood);

        }

        await GlowDB.save(

            "customFoods",

            foods

        );

        return newFood;

    }

    async function getFavorites() {

        return await GlowDB.load(

            "favoriteFoods",

            []

        );

    }

    async function toggleFavorite(food) {

        let favorites = await getFavorites();

        const exists = favorites.some(

            item => item.id === food.id

        );

        if (exists) {

            favorites = favorites.filter(

                item => item.id !== food.id

            );

        } else {

            favorites.unshift(food);

        }

        await GlowDB.save(

            "favoriteFoods",

            favorites

        );

        return !exists;

    }

    return {

        today,

        searchFoods,

        findBarcode,

        getFoodDetails,

        calculatePortion,

        getPortions,

        getBrands,

        filterByBrand,

        getRecentFoods,

        getEntries,

        addEntry,

        updateEntry,

        deleteEntry,

        copyEntry,

        getDailyTotals,

        getCustomFoods,

        saveCustomFood,

        getFavorites,

        toggleFavorite

    };

})();
