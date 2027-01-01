const GlowRecommendations = (() => {

    const keys = GlowWellness.nutrientKeys;

    const dietTags = {
        vegetarian: ["Vegetarisch", "Vegan"],
        vegan: ["Vegan"]
    };

    function matchesDiet(recipe, profile) {

        const required = dietTags[profile?.diet];

        if (!required) {
            return true;
        }

        return required.some(
            tag => (recipe.tags || []).includes(tag)
        );

    }

    function matchesMeal(recipe, meal) {

        const categories = {
            "Frühstück": ["Frühstück"],
            "Mittagessen": ["Mittagessen", "Abendessen"],
            "Abendessen": ["Abendessen", "Mittagessen"],
            "Snacks": ["Snack", "Dessert", "Getränke"]
        };

        return !meal ||
            (categories[meal] || []).includes(recipe.category);

    }

    function getNutrition(recipe, portions = 1) {

        const values = recipe.nutrition?.perServing || {};
        const incomplete = recipe.nutrition?.incomplete || [];

        const result = {};

        for (const key of keys) {

            const value = values[key];

            result[key] =
                value === null ||
                value === undefined ||
                incomplete.includes(key)
                    ? null
                    : GlowWellness.round(
                        Number(value) * portions,
                        2
                    );

        }

        return result;

    }

    function calculateScore(recipe, portions, budget, profile) {

        const nutrition = getNutrition(recipe, portions);

        const preferences =
            GlowWellness.checkRecipePreferences(
                recipe,
                profile
            );

        if (!preferences.suitable) {
            return null;
        }

        if (!matchesDiet(recipe, profile)) {
            return null;
        }

        if (
            nutrition.calories === null ||
            nutrition.calories <= 0
        ) {
            return null;
        }

        let score = 0;

        const reasons = [];

        const weights = {
            calories: 40,
            protein: 25,
            carbs: 10,
            fat: 10,
            fiber: 15
        };

        if (profile?.diet === "highprotein") {

            weights.protein = 40;

        }

        if (profile?.diet === "lowcarb") {

            weights.carbs = 25;

        }

        if (profile?.diet === "bloodsugar") {

            weights.fiber = 25;
            weights.protein = 30;

        }

        for (const key of keys) {

            const target = Number(budget?.[key]);

            const actual = nutrition[key];

            if (
                !Number.isFinite(target) ||
                target < 0 ||
                budget?.[key] === null
            ) {
                continue;
            }

            if (actual === null) {

                score -= weights[key] * 0.5;

                continue;

            }

            if (target === 0) {

                score -= actual > 0
                    ? weights[key]
                    : 0;

                continue;

            }

            const deviation =
                Math.abs(actual - target) / target;

            score += weights[key] *
                Math.max(-1, 1 - deviation);

        }

        if (recipe.favorite) {

            score += 5;

            reasons.push("Dein Lieblingsrezept");

        }

        if (preferences.favoriteMatches.length > 0) {

            score += Math.min(
                preferences.favoriteMatches.length * 3,
                12
            );

            reasons.push(
                "Enthält Lebensmittel, die du gerne magst"
            );

        }

        if (recipe.cookingTime > 0 && recipe.cookingTime <= 20) {

            score += 3;

            reasons.push("Schnell zubereitet");

        }

        if (
            nutrition.protein !== null &&
            nutrition.protein >= 25
        ) {

            reasons.push("Mindestens 25 g Eiweiß");

        }

        if (
            nutrition.fiber !== null &&
            nutrition.fiber >= 8
        ) {

            reasons.push("Mindestens 8 g Ballaststoffe");

        }

        if (
            budget?.calories > 0 &&
            Math.abs(
                nutrition.calories - budget.calories
            ) <= budget.calories * 0.15
        ) {

            reasons.push("Passt gut zum Kalorienbudget");

        }

        return {

            recipe,

            portions,

            nutrition,

            score: GlowWellness.round(score, 2),

            reasons,

            allergyCheckComplete: false

        };

    }

    async function recommend(options = {}) {

        const profile =
            options.profile ||
            await GlowWellness.getProfile();

        const recipes =
            options.recipes ||
            await GlowRecipes.getRecipes();

        const budget =
            options.budget ||
            GlowWellness.getMealBudget(
                profile?.targets,
                profile?.meals
            );

        if (!budget) {
            return [];
        }

        const excluded = options.excludeIds || [];

        const results = [];

        for (const recipe of recipes) {

            if (excluded.includes(recipe.id)) {
                continue;
            }

            if (!matchesMeal(recipe, options.meal)) {
                continue;
            }

            let best = null;

            for (
                const portions of [
                    0.5,
                    0.75,
                    1,
                    1.25,
                    1.5,
                    1.75,
                    2
                ]
            ) {

                const candidate = calculateScore(

                    recipe,

                    portions,

                    budget,

                    profile

                );

                if (
                    candidate &&
                    (!best || candidate.score > best.score)
                ) {

                    best = candidate;

                }

            }

            if (best) {

                results.push(best);

            }

        }

        return results

            .sort((a, b) => b.score - a.score)

            .slice(0, options.limit || 10);

    }

    async function recommendForToday(meal = null) {
        const profile = await GlowWellness.getProfile();
        const recipes = await GlowRecipes.getRecipes();
        return recipes.filter(recipe => matchesMeal(recipe, meal) && matchesDiet(recipe, profile))
            .map(recipe => {
                const preferences = GlowWellness.checkRecipePreferences(recipe, profile);
                if (!preferences.suitable) return null;
                const reasons = [];
                let score = preferences.favoriteMatches.length * 3;
                if (recipe.favorite) { score += 5; reasons.push("Dein Lieblingsrezept"); }
                if (preferences.favoriteMatches.length) reasons.push("Enthält Lebensmittel, die du gerne magst");
                if (recipe.cookingTime > 0 && recipe.cookingTime <= 20) {score += 3; reasons.push("Schnell zubereitet");}
                if (recipe.nutritionEstimated) reasons.push("Nährwerte geschätzt");
                return {recipe, portions: 1, nutrition: getNutrition(recipe, 1), score, reasons};
            }).filter(Boolean).sort((a,b) => b.score-a.score).slice(0,10);
    }

    return {

        recommend,

        recommendForToday,

        calculateScore,

        getNutrition,

        matchesMeal,

        matchesDiet

    };

})();
