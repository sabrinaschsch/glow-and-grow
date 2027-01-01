const GlowWellness = (() => {

    const nutrientKeys = [
        "calories",
        "protein",
        "carbs",
        "fat",
        "fiber"
    ];

    const nutrientLabels = {
        calories: "Kalorien",
        protein: "Eiweiß",
        carbs: "Kohlenhydrate",
        fat: "Fett",
        fiber: "Ballaststoffe"
    };

    const meals = [
        "Frühstück",
        "Mittagessen",
        "Abendessen",
        "Snacks"
    ];

    function createId() {
        return crypto.randomUUID();
    }

    function dateKey(date = new Date()) {

        return [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");

    }

    function addDays(date, amount) {

        const result = new Date(date + "T12:00:00");

        result.setDate(result.getDate() + amount);

        return dateKey(result);

    }

    function getWeekStart(date = dateKey()) {

        const result = new Date(date + "T12:00:00");

        const day = result.getDay();

        result.setDate(
            result.getDate() - ((day + 6) % 7)
        );

        return dateKey(result);

    }

    function getWeekDates(date = dateKey()) {

        const start = getWeekStart(date);

        return Array.from(
            { length: 7 },
            (_, index) => addDays(start, index)
        );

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

    function round(value, digits = 1) {

        const factor = Math.pow(10, digits);

        return Math.round(value * factor) / factor;

    }

    function emptyNutrition() {

        return Object.fromEntries(
            nutrientKeys.map(key => [key, 0])
        );

    }

    function normalizeText(value) {

        return String(value || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim();

    }

    function parsePreferences(value) {

        return String(value || "")
            .split(/[,;\n]+/)
            .map(normalizeText)
            .filter(Boolean);

    }

    async function getProfile() {

        return await GlowDB.load("profile", null);

    }

    async function getTargets() {

        const profile = await getProfile();

        return profile?.targets || null;

    }

    async function getNutritionStatus(date = dateKey()) {

        const targets = await getTargets();

        const daily = await GlowNutrition.getDailyTotals(date);

        const remaining = {};

        const progress = {};

        const exceeded = {};

        for (const key of nutrientKeys) {

            const target = Number(targets?.[key]);

            if (!Number.isFinite(target) || target <= 0) {

                remaining[key] = null;
                progress[key] = null;
                exceeded[key] = null;

                continue;

            }

            const consumed = daily.totals[key] || 0;

            remaining[key] = round(
                Math.max(0, target - consumed)
            );

            progress[key] = round(
                consumed / target * 100
            );

            exceeded[key] = round(
                Math.max(0, consumed - target)
            );

        }

        return {

            date,

            targets,

            consumed: daily.totals,

            remaining,

            progress,

            exceeded,

            incomplete: daily.incomplete,

            entries: daily.entries

        };

    }

    async function getNutritionInsights(date = dateKey()) {

        const status = await getNutritionStatus(date);

        const insights = [];

        if (!status.targets) {

            return [{
                type: "info",
                title: "Deine persönlichen Ziele",
                text: "Hinterlege zunächst deine Ernährungsziele im Profil."
            }];

        }

        if (Object.values(status.incomplete).some(Boolean)) {

            insights.push({
                type: "info",
                title: "Unvollständige Nährwerte",
                text: "Bei einigen Lebensmitteln fehlen Nährwertangaben. Deine Tageswerte können deshalb zu niedrig angezeigt werden."
            });

        }

        if (status.entries.length === 0) {

            insights.push({
                type: "info",
                title: "Dein Ernährungstag",
                text: "Du hast für diesen Tag noch keine Mahlzeiten erfasst."
            });

            return insights;

        }

        if (
            status.remaining.protein > 0 &&
            !status.incomplete.protein
        ) {

            insights.push({
                type: "protein",
                title: "Dein Eiweißziel",
                text:
                    "Dir fehlen noch " +
                    status.remaining.protein +
                    " g Eiweiß bis zu deinem Tagesziel."
            });

        }

        if (
            status.remaining.fiber > 0 &&
            !status.incomplete.fiber
        ) {

            insights.push({
                type: "fiber",
                title: "Deine Ballaststoffe",
                text:
                    "Bis zu deinem Ballaststoffziel fehlen noch " +
                    status.remaining.fiber +
                    " g."
            });

        }

        if (
            status.remaining.calories > 0 &&
            !status.incomplete.calories
        ) {

            insights.push({
                type: "calories",
                title: "Dein Kalorienbudget",
                text:
                    "Für heute stehen dir rechnerisch noch " +
                    status.remaining.calories +
                    " kcal zur Verfügung."
            });

        }

        if (status.exceeded.calories > 0) {

            insights.push({
                type: "info",
                title: "Dein Tagesziel",
                text:
                    "Du liegst aktuell " +
                    status.exceeded.calories +
                    " kcal über deinem Tagesziel. Einzelne Tage sind weniger entscheidend als deine langfristige Entwicklung."
            });

        }

        return insights;

    }

    function checkRecipePreferences(recipe, profile) {

        const ingredientNames = recipe.ingredients.map(
            ingredient => normalizeText(
                ingredient.food.name + " " +
                (ingredient.food.brand || "")
            )
        );

        const dislikes = parsePreferences(
            profile?.dislikes
        );

        const allergies = parsePreferences(
            profile?.allergies
        );

        const favorites = parsePreferences(
            profile?.favorites
        );

        const unwanted = dislikes.filter(
            item => ingredientNames.some(
                name => name.includes(item)
            )
        );

        const allergyMatches = allergies.filter(
            item => ingredientNames.some(
                name => name.includes(item)
            )
        );

        const favoriteMatches = favorites.filter(
            item => ingredientNames.some(
                name => name.includes(item)
            )
        );

        const cookingTime = Number(
            profile?.cookingTime
        );

        const tooLong =
            cookingTime > 0 &&
            recipe.cookingTime > cookingTime;

        return {

            unwanted,

            allergyMatches,

            favoriteMatches,

            tooLong,

            allergyCheckComplete: false,

            suitable:
                unwanted.length === 0 &&
                allergyMatches.length === 0 &&
                !tooLong

        };

    }

    function getMealBudget(targets, mealCount = 3) {

        if (!targets) return null;

        mealCount = Math.max(
            1,
            Number(mealCount) || 3
        );

        const budget = {};

        for (const key of nutrientKeys) {

            const value = Number(targets[key]);

            budget[key] = Number.isFinite(value)
                ? round(value / mealCount)
                : null;

        }

        return budget;

    }

    return {

        nutrientKeys,

        nutrientLabels,

        meals,

        createId,

        dateKey,

        addDays,

        getWeekStart,

        getWeekDates,

        formatDate,

        round,

        emptyNutrition,

        normalizeText,

        parsePreferences,

        getProfile,

        getTargets,

        getNutritionStatus,

        getNutritionInsights,

        checkRecipePreferences,

        getMealBudget

    };

})();
