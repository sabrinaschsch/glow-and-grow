const GlowRecipes = (() => {

    const STORAGE_KEY = "recipes";

    const nutrientKeys = [
        "calories",
        "protein",
        "carbs",
        "fat",
        "fiber"
    ];

    const categories = [
        "Frühstück",
        "Mittagessen",
        "Abendessen",
        "Snack",
        "Dessert",
        "Getränke",
        "Sonstiges"
    ];

    const tags = [
        "High Protein",
        "Low Carb",
        "Kalorienarm",
        "Ballaststoffreich",
        "Vegetarisch",
        "Vegan",
        "Meal Prep",
        "Schnell & einfach"
    ];

    function createId() {
        return crypto.randomUUID();
    }

    async function getRecipes() {

        return await GlowDB.load(STORAGE_KEY, []);

    }

    async function getRecipe(id) {

        const recipes = await getRecipes();

        return recipes.find(recipe => recipe.id === id) || null;

    }

    function calculateNutrition(ingredients, servings = 1) {

        const totals = {
            calories: 0,
            protein: 0,
            carbs: 0,
            fat: 0,
            fiber: 0
        };

        const incomplete = [];

        ingredients.forEach(ingredient => {

            nutrientKeys.forEach(key => {

                const value = ingredient.food?.nutrients?.[key];

                if (
                    value === null ||
                    value === undefined ||
                    value === "" ||
                    !Number.isFinite(Number(value))
                ) {

                    if (!incomplete.includes(key)) {
                        incomplete.push(key);
                    }

                    return;

                }

                totals[key] +=
                    Number(value) *
                    Number(ingredient.amount) / 100;

            });

        });

        const perServing = {};

        nutrientKeys.forEach(key => {

            totals[key] =
                Math.round(totals[key] * 100) / 100;

            perServing[key] =
                Math.round(
                    totals[key] / Math.max(1, servings) * 100
                ) / 100;

        });

        return {
            totals,
            perServing,
            incomplete
        };

    }

    async function saveRecipe(data) {

        const name = String(data.name || "").trim();

        if (!name) {
            throw new Error("Bitte gib einen Rezeptnamen ein.");
        }

        const servings = Number(data.servings);

        if (!Number.isInteger(servings) || servings < 1) {
            throw new Error("Bitte gib eine gültige Portionsanzahl ein.");
        }

        const ingredients = Array.isArray(data.ingredients)
            ? data.ingredients
            : [];

        if (!ingredients.length) {
            throw new Error("Bitte füge mindestens eine Zutat hinzu.");
        }

        ingredients.forEach(ingredient => {

            if (
                !ingredient.food ||
                !Number.isFinite(Number(ingredient.amount)) ||
                Number(ingredient.amount) <= 0
            ) {
                throw new Error("Eine Zutatenmenge ist ungültig.");
            }

        });

        const recipes = await getRecipes();

        const existing = recipes.find(
            recipe => recipe.id === data.id
        );

        const recipe = {

            id: data.id || createId(),

            name,

            category: data.category || "Sonstiges",

            description: data.description || "",

            instructions: data.instructions || "",

            source: data.source || "",

            sourceText: data.sourceText || "",

            cookingTime: Math.max(
                0,
                Number(data.cookingTime) || 0
            ),

            servings,

            ingredients,

            tags: Array.isArray(data.tags)
                ? data.tags
                : [],

            favorite: existing?.favorite || false,

            nutrition: calculateNutrition(
                ingredients,
                servings
            ),

            createdAt:
                existing?.createdAt ||
                new Date().toISOString(),

            updatedAt: new Date().toISOString()

        };

        const index = recipes.findIndex(
            item => item.id === recipe.id
        );

        if (index >= 0) {

            recipes[index] = recipe;

        } else {

            recipes.push(recipe);

        }

        await GlowDB.save(STORAGE_KEY, recipes);

        return recipe;

    }

    async function deleteRecipe(id) {

        const recipes = await getRecipes();

        await GlowDB.save(
            STORAGE_KEY,
            recipes.filter(recipe => recipe.id !== id)
        );

    }

    async function toggleFavorite(id) {

        const recipes = await getRecipes();

        const recipe = recipes.find(item => item.id === id);

        if (!recipe) return false;

        recipe.favorite = !recipe.favorite;

        await GlowDB.save(STORAGE_KEY, recipes);

        return recipe.favorite;

    }

    async function duplicateRecipe(id) {

        const recipe = await getRecipe(id);

        if (!recipe) return null;

        return await saveRecipe({

            ...recipe,

            id: null,

            name: recipe.name + " – Kopie"

        });

    }

    function scaleRecipe(recipe, newServings) {

        newServings = Number(newServings);

        if (
            !Number.isFinite(newServings) ||
            newServings <= 0
        ) {
            throw new Error("Ungültige Portionsanzahl.");
        }

        const factor = newServings / recipe.servings;

        const ingredients = recipe.ingredients.map(
            ingredient => ({

                ...ingredient,

                amount: Math.round(
                    ingredient.amount * factor * 100
                ) / 100

            })
        );

        return {

            ...recipe,

            servings: newServings,

            ingredients,

            nutrition: calculateNutrition(
                ingredients,
                newServings
            )

        };

    }

    async function searchRecipes(filters = {}) {

        let recipes = await getRecipes();

        const query = String(
            filters.query || ""
        ).toLowerCase().trim();

        if (query) {

            recipes = recipes.filter(recipe => {

                const text = [

                    recipe.name,

                    recipe.description,

                    recipe.category,

                    ...(recipe.tags || []),

                    ...recipe.ingredients.map(
                        ingredient => ingredient.food.name
                    )

                ].join(" ").toLowerCase();

                return text.includes(query);

            });

        }

        if (filters.category) {

            recipes = recipes.filter(
                recipe => recipe.category === filters.category
            );

        }

        if (filters.tag) {

            recipes = recipes.filter(
                recipe => recipe.tags.includes(filters.tag)
            );

        }

        if (filters.favoritesOnly) {

            recipes = recipes.filter(
                recipe => recipe.favorite
            );

        }

        return recipes.sort(
            (a, b) => b.updatedAt.localeCompare(a.updatedAt)
        );

    }

    function createFoodFromRecipe(recipe) {

        const totalAmount = recipe.ingredients.reduce(
            (sum, ingredient) =>
                sum + Number(ingredient.amount),
            0
        );

        if (totalAmount <= 0) {
            throw new Error("Ungültige Rezeptmenge.");
        }

        const nutrition = calculateNutrition(
            recipe.ingredients,
            recipe.servings
        );

        const nutrients = {};

        nutrientKeys.forEach(key => {

            nutrients[key] = nutrition.incomplete.includes(key)
                ? null
                : nutrition.totals[key] / totalAmount * 100;

        });

        return {

            id: "recipe-" + recipe.id,

            name: recipe.name,

            brand: "Mein Kochbuch",

            source: "Glow & Grow",

            unit: "g",

            nutrients,

            servingSize: "1 Portion",

            servingQuantity:
                totalAmount / recipe.servings

        };

    }

    return {

        categories,

        tags,

        getRecipes,

        getRecipe,

        saveRecipe,

        deleteRecipe,

        duplicateRecipe,

        toggleFavorite,

        calculateNutrition,

        scaleRecipe,

        searchRecipes,

        createFoodFromRecipe

    };

})();
