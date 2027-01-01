const CACHE_NAME = "glow-and-grow-v10";
const CACHE_PREFIX = "glow-and-grow-";

const APP_FILES = [
    "./",
    "./index.html",
    "./nutrition.css?v=10",
    "./recipes.css?v=10",
    "./planner.css?v=10",
    "./training.css?v=10",
    "./progress.css?v=10",
    "./routines.css?v=10",
    "./dashboard.css?v=10",
    "./database.js?v=10",
    "./app.js?v=10",
    "./nutrition.js?v=10",
    "./nutrition-ui.js?v=10",
    "./recipes.js?v=10",
    "./recipes-ui.js?v=10",
    "./wellness.js?v=10",
    "./recommendations.js?v=10",
    "./mealplan.js?v=10",
    "./shopping.js?v=10",
    "./planner-ui.js?v=10",
    "./training.js?v=10",
    "./training-ui.js?v=10",
    "./progress.js?v=10",
    "./progress-ui.js?v=10",
    "./routines.js?v=10",
    "./routines-ui.js?v=10",
    "./dashboard.js?v=10",
    "./dashboard-ui.js?v=10",
    "./update.js?v=10"
];

self.addEventListener("install", event => {

    event.waitUntil(

        caches.open(CACHE_NAME)

            .then(cache => {

                return cache.addAll(APP_FILES);

            })

            .then(() => self.skipWaiting())

    );

});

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

self.addEventListener("fetch", event => {

    const request = event.request;
    const url = new URL(request.url);

    if (request.method !== "GET") {
        return;
    }

    if (url.origin !== self.location.origin) {
        return;
    }

    if (!url.href.startsWith(self.registration.scope)) {
        return;
    }

    if (url.pathname.endsWith("/version.json")) {

        event.respondWith(

            fetch(request, {
                cache: "no-store"
            })

        );

        return;

    }

    event.respondWith(

        networkFirst(request)

    );

});

async function networkFirst(request) {

    const cache = await caches.open(CACHE_NAME);

    try {

        const response = await fetch(request, {

            cache: "no-store"

        });

        if (!response.ok) throw new Error('HTTP '+response.status);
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
