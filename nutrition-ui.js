const GlowNutritionUI = (() => {

    let selectedDate = GlowNutrition.today();
    let selectedMeal = "Frühstück";
    let selectedFood = null;
    let editingEntry = null;

    let searchResults = [];
    let searchQuery = "";
    let searchBrand = "";
    let searchPage = 1;
    let searchRequest = 0;

    const meals = [
        "Frühstück",
        "Mittagessen",
        "Abendessen",
        "Snacks"
    ];

    function container() {
        return document.getElementById("nutritionContent");
    }

    function escapeHTML(value) {

        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");

    }

    function format(value) {

        if (
            value === null ||
            value === undefined
        ) {
            return "–";
        }

        return Number(value).toLocaleString("de-DE", {
            maximumFractionDigits: 1
        });

    }

    function safeImage(url) {

        try {

            const image = new URL(url);

            return image.protocol === "https:"
                ? image.href
                : "";

        } catch {

            return "";

        }

    }

    function showError(error) {

        alert(
            error.message ||
            "Es ist ein Fehler aufgetreten."
        );

    }

    async function render() {

        searchRequest++;

        const data = await GlowNutrition.getDailyTotals(
            selectedDate
        );

        const totals = data.totals;

        let html = `

            <div class="nutrition-date">

                <button id="nutritionPreviousDay">
                    ‹
                </button>

                <input
                    type="date"
                    id="nutritionDate"
                    value="${escapeHTML(selectedDate)}"
                >

                <button id="nutritionNextDay">
                    ›
                </button>

            </div>

            <div class="nutrition-card">

                <div class="nutrition-total-title">
                    Deine Ernährung
                </div>

                <div class="nutrition-calories">
                    ${format(totals.calories)} kcal
                </div>

                <div class="nutrition-macro-grid">

                    <div>
                        <strong>${format(totals.protein)} g</strong>
                        <span>Eiweiß</span>
                    </div>

                    <div>
                        <strong>${format(totals.carbs)} g</strong>
                        <span>Kohlenhydrate</span>
                    </div>

                    <div>
                        <strong>${format(totals.fat)} g</strong>
                        <span>Fett</span>
                    </div>

                    <div>
                        <strong>${format(totals.fiber)} g</strong>
                        <span>Ballaststoffe</span>
                    </div>

                </div>

                ${
                    Object.values(data.incomplete).some(Boolean)
                    ? `<p class="nutrition-hint">
                        Bei einzelnen Lebensmitteln fehlen Nährwertangaben.
                       </p>`
                    : ""
                }

            </div>

        `;

        meals.forEach((meal, mealIndex) => {

            const entries = data.entries.filter(
                entry => entry.meal === meal
            );

            const calories = entries.reduce(
                (sum, entry) =>
                    sum + (entry.nutrients.calories || 0),
                0
            );

            html += `

                <div class="nutrition-card">

                    <div class="meal-header">

                        <div>

                            <h3>${escapeHTML(meal)}</h3>

                            <span>
                                ${format(calories)} kcal
                            </span>

                        </div>

                        <button
                            class="meal-add"
                            data-meal="${mealIndex}"
                        >
                            +
                        </button>

                    </div>

            `;

            if (entries.length === 0) {

                html += `

                    <p class="nutrition-hint">
                        Noch nichts eingetragen
                    </p>

                `;

            }

            entries.forEach(entry => {

                html += `

                    <div class="nutrition-entry">

                        <div class="nutrition-entry-info">

                            <strong>
                                ${escapeHTML(entry.food.name)}
                            </strong>

                            <span>

                                ${format(entry.amount)}
                                ${escapeHTML(entry.food.unit)}

                                ·

                                ${format(entry.nutrients.calories)}
                                kcal

                            </span>

                        </div>

                        <button
                            class="entry-edit"
                            data-id="${escapeHTML(entry.id)}"
                        >
                            ✎
                        </button>

                        <button
                            class="entry-delete"
                            data-id="${escapeHTML(entry.id)}"
                        >
                            ×
                        </button>

                    </div>

                `;

            });

            html += `</div>`;

        });

        container().innerHTML = html;

        document.getElementById("nutritionDate")
            .addEventListener("change", event => {

                if (event.target.value) {

                    selectedDate = event.target.value;

                    render().catch(showError);

                }

            });

        document.getElementById("nutritionPreviousDay")
            .onclick = () => changeDay(-1);

        document.getElementById("nutritionNextDay")
            .onclick = () => changeDay(1);

        container().querySelectorAll(".meal-add")
            .forEach(button => {

                button.onclick = () => {

                    openSearch(
                        meals[Number(button.dataset.meal)]
                    ).catch(showError);

                };

            });

        container().querySelectorAll(".entry-edit")
            .forEach(button => {

                button.onclick = () =>
                    editEntry(button.dataset.id)
                        .catch(showError);

            });

        container().querySelectorAll(".entry-delete")
            .forEach(button => {

                button.onclick = () =>
                    removeEntry(button.dataset.id)
                        .catch(showError);

            });

    }

    function changeDay(amount) {

        const date = new Date(
            selectedDate + "T12:00:00"
        );

        date.setDate(
            date.getDate() + amount
        );

        selectedDate = [

            date.getFullYear(),

            String(date.getMonth() + 1)
                .padStart(2, "0"),

            String(date.getDate())
                .padStart(2, "0")

        ].join("-");

        render().catch(showError);

    }

    async function openSearch(meal) {

        searchRequest++;

        selectedMeal = meal;
        editingEntry = null;

        searchResults = [];
        searchQuery = "";
        searchBrand = "";
        searchPage = 1;

        container().innerHTML = `

            <button
                class="nutrition-back"
                id="backToNutrition"
            >
                ‹ Zurück
            </button>

            <h2>${escapeHTML(meal)}</h2>

            <div class="nutrition-card">

                <form id="foodSearchForm">

                    <label class="nutrition-label">
                        Lebensmittel
                    </label>

                    <input
                        id="foodSearch"
                        type="search"
                        placeholder="z. B. Skyr, Haferflocken"
                        autocomplete="off"
                    >

                    <label class="nutrition-label">
                        Marke (optional)
                    </label>

                    <input
                        id="brandSearch"
                        type="search"
                        placeholder="z. B. Milbona, Arla"
                        autocomplete="off"
                    >

                    <button
                        type="submit"
                        class="nutrition-primary"
                    >
                        Lebensmittel suchen
                    </button>

                </form>

                <div class="nutrition-divider"></div>

                <form id="barcodeForm">

                    <label class="nutrition-label">
                        Barcode
                    </label>

                    <input
                        id="barcodeInput"
                        type="text"
                        inputmode="numeric"
                        placeholder="Barcodenummer eingeben"
                        autocomplete="off"
                    >

                    <button
                        type="submit"
                        class="nutrition-secondary"
                    >
                        Barcode suchen
                    </button>

                </form>

            </div>

            <div class="nutrition-quick-actions">

                <button id="recentFoodsButton">
                    ◷ Zuletzt verwendet
                </button>

                <button id="favoriteFoodsButton">
                    ♡ Favoriten
                </button>

                <button id="customFoodsButton">
                    Meine Lebensmittel
                </button>

                <button id="myRecipesButton">♡ Meine Rezepte</button>
                <button id="newFoodButton">
                    + Eigenes Lebensmittel
                </button>

            </div>

            <div id="foodResults"></div>

        `;

        document.getElementById("backToNutrition")
            .onclick = () =>
                render().catch(showError);

        document.getElementById("foodSearchForm")
            .onsubmit = event => {

                event.preventDefault();

                search().catch(showError);

            };

        document.getElementById("barcodeForm")
            .onsubmit = event => {

                event.preventDefault();

                searchBarcode().catch(showError);

            };

        document.getElementById("recentFoodsButton")
            .onclick = () =>
                showRecentFoods().catch(showError);

        document.getElementById("favoriteFoodsButton")
            .onclick = () =>
                showFavorites().catch(showError);

        document.getElementById("customFoodsButton")
            .onclick = () =>
                showCustomFoods().catch(showError);

        document.getElementById("newFoodButton")
            .onclick = openCustomFood;

        document.getElementById("myRecipesButton").onclick = async () => {
            const request=++searchRequest;
            try { const recipes=await GlowRecipes.getRecipes(); if(request===searchRequest) displayResults(recipes.map(GlowRecipes.createFoodFromRecipe),"Meine Rezepte"); } catch(error){showError(error);}
        };
        await showRecentFoods();

    }

    async function search(loadMore = false) {

        const results = document.getElementById(
            "foodResults"
        );

        if (!results) {
            return;
        }

        const request = ++searchRequest;

        if (!loadMore) {

            searchQuery = document
                .getElementById("foodSearch")
                .value.trim();

            searchBrand = document
                .getElementById("brandSearch")
                .value.trim();

            searchPage = 1;
            searchResults = [];

        }

        if (
            searchQuery.length < 2 &&
            searchBrand.length < 2
        ) {

            results.textContent =
                "Bitte gib mindestens zwei Zeichen ein.";

            return;

        }

        results.innerHTML = `

            <p class="nutrition-hint">
                Lebensmittel werden gesucht …
            </p>

        `;

        try {

            const foods = await GlowNutrition.searchFoods(

                searchQuery,

                searchBrand,

                searchPage

            );

            if (
                request !== searchRequest ||
                !document.getElementById("foodResults")
            ) {
                return;
            }

            searchResults = Array.from(

                new Map(

                    [...searchResults, ...foods]
                        .map(food => [food.id, food])

                ).values()

            );

            displayResults(

                searchResults,

                "Suchergebnisse",

                true

            );

        } catch (error) {

            if (request !== searchRequest) {
                return;
            }

            results.textContent = error.message;

        }

    }

    async function searchBarcode() {

        const results = document.getElementById(
            "foodResults"
        );

        const barcode = document
            .getElementById("barcodeInput")
            .value.trim();

        const request = ++searchRequest;

        results.textContent =
            "Produkt wird gesucht …";

        try {

            const food = await GlowNutrition.findBarcode(
                barcode
            );

            if (request !== searchRequest) {
                return;
            }

            if (!food) {

                results.textContent =
                    "Kein Produkt zu diesem Barcode gefunden.";

                return;

            }

            displayResults(
                [food],
                "Gefundenes Produkt"
            );

        } catch (error) {

            if (request === searchRequest) {

                results.textContent = error.message;

            }

        }

    }

    function displayResults(
        foods,
        title = "Lebensmittel",
        allowMore = false
    ) {

        const results = document.getElementById(
            "foodResults"
        );

        if (!results) {
            return;
        }

        let html = `

            <div class="food-results-header">

                <h3>${escapeHTML(title)}</h3>

                <span>${foods.length} geladen</span>

            </div>

        `;

        if (foods.length === 0) {

            html += `

                <p class="nutrition-hint">
                    Keine passenden Lebensmittel gefunden.
                </p>

            `;

        }

        foods.forEach((food, index) => {

            const image = safeImage(food.image);

            html += `

                <button
                    class="food-result"
                    data-index="${index}"
                >

                    <div class="food-result-image">

                        ${
                            image

                            ? `<img
                                src="${escapeHTML(image)}"
                                alt=""
                                loading="lazy"
                                onerror="this.style.display='none'"
                               >`

                            : `<span>♡</span>`
                        }

                    </div>

                    <div class="food-result-info">

                        <strong>
                            ${escapeHTML(food.name)}
                        </strong>

                        <span class="food-brand">
                            ${escapeHTML(food.brand || "")}
                        </span>

                        <span class="food-result-calories">

                            ${
                                food.nutrients.calories !== null

                                ? `${format(food.nutrients.calories)}
                                   kcal pro ${food.nutritionBasis === 1 ? "Portion" : "100 "+escapeHTML(food.unit)}`

                                : "Nährwerte beim Öffnen laden"
                            }

                        </span>

                        ${
                            food.quantity

                            ? `<span class="food-quantity">
                                ${escapeHTML(food.quantity)}
                               </span>`

                            : ""
                        }

                    </div>

                    <span class="food-result-arrow">
                        ›
                    </span>

                </button>

            `;

        });

        if (allowMore) {

            html += `

                <button
                    id="loadMoreFoods"
                    class="nutrition-secondary"
                >
                    Weitere Ergebnisse laden
                </button>

            `;

        }

        results.innerHTML = html;

        results.querySelectorAll(".food-result")
            .forEach(button => {

                button.onclick = async () => {

                    const food = foods[
                        Number(button.dataset.index)
                    ];

                    const request = ++searchRequest;

                    button.disabled = true;

                    try {

                        const detailedFood =
                            await GlowNutrition.getFoodDetails(
                                food
                            );

                        if (request !== searchRequest) {
                            return;
                        }

                        if (
                            detailedFood.nutrients.calories === null
                        ) {

                            alert(
                                "Für dieses Produkt fehlen die Kalorienangaben. Du kannst es als eigenes Lebensmittel anlegen."
                            );

                            return;

                        }

                        openPortion(detailedFood);

                    } catch (error) {

                        showError(error);

                    } finally {

                        button.disabled = false;

                    }

                };

            });

        const moreButton = document.getElementById(
            "loadMoreFoods"
        );

        if (moreButton) {

            moreButton.onclick = () => {

                searchPage++;

                search(true).catch(showError);

            };

        }

    }

    async function showRecentFoods() {

        const request = ++searchRequest;

        const foods =
            await GlowNutrition.getRecentFoods();

        if (request === searchRequest) {

            displayResults(
                foods,
                "Zuletzt verwendet"
            );

        }

    }

    async function showFavorites() {

        const request = ++searchRequest;

        const foods =
            await GlowNutrition.getFavorites();

        if (request === searchRequest) {

            displayResults(
                foods,
                "Meine Favoriten"
            );

        }

    }

    async function showCustomFoods() {

        const request = ++searchRequest;

        const foods =
            await GlowNutrition.getCustomFoods();

        if (request === searchRequest) {

            displayResults(
                foods,
                "Meine Lebensmittel"
            );

        }

    }

    function openPortion(food, amount = food.nutritionBasis === 1 ? 1 : 100) {

        searchRequest++;

        selectedFood = food;

        const portions =
            GlowNutrition.getPortions(food);

        const image = safeImage(food.image);

        container().innerHTML = `

            <button
                class="nutrition-back"
                id="portionBack"
            >
                ‹ Zurück
            </button>

            <div class="nutrition-card">

                ${
                    image

                    ? `<img
                        class="portion-product-image"
                        src="${escapeHTML(image)}"
                        alt=""
                        onerror="this.style.display='none'"
                       >`

                    : ""
                }

                <h2>${escapeHTML(food.name)}</h2>

                <p class="food-brand">
                    ${escapeHTML(food.brand)}
                </p>

                <p class="nutrition-hint">
                    ${escapeHTML(food.source || "")}
                </p>

                <button
                    class="nutrition-secondary"
                    id="favoriteFood"
                >
                    ♡ Favorit speichern
                </button>

            </div>

            <div class="nutrition-card">

                <label class="nutrition-label">
                    Portionsgröße
                </label>

                <select id="portionSelect">

                    <option value="">
                        Individuelle Menge
                    </option>

                    ${portions.map(portion => `

                        <option value="${portion.amount}">
                            ${escapeHTML(portion.label)}
                        </option>

                    `).join("")}

                </select>

                <label class="nutrition-label">
                    Menge in ${escapeHTML(food.unit)}
                </label>

                <input
                    type="number"
                    id="portionAmount"
                    min="0.1"
                    step="any"
                    value="${Number(amount)}"
                    inputmode="decimal"
                >

                <label class="nutrition-label">
                    Mahlzeit
                </label>

                <select id="portionMeal">

                    ${meals.map(meal => `

                        <option
                            value="${escapeHTML(meal)}"
                            ${
                                meal === selectedMeal
                                ? "selected"
                                : ""
                            }
                        >
                            ${escapeHTML(meal)}
                        </option>

                    `).join("")}

                </select>

            </div>

            <div
                class="nutrition-card"
                id="portionNutrition"
            ></div>

            <button
                class="nutrition-primary"
                id="saveNutritionEntry"
            >

                ${
                    editingEntry

                    ? "Änderungen speichern"

                    : "+ Mahlzeit hinzufügen"
                }

            </button>

        `;

        document.getElementById("portionBack")
            .onclick = () => {

                if (editingEntry) {

                    render().catch(showError);

                } else {

                    openSearch(selectedMeal)
                        .catch(showError);

                }

            };

        document.getElementById("portionSelect")
            .onchange = event => {

                if (event.target.value) {

                    document.getElementById(
                        "portionAmount"
                    ).value = event.target.value;

                    updatePortion();

                }

            };

        document.getElementById("portionAmount")
            .oninput = () => {

                document.getElementById(
                    "portionSelect"
                ).value = "";

                updatePortion();

            };

        document.getElementById("favoriteFood")
            .onclick = () =>
                favorite().catch(showError);

        document.getElementById("saveNutritionEntry")
            .onclick = () =>
                saveEntry().catch(showError);

        updatePortion();

        updateFavoriteButton(food).catch(console.error);

    }

    function updatePortion() {

        const amount = Number(

            document.getElementById(
                "portionAmount"
            ).value

        );

        const target = document.getElementById(
            "portionNutrition"
        );

        if (!Number.isFinite(amount) || amount <= 0) {

            target.textContent =
                "Bitte gib eine gültige Menge ein.";

            return;

        }

        const nutrients =
            GlowNutrition.calculatePortion(

                selectedFood,

                amount

            );

        target.innerHTML = `

            <div class="nutrition-total-title">
                Nährwerte deiner Portion
            </div>

            <div class="nutrition-calories">

                ${format(nutrients.calories)} kcal

            </div>

            <div class="nutrition-macro-grid">

                <div>
                    <strong>${format(nutrients.protein)} g</strong>
                    <span>Eiweiß</span>
                </div>

                <div>
                    <strong>${format(nutrients.carbs)} g</strong>
                    <span>Kohlenhydrate</span>
                </div>

                <div>
                    <strong>${format(nutrients.fat)} g</strong>
                    <span>Fett</span>
                </div>

                <div>
                    <strong>${format(nutrients.fiber)} g</strong>
                    <span>Ballaststoffe</span>
                </div>

            </div>

        `;

    }

    async function saveEntry() {

        const button = document.getElementById(
            "saveNutritionEntry"
        );

        const amount = Number(

            document.getElementById(
                "portionAmount"
            ).value

        );

        const meal = document.getElementById(
            "portionMeal"
        ).value;

        if (!Number.isFinite(amount) || amount <= 0) {

            alert("Bitte gib eine gültige Menge ein.");

            return;

        }

        button.disabled = true;

        try {

            if (editingEntry) {

                await GlowNutrition.updateEntry(

                    selectedDate,

                    editingEntry.id,

                    {
                        amount,
                        meal
                    }

                );

            } else {

                await GlowNutrition.addEntry({

                    date: selectedDate,

                    meal,

                    food: selectedFood,

                    amount

                });

            }

            editingEntry = null;

            await refreshDashboard();

            await render();

        } finally {

            button.disabled = false;

        }

    }

    async function editEntry(id) {

        const entries =
            await GlowNutrition.getEntries(
                selectedDate
            );

        const entry = entries.find(
            item => item.id === id
        );

        if (!entry) {
            return;
        }

        editingEntry = entry;
        selectedMeal = entry.meal;

        openPortion(
            entry.food,
            entry.amount
        );

    }

    async function removeEntry(id) {

        if (!confirm("Lebensmittel entfernen?")) {
            return;
        }

        await GlowNutrition.deleteEntry(
            selectedDate,
            id
        );

        await refreshDashboard();

        await render();

    }

    async function updateFavoriteButton(food) {

        const favorites =
            await GlowNutrition.getFavorites();

        const button = document.getElementById(
            "favoriteFood"
        );

        if (!button || selectedFood?.id !== food.id) {
            return;
        }

        const exists = favorites.some(
            item => item.id === food.id
        );

        button.textContent = exists

            ? "♥ Als Favorit gespeichert"

            : "♡ Favorit speichern";

    }

    async function favorite() {

        await GlowNutrition.toggleFavorite(
            selectedFood
        );

        await updateFavoriteButton(
            selectedFood
        );

    }

    function openCustomFood() {

        searchRequest++;

        container().innerHTML = `

            <button
                class="nutrition-back"
                id="customFoodBack"
            >
                ‹ Zurück
            </button>

            <h2>Eigenes Lebensmittel</h2>

            <form id="customFoodForm">

                <div class="nutrition-card">

                    <label class="nutrition-label">
                        Produktname
                    </label>

                    <input
                        id="customName"
                        type="text"
                        required
                    >

                    <label class="nutrition-label">
                        Marke
                    </label>

                    <input
                        id="customBrand"
                        type="text"
                    >

                    <label class="nutrition-label">
                        Einheit
                    </label>

                    <select id="customUnit">

                        <option value="g">
                            Gramm
                        </option>

                        <option value="ml">
                            Milliliter
                        </option>

                    </select>

                    <label class="nutrition-label">
                        Packungsgröße (optional)
                    </label>

                    <input
                        id="customQuantity"
                        placeholder="z. B. 500 g"
                    >

                    <label class="nutrition-label">
                        Menge je Portion (optional)
                    </label>

                    <input
                        id="customServing"
                        type="number"
                        min="0.1"
                        step="any"
                    >

                </div>

                <div class="nutrition-card">

                    <h3>Nährwerte pro 100 g oder ml</h3>

                    <label class="nutrition-label">
                        Kalorien (kcal)
                    </label>

                    <input
                        id="customCalories"
                        type="number"
                        min="0"
                        step="any"
                        required
                    >

                    <label class="nutrition-label">
                        Eiweiß (g)
                    </label>

                    <input
                        id="customProtein"
                        type="number"
                        min="0"
                        step="any"
                    >

                    <label class="nutrition-label">
                        Kohlenhydrate (g)
                    </label>

                    <input
                        id="customCarbs"
                        type="number"
                        min="0"
                        step="any"
                    >

                    <label class="nutrition-label">
                        Fett (g)
                    </label>

                    <input
                        id="customFat"
                        type="number"
                        min="0"
                        step="any"
                    >

                    <label class="nutrition-label">
                        Ballaststoffe (g)
                    </label>

                    <input
                        id="customFiber"
                        type="number"
                        min="0"
                        step="any"
                    >

                </div>

                <button
                    class="nutrition-primary"
                    type="submit"
                >
                    Lebensmittel speichern
                </button>

            </form>

        `;

        document.getElementById("customFoodBack")
            .onclick = () =>
                openSearch(selectedMeal)
                    .catch(showError);

        document.getElementById("customFoodForm")
            .onsubmit = event => {

                event.preventDefault();

                saveCustomFood().catch(showError);

            };

    }

    async function saveCustomFood() {

        function value(id) {

            return document.getElementById(id).value;

        }

        const food = await GlowNutrition.saveCustomFood({

            name: value("customName"),

            brand: value("customBrand"),

            unit: value("customUnit"),

            quantity: value("customQuantity"),

            servingQuantity: value("customServing"),

            nutrients: {

                calories: value("customCalories"),

                protein: value("customProtein"),

                carbs: value("customCarbs"),

                fat: value("customFat"),

                fiber: value("customFiber")

            }

        });

        openPortion(food);

    }

    async function refreshDashboard() {

        if (
            typeof refreshNutritionDashboard === "function"
        ) {

            await refreshNutritionDashboard();

            return;

        }

        const data =
            await GlowNutrition.getDailyTotals(
                GlowNutrition.today()
            );

        const totals = data.totals;

        const fields = {

            caloriesConsumed: totals.calories,

            proteinConsumed: totals.protein,

            carbsConsumed: totals.carbs,

            fatConsumed: totals.fat,

            fiberConsumed: totals.fiber

        };

        Object.entries(fields).forEach(
            ([id, value]) => {

                const element =
                    document.getElementById(id);

                if (element) {

                    element.textContent =
                        format(value);

                }

            }
        );

    }

    return {

        render,

        openSearch,

        search,

        searchBarcode,

        openPortion,

        updatePortion,

        saveEntry,

        editEntry,

        removeEntry,

        favorite,

        openCustomFood,

        saveCustomFood,

        refreshDashboard

    };

})();
