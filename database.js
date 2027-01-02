const GlowDB = (() => {

    const DB_NAME = "GlowAndGrow";
    const DB_VERSION = 1;
    const STORE_NAME = "appData";

    let databasePromise = null;

    function openDatabase() {

        if (databasePromise) {
            return databasePromise;
        }

        databasePromise = new Promise((resolve, reject) => {

            const request = indexedDB.open(
                DB_NAME,
                DB_VERSION
            );

            request.onupgradeneeded = event => {

                const db = event.target.result;

                if (!db.objectStoreNames.contains(STORE_NAME)) {

                    db.createObjectStore(STORE_NAME);

                }

            };

            request.onsuccess = () => {

                const db = request.result;

                db.onversionchange = () => {

                    db.close();
                    databasePromise = null;

                };

                resolve(db);

            };

            request.onerror = () => {

                databasePromise = null;

                reject(
                    new Error(
                        "Die Datenbank konnte nicht geöffnet werden."
                    )
                );

            };

        });

        return databasePromise;

    }


    /* DATEN SPEICHERN */

    async function save(key, value) {

        const db = await openDatabase();

        return new Promise((resolve, reject) => {

            const transaction = db.transaction(
                STORE_NAME,
                "readwrite"
            );

            const store = transaction.objectStore(
                STORE_NAME
            );

            store.put(value, key);

            transaction.oncomplete = () => {

                resolve(value);

            };

            transaction.onerror = () => {

                reject(
                    new Error(
                        "Die Daten konnten nicht gespeichert werden."
                    )
                );

            };

            transaction.onabort = () => {

                reject(
                    new Error(
                        "Der Speichervorgang wurde abgebrochen."
                    )
                );

            };

        });

    }


    /* DATEN LADEN */

    async function load(key, fallback = null) {

        const db = await openDatabase();

        return new Promise((resolve, reject) => {

            const transaction = db.transaction(
                STORE_NAME,
                "readonly"
            );

            const store = transaction.objectStore(
                STORE_NAME
            );

            const request = store.get(key);

            request.onsuccess = () => {

                resolve(

                    request.result === undefined

                        ? fallback

                        : request.result

                );

            };

            request.onerror = () => {

                reject(
                    new Error(
                        "Die Daten konnten nicht geladen werden."
                    )
                );

            };

        });

    }


    // Fügt neue Kochbuch-Einträge und den Migrationsmarker atomar hinzu.
    // Bestehende Einträge werden weder ersetzt noch nach einer Löschung erneut angelegt.
    async function addRecipesOnce(marker, incoming) {
        const db = await openDatabase();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(STORE_NAME, "readwrite");
            const store = transaction.objectStore(STORE_NAME);
            const flag = store.get(marker);
            flag.onsuccess = () => {
                if (flag.result === true) return;
                const request = store.get("recipes");
                request.onsuccess = () => {
                    const existing = request.result ?? [];
                    if (!Array.isArray(existing)) {
                        transaction.abort();
                        return;
                    }
                    const nameKey = name => String(name || "").trim().toLowerCase();
                    const additions = incoming.filter(recipe =>
                        !existing.some(item => item.id === recipe.id ||
                            nameKey(item.name) === nameKey(recipe.name))
                    );
                    if (additions.length) store.put([...existing, ...additions], "recipes");
                    store.put(true, marker);
                };
            };
            transaction.oncomplete = () => resolve(true);
            transaction.onerror = transaction.onabort = () =>
                reject(new Error("Die neuen Rezepte konnten nicht hinzugefügt werden."));
        });
    }

    /* EINZELNE DATEN LÖSCHEN */

    async function remove(key) {

        const db = await openDatabase();

        return new Promise((resolve, reject) => {

            const transaction = db.transaction(
                STORE_NAME,
                "readwrite"
            );

            const store = transaction.objectStore(
                STORE_NAME
            );

            store.delete(key);

            transaction.oncomplete = () => {

                resolve(true);

            };

            transaction.onerror = () => {

                reject(
                    new Error(
                        "Die Daten konnten nicht gelöscht werden."
                    )
                );

            };

            transaction.onabort = () => {

                reject(
                    new Error(
                        "Der Löschvorgang wurde abgebrochen."
                    )
                );

            };

        });

    }


    /* ALLE DATEN AUSLESEN */

    async function getAllData() {

        const db = await openDatabase();

        return new Promise((resolve, reject) => {

            const transaction = db.transaction(
                STORE_NAME,
                "readonly"
            );

            const store = transaction.objectStore(
                STORE_NAME
            );

            const data = Object.create(null);

            const request = store.openCursor();

            request.onsuccess = event => {

                const cursor = event.target.result;

                if (cursor) {

                    data[cursor.key] = cursor.value;

                    cursor.continue();

                }

            };

            transaction.oncomplete = () => {

                resolve(data);

            };

            transaction.onerror = () => {

                reject(
                    new Error(
                        "Die gespeicherten Daten konnten nicht ausgelesen werden."
                    )
                );

            };

            transaction.onabort = () => {

                reject(
                    new Error(
                        "Das Auslesen wurde abgebrochen."
                    )
                );

            };

        });

    }


    /* DATENSICHERUNG ERSTELLEN */

    async function exportData() {

        const data = await getAllData();

        return {

            app: "Glow & Grow",

            version: 1,

            exportedAt: new Date().toISOString(),

            data: data

        };

    }


    /* LETZTE DATENSICHERUNG SPEICHERN */

    async function markBackupCreated(date = new Date()) {

        const timestamp = new Date(date).toISOString();

        await save(
            "lastBackup",
            timestamp
        );

        return timestamp;

    }


    /* LETZTE DATENSICHERUNG ABRUFEN */

    async function getLastBackup() {

        return await load(
            "lastBackup",
            null
        );

    }


    /* DATENSICHERUNG PRÜFEN */

    function validateBackup(backup) {

        if (
            !backup ||
            typeof backup !== "object" ||
            Array.isArray(backup)
        ) {

            throw new Error(
                "Die ausgewählte Datei ist keine gültige Datensicherung."
            );

        }

        if (backup.app !== "Glow & Grow") {

            throw new Error(
                "Diese Datei gehört nicht zu Glow & Grow."
            );

        }

        if (backup.version !== 1) {

            throw new Error(
                "Diese Version der Datensicherung wird nicht unterstützt."
            );

        }

        if (
            !backup.data ||
            typeof backup.data !== "object" ||
            Array.isArray(backup.data)
        ) {

            throw new Error(
                "Die Datensicherung enthält keine gültigen Daten."
            );

        }

        if (
            !backup.exportedAt ||
            !Number.isFinite(
                Date.parse(backup.exportedAt)
            )
        ) {

            throw new Error(
                "Das Erstellungsdatum der Datensicherung ist ungültig."
            );

        }

        const keys = Object.keys(backup.data);

        if (keys.length === 0) {

            throw new Error(
                "Die Datensicherung enthält keine gespeicherten Einträge."
            );

        }

        const invalidKeys = [
            "__proto__",
            "constructor",
            "prototype"
        ];

        if (keys.some(key => invalidKeys.includes(key))) {

            throw new Error(
                "Die Datensicherung enthält ungültige Datenfelder."
            );

        }

        const arrayKeys = [
            "customFoods",
            "favoriteFoods",
            "recentFoods", "recipes", "trainingSessions", "trainingPlans", "bodyMeasurements", "wellnessRoutines"
        ];

        for (const key of keys) {

            const value = backup.data[key];

            if (
                (
                    arrayKeys.includes(key) ||
                    key.startsWith("nutrition-")
                ) &&
                !Array.isArray(value)
            ) {

                throw new Error(
                    "Ungültiges Datenformat im Bereich: " + key
                );

            }

            if (key === "financeVault") {
                if (value?.v === 2) {
                    if (!value.data || !["entries","fixed","budgets","assets","debts","rules"].every(k=>Array.isArray(value.data[k]))) throw new Error("Ungültige Finanzdaten.");
                } else if (!value || value.v !== 1 || typeof value.salt !== "string" || typeof value.iv !== "string" || typeof value.data !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(value.data) || atob(value.salt).length !== 16 || atob(value.iv).length !== 12 || atob(value.data).length < 16) throw new Error("Ungültiger verschlüsselter Finanztresor.");
            }
            if (key === "trainingPlans") {
                const ids = new Set();
                for (const plan of value) {
                    if (!plan || typeof plan.id !== "string" || ids.has(plan.id))
                        throw new Error("Ungültiger Trainingsplan in Datensicherung.");
                    GlowTrainingPlans.normalizePlan(plan);
                    ids.add(plan.id);
                }
            }
            if (key === "trainingSessions") {
                for (const session of value) {
                    if (session?.type === "Laufen") GlowRunning.normalize(session.run || {});
                }
            }
            if (["mealPlans","shoppingLists","wellnessRoutineLog"].includes(key) && (!value || typeof value !== "object" || Array.isArray(value))) throw new Error("Ungültiges Datenformat: "+key);
            if (
                key === "profile" &&
                value !== null &&
                (
                    typeof value !== "object" ||
                    Array.isArray(value)
                )
            ) {

                throw new Error(
                    "Die Profildaten sind ungültig."
                );

            }

        }

        return true;

    }


    /* INFORMATIONEN ZUR DATENSICHERUNG */

    function getBackupInfo(backup) {

        validateBackup(backup);

        const data = backup.data;

        let nutritionEntries = 0;
        let nutritionDays = 0;

        Object.entries(data).forEach(([key, value]) => {

            if (
                key.startsWith("nutrition-") &&
                Array.isArray(value)
            ) {

                nutritionDays++;

                nutritionEntries += value.length;

            }

        });

        return {

            exportedAt: backup.exportedAt,

            hasProfile: Boolean(data.profile),

            nutritionDays: nutritionDays,

            nutritionEntries: nutritionEntries,

            favorites: Array.isArray(data.favoriteFoods)

                ? data.favoriteFoods.length

                : 0,

            customFoods: Array.isArray(data.customFoods)

                ? data.customFoods.length

                : 0,

            trainingPlans: data.trainingPlans?.length || 0,
            runs: (data.trainingSessions || []).filter(session => session?.type === "Laufen" && session.run).length,
            recipes: data.recipes?.length || 0,
            hasFinance: Boolean(data.financeVault),
            dataFields: Object.keys(data).length

        };

    }


    /* DATENSICHERUNG WIEDERHERSTELLEN */

    async function importData(backup) {

        validateBackup(backup);

        const db = await openDatabase();

        return new Promise((resolve, reject) => {

            const transaction = db.transaction(
                STORE_NAME,
                "readwrite"
            );

            const store = transaction.objectStore(
                STORE_NAME
            );

            transaction.oncomplete = () => {

                resolve(true);

            };

            transaction.onerror = () => {

                reject(
                    new Error(
                        "Die Datensicherung konnte nicht wiederhergestellt werden."
                    )
                );

            };

            transaction.onabort = () => {

                reject(
                    new Error(
                        "Die Wiederherstellung wurde abgebrochen. Die bisherigen Daten bleiben erhalten."
                    )
                );

            };

            try {

                const oldVault = store.get("financeVault");
                oldVault.onsuccess = () => {
                store.clear();
                if (!Object.hasOwn(backup.data,"financeVault") && oldVault.result) store.put(oldVault.result,"financeVault");
                Object.entries(backup.data).forEach(
                    ([key, value]) => {

                        store.put(value, key);

                    }
                );

                store.put(

                    new Date().toISOString(),

                    "lastRestore"

                );
                };

            } catch (error) {

                transaction.abort();

            }

        });

    }


    /* LETZTE WIEDERHERSTELLUNG */

    async function getLastRestore() {

        return await load(
            "lastRestore",
            null
        );

    }


    /* ÖFFENTLICHE FUNKTIONEN */

    return {

        save,

        addRecipesOnce,

        load,

        remove,

        getAllData,

        exportData,

        importData,

        validateBackup,

        getBackupInfo,

        markBackupCreated,

        getLastBackup,

        getLastRestore

    };

})();
