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

        if (value === null || value === undefined || value === "") {
            return null;
        }

        const number = Number(value);

        return Number.isFinite(number) && number >= 0
            ? number
            : null;
    }

    function normalizeProduct(product) {

        const n = product.nutriments || {};

        return {
            id: "off-" + product.code,
            barcode: product.code || "",

            name: product.product_name_de ||
                  product.product_name ||
                  "Unbekanntes Produkt",

            brand: product.brands || "",
            image: product.image_front_small_url || "",
            unit: "g",

            nutrients: {
                calories: numberOrNull(n["energy-kcal_100g"]),
                protein: numberOrNull(n.proteins_100g),
                carbs: numberOrNull(n.carbohydrates_100g),
                fat: numberOrNull(n.fat_100g),
                fiber: numberOrNull(n.fiber_100g)
            },

            source: "Open Food Facts"
        };
    }

    async function searchFoods(query) {

        query = query.trim();

        if (query.length < 3) {
            return [];
        }

        const params = new URLSearchParams({
            search_terms: query,
            search_simple: "1",
            action: "process",
            json: "1",
            page_size: "15",
            fields: "code,product_name,product_name_de,brands,nutriments,image_front_small_url"
        });

        const response = await fetch(
            "https://de.openfoodfacts.org/cgi/search.pl?" +
            params.toString()
        );

        if (!response.ok) {

            if (response.status === 429) {

                throw new Error(
                    "Zu viele Suchanfragen. Bitte warte einen Moment."
                );
            }

            throw new Error(
                "Lebensmittelsuche fehlgeschlagen. Fehlercode: " +
                response.status
            );
        }

        const data = await response.json();

        return (data.products || [])
            .map(normalizeProduct)
            .filter(product =>
                product.nutrients.calories !== null
            );
    }

    async function findBarcode(barcode) {

        barcode = String(barcode).trim();

        if (!/^\d{8,14}$/.test(barcode)) {
            throw new Error("Ungültiger Barcode.");
        }

        const response = await fetch(
            "https://world.openfoodfacts.org/api/v2/product/" +
            encodeURIComponent(barcode) + ".json"
        );

        if (!response.ok) {
            throw new Error(
                "Produkt konnte nicht geladen werden."
            );
        }

        const data = await response.json();

        if (data.status !== 1 || !data.product) {
            return null;
        }

        return normalizeProduct(data.product);
    }

    function calculatePortion(food, amount) {

        amount = Number(amount);

        if (!Number.isFinite(amount) || amount <= 0) {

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
                : Math.round(value * amount) / 100;
        }

        return result;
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
        amount
    }) {

        const entries = await getEntries(date);

        const entry = {
            id: createId(),
            date,
            meal,
            food,
            amount: Number(amount),
            nutrients: calculatePortion(food, amount)
        };

        entries.push(entry);

        await GlowDB.save(
            "nutrition-" + date,
            entries
        );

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
            entry.amount = Number(changes.amount);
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
            entries.filter(entry => entry.id !== id)
        );
    }

    async function copyEntry(fromDate, id, toDate) {

        const entries = await getEntries(fromDate);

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
                Math.round(totals[key] * 10) / 10;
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

        if (!food.name || !food.name.trim()) {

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
            unit: food.unit === "ml" ? "ml" : "g",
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

            favorites.push(food);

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
        calculatePortion,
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
