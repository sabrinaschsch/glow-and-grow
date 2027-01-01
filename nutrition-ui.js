const GlowNutritionUI = (() => {

    let selectedDate = GlowNutrition.today();
    let selectedMeal = "Frühstück";
    let selectedFood = null;
    let editingEntry = null;

    const meals = [
        "Frühstück",
        "Mittagessen",
        "Abendessen",
        "Snacks"
    ];

    const labels = {
        calories: "Kalorien",
        protein: "Protein",
        carbs: "Kohlenhydrate",
        fat: "Fett",
        fiber: "Ballaststoffe"
    };

    function escapeHTML(value) {
        return String(value ?? "").replace(
            /[&<>"']/g,
            char => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[char]
        );
    }

    function formatNumber(value) {
        if (value === null || value === undefined) {
            return "–";
        }

        return Number(value).toLocaleString("de-DE", {
            maximumFractionDigits: 1
        });
    }

    function formatDate(date) {
        return new Date(
            date + "T12:00:00"
        ).toLocaleDateString("de-DE", {
            weekday: "long",
            day: "numeric",
            month: "long"
        });
    }

    function changeDate(days) {

        const date = new Date(selectedDate + "T12:00:00");

        date.setDate(date.getDate() + days);

        selectedDate = [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");

        render();
    }

    function setDate(date) {
        if (!date) return;
        selectedDate = date;
        render();
    }

    async function render() {

        const container =
            document.getElementById("nutritionContent");

        if (!container) return;

        const daily =
            await GlowNutrition.getDailyTotals(selectedDate);

        container.innerHTML = `

            <div class="nutrition-date">

                <button onclick="GlowNutritionUI.changeDate(-1)">
                    ‹
                </button>

                <div>
                    <strong>
                        ${selectedDate === GlowNutrition.today()
                            ? "Heute"
                            : formatDate(selectedDate)}
                    </strong>

                    <input type="date"
                        value="${selectedDate}"
                        onchange="GlowNutritionUI.setDate(this.value)">
                </div>

                <button onclick="GlowNutritionUI.changeDate(1)">
                    ›
                </button>

            </div>

            <div class="nutrition-card">

                <h3>Deine Tagesübersicht</h3>

                <div class="nutrition-calories">
                    ${formatNumber(daily.totals.calories)}
                    <small>kcal</small>
                </div>

                ${Object.keys(labels).filter(
                    key => key !== "calories"
                ).map(key => `

                    <div class="nutrition-row">
                        <span>${labels[key]}</span>
                        <strong>
                            ${formatNumber(daily.totals[key])} g
                            ${daily.incomplete[key] ? "*" : ""}
                        </strong>
                    </div>

                `).join("")}

                ${Object.values(daily.incomplete).some(Boolean)
                    ? `<small>
                        * Einige Nährwertangaben fehlen.
                       </small>`
                    : ""}

            </div>

            ${meals.map(meal => {

                const entries = daily.entries.filter(
                    entry => entry.meal === meal
                );

                const calories = entries.reduce(
                    (sum, entry) =>
                        sum + (entry.nutrients.calories || 0),
                    0
                );

                return `

                    <div class="nutrition-card">

                        <div class="nutrition-meal-header">

                            <div>
                                <h3>${meal}</h3>
                                <small>
                                    ${formatNumber(calories)} kcal
                                </small>
                            </div>

                            <button class="nutrition-add"
                                onclick="GlowNutritionUI.openSearch('${meal}')">
                                +
                            </button>

                        </div>

                        ${entries.length === 0
                            ? `<p class="nutrition-muted">
                                Noch nichts eingetragen
                               </p>`
                            : entries.map(entry => `

                                <div class="nutrition-entry">

                                    <div>
                                        <strong>
                                            ${escapeHTML(entry.food.name)}
                                        </strong>

                                        <small>
                                            ${entry.amount}
                                            ${escapeHTML(entry.food.unit)}
                                            ·
                                            ${formatNumber(entry.nutrients.calories)}
                                            kcal
                                        </small>
                                    </div>

                                    <button
                                        onclick="GlowNutritionUI.editEntry('${entry.id}')">
                                        ✎
                                    </button>

                                    <button
                                        onclick="GlowNutritionUI.removeEntry('${entry.id}')">
                                        ×
                                    </button>

                                </div>

                            `).join("")}

                    </div>

                `;

            }).join("")}

        `;
    }

    function openSearch(meal) {

        selectedMeal = meal;
        editingEntry = null;

        const container =
            document.getElementById("nutritionContent");

        container.innerHTML = `

            <button class="nutrition-back"
                onclick="GlowNutritionUI.render()">
                ‹ Zurück
            </button>

            <h2>${meal}</h2>

            <div class="nutrition-card">

                <input id="foodSearch"
                    type="search"
                    placeholder="Lebensmittel suchen …">

                <button class="nutrition-primary"
                    onclick="GlowNutritionUI.search()">
                    Suchen
                </button>

                <input id="barcodeInput"
                    inputmode="numeric"
                    placeholder="Barcode eingeben">

                <button class="nutrition-secondary"
                    onclick="GlowNutritionUI.searchBarcode()">
                    Barcode suchen
                </button>

            </div>

            <div class="nutrition-card">

                <button class="nutrition-secondary"
                    onclick="GlowNutritionUI.showFavorites()">
                    ♡ Meine Favoriten
                </button>

                <button class="nutrition-secondary"
                    onclick="GlowNutritionUI.showCustomFoods()">
                    Meine Lebensmittel
                </button>

                <button class="nutrition-secondary"
                    onclick="GlowNutritionUI.openCustomFood()">
                    + Eigenes Lebensmittel erstellen
                </button>

            </div>

            <div id="foodResults"></div>

        `;

        document.getElementById("foodSearch")
            .addEventListener("keydown", event => {

                if (event.key === "Enter") {
                    search();
                }

            });
    }

    async function search() {

        const query =
            document.getElementById("foodSearch").value;

        const results =
            document.getElementById("foodResults");

        if (query.trim().length < 3) {
            results.textContent =
                "Bitte mindestens drei Zeichen eingeben.";
            return;
        }

        results.textContent = "Lebensmittel werden gesucht …";

        try {

            const foods =
                await GlowNutrition.searchFoods(query);

            displayResults(foods);

        } catch (error) {

            results.textContent = error.message;

        }
    }

    async function searchBarcode() {

        const barcode =
            document.getElementById("barcodeInput").value;

        const results =
            document.getElementById("foodResults");

        results.textContent = "Produkt wird gesucht …";

        try {

            const food =
                await GlowNutrition.findBarcode(barcode);

            displayResults(food ? [food] : []);

        } catch (error) {

            results.textContent = error.message;

        }
    }

    function displayResults(foods) {

        const container =
            document.getElementById("foodResults");

        if (!container) return;

        container.innerHTML = "";

        if (foods.length === 0) {

            container.textContent =
                "Keine Lebensmittel gefunden.";

            return;
        }

        foods.forEach(food => {

            const button =
                document.createElement("button");

            button.className = "nutrition-food-result";

            button.innerHTML = `

                <strong>${escapeHTML(food.name)}</strong>

                <small>${escapeHTML(food.brand)}</small>

                <small>
                    ${formatNumber(food.nutrients.calories)}
                    kcal pro 100 ${escapeHTML(food.unit)}
                </small>

            `;

            button.onclick = () => openPortion(food);

            container.appendChild(button);

        });
    }

    async function showFavorites() {
        displayResults(await GlowNutrition.getFavorites());
    }

    async function showCustomFoods() {
        displayResults(await GlowNutrition.getCustomFoods());
    }

    function openPortion(food, amount = 100) {

        selectedFood = food;

        const container =
            document.getElementById("nutritionContent");

        container.innerHTML = `

            <button class="nutrition-back"
                onclick="GlowNutritionUI.openSearch('${selectedMeal}')">
                ‹ Zurück
            </button>

            <div class="nutrition-card">

                <h2>${escapeHTML(food.name)}</h2>

                <p>${escapeHTML(food.brand)}</p>

                <label>
                    Menge in ${escapeHTML(food.unit)}
                </label>

                <input id="foodAmount"
                    type="number"
                    min="1"
                    step="0.1"
                    value="${amount}"
                    oninput="GlowNutritionUI.updatePortion()">

                <label>Mahlzeit</label>

                <select id="foodMeal">

                    ${meals.map(meal => `
                        <option
                            ${meal === selectedMeal
                                ? "selected" : ""}>
                            ${meal}
                        </option>
                    `).join("")}

                </select>

                <div id="portionNutrients"></div>

                <button class="nutrition-primary"
                    onclick="GlowNutritionUI.saveEntry()">
                    ${editingEntry
                        ? "Änderungen speichern"
                        : "Zum Tagebuch hinzufügen"}
                </button>

                <button class="nutrition-secondary"
                    onclick="GlowNutritionUI.favorite()">
                    ♡ Favorit hinzufügen / entfernen
                </button>

            </div>

        `;

        updatePortion();
    }

    function updatePortion() {

        const amount =
            document.getElementById("foodAmount").value;

        const container =
            document.getElementById("portionNutrients");

        try {

            const nutrients =
                GlowNutrition.calculatePortion(
                    selectedFood,
                    amount
                );

            container.innerHTML = Object.keys(labels)
                .map(key => `

                    <div class="nutrition-row">

                        <span>${labels[key]}</span>

                        <strong>
                            ${formatNumber(nutrients[key])}
                            ${key === "calories" ? "kcal" : "g"}
                        </strong>

                    </div>

                `).join("");

        } catch {

            container.textContent =
                "Bitte eine gültige Menge eingeben.";

        }
    }

    async function saveEntry() {

        const amount = Number(
            document.getElementById("foodAmount").value
        );

        const meal =
            document.getElementById("foodMeal").value;

        try {

            if (editingEntry) {

                await GlowNutrition.updateEntry(
                    selectedDate,
                    editingEntry,
                    { amount, meal }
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

            await render();
            await refreshDashboard();

        } catch (error) {

            alert(error.message);

        }
    }

    async function editEntry(id) {

        const entries =
            await GlowNutrition.getEntries(selectedDate);

        const entry = entries.find(
            item => item.id === id
        );

        if (!entry) return;

        editingEntry = id;
        selectedMeal = entry.meal;

        openPortion(entry.food, entry.amount);
    }

    async function removeEntry(id) {

        if (!confirm("Lebensmittel wirklich entfernen?")) {
            return;
        }

        await GlowNutrition.deleteEntry(selectedDate, id);

        await render();
        await refreshDashboard();
    }

    async function favorite() {

        const added =
            await GlowNutrition.toggleFavorite(selectedFood);

        alert(
            added
                ? "Als Favorit gespeichert."
                : "Aus Favoriten entfernt."
        );
    }

    function openCustomFood() {

        const container =
            document.getElementById("nutritionContent");

        container.innerHTML = `

            <button class="nutrition-back"
                onclick="GlowNutritionUI.openSearch('${selectedMeal}')">
                ‹ Zurück
            </button>

            <div class="nutrition-card">

                <h2>Eigenes Lebensmittel</h2>

                <label>Produktname</label>
                <input id="customName">

                <label>Marke (optional)</label>
                <input id="customBrand">

                <label>Einheit</label>

                <select id="customUnit">
                    <option value="g">Gramm</option>
                    <option value="ml">Milliliter</option>
                </select>

                <h3>Nährwerte pro 100 g / ml</h3>

                ${Object.keys(labels).map(key => `

                    <label>${labels[key]}</label>

                    <input id="custom-${key}"
                        type="number"
                        min="0"
                        step="0.1">

                `).join("")}

                <button class="nutrition-primary"
                    onclick="GlowNutritionUI.saveCustomFood()">
                    Lebensmittel speichern
                </button>

            </div>

        `;
    }

    async function saveCustomFood() {

        const nutrients = {};

        Object.keys(labels).forEach(key => {

            nutrients[key] =
                document.getElementById(
                    "custom-" + key
                ).value;

        });

        try {

            const food =
                await GlowNutrition.saveCustomFood({

                    name:
                        document.getElementById("customName").value,

                    brand:
                        document.getElementById("customBrand").value,

                    unit:
                        document.getElementById("customUnit").value,

                    nutrients

                });

            editingEntry = null;

            openPortion(food);

        } catch (error) {

            alert(error.message);

        }
    }

    async function refreshDashboard() {

        const daily =
            await GlowNutrition.getDailyTotals();

        Object.keys(labels).forEach(key => {

            const element =
                document.getElementById(key + "Consumed");

            if (element) {

                element.textContent =
                    formatNumber(daily.totals[key]);

            }

        });
    }

    return {
        render,
        changeDate,
        setDate,
        openSearch,
        search,
        searchBarcode,
        showFavorites,
        showCustomFoods,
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
