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

    // Freigegebene Rezepte, die einmalig im lokalen Kochbuch erscheinen.
    const suggestedRecipes = [
      {
        "id": "glow-recipe-schokocreme-20270101",
        "name": "Protein-Schokocreme",
        "category": "Dessert",
        "servings": 2,
        "cookingTime": 20,
        "tags": [
          "High Protein",
          "Vegetarisch",
          "Meal Prep",
          "Schnell & einfach"
        ],
        "description": "Cremige Schokocreme mit körnigem Frischkäse und knackiger Schokoladenschicht. Ergibt 2 kleine Dessertportionen oder 1 große. 5 Min. Zubereitung, 15 Min. Kühlzeit.",
        "instructions": "1. Körnigen Frischkäse, Backkakao und Süßungsmittel glatt pürieren.\n2. In Dessertgläser füllen.\n3. Dunkle Schokolade schmelzen und über die Creme geben.\n4. Mit einer Prise Salz bestreuen.\n5. 15 Minuten in den Gefrierschrank stellen.",
        "source": "",
        "sourceText": "Nach Rezept von juulia<3 (TikTok, 12.11.2026), aus deinen Screenshots. 1 EL Backkakao = ca. 10 g. Sirup nach Geschmack (hier 10 ml zuckerfreier, energiefreier Sirup angesetzt); Salz ca. 0,3 g. Geschätzter Zucker: ca. 10 g gesamt / 5 g pro kleiner Portion. Originalangabe: 350 kcal und 22 g Eiweiß insgesamt. Nährwerte sind produktabhängige Schätzwerte. Allergene: Milch, ggf. Soja. Abgedeckt gekühlt aufbewahren; im Original bis zu vier Tage angegeben.",
        "ingredients": [
          [
            "Körniger Frischkäse",
            200,
            "g",
            100,
            12,
            3,
            4,
            0
          ],
          [
            "Backkakao",
            10,
            "g",
            350,
            20,
            15,
            21,
            33
          ],
          [
            "Dunkle Schokolade",
            15,
            "g",
            580,
            8,
            34,
            43,
            11
          ],
          [
            "Zuckerfreier Sirup (nach Geschmack)",
            10,
            "ml",
            0,
            0,
            0,
            0,
            0
          ],
          [
            "Salz",
            0.3,
            "g",
            0,
            0,
            0,
            0,
            0
          ]
        ]
      },
      {
        "id": "glow-recipe-haselnussriegel-20270101",
        "name": "Protein-Haselnuss-Riegel – Bueno Style",
        "category": "Snack",
        "servings": 8,
        "cookingTime": 255,
        "tags": [
          "High Protein",
          "Vegetarisch",
          "Meal Prep"
        ],
        "description": "Acht gekühlte Riegel mit Haselnussboden, cremiger Füllung und Vollmilchschokoladenglasur. 15 Min. Zubereitung, 3,5–4 Std. Gefrierzeit. Ohne Backen.",
        "instructions": "1. Gemahlene Haselnüsse, Mandelmilch und Salz mischen und in einer kleinen rechteckigen Form andrücken.\n2. Körnigen Frischkäse, Haselnussmus, Sirup und optional Proteinpulver cremig pürieren.\n3. Creme auf dem Boden verteilen und 3 Stunden einfrieren.\n4. Vollmilchschokolade schmelzen und gleichmäßig darübergeben.\n5. Weitere 30–60 Minuten einfrieren.\n6. In 8 gleich große Riegel schneiden.",
        "source": "",
        "sourceText": "Nach Rezept von juulia<3 (TikTok, 18.11.2026), aus deinen Screenshots. Proteinpulver ist optional und für die hinterlegten Werte enthalten (25 g, z. B. Vanille). Ohne Proteinpulver: ca. 215 kcal, 6,7 g Eiweiß, 9,1 g Kohlenhydrate und 16,8 g Fett pro Riegel; zum Anpassen die Zutat im Rezepteditor entfernen. Zucker: ca. 8 g pro Riegel. Sirup nach Geschmack (hier 10 ml zuckerfreier, energiefreier Sirup angesetzt). Originalangabe: 200 kcal und 10 g Eiweiß pro Riegel. Nährwerte sind produktabhängige Schätzwerte. Allergene: Milch, Haselnüsse, Mandeln, ggf. Soja. Im Gefrierschrank lagern, vor dem Verzehr kurz antauen lassen.",
        "ingredients": [
          [
            "Gemahlene Haselnüsse",
            100,
            "g",
            650,
            15,
            7,
            63,
            9.7
          ],
          [
            "Ungesüßte Mandelmilch",
            60,
            "ml",
            13.3,
            0.5,
            0.2,
            1.2,
            0.2
          ],
          [
            "Salz",
            0.3,
            "g",
            0,
            0,
            0,
            0,
            0
          ],
          [
            "Körniger Frischkäse",
            200,
            "g",
            100,
            12,
            3,
            4,
            0
          ],
          [
            "Haselnussmus",
            50,
            "g",
            650,
            15,
            7,
            63,
            9.7
          ],
          [
            "Proteinpulver (optional, z. B. Vanille)",
            25,
            "g",
            400,
            80,
            8,
            6,
            0
          ],
          [
            "Zuckerfreier Sirup (nach Geschmack)",
            10,
            "ml",
            0,
            0,
            0,
            0,
            0
          ],
          [
            "Vollmilchschokolade",
            100,
            "g",
            535,
            7,
            56,
            31,
            2.4
          ]
        ]
      }
    ];
    const seedMarker = "recipe-seed-2027-01-01-desserts";
    let seedPromise = null;

    function initializeDefaults() {
        if (!seedPromise) {
            const now = new Date().toISOString();
            const records = suggestedRecipes.map(recipe => {
                const ingredients = recipe.ingredients.map(([name, amount, unit, calories, protein, carbs, fat, fiber], index) => ({
                    amount,
                    food: {
                        id: recipe.id + "-ingredient-" + index,
                        name, brand: "", unit, nutritionBasis: 100,
                        source: "Rezeptimport (Schätzwerte)",
                        nutrients: {calories, protein, carbs, fat, fiber}
                    }
                }));
                return {
                    ...recipe, ingredients, favorite: false, nutritionEstimated: true,
                    nutrition: calculateNutrition(ingredients, recipe.servings),
                    createdAt: now, updatedAt: now
                };
            });
            seedPromise = GlowDB.addRecipesOnce(seedMarker, records).catch(error => {
                seedPromise = null;
                throw error;
            });
        }
        return seedPromise;
    }

    function createId() {
        return crypto.randomUUID();
    }

    async function getRecipes() {

        if (seedPromise) await seedPromise;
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
                    totals[key] / (Number(servings) > 0 ? Number(servings) : 1) * 100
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

            nutritionEstimated: Boolean(data.nutritionEstimated || existing?.nutritionEstimated),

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
 const nutrition=calculateNutrition(recipe.ingredients,recipe.servings);
 const nutrients={};
 nutrientKeys.forEach(key=>{nutrients[key]=nutrition.incomplete.includes(key)?null:nutrition.perServing[key];});
 return {id:"recipe-"+recipe.id,name:recipe.name,brand:"Mein Kochbuch",source:recipe.nutritionEstimated?"Glow & Grow (Schätzwerte)":"Glow & Grow",unit:"Portion",nutritionBasis:1,nutrients,servingQuantity:1,servingSize:"1 Portion"};
 }
 async function addRecipe({date,meal,recipe,portions,planMealId=null}) {
 return GlowNutrition.addEntry({date,meal:meal==="Snack"?"Snacks":meal,food:createFoodFromRecipe(recipe),amount:portions,planMealId});
 }

    return {

        categories,

        tags,

        initializeDefaults,

        getRecipes,

        getRecipe,

        saveRecipe,

        deleteRecipe,

        duplicateRecipe,

        toggleFavorite,

        calculateNutrition,

        scaleRecipe,

        searchRecipes,

        createFoodFromRecipe,
        addRecipe

    };

})();

const GlowRecipeTracking = {addRecipe: GlowRecipes.addRecipe};
