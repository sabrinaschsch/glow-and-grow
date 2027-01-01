const CACHE_NAME = "glow-and-grow-v05";
const CACHE_PREFIX = "glow-and-grow-";

const APP_FILES = [
    "./",
    "./index.html",
    "./database.js?v=05",
    "./app.js?v=05",
    "./nutrition.js?v=04",
    "./nutrition-ui.js?v=04",
    "./nutrition.css?v=04",
    "./update.js?v=05"
];

// Service Worker installieren
self.addEventListener("install", event => {

    event.waitUntil(

        caches.open(CACHE_NAME)

            .then(cache => {

                return cache.addAll(APP_FILES);

            })

            .then(() => self.skipWaiting())

    );

});

// Alte App-Caches entfernen
self.addEventListener("activate", event => {

    event.waitUntil(

        caches.keys()

            .then(keys => {

                return Promise.all(

                    keys

                        .filter(key =>

                            key.startsWith(CACHE_PREFIX) &&
                            key !== CACHE_NAME

                        )

                        .map(key => caches.delete(key))

                );

            })

            .then(() => self.clients.claim())

    );

});

// App-Dateien laden
self.addEventListener("fetch", event => {

    const request = event.request;
    const url = new URL(request.url);

    // Nur GET-Anfragen bearbeiten
    if (request.method !== "GET") {
        return;
    }

    // Externe Dienste nicht zwischenspeichern
    if (url.origin !== self.location.origin) {
        return;
    }

    // Nur Dateien dieser App bearbeiten
    if (!url.href.startsWith(self.registration.scope)) {
        return;
    }

    // Versionsprüfung immer direkt aus dem Internet
    if (url.pathname.endsWith("/version.json")) {

        event.respondWith(

            fetch(request, {
                cache: "no-store"
            })

        );

        return;

    }

    // Aktuelle App-Dateien bevorzugen
    event.respondWith(

        networkFirst(request)

    );

});

// Internet bevorzugen, Cache als Ersatz verwenden
async function networkFirst(request) {

    const cache = await caches.open(CACHE_NAME);

    try {

        const response = await fetch(request, {

            cache: "no-store"

        });

        if (response.ok) {

            const url = new URL(request.url);

            const cacheKey =
                request.mode === "navigate"
                    ? new URL(
                        "./index.html",
                        self.registration.scope
                    ).href
                    : url.href;

            try {

                await cache.put(
                    cacheKey,
                    response.clone()
                );

            } catch (error) {

                console.error(
                    "Cache konnte nicht aktualisiert werden:",
                    error
                );

            }

        }

        return response;

    } catch (error) {

        const cached = await cache.match(request);

        if (cached) {
            return cached;
        }

        // Startseite auch offline öffnen
        if (request.mode === "navigate") {

            const fallback = await cache.match(
                "./index.html"
            );

            if (fallback) {
                return fallback;
            }

        }

        return new Response(

            "Diese Funktion benötigt eine Internetverbindung.",

            {
                status: 503,
                headers: {
                    "Content-Type": "text/plain; charset=UTF-8"
                }
            }

        );

    }

}
