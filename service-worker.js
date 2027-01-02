const CACHE_NAME = "glow-and-grow-v15";
const CACHE_PREFIX = "glow-and-grow-";

const APP_FILES = [
    "./",
    "./index.html",
    "./glow-icon.jpg",
    "./finance.js?v=15",
    "./finance.css?v=15",
    "./nutrition.css?v=15",
    "./recipes.css?v=15",
    "./planner.css?v=15",
    "./training.css?v=15",
    "./progress.css?v=15",
    "./routines.css?v=15",
    "./dashboard.css?v=15",
    "./database.js?v=15",
    "./app.js?v=15",
    "./nutrition.js?v=15",
    "./nutrition-ui.js?v=15",
    "./recipes.js?v=15",
    "./recipe-import.js?v=15",
    "./recipes-ui.js?v=15",
    "./wellness.js?v=15",
    "./recommendations.js?v=15",
    "./mealplan.js?v=15",
    "./shopping.js?v=15",
    "./planner-ui.js?v=15",
    "./training.js?v=15",
    "./training-plans.js?v=15",
    "./training-extra-ui.js?v=15",
    "./training-hero.jpg",
    "./training-ui.js?v=15",
    "./progress.js?v=15",
    "./progress-ui.js?v=15",
    "./routines.js?v=15",
    "./routines-ui.js?v=15",
    "./dashboard.js?v=15",
    "./dashboard-ui.js?v=15",
    "./update.js?v=15"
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
