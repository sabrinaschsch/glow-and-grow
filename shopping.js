const GlowShopping = (() => {

    const STORAGE_KEY = "shoppingLists";

    async function getLists() {

        return await GlowDB.load(STORAGE_KEY, {});

    }

    async function getList(date = GlowWellness.dateKey()) {

        const weekStart = GlowWellness.getWeekStart(date);
        const lists = await getLists();

        return lists[weekStart] || {
            weekStart,
            items: [],
            updatedAt: null
        };

    }

    async function saveList(list) {

        const lists = await getLists();

        list.updatedAt = new Date().toISOString();

        lists[list.weekStart] = list;

        await GlowDB.save(STORAGE_KEY, lists);

        return list;

    }

    function getCategory(name) {

        const text = GlowWellness.normalizeText(name);

        const categories = [

            {
                name: "Obst & Gemüse",
                words: [
                    "apfel", "banane", "beeren",
                    "tomate", "gurke", "paprika",
                    "brokkoli", "zucchini", "salat",
                    "karotte", "zwiebel", "knoblauch",
                    "kartoffel", "avocado", "spinat",
                    "zitrone", "orange", "pilze"
                ]
            },

            {
                name: "Fleisch & Fisch",
                words: [
                    "hahnchen", "huhn", "pute",
                    "rind", "hackfleisch", "lachs",
                    "thunfisch", "garnelen",
                    "schinken", "fleisch"
                ]
            },

            {
                name: "Milchprodukte & Eier",
                words: [
                    "skyr", "quark", "joghurt",
                    "milch", "kase", "mozzarella",
                    "feta", "sahne", "butter",
                    "eier", "frischkase"
                ]
            },

            {
                name: "Brot, Nudeln & Getreide",
                words: [
                    "brot", "nudeln", "reis",
                    "haferflocken", "mehl",
                    "quinoa", "couscous",
                    "buchweizen", "wrap",
                    "bulgur", "vollkorn"
                ]
            },

            {
                name: "Vorrat & Gewürze",
                words: [
                    "olivenol", "rapsol",
                    "gewurz", "salz", "pfeffer",
                    "essig", "senf", "honig",
                    "nusse", "samen", "linsen",
                    "bohnen", "kichererbsen"
                ]
            },

            {
                name: "Getränke",
                words: [
                    "wasser", "saft", "kaffee",
                    "tee", "limonade"
                ]
            }

        ];

        for (const category of categories) {

            if (
                category.words.some(
                    word => text.includes(word)
                )
            ) {
                return category.name;
            }

        }

        return "Sonstiges";

    }

    function ingredientKey(food) {

        return [
            GlowWellness.normalizeText(food.name),
            GlowWellness.normalizeText(food.brand),
            food.unit || "g"
        ].join("|");

    }

    async function generateFromWeek(
        date = GlowWellness.dateKey()
    ) {

        const plan = await GlowMealPlan.getPlan(date);

        const previous = await getList(date);

        const combined = new Map();

        for (const meals of Object.values(plan.days)) {

            for (const meal of meals) {

                const recipe = meal.recipeSnapshot;

                if (!recipe || meal.tracked) {
                    continue;
                }

                const factor =
                    meal.portions / recipe.servings;

                for (const ingredient of recipe.ingredients) {

                    const food = ingredient.food;

                    const key = ingredientKey(food);

                    const amount =
                        Number(ingredient.amount) * factor;

                    if (combined.has(key)) {

                        combined.get(key).amount += amount;

                    } else {

                        combined.set(key, {

                            id: GlowWellness.createId(),

                            key,

                            name: food.name,

                            brand: food.brand || "",

                            amount,

                            unit: food.unit || "g",

                            category: getCategory(food.name),

                            checked: false,

                            manual: false

                        });

                    }

                }

            }

        }

        const generated = Array.from(
            combined.values()
        ).map(item => {

            item.amount = GlowWellness.round(
                item.amount,
                2
            );

            const old = previous.items.find(
                previousItem =>
                    previousItem.key === item.key &&
                    !previousItem.manual
            );

            if (old) {

                item.id = old.id;

                item.checked =
                    old.checked &&
                    old.amount === item.amount;

            }

            return item;

        });

        const manualItems = previous.items.filter(
            item => item.manual
        );

        return await saveList({

            weekStart: plan.weekStart,

            items: [
                ...generated,
                ...manualItems
            ]

        });

    }

    async function addItem(date, data) {

        const name = String(
            data.name || ""
        ).trim();

        const amount = Number(data.amount);

        if (!name) {

            throw new Error(
                "Bitte gib einen Produktnamen ein."
            );

        }

        if (
            !Number.isFinite(amount) ||
            amount <= 0
        ) {

            throw new Error(
                "Bitte gib eine gültige Menge ein."
            );

        }

        const list = await getList(date);

        list.items.push({

            id: GlowWellness.createId(),

            name,

            brand: "",

            amount,

            unit: data.unit || "Stück",

            category:
                data.category || getCategory(name),

            checked: false,

            manual: true

        });

        return await saveList(list);

    }

    async function toggleItem(date, id) {

        const list = await getList(date);

        const item = list.items.find(
            item => item.id === id
        );

        if (item) {

            item.checked = !item.checked;

        }

        return await saveList(list);

    }

    async function removeItem(date, id) {

        const list = await getList(date);

        list.items = list.items.filter(
            item => item.id !== id
        );

        return await saveList(list);

    }

    async function updateItem(date, id, changes) {

        const list = await getList(date);

        const item = list.items.find(
            item => item.id === id
        );

        if (!item) {
            throw new Error("Eintrag nicht gefunden.");
        }

        if (changes.amount !== undefined) {

            const amount = Number(changes.amount);

            if (
                !Number.isFinite(amount) ||
                amount <= 0
            ) {
                throw new Error("Ungültige Menge.");
            }

            item.amount = amount;
            item.checked = false;

        }

        return await saveList(list);

    }

    async function resetChecks(date) {

        const list = await getList(date);

        list.items.forEach(item => {
            item.checked = false;
        });

        return await saveList(list);

    }

    async function clearList(date) {

        const list = await getList(date);

        list.items = [];

        return await saveList(list);

    }

    async function getText(date) {

        const list = await getList(date);

        const groups = {};

        for (const item of list.items) {

            if (item.checked) {
                continue;
            }

            if (!groups[item.category]) {
                groups[item.category] = [];
            }

            groups[item.category].push(item);

        }

        let text = "Meine Glow & Grow Einkaufsliste\n\n";

        for (const [category, items] of Object.entries(groups)) {

            text += category + "\n";

            for (const item of items) {

                text +=
                    "- " +
                    item.name +
                    (item.brand ? " (" + item.brand + ")" : "") +
                    ": " +
                    item.amount.toLocaleString("de-DE") +
                    " " +
                    item.unit +
                    "\n";

            }

            text += "\n";

        }

        return text;

    }

    return {

        getList,
        saveList,
        generateFromWeek,
        addItem,
        toggleItem,
        removeItem,
        updateItem,
        resetChecks,
        clearList,
        getText,
        getCategory

    };

})();
