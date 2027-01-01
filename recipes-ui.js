const GlowRecipesUI = (() => {

    let draft = null;
    let activeRecipe = null;
    let displayedServings = 1;

    let filters = {
        query: "",
        category: "",
        tag: "",
        favoritesOnly: false
    };

    let ingredientResults = [];

    function root() {

        return document.getElementById("recipesPage");

    }

    function escape(value) {

        return String(value ?? "")

            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");

    }

    function format(value) {

        return Number(value || 0).toLocaleString(
            "de-DE",
            { maximumFractionDigits: 1 }
        );

    }

    function nutritionHTML(nutrition, incomplete = []) {

        const value = key =>
            incomplete.includes(key) ? "–*" : format(nutrition[key]);

        return `

            <div class="recipe-nutrition">

                <div>
                    <strong>${value("calories")}</strong>
                    <small>kcal</small>
                </div>

                <div>
                    <strong>${value("protein")} g</strong>
                    <small>Eiweiß</small>
                </div>

                <div>
                    <strong>${value("carbs")} g</strong>
                    <small>Kohlenh.</small>
                </div>

                <div>
                    <strong>${value("fat")} g</strong>
                    <small>Fett</small>
                </div>

                <div>
                    <strong>${value("fiber")} g</strong>
                    <small>Ballastst.</small>
                </div>

            </div>

            ${incomplete.length ? `
                <p class="recipe-note">
                    * Für diese Nährwerte fehlen Zutatenangaben.
                </p>
            ` : ""}

        `;

    }

    async function render(resetFilters = false) {
        if (resetFilters) filters = {query:"",category:"",tag:"",favoritesOnly:false};

        root().innerHTML = `

            <div class="recipe-header">

                <div>
                    <h2>Mein Kochbuch</h2>
                    <p>Deine Lieblingsrezepte an einem Ort.</p>
                </div>

                <button
                    class="recipe-add-button"
                    onclick="GlowRecipesUI.openEditor()">
                    +
                </button>

            </div>

            <button class="recipe-primary recipe-import-button" onclick="GlowRecipeImportUI.render()">✧ Rezepte mit KI erstellen &amp; importieren</button>

            <div class="recipe-filter-card">

                <input
                    id="recipeSearch"
                    type="search"
                    placeholder="Rezepte suchen …"
                    value="${escape(filters.query)}"
                    oninput="GlowRecipesUI.applyFilters()">

                <div class="recipe-filter-row">

                    <select
                        id="recipeCategoryFilter"
                        onchange="GlowRecipesUI.applyFilters()">

                        <option value="">
                            Alle Kategorien
                        </option>

                        ${GlowRecipes.categories.map(category => `

                            <option
                                value="${escape(category)}"
                                ${filters.category === category
                                    ? "selected" : ""}>

                                ${escape(category)}

                            </option>

                        `).join("")}

                    </select>

                    <select
                        id="recipeTagFilter"
                        onchange="GlowRecipesUI.applyFilters()">

                        <option value="">Alle Ernährungsstile</option>

                        ${GlowRecipes.tags.map(tag => `

                            <option
                                value="${escape(tag)}"
                                ${filters.tag === tag
                                    ? "selected" : ""}>

                                ${escape(tag)}

                            </option>

                        `).join("")}

                    </select>

                </div>

                <button
                    id="recipeFavoriteFilter"
                    class="recipe-chip ${filters.favoritesOnly
                        ? "active" : ""}"
                    onclick="GlowRecipesUI.toggleFavoriteFilter()">

                    ♡ Nur Favoriten

                </button>

            </div>

            <div id="recipeList"></div>

        `;

        await renderList();

    }

    async function applyFilters() {

        filters.query =
            document.getElementById("recipeSearch").value;

        filters.category =
            document.getElementById("recipeCategoryFilter").value;

        filters.tag =
            document.getElementById("recipeTagFilter").value;

        await renderList();

    }

    async function toggleFavoriteFilter() {

        filters.favoritesOnly = !filters.favoritesOnly;

        document.getElementById("recipeFavoriteFilter")
            .classList.toggle(
                "active",
                filters.favoritesOnly
            );

        await renderList();

    }

    async function renderList() {

        const recipes = await GlowRecipes.searchRecipes(filters);

        const list = document.getElementById("recipeList");

        if (!list) return;

        if (!recipes.length) {

            list.innerHTML = `

                <div class="recipe-empty">

                    <div class="recipe-empty-icon">♡</div>

                    <h3>Keine Rezepte gefunden</h3>

                    <p>
                        Sammle hier deine Lieblingsgerichte
                        und entdecke neue Ideen.
                    </p>

                    <button
                        class="recipe-primary"
                        onclick="GlowRecipesUI.openEditor()">

                        Rezept hinzufügen

                    </button>

                </div>

            `;

            return;

        }

        list.innerHTML = recipes.map(recipe => `

            <div class="recipe-card">

                <div class="recipe-card-top">

                    <span class="recipe-category">
                        ${escape(recipe.category)}
                    </span>

                    <button
                        class="recipe-heart"
                        data-id="${escape(recipe.id)}"
                        onclick="GlowRecipesUI.favorite(
                            this.dataset.id
                        )">

                        ${recipe.favorite ? "♥" : "♡"}

                    </button>

                </div>

                <div
                    class="recipe-card-content"
                    data-id="${escape(recipe.id)}"
                    onclick="GlowRecipesUI.openDetails(
                        this.dataset.id
                    )">

                    <h3>${escape(recipe.name)}</h3>

                    <p class="recipe-note">

                        ${recipe.cookingTime
                            ? format(recipe.cookingTime) + " Min. · "
                            : ""}

                        ${recipe.servings} Portionen

                    </p>

                    <p>${escape(recipe.description)}</p>

                    ${nutritionHTML(
                        recipe.nutrition.perServing,
                        recipe.nutrition.incomplete
                    )}

                    <div class="recipe-tags">

                        ${recipe.tags.map(tag => `

                            <span class="recipe-tag">
                                ${escape(tag)}
                            </span>

                        `).join("")}

                    </div>

                </div>

            </div>

        `).join("");

    }

    async function favorite(id) {

        await GlowRecipes.toggleFavorite(id);

        await renderList();

    }

    async function openEditor(id = null) {

        const existing = id
            ? await GlowRecipes.getRecipe(id)
            : null;

        draft = existing
            ? JSON.parse(JSON.stringify(existing))
            : {

                id: null,

                name: "",

                category: "Mittagessen",

                description: "",

                instructions: "",

                source: "",

                sourceText: "",

                cookingTime: "",

                servings: 2,

                ingredients: [],

                tags: []

            };

        renderEditor();

    }

    function renderEditor() {

        root().innerHTML = `

            <button
                class="recipe-back"
                onclick="GlowRecipesUI.cancelEditor()">

                ‹ Zurück zum Kochbuch

            </button>

            <h2>
                ${draft.id ? "Rezept bearbeiten" : "Neues Rezept"}
            </h2>

            <div class="recipe-card">

                <label>Rezeptname</label>

                <input
                    id="recipeName"
                    value="${escape(draft.name)}"
                    placeholder="z. B. Cremige Protein-Pasta">

                <label>Kategorie</label>

                <select id="recipeCategory">

                    ${GlowRecipes.categories.map(category => `

                        <option
                            value="${escape(category)}"
                            ${draft.category === category
                                ? "selected" : ""}>

                            ${escape(category)}

                        </option>

                    `).join("")}

                </select>

                <label>Kurze Beschreibung</label>

                <textarea
                    id="recipeDescription"
                    placeholder="Was macht dieses Rezept besonders?"
                >${escape(draft.description)}</textarea>

                <div class="recipe-filter-row">

                    <div>

                        <label>Portionen</label>

                        <input
                            id="recipeServings"
                            type="number"
                            min="1"
                            step="1"
                            value="${escape(draft.servings)}"
                            oninput="GlowRecipesUI.refreshNutrition()">

                    </div>

                    <div>

                        <label>Zeit in Minuten</label>

                        <input
                            id="recipeCookingTime"
                            type="number"
                            min="0"
                            value="${escape(draft.cookingTime)}">

                    </div>

                </div>

                <label>Eigenschaften</label>

                <div class="recipe-tags">

                    ${GlowRecipes.tags.map(tag => `

                        <button
                            class="recipe-chip ${draft.tags.includes(tag)
                                ? "active" : ""}"
                            data-tag="${escape(tag)}"
                            onclick="GlowRecipesUI.toggleTag(this)">

                            ${escape(tag)}

                        </button>

                    `).join("")}

                </div>

            </div>

            <div class="recipe-card">

                <h3>Zutaten</h3>

                <div id="recipeIngredients"></div>

                <button
                    class="recipe-secondary"
                    onclick="GlowRecipesUI.openIngredientSearch()">

                    + Zutat hinzufügen

                </button>

                <div id="recipeIngredientSearch"></div>

            </div>

            <div class="recipe-card">

                <h3>Nährwerte pro Portion</h3>

                <div id="recipeNutritionPreview"></div>

            </div>

            <div class="recipe-card">

                <h3>Zubereitung</h3>

                <textarea
                    id="recipeInstructions"
                    rows="7"
                    placeholder="Beschreibe die einzelnen Schritte …"
                >${escape(draft.instructions)}</textarea>

            </div>

            <div class="recipe-card">

                <h3>Rezeptquelle</h3>

                <label>Link zum Originalrezept</label>

                <input
                    id="recipeSource"
                    type="url"
                    placeholder="Instagram, TikTok oder Webseite"
                    value="${escape(draft.source)}">

                <label>Originaltext oder Notizen</label>

                <textarea
                    id="recipeSourceText"
                    rows="5"
                    placeholder="Hier kannst du einen Rezepttext einfügen …"
                >${escape(draft.sourceText)}</textarea>

            </div>

            <button
                class="recipe-primary"
                onclick="GlowRecipesUI.save()">

                Rezept speichern ♡

            </button>

        `;

        renderIngredients();

        refreshNutrition();

    }

    function readDraft() {

        draft.name =
            document.getElementById("recipeName").value;

        draft.category =
            document.getElementById("recipeCategory").value;

        draft.description =
            document.getElementById("recipeDescription").value;

        draft.servings =
            Number(document.getElementById("recipeServings").value);

        draft.cookingTime =
            Number(document.getElementById("recipeCookingTime").value);

        draft.instructions =
            document.getElementById("recipeInstructions").value;

        draft.source =
            document.getElementById("recipeSource").value;

        draft.sourceText =
            document.getElementById("recipeSourceText").value;

    }

    function toggleTag(button) {

        const tag = button.dataset.tag;

        if (draft.tags.includes(tag)) {

            draft.tags = draft.tags.filter(
                item => item !== tag
            );

        } else {

            draft.tags.push(tag);

        }

        button.classList.toggle(
            "active",
            draft.tags.includes(tag)
        );

    }

    function renderIngredients() {

        const element =
            document.getElementById("recipeIngredients");

        if (!element) return;

        element.innerHTML = draft.ingredients.map(
            (ingredient, index) => `

                <div class="recipe-ingredient-row">

                    <div class="recipe-ingredient-name">

                        <strong>
                            ${escape(ingredient.food.name)}
                        </strong>

                        <small>
                            ${escape(ingredient.food.brand || "")}
                        </small>

                    </div>

                    <input
                        type="number"
                        min="0.1"
                        step="any"
                        value="${ingredient.amount}"
                        onchange="GlowRecipesUI.changeAmount(
                            ${index}, this.value
                        )">

                    <span>
                        ${escape(ingredient.food.unit || "g")}
                    </span>

                    <button
                        class="recipe-delete-small"
                        onclick="GlowRecipesUI.removeIngredient(
                            ${index}
                        )">

                        ×

                    </button>

                </div>

            `
        ).join("");

        if (!draft.ingredients.length) {

            element.innerHTML = `

                <p class="recipe-note">
                    Noch keine Zutaten hinzugefügt.
                </p>

            `;

        }

    }

    function changeAmount(index, value) {

        draft.ingredients[index].amount = Number(value);

        refreshNutrition();

    }

    function removeIngredient(index) {

        draft.ingredients.splice(index, 1);

        renderIngredients();

        refreshNutrition();

    }

    function refreshNutrition() {

        const element =
            document.getElementById("recipeNutritionPreview");

        if (!element) return;

        const servings = Number(
            document.getElementById("recipeServings").value
        ) || 1;

        const nutrition = GlowRecipes.calculateNutrition(

            draft.ingredients,

            servings

        );

        element.innerHTML = nutritionHTML(

            nutrition.perServing,

            nutrition.incomplete

        );

    }

    function openIngredientSearch() {

        document.getElementById(
            "recipeIngredientSearch"
        ).innerHTML = `

            <div class="recipe-search-box">

                <input
                    id="recipeFoodSearch"
                    placeholder="Lebensmittel suchen …">

                <input
                    id="recipeFoodBrand"
                    placeholder="Marke (optional)">

                <button
                    class="recipe-primary"
                    onclick="GlowRecipesUI.searchIngredients()">

                    Suchen

                </button>

                <button
                    class="recipe-secondary"
                    onclick="GlowRecipesUI.loadSavedIngredients()">

                    Gespeicherte Lebensmittel

                </button>

                <div id="recipeFoodResults"></div>

            </div>

        `;

    }

    async function searchIngredients() {

        const query =
            document.getElementById("recipeFoodSearch").value.trim();

        const brand =
            document.getElementById("recipeFoodBrand").value.trim();

        const results =
            document.getElementById("recipeFoodResults");

        if (!query && !brand) return;

        results.textContent = "Lebensmittel werden gesucht …";

        try {

            const response = await GlowNutrition.searchFoods(
                query,
                brand,
                1
            );

            ingredientResults = Array.isArray(response)
                ? response
                : response.foods ||
                  response.results ||
                  response.products ||
                  [];

            ingredientResults = ingredientResults.filter(food => food.nutritionBasis !== 1);
            renderFoodResults();

        } catch (error) {

            results.textContent =
                "Die Suche ist momentan nicht verfügbar.";

        }

    }

    async function loadSavedIngredients() {

        const favorites =
            await GlowNutrition.getFavorites();

        const custom =
            await GlowNutrition.getCustomFoods();

        const recent =
            await GlowNutrition.getRecentFoods();

        const unique = new Map();

        [...favorites, ...custom, ...recent].forEach(food => {

            if(food.nutritionBasis !== 1) unique.set(food.id, food);

        });

        ingredientResults = [...unique.values()];

        renderFoodResults();

    }

    function renderFoodResults() {

        const results =
            document.getElementById("recipeFoodResults");

        results.innerHTML = ingredientResults.map(
            (food, index) => `

                <button
                    class="recipe-food-result"
                    onclick="GlowRecipesUI.selectIngredient(
                        ${index}
                    )">

                    ${food.image ? `

                        <img
                            src="${escape(food.image)}"
                            alt=""
                            loading="lazy">

                    ` : ""}

                    <div>

                        <strong>
                            ${escape(food.name)}
                        </strong>

                        <small>
                            ${escape(food.brand || "")}
                        </small>

                        <small>
                            ${food.nutrients?.calories == null
                                ? "Keine Kalorienangabe"
                                : format(food.nutrients.calories) +
                                  " kcal / 100 " +
                                  escape(food.unit || "g")}
                        </small>

                    </div>

                    <span>+</span>

                </button>

            `
        ).join("");

        if (!ingredientResults.length) {

            results.textContent =
                "Keine Lebensmittel gefunden.";

        }

    }

    async function selectIngredient(index) {

        let food = ingredientResults[index];

        if (!food || food.nutritionBasis === 1) return;

        try {

            food = await GlowNutrition.getFoodDetails(food) || food;

        } catch (error) {

            console.error(error);

        }

        draft.ingredients.push({

            food,

            amount: 100

        });

        document.getElementById(
            "recipeIngredientSearch"
        ).innerHTML = "";

        renderIngredients();

        refreshNutrition();

    }

    async function save() {

        try {

            readDraft();

            if (draft.source) {

                const url = new URL(draft.source);

                if (!["http:", "https:"].includes(url.protocol)) {

                    throw new Error(
                        "Bitte gib einen gültigen Rezeptlink ein."
                    );

                }

            }

            const recipe =
                await GlowRecipes.saveRecipe(draft);

            draft = null;

            await openDetails(recipe.id);

        } catch (error) {

            alert(error.message);

        }

    }

    function cancelEditor() {

        if (!confirm(
            "Möchtest du die Bearbeitung ohne Speichern verlassen?"
        )) return;

        draft = null;

        render();

    }

    async function openDetails(id) {

        activeRecipe = await GlowRecipes.getRecipe(id);

        if (!activeRecipe) return;

        displayedServings = 2;

        renderDetails();

    }

    function renderDetails() {

        const recipe = GlowRecipes.scaleRecipe(
            activeRecipe,
            displayedServings
        );

        let sourceLink = "";

        try {

            const url = new URL(recipe.source);

            if (["http:", "https:"].includes(url.protocol)) {

                sourceLink = `

                    <a
                        class="recipe-source-link"
                        href="${escape(url.href)}"
                        target="_blank"
                        rel="noopener noreferrer">

                        Originalrezept öffnen ↗

                    </a>

                `;

            }

        } catch (error) {}

        root().innerHTML = `

            <button
                class="recipe-back"
                onclick="GlowRecipesUI.render()">

                ‹ Zurück zum Kochbuch

            </button>

            <div class="recipe-card recipe-detail-header">

                <span class="recipe-category">
                    ${escape(recipe.category)}
                </span>

                <h2>${escape(recipe.name)}</h2>

                <p>${escape(recipe.description)}</p>

                <p class="recipe-note">

                    ${recipe.cookingTime
                        ? format(recipe.cookingTime) + " Minuten"
                        : ""}

                </p>

                <div class="recipe-tags">

                    ${recipe.tags.map(tag => `

                        <span class="recipe-tag">
                            ${escape(tag)}
                        </span>

                    `).join("")}

                </div>

                <div class="recipe-filter-row">

                    <button
                        class="recipe-secondary"
                        onclick="GlowRecipesUI.editActive()">

                        Bearbeiten

                    </button>

                    <button
                        class="recipe-secondary"
                        onclick="GlowRecipesUI.favoriteActive()">

                        ${recipe.favorite ? "♥ Favorit" : "♡ Favorit"}

                    </button>

                </div>

            </div>

            <div class="recipe-card">

                <h3>Für wie viele Personen kochst du?</h3>
                <p class="recipe-note">Die Zutatenmengen werden angepasst. Die eigene gegessene Portion trägst du separat ein.</p>

                <div class="recipe-portion-control">

                    <button
                        onclick="GlowRecipesUI.changeServings(-1)">
                        −
                    </button>

                    <strong>
                        ${displayedServings}
                    </strong>

                    <button
                        onclick="GlowRecipesUI.changeServings(1)">
                        +
                    </button>

                </div>

                <h3>Nährwerte pro Portion</h3>
                ${recipe.nutritionEstimated ? '<p class="recipe-note">Geschätzte Nährwerte aus dem Rezeptimport.</p>' : ""}

                ${nutritionHTML(
                    recipe.nutrition.perServing,
                    recipe.nutrition.incomplete
                )}

            </div>

            <div class="recipe-card">

                <h3>Zutaten</h3>

                ${recipe.ingredients.map(ingredient => `

                    <div class="recipe-detail-ingredient">

                        <span>
                            ${escape(ingredient.food.name)}
                        </span>

                        <strong>

                            ${format(ingredient.amount)}

                            ${escape(ingredient.food.unit || "g")}

                        </strong>

                    </div>

                `).join("")}

            </div>

            <div class="recipe-card">

                <h3>Zubereitung</h3>

                <p class="recipe-instructions">

                    ${escape(
                        recipe.instructions ||
                        "Noch keine Zubereitung hinterlegt."
                    )}

                </p>

            </div>

            ${sourceLink || recipe.sourceText ? `

                <div class="recipe-card">

                    <h3>Rezeptquelle</h3>

                    ${sourceLink}

                    <p class="recipe-instructions">
                        ${escape(recipe.sourceText)}
                    </p>

                </div>

            ` : ""}

            <button
                class="recipe-primary"
                onclick="GlowRecipesUI.openDiary()">

                + Im Ernährungstagebuch eintragen

            </button>

            <div id="recipeDiaryForm"></div>

            <div class="recipe-filter-row">

                <button
                    class="recipe-secondary"
                    onclick="GlowRecipesUI.duplicateActive()">

                    Rezept kopieren

                </button>

                <button
                    class="recipe-danger"
                    onclick="GlowRecipesUI.deleteActive()">

                    Rezept löschen

                </button>

            </div>

        `;

    }

    function changeServings(amount) {

        displayedServings = Math.max(
            1,
            displayedServings + amount
        );

        renderDetails();

    }

    function editActive() {

        openEditor(activeRecipe.id);

    }

    async function favoriteActive() {

        await GlowRecipes.toggleFavorite(activeRecipe.id);

        activeRecipe = await GlowRecipes.getRecipe(
            activeRecipe.id
        );

        renderDetails();

    }

    async function duplicateActive() {

        const copy = await GlowRecipes.duplicateRecipe(
            activeRecipe.id
        );

        await openDetails(copy.id);

    }

    async function deleteActive() {

        if (!confirm(
            "Möchtest du dieses Rezept wirklich löschen?"
        )) return;

        await GlowRecipes.deleteRecipe(activeRecipe.id);

        activeRecipe = null;

        await render();

    }

    function openDiary() {

        document.getElementById("recipeDiaryForm").innerHTML = `

            <div class="recipe-card">

                <h3>Mahlzeit eintragen</h3>

                <label>Datum</label>

                <input
                    id="recipeDiaryDate"
                    type="date"
                    value="${GlowNutrition.today()}">

                <label>Mahlzeit</label>

                <select id="recipeDiaryMeal">

                    <option>Frühstück</option>

                    <option>Mittagessen</option>

                    <option>Abendessen</option>

                    <option>Snacks</option>

                </select>

                <label>Deine gegessenen Portionen</label>
                <p class="recipe-note">Wenn ihr zu zweit esst und du die Hälfte gegessen hast, trage 1 Portion ein.</p>

                <input
                    id="recipeDiaryServings"
                    type="number"
                    min="0.1"
                    step="0.1"
                    value="1">

                <button
                    class="recipe-primary"
                    id="recipeTrackButton"
                    onclick="GlowRecipesUI.addToDiary()">

                    Mahlzeit speichern

                </button>

            </div>

        `;

    }

    async function addToDiary() {
        const button=document.getElementById("recipeTrackButton");
        if (!button || button.disabled) return;
        button.disabled=true;
        try {

            const date =
                document.getElementById("recipeDiaryDate").value;

            const meal =
                document.getElementById("recipeDiaryMeal").value;

            const servings = Number(
                document.getElementById("recipeDiaryServings").value
            );

            if (!date || !Number.isFinite(servings) || servings <= 0) {

                throw new Error(
                    "Bitte prüfe Datum und Portionsanzahl."
                );

            }

            await GlowRecipeTracking.addRecipe({date, meal, recipe: activeRecipe, portions: servings});

            if (
                typeof refreshNutritionDashboard === "function"
            ) {

                await refreshNutritionDashboard();

            }

            document.getElementById(
                "recipeDiaryForm"
            ).innerHTML = "";

            alert("Deine Mahlzeit wurde gespeichert. ♡");

        } catch (error) {

            alert(error.message);

        } finally { button.disabled=false; }

    }

    return {

        render,

        applyFilters,

        toggleFavoriteFilter,

        favorite,

        openEditor,

        cancelEditor,

        toggleTag,

        changeAmount,

        removeIngredient,

        refreshNutrition,

        openIngredientSearch,

        searchIngredients,

        loadSavedIngredients,

        selectIngredient,

        save,

        openDetails,

        changeServings,

        editActive,

        favoriteActive,

        duplicateActive,

        deleteActive,

        openDiary,

        addToDiary

    };

})();
