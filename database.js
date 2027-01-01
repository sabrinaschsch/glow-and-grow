const GlowDB = (() => {
    const DB_NAME = "GlowAndGrow";
    const DB_VERSION = 1;
    const STORE = "appData";

    function open() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = () => {
                const db = request.result;

                if (!db.objectStoreNames.contains(STORE)) {
                    db.createObjectStore(STORE);
                }
            };

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async function save(key, value) {
        const db = await open();

        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, "readwrite");

            tx.oncomplete = () => {
                db.close();
                resolve(true);
            };

            tx.onabort = () => {
                db.close();
                reject(tx.error);
            };

            tx.objectStore(STORE).put(value, key);
        });
    }

    async function load(key, fallback = null) {
        const db = await open();

        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, "readonly");
            const request = tx.objectStore(STORE).get(key);

            request.onsuccess = () => {
                resolve(request.result ?? fallback);
            };

            request.onerror = () => reject(request.error);
            tx.oncomplete = () => db.close();
            tx.onabort = () => db.close();
        });
    }

    async function remove(key) {
        const db = await open();

        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, "readwrite");

            tx.oncomplete = () => {
                db.close();
                resolve(true);
            };

            tx.onabort = () => {
                db.close();
                reject(tx.error);
            };

            tx.objectStore(STORE).delete(key);
        });
    }

    async function exportData() {
        const db = await open();

        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, "readonly");
            const store = tx.objectStore(STORE);
            const data = Object.create(null);
            const request = store.openCursor();

            request.onsuccess = () => {
                const cursor = request.result;

                if (cursor) {
                    data[cursor.key] = cursor.value;
                    cursor.continue();
                }
            };

            tx.oncomplete = () => {
                db.close();

                resolve({
                    app: "Glow & Grow",
                    version: 1,
                    exportedAt: new Date().toISOString(),
                    data: data
                });
            };

            tx.onabort = () => {
                db.close();
                reject(tx.error);
            };
        });
    }

    return {
        save,
        load,
        remove,
        exportData
    };
})();
