const GlowMealPlan = (() => {

    const STORAGE_KEY = "mealPlans";

    async function getPlans() {

        return await GlowDB.load(
            STORAGE_KEY,
            {}
        );

    }

    async function getPlan(date = GlowWellness.dateKey()) {

        const weekStart =
            GlowWellness.getWeekStart(date);

        const plans = await getPlans();

        const plan = plans[weekStart] || {

            weekStart,

            days: {},

            updatedAt: null};
        for (const [day, meals] of Object.entries(plan.days)) {
            const entries = await GlowNutrition.getEntries(day);
            for (const meal of meals) {
                const entry = entries.find(e=>e.planMealId===meal.id || (meal.diaryEntryId && e.id===meal.diaryEntryId));
                meal.tracked=Boolean(entry); meal.diaryEntryId=entry?.id || null;
            }
        }
        return plan;

    }

    async function savePlan(plan) {

        const plans = await getPlans();

        plan.updatedAt =
            new Date().toISOString();

        plans[plan.weekStart] = plan;

        await GlowDB.save(
            STORAGE_KEY,
            plans
        );

        return plan;

    }

    function getMealSlots(mealCount) {

        mealCount = Number(mealCount) || 3;

        if (mealCount === 2) {

            return [
                "Mittagessen",
                "Abendessen"
            ];

        }

        if (mealCount === 3) {

            return [
                "Frühstück",
                "Mittagessen",
                "Abendessen"
            ];

        }

        if (mealCount === 4) {

            return [
                "Frühstück",
                "Mittagessen",
                "Abendessen",
                "Snacks"
            ];

        }

        return [
            "Frühstück",
            "Mittagessen",
            "Snacks",
            "Abendessen",
            "Snacks"
        ];

    }

    function getMealWeights(slots) {

        const weights = {

            "Frühstück": 0.25,

            "Mittagessen": 0.35,

            "Abendessen": 0.35,

            "Snacks": 0.15

        };

        const total = slots.reduce(

            (sum, meal) =>
                sum + weights[meal],

            0

        );

        return slots.map(meal =>
            weights[meal] / total
        );

    }

    function createBudget(targets, factor) {

        const budget = {};

        for (
            const key of GlowWellness.nutrientKeys
        ) {

            budget[key] =
                targets[key] === null ||
                targets[key] === undefined
                    ? null
                    : GlowWellness.round(
                        Number(targets[key]) * factor,
                        2
                    );

        }

        return budget;

    }

    function createMeal(recipe, meal, portions) {

        return {

            id: GlowWellness.createId(),

            meal,

            recipeId: recipe.id,

            recipeName: recipe.name,

            recipeSnapshot: JSON.parse(
                JSON.stringify(recipe)
            ),

            portions: Number(portions),

            nutrition:
                GlowRecommendations.getNutrition(
                    recipe,
                    portions
                ),

            tracked: false,

            diaryEntryId: null

        };

    }

    async function generateWeek(
        date = GlowWellness.dateKey()
    ) {

        const existingPlan = await getPlan(date);
        if(Object.values(existingPlan.days).some(meals=>meals.some(meal=>meal.tracked))) throw new Error('Diese Woche enthält bereits erfasste Mahlzeiten. Bitte ändere die übrigen Mahlzeiten einzeln.');
        const profile =
            await GlowWellness.getProfile();

        if (!profile?.targets) {

            throw new Error(
                "Bitte hinterlege zuerst deine Ernährungsziele."
            );

        }

        const recipes =
            await GlowRecipes.getRecipes();

        if (recipes.length === 0) {

            throw new Error(
                "Lege zuerst Rezepte in deinem Kochbuch an."
            );

        }

        const weekStart =
            GlowWellness.getWeekStart(date);

        const dates =
            GlowWellness.getWeekDates(date);

        const slots =
            getMealSlots(profile.meals);

        const weights =
            getMealWeights(slots);

        const usage = {};

        const plan = {

            weekStart,

            days: {},

            generatedAt: new Date().toISOString()

        };

        for (const day of dates) {

            const meals = [];

            const usedToday = [];

            const remaining = {
                ...profile.targets
            };

            for (
                let index = 0;
                index < slots.length;
                index++
            ) {

                const meal = slots[index];

                const budget = createBudget(
                    profile.targets,
                    weights[index]
                );

                if (index === slots.length - 1) {

                    for (
                        const key of GlowWellness.nutrientKeys
                    ) {

                        budget[key] =
                            remaining[key] === null
                                ? null
                                : Math.max(
                                    0,
                                    remaining[key]
                                );

                    }

                }

                const candidates =
                    await GlowRecommendations.recommend({

                        profile,

                        recipes,

                        meal,

                        budget,

                        limit: recipes.length

                    });

                const ranked = candidates

                    .map(candidate => ({

                        ...candidate,

                        adjustedScore:

                            candidate.score -

                            (usage[candidate.recipe.id] || 0) * 7 -

                            (
                                usedToday.includes(
                                    candidate.recipe.id
                                )
                                    ? 25
                                    : 0
                            )

                    }))

                    .sort(
                        (a, b) =>
                            b.adjustedScore -
                            a.adjustedScore
                    );

                const best = ranked[0];

                if (!best) {

                    meals.push({

                        id: GlowWellness.createId(),

                        meal,

                        recipeId: null,

                        recipeName: "Noch nicht geplant",

                        portions: 1,

                        nutrition: null,

                        tracked: false

                    });

                    continue;

                }

                const plannedMeal = createMeal(

                    best.recipe,

                    meal,

                    best.portions

                );

                meals.push(plannedMeal);

                usedToday.push(best.recipe.id);

                usage[best.recipe.id] =
                    (usage[best.recipe.id] || 0) + 1;

                for (
                    const key of GlowWellness.nutrientKeys
                ) {

                    if (
                        remaining[key] === null ||
                        plannedMeal.nutrition[key] === null
                    ) {

                        remaining[key] = null;

                    } else {

                        remaining[key] -=
                            plannedMeal.nutrition[key];

                    }

                }

            }

            plan.days[day] = meals;

        }

        return await savePlan(plan);

    }

    async function addMeal(
        date,
        meal,
        recipeId,
        portions = 1
    ) {

        portions = Number(portions);

        if (
            !Number.isFinite(portions) ||
            portions <= 0
        ) {

            throw new Error(
                "Bitte gib eine gültige Portionsanzahl ein."
            );

        }

        const recipe =
            await GlowRecipes.getRecipe(recipeId);

        if (!recipe) {

            throw new Error(
                "Das Rezept wurde nicht gefunden."
            );

        }

        const plan = await getPlan(date);

        if (!plan.days[date]) {

            plan.days[date] = [];

        }

        plan.days[date].push(

            createMeal(
                recipe,
                meal,
                portions
            )

        );

        return await savePlan(plan);

    }

    async function replaceMeal(
        date,
        mealId,
        recipeId,
        portions = 1
    ) {

        portions = Number(portions);

        if (
            !Number.isFinite(portions) ||
            portions <= 0
        ) {

            throw new Error(
                "Ungültige Portionsanzahl."
            );

        }

        const plan = await getPlan(date);

        const meals = plan.days[date] || [];

        const index = meals.findIndex(
            item => item.id === mealId
        );

        if (index < 0) {

            throw new Error(
                "Mahlzeit nicht gefunden."
            );

        }

        if (meals[index].tracked) {

            throw new Error(
                "Diese Mahlzeit wurde bereits erfasst."
            );

        }

        const recipe =
            await GlowRecipes.getRecipe(recipeId);

        if (!recipe) {

            throw new Error(
                "Rezept nicht gefunden."
            );

        }

        meals[index] = createMeal(

            recipe,

            meals[index].meal,

            portions

        );

        return await savePlan(plan);

    }

    async function changePortions(
        date,
        mealId,
        portions
    ) {

        portions = Number(portions);

        if (
            !Number.isFinite(portions) ||
            portions <= 0
        ) {

            throw new Error(
                "Ungültige Portionsanzahl."
            );

        }

        const plan = await getPlan(date);

        const meal = (plan.days[date] || []).find(
            item => item.id === mealId
        );

        if (
            !meal ||
            !meal.recipeSnapshot ||
            meal.tracked
        ) {

            throw new Error(
                "Diese Mahlzeit kann nicht geändert werden."
            );

        }

        meal.portions = portions;

        meal.nutrition =
            GlowRecommendations.getNutrition(

                meal.recipeSnapshot,

                portions

            );

        return await savePlan(plan);

    }

    async function removeMeal(date, mealId) {

        const plan = await getPlan(date);

        plan.days[date] =

            (plan.days[date] || []).filter(

                meal => meal.id !== mealId

            );

        return await savePlan(plan);

    }

    async function getDayTotals(date) {

        const plan = await getPlan(date);

        const meals = plan.days[date] || [];

        const totals =
            GlowWellness.emptyNutrition();

        const incomplete = {};

        for (
            const key of GlowWellness.nutrientKeys
        ) {

            incomplete[key] = false;

        }

        for (const meal of meals) {

            if (!meal.nutrition) {
                continue;
            }

            for (
                const key of GlowWellness.nutrientKeys
            ) {

                const value = meal.nutrition[key];

                if (
                    value === null ||
                    value === undefined
                ) {

                    incomplete[key] = true;

                } else {

                    totals[key] += value;

                }

            }

        }

        for (
            const key of GlowWellness.nutrientKeys
        ) {

            totals[key] =
                GlowWellness.round(totals[key]);

        }

        return {

            totals,

            incomplete,

            meals

        };

    }

    async function clearWeek(date) {

        const plans = await getPlans();

        const weekStart =
            GlowWellness.getWeekStart(date);

        delete plans[weekStart];

        await GlowDB.save(
            STORAGE_KEY,
            plans
        );

    }

    return {

        getPlans,

        getPlan,

        savePlan,

        generateWeek,

        getMealSlots,

        addMeal,

        replaceMeal,

        changePortions,

        removeMeal,

        getDayTotals,

        clearWeek

    };

})();
