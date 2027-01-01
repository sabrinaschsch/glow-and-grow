const GlowDashboardUI = (() => {

    let currentData = null;
    let recommendations = [];

    function esc(value) {

        return String(value ?? "")

            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");

    }

    function format(value) {

        if (value === null || value === undefined) {
            return "–";
        }

        return Number(value).toLocaleString("de-DE", {

            maximumFractionDigits: 1

        });

    }

    function relativeDate(date) {

        const today = GlowWellness.dateKey();

        if (date === today) return "Heute";

        if (
            date === GlowWellness.addDays(today, -1)
        ) return "Gestern";

        return new Date(
            date + "T12:00:00"
        ).toLocaleDateString("de-DE");

    }

    function root() {

        return document.getElementById(
            "dashboardExtras"
        );

    }

    async function render() {

        const target = root();

        if (!target) return;

        currentData = await GlowDashboard.getData();

        const data = currentData;

        const last = data.lastTraining;

        const weight = data.weight;

        const routines = data.routines;

        target.innerHTML = `

            <div class="dashboard-card dashboard-sage">

                <h3>✧ Dein Ernährungstipp</h3>

                ${data.insights.map(insight => `

                    <div class="dashboard-insight">

                        <strong>${esc(insight.title)}</strong>

                        <p>${esc(insight.text)}</p>

                    </div>

                `).join("")}

                <button

                    class="dashboard-link"

                    onclick="GlowDashboardUI.showRecommendations().catch(alert)">

                    Passende Rezepte entdecken ›

                </button>

                <div id="dashboardRecommendations"></div>

            </div>

            <div class="dashboard-section-heading">

                <h3>Heute auf deinem Speiseplan</h3>

                <button

                    onclick="showPage('mealPlanPage')">

                    Wochenplan ›

                </button>

            </div>

            ${data.plannedMeals.length

                ? data.plannedMeals.map(meal => `

                    <div class="dashboard-card">

                        <small class="dashboard-meal-label">

                            ${esc(meal.meal)}

                        </small>

                        <h3>${esc(meal.recipeName)}</h3>

                        ${meal.recipeId ? `

                            <p class="muted">

                                ${format(meal.portions)} Portion(en)

                                ·

                                ${format(meal.nutrition?.calories)} kcal

                            </p>

                        ` : ""}

                        ${meal.tracked

                            ? `<span class="dashboard-done">

                                ✓ Bereits erfasst

                               </span>`

                            : `<button

                                class="dashboard-link"

                                data-plan-meal="${esc(meal.id)}">

                                ${meal.recipeId

                                    ? "+ Tracken"

                                    : "Rezept auswählen ›"}

                               </button>`

                        }

                    </div>

                `).join("")

                : `<div class="dashboard-card">

                    <p class="muted">

                        Für heute sind noch keine Mahlzeiten geplant.

                    </p>

                    <button

                        class="dashboard-link"

                        onclick="showPage('mealPlanPage')">

                        Mahlzeiten planen ›

                    </button>

                   </div>`

            }

            <div class="dashboard-grid">

                <button

                    class="dashboard-card dashboard-summary"

                    onclick="showPage('training')">

                    <span class="dashboard-symbol">♡</span>

                    <small>Letztes Training</small>

                    <strong>

                        ${last
                            ? esc(last.type)
                            : "Noch offen"}

                    </strong>

                    <small>

                        ${last

                            ? relativeDate(last.date) +

                                (last.duration
                                    ? " · " +
                                      format(last.duration) +
                                      " min"
                                    : "")

                            : "Training erfassen"}

                    </small>

                    <span class="dashboard-done">

                        ${data.trainingWeek.count}

                        Einheiten diese Woche

                    </span>

                </button>

                <button

                    class="dashboard-card dashboard-summary"

                    onclick="showPage('progress')">

                    <span class="dashboard-symbol">↗</span>

                    <small>Mein Fortschritt</small>

                    <strong class="dashboard-weight">

                        ${weight

                            ? format(weight.latest.value) + " kg"

                            : "Noch offen"}

                    </strong>

                    <small>

                        ${weight

                            ? relativeDate(weight.latest.date)

                            : "Messwerte erfassen"}

                    </small>

                    <span class="dashboard-done">

                        ${weight

                            ? (weight.difference > 0 ? "+" : "") +

                              format(weight.difference) +

                              " kg seit Beginn"

                            : ""}

                    </span>

                </button>

            </div>

            <div class="dashboard-card">

                <div class="dashboard-section-heading">

                    <h3>Meine täglichen Routinen</h3>

                    <small>

                        ${routines.done} / ${routines.total}

                    </small>

                </div>

                <div class="dashboard-progress">

                    <span

                        style="width:${routines.percentage}%">

                    </span>

                </div>

                ${[

                    ...routines.supplements,

                    ...routines.habits

                ].map(item => `

                    <label class="dashboard-routine

                        ${item.completed ? "completed" : ""}">

                        <input

                            type="checkbox"

                            data-dashboard-routine="${esc(item.id)}"

                            ${item.completed ? "checked" : ""}>

                        <div>

                            <strong>${esc(item.name)}</strong>

                            <small>

                                ${item.dosage

                                    ? esc(item.dosage) + " · "

                                    : ""}

                                ${esc(item.time)}

                            </small>

                        </div>

                    </label>

                `).join("")}

                ${routines.total === 0

                    ? `<p class="muted">

                        Du hast noch keine Routinen angelegt.

                       </p>`

                    : ""}

                <button

                    class="dashboard-link"

                    onclick="showPage('routinesPage')">

                    Meine Routinen verwalten ›

                </button>

            </div>

        `;

        target.querySelectorAll(
            "[data-dashboard-routine]"
        ).forEach(input => {

            input.onchange = async () => {

                input.disabled = true;

                try {

                    await GlowRoutines.toggleCompleted(

                        data.today,

                        input.dataset.dashboardRoutine

                    );

                    await render();

                } catch (error) {

                    input.checked = !input.checked;

                    alert(error.message);

                } finally {

                    input.disabled = false;

                }

            };

        });

        target.querySelectorAll(
            "[data-plan-meal]"
        ).forEach(button => {

            button.onclick = async () => {

                button.disabled = true;

                try {

                    await trackPlannedMeal(
                        button.dataset.planMeal
                    );

                } catch (error) {

                    alert(error.message);

                } finally {

                    button.disabled = false;

                }

            };

        });

    }

    async function showRecommendations() {

        const target = document.getElementById(
            "dashboardRecommendations"
        );

        if (!target) return;

        target.textContent =
            "Passende Rezepte werden gesucht …";

        recommendations =
            await GlowDashboard.getRecommendations();

        if (!recommendations.length) {

            target.innerHTML = `

                <p class="muted">

                    Aktuell wurden keine passenden Rezepte

                    in deinem Kochbuch gefunden.

                </p>

                <button

                    class="dashboard-link"

                    onclick="showPage('recipesPage')">

                    Mein Kochbuch öffnen ›

                </button>

            `;

            return;

        }

        target.innerHTML = recommendations
            .slice(0, 5)
            .map((item, index) => `

                <div class="dashboard-recipe">

                    <strong>

                        ${esc(item.recipe.name)}

                    </strong>

                    <p class="muted">

                        ${format(item.portions)} Portion(en)

                        ·

                        ${format(item.nutrition.calories)} kcal

                        ·

                        ${format(item.nutrition.protein)} g Eiweiß

                    </p>

                    ${item.reasons.map(reason => `

                        <small class="dashboard-tag">

                            ${esc(reason)}

                        </small>

                    `).join("")}

                    <button

                        class="dashboard-link"

                        data-recommendation="${index}">

                        Rezept ansehen ›

                    </button>

                </div>

            `).join("");

        target.querySelectorAll(
            "[data-recommendation]"
        ).forEach(button => {

            button.onclick = async () => {

                const item = recommendations[
                    Number(button.dataset.recommendation)
                ];

                if (!item) return;

                await showPage("recipesPage");

                await GlowRecipesUI.openDetails(
                    item.recipe.id
                );

            };

        });

    }

    async function trackPlannedMeal(id) {

        const date = GlowWellness.dateKey();

        const plan = await GlowMealPlan.getPlan(date);

        const meal = (plan.days[date] || [])
            .find(item => item.id === id);

        if (!meal || meal.tracked) return;

        if (!meal.recipeSnapshot) {

            showPage("mealPlanPage");

            return;

        }

        if (
            typeof GlowRecipeTracking === "undefined"
        ) {

            alert(
                "Die Tagebuchverknüpfung wird bei der finalen Integration aktiviert."
            );

            return;

        }

        if (!confirm(

            meal.recipeName +

            " mit " +

            meal.portions +

            " Portion(en) erfassen?"

        )) return;

        const entry =
            await GlowRecipeTracking.addRecipe({

                date,

                meal: meal.meal,

                recipe: meal.recipeSnapshot,

                portions: meal.portions,

                planMealId: meal.id

            });

        meal.tracked = true;

        meal.diaryEntryId = entry.id;

        await GlowMealPlan.savePlan(plan);

        if (
            typeof refreshNutritionDashboard === "function"
        ) {

            await refreshNutritionDashboard();

        }

        await render();

    }

    return {

        render,

        showRecommendations

    };

})();
