const GlowPlannerUI = (() => {

    let selectedDate = GlowWellness.dateKey();

    let selectedMealId = null;

    let selectedMealName = null;

    let recipeOptions = [];

    function root() {

        return document.getElementById("mealPlanPage");

    }

    function shoppingRoot() {

        return document.getElementById("shoppingPage");

    }

    function esc(value) {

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
            maximumFractionDigits: 2
        });

    }

    function error(message) {

        alert(message.message || message);

    }

    function nutritionHTML(nutrition, incomplete = {}) {

        const labels = [
            ["calories", "kcal"],
            ["protein", "Eiweiß"],
            ["carbs", "Kohlenhydr."],
            ["fat", "Fett"],
            ["fiber", "Ballastst."]
        ];

        return `

            <div class="planner-nutrients">

                ${labels.map(([key, label]) => `

                    <div>

                        <strong>
                            ${format(nutrition?.[key])}
                            ${incomplete[key] ? "*" : ""}
                            ${key === "calories" ? "" : " g"}
                        </strong>

                        <small>${label}</small>

                    </div>

                `).join("")}

            </div>

        `;

    }

    async function render(date = selectedDate) {

        selectedDate = date;

        const plan =
            await GlowMealPlan.getPlan(date);

        const daily =
            await GlowMealPlan.getDayTotals(date);

        const profile =
            await GlowWellness.getProfile();

        const dates =
            GlowWellness.getWeekDates(date);

        const weekLabel =
            new Date(dates[0] + "T12:00:00")
                .toLocaleDateString("de-DE", {
                    day: "numeric",
                    month: "numeric"
                }) +

            " – " +

            new Date(dates[6] + "T12:00:00")
                .toLocaleDateString("de-DE", {
                    day: "numeric",
                    month: "long",
                    year: "numeric"
                });

        root().innerHTML = `

            <button class="planner-back"
                onclick="showPage('more')">
                ‹ Zurück
            </button>

            <h2>Meine Wochenplanung ♡</h2>

            <p class="muted">
                Plane deine Mahlzeiten passend zu deinen Zielen.
            </p>

            <div class="planner-week-navigation">

                <button onclick="GlowPlannerUI.changeWeek(-1)">
                    ‹
                </button>

                <strong>${esc(weekLabel)}</strong>

                <button onclick="GlowPlannerUI.changeWeek(1)">
                    ›
                </button>

            </div>

            <div class="planner-days">

                ${dates.map(day => {

                    const dateObject =
                        new Date(day + "T12:00:00");

                    return `

                        <button

                            class="${day === selectedDate ? "selected" : ""}"

                            onclick="GlowPlannerUI.selectDate('${day}')">

                            <small>
                                ${dateObject.toLocaleDateString("de-DE", {
                                    weekday: "short"
                                })}
                            </small>

                            <strong>
                                ${dateObject.getDate()}
                            </strong>

                            <span>
                                ${(plan.days[day] || []).some(
                                    meal => meal.recipeId
                                ) ? "•" : ""}
                            </span>

                        </button>

                    `;

                }).join("")}

            </div>

            <div class="planner-card planner-sage">

                <h3>
                    Geplante Tageswerte
                </h3>

                <p class="planner-big">

                    ${format(daily.totals.calories)}

                    <small>
                        / ${format(profile?.targets?.calories)} kcal
                    </small>

                </p>

                ${nutritionHTML(
                    daily.totals,
                    daily.incomplete
                )}

                ${
                    Object.values(daily.incomplete).some(Boolean)
                        ? `<p class="muted">
                            * Nährwertangaben sind teilweise unvollständig.
                           </p>`
                        : ""
                }

            </div>

            <h3 class="planner-date-heading">
                ${esc(GlowWellness.formatDate(selectedDate))}
            </h3>

            ${daily.meals.length === 0

                ? `<div class="planner-card">

                    <p class="muted">
                        Für diesen Tag sind noch keine Mahlzeiten geplant.
                    </p>

                   </div>`

                : daily.meals.map(meal => `

                    <div class="planner-card">

                        <div class="planner-meal-label">
                            ${esc(meal.meal)}
                        </div>

                        <h3>
                            ${esc(meal.recipeName)}
                        </h3>

                        ${
                            meal.recipeId

                            ? `<p class="muted">
                                ${format(meal.portions)} Portion(en)
                                ·
                                ${format(meal.nutrition?.calories)} kcal
                               </p>`

                            : `<p class="muted">
                                Wähle ein passendes Rezept.
                               </p>`
                        }

                        ${
                            meal.tracked

                            ? `<p class="planner-success">
                                ✓ Bereits erfasst
                               </p>`

                            : `<div class="planner-actions">

                                <button

                                    data-action="replace"

                                    data-id="${esc(meal.id)}">

                                    ${meal.recipeId ? "Austauschen" : "Rezept auswählen"}

                                </button>

                                ${
                                    meal.recipeId

                                    ? `<button

                                        data-action="portions"

                                        data-id="${esc(meal.id)}">

                                        Portionen

                                       </button>

                                       <button

                                        data-action="track"

                                        data-id="${esc(meal.id)}">

                                        + Tracken

                                       </button>`

                                    : ""
                                }

                                <button

                                    data-action="remove"

                                    data-id="${esc(meal.id)}">

                                    ×

                                </button>

                               </div>`
                        }

                    </div>

                `).join("")
            }

            <button class="primary"

                onclick="GlowPlannerUI.openRecipePicker()">

                + Mahlzeit planen

            </button>

            <button class="primary secondary"

                onclick="GlowPlannerUI.generateWeek()">

                ✧ Woche automatisch planen

            </button>

            <button class="planner-outline"

                onclick="GlowPlannerUI.createShoppingList()">

                🛒 Einkaufsliste erstellen

            </button>

            <button class="planner-back"

                onclick="GlowPlannerUI.clearWeek()">

                Wochenplanung zurücksetzen

            </button>

            <p class="muted">
                Die Planung basiert auf deinen gespeicherten Rezepten.
                Bitte prüfe Zutaten und Allergene selbst.
            </p>

        `;

        root().querySelectorAll("[data-action]")
            .forEach(button => {

                button.onclick = async () => {

                    try {

                        const id = button.dataset.id;

                        switch (button.dataset.action) {

                            case "replace":

                                await openRecipePicker(id);

                                break;

                            case "portions":

                                await changePortions(id);

                                break;

                            case "remove":

                                await removeMeal(id);

                                break;

                            case "track":

                                await trackMeal(id);

                                break;

                        }

                    } catch (e) {

                        error(e);

                    }

                };

            });

    }

    async function selectDate(date) {

        await render(date);

    }

    async function changeWeek(direction) {

        await render(

            GlowWellness.addDays(
                selectedDate,
                direction * 7
            )

        );

    }

    async function generateWeek() {

        try {

            const plan =
                await GlowMealPlan.getPlan(selectedDate);

            if (
                Object.values(plan.days)
                    .some(meals => meals.length > 0)
            ) {

                if (
                    !confirm(
                        "Deine bisherige Wochenplanung wird ersetzt. Bereits erfasste Tagebucheinträge bleiben bestehen. Fortfahren?"
                    )
                ) {
                    return;
                }

            }

            await GlowMealPlan.generateWeek(selectedDate);

            await render();

        } catch (e) {

            error(e);

        }

    }

    async function openRecipePicker(mealId = null) {

        selectedMealId = mealId;

        selectedMealName = null;

        if (mealId) {

            const plan =
                await GlowMealPlan.getPlan(selectedDate);

            const meal = (plan.days[selectedDate] || [])
                .find(item => item.id === mealId);

            selectedMealName = meal?.meal || null;

        }

        recipeOptions = await GlowRecipes.getRecipes();

        root().innerHTML = `

            <button class="planner-back"

                onclick="GlowPlannerUI.render()">

                ‹ Zurück zur Wochenplanung

            </button>

            <h2>Rezept auswählen</h2>

            <div class="planner-card">

                <label>Mahlzeit</label>

                <select id="plannerMealSelect"

                    ${selectedMealName ? "disabled" : ""}>

                    ${GlowWellness.meals.map(meal => `

                        <option

                            value="${esc(meal)}"

                            ${meal === selectedMealName ? "selected" : ""}>

                            ${esc(meal)}

                        </option>

                    `).join("")}

                </select>

                <label>Portionen für dich</label>

                <input

                    type="number"

                    id="plannerPortions"

                    min="0.1"

                    step="any"

                    value="1">

                <label>Rezept suchen</label>

                <input

                    type="search"

                    id="plannerRecipeSearch"

                    placeholder="Deine Rezepte durchsuchen"

                    oninput="GlowPlannerUI.filterRecipes()">

                <button class="primary secondary"

                    onclick="GlowPlannerUI.showRecommendations()">

                    ✧ Passende Rezepte empfehlen

                </button>

            </div>

            <div id="plannerRecipeResults"></div>

        `;

        filterRecipes();

    }

    function filterRecipes() {

        const query = GlowWellness.normalizeText(

            document.getElementById(
                "plannerRecipeSearch"
            ).value

        );

        displayRecipeOptions(

            recipeOptions

                .filter(recipe =>

                    GlowWellness.normalizeText(recipe.name)
                        .includes(query)

                )

                .map(recipe => ({

                    recipe,

                    portions: null,

                    nutrition:
                        recipe.nutrition?.perServing,

                    reasons: []

                }))

        );

    }

    function displayRecipeOptions(options) {

        const target = document.getElementById(
            "plannerRecipeResults"
        );

        target.innerHTML = options.length

            ? options.map((option, index) => `

                <div class="planner-card">

                    <h3>${esc(option.recipe.name)}</h3>

                    <p class="muted">

                        ${format(option.nutrition?.calories)} kcal

                        ·

                        ${format(option.nutrition?.protein)} g Eiweiß

                        ·

                        ${format(option.portions || 1)} Portion(en)

                    </p>

                    ${option.reasons.map(reason => `

                        <span class="planner-tag">
                            ${esc(reason)}
                        </span>

                    `).join("")}

                    <button class="primary"

                        data-recipe-index="${index}">

                        Rezept übernehmen

                    </button>

                </div>

            `).join("")

            : `<div class="planner-card">

                <p class="muted">
                    Keine passenden Rezepte gefunden.
                </p>

               </div>`;

        target.querySelectorAll("[data-recipe-index]")

            .forEach(button => {

                button.onclick = async () => {

                    try {

                        const option = options[
                            Number(button.dataset.recipeIndex)
                        ];

                        const portions = option.portions ||

                            Number(document.getElementById(
                                "plannerPortions"
                            ).value);

                        await saveSelectedRecipe(

                            option.recipe.id,

                            portions

                        );

                    } catch (e) {

                        error(e);

                    }

                };

            });

    }

    async function showRecommendations() {

        try {

            const meal = document.getElementById(
                "plannerMealSelect"
            ).value;

            const results =
                await GlowRecommendations.recommend({

                    meal,

                    limit: 15

                });

            displayRecipeOptions(results);

        } catch (e) {

            error(e);

        }

    }

    async function saveSelectedRecipe(recipeId, portions) {

        const meal = document.getElementById(
            "plannerMealSelect"
        ).value;

        if (selectedMealId) {

            await GlowMealPlan.replaceMeal(

                selectedDate,

                selectedMealId,

                recipeId,

                portions

            );

        } else {

            await GlowMealPlan.addMeal(

                selectedDate,

                meal,

                recipeId,

                portions

            );

        }

        await render();

    }

    async function changePortions(id) {

        const plan =
            await GlowMealPlan.getPlan(selectedDate);

        const meal = (plan.days[selectedDate] || [])
            .find(item => item.id === id);

        if (!meal) return;

        const value = prompt(

            "Wie viele Portionen möchtest du einplanen?",

            meal.portions

        );

        if (value === null) return;

        await GlowMealPlan.changePortions(

            selectedDate,

            id,

            Number(value.replace(",", "."))

        );

        await render();

    }

    async function removeMeal(id) {

        if (!confirm("Mahlzeit aus dem Plan entfernen?")) {
            return;
        }

        await GlowMealPlan.removeMeal(selectedDate, id);

        await render();

    }

    async function trackMeal(id) {

        const plan =
            await GlowMealPlan.getPlan(selectedDate);

        const meal = (plan.days[selectedDate] || [])
            .find(item => item.id === id);

        if (!meal || !meal.recipeSnapshot || meal.tracked) {
            return;
        }

        if (
            typeof GlowRecipeTracking === "undefined"
        ) {

            alert(
                "Die Tagebuchverknüpfung wird mit der finalen App-Integration aktiviert."
            );

            return;

        }

        if (
            !confirm(
                meal.recipeName +
                " mit " +
                meal.portions +
                " Portion(en) ins Ernährungstagebuch übernehmen?"
            )
        ) {
            return;
        }

        const entry =
            await GlowRecipeTracking.addRecipe({

                date: selectedDate,

                meal: meal.meal,

                recipe: meal.recipeSnapshot,

                portions: meal.portions,

                planMealId: meal.id

            });

        meal.tracked = true;

        meal.diaryEntryId = entry.id;

        await GlowMealPlan.savePlan(plan);

        await render();

    }

    async function clearWeek() {

        if (
            !confirm(
                "Die gesamte Wochenplanung löschen? Ernährungstagebuch und Kochbuch bleiben erhalten."
            )
        ) {
            return;
        }

        await GlowMealPlan.clearWeek(selectedDate);

        await render();

    }

    async function createShoppingList() {

        try {

            await GlowShopping.generateFromWeek(
                selectedDate
            );

            showPage("shoppingPage");

        } catch (e) {

            error(e);

        }

    }

    async function renderShopping() {

        const list =
            await GlowShopping.getList(selectedDate);

        const groups = {};

        for (const item of list.items) {

            if (!groups[item.category]) {

                groups[item.category] = [];

            }

            groups[item.category].push(item);

        }

        const checked = list.items.filter(
            item => item.checked
        ).length;

        const progress = list.items.length

            ? checked / list.items.length * 100

            : 0;

        shoppingRoot().innerHTML = `

            <button class="planner-back"

                onclick="showPage('more')">

                ‹ Zurück

            </button>

            <h2>Meine Einkaufsliste ♡</h2>

            <p class="muted">
                Deine Zutaten und persönlichen Einkäufe.
            </p>

            <div class="planner-week-navigation">

                <button

                    onclick="GlowPlannerUI.changeShoppingWeek(-1)">

                    ‹

                </button>

                <strong>

                    Woche ab

                    ${new Date(
                        list.weekStart + "T12:00:00"
                    ).toLocaleDateString("de-DE")}

                </strong>

                <button

                    onclick="GlowPlannerUI.changeShoppingWeek(1)">

                    ›

                </button>

            </div>

            <div class="planner-card planner-sage">

                <h3>Dein Einkauf</h3>

                <p class="planner-big">

                    ${checked} / ${list.items.length}

                </p>

                <div class="planner-progress">

                    <span style="width:${progress}%"></span>

                </div>

                <p class="muted">

                    ${list.items.length - checked} Produkte noch offen

                </p>

            </div>

            ${Object.entries(groups).map(([category, items]) => `

                <div class="planner-card">

                    <h3>${esc(category)}</h3>

                    ${items.map(item => `

                        <div class="shopping-row

                            ${item.checked ? "shopping-checked" : ""}">

                            <input

                                type="checkbox"

                                data-check="${esc(item.id)}"

                                aria-label="${esc(item.name)} abhaken"

                                ${item.checked ? "checked" : ""}>

                            <div class="shopping-product">

                                <strong>

                                    ${esc(item.name)}

                                </strong>

                                <small>

                                    ${esc(item.brand || "")}

                                    ${item.brand ? " · " : ""}

                                    ${format(item.amount)}

                                    ${esc(item.unit)}

                                </small>

                            </div>

                            <button

                                data-edit="${esc(item.id)}">

                                ✎

                            </button>

                            <button

                                data-delete="${esc(item.id)}">

                                ×

                            </button>

                        </div>

                    `).join("")}

                </div>

            `).join("")}

            <div class="planner-card">

                <h3>Eigenen Einkauf ergänzen</h3>

                <form id="shoppingAddForm">

                    <label>Produkt</label>

                    <input

                        id="shoppingName"

                        required

                        placeholder="z. B. Küchenrolle">

                    <div class="shopping-form-grid">

                        <div>

                            <label>Menge</label>

                            <input

                                type="number"

                                id="shoppingAmount"

                                min="0.1"

                                step="any"

                                value="1"

                                required>

                        </div>

                        <div>

                            <label>Einheit</label>

                            <select id="shoppingUnit">

                                <option>Stück</option>

                                <option>g</option>

                                <option>kg</option>

                                <option>ml</option>

                                <option>l</option>

                                <option>Packung</option>

                            </select>

                        </div>

                    </div>

                    <button class="primary" type="submit">

                        + Produkt hinzufügen

                    </button>

                </form>

            </div>

            <button class="primary secondary"

                onclick="GlowPlannerUI.refreshShopping()">

                ↻ Zutaten aus Wochenplan aktualisieren

            </button>

            <button class="planner-outline"

                onclick="GlowPlannerUI.shareShopping()">

                Einkaufsliste teilen

            </button>

            <button class="planner-outline"

                onclick="GlowPlannerUI.resetShopping()">

                Alle Häkchen zurücksetzen

            </button>

            <button class="planner-back"

                onclick="GlowPlannerUI.clearShopping()">

                Einkaufsliste leeren

            </button>

        `;

        shoppingRoot().querySelectorAll("[data-check]")

            .forEach(input => {

                input.onchange = async () => {

                    try {

                        await GlowShopping.toggleItem(

                            selectedDate,

                            input.dataset.check

                        );

                        await renderShopping();

                    } catch (e) {

                        error(e);

                    }

                };

            });

        shoppingRoot().querySelectorAll("[data-delete]")

            .forEach(button => {

                button.onclick = async () => {

                    try {

                        await GlowShopping.removeItem(

                            selectedDate,

                            button.dataset.delete

                        );

                        await renderShopping();

                    } catch (e) {

                        error(e);

                    }

                };

            });

        shoppingRoot().querySelectorAll("[data-edit]")

            .forEach(button => {

                button.onclick = async () => {

                    try {

                        const item = list.items.find(

                            item => item.id === button.dataset.edit

                        );

                        if (!item) return;

                        const amount = prompt(

                            "Neue Menge in " + item.unit,

                            item.amount

                        );

                        if (amount === null) return;

                        await GlowShopping.updateItem(

                            selectedDate,

                            item.id,

                            {

                                amount: Number(
                                    amount.replace(",", ".")
                                )

                            }

                        );

                        await renderShopping();

                    } catch (e) {

                        error(e);

                    }

                };

            });

        document.getElementById("shoppingAddForm")

            .onsubmit = async event => {

                event.preventDefault();

                try {

                    await GlowShopping.addItem(

                        selectedDate,

                        {

                            name: document.getElementById(
                                "shoppingName"
                            ).value,

                            amount: document.getElementById(
                                "shoppingAmount"
                            ).value,

                            unit: document.getElementById(
                                "shoppingUnit"
                            ).value

                        }

                    );

                    await renderShopping();

                } catch (e) {

                    error(e);

                }

            };

    }

    async function changeShoppingWeek(direction) {

        selectedDate = GlowWellness.addDays(

            selectedDate,

            direction * 7

        );

        await renderShopping();

    }

    async function refreshShopping() {

        try {

            await GlowShopping.generateFromWeek(
                selectedDate
            );

            await renderShopping();

        } catch (e) {

            error(e);

        }

    }

    async function shareShopping() {

        try {

            const text = await GlowShopping.getText(
                selectedDate
            );

            if (navigator.share) {

                await navigator.share({

                    title: "Meine Einkaufsliste",

                    text

                });

            } else if (navigator.clipboard) {

                await navigator.clipboard.writeText(text);

                alert("Einkaufsliste wurde kopiert.");

            } else {

                prompt("Einkaufsliste kopieren:", text);

            }

        } catch (e) {

            if (e.name !== "AbortError") {

                error(e);

            }

        }

    }

    async function resetShopping() {

        await GlowShopping.resetChecks(selectedDate);

        await renderShopping();

    }

    async function clearShopping() {

        if (!confirm("Einkaufsliste vollständig leeren?")) {
            return;
        }

        await GlowShopping.clearList(selectedDate);

        await renderShopping();

    }

    return {

        render,

        selectDate,

        changeWeek,

        generateWeek,

        openRecipePicker,

        filterRecipes,

        showRecommendations,

        clearWeek,

        createShoppingList,

        renderShopping,

        changeShoppingWeek,

        refreshShopping,

        shareShopping,

        resetShopping,

        clearShopping

    };

})();
