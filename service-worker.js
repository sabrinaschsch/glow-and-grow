const CACHE_NAME = "glow-and-grow-v11";
const CACHE_PREFIX = "glow-and-grow-";

const APP_FILES = [
    "./",
    "./index.html",
    "./nutrition.css?v=11",
    "./recipes.css?v=11",
    "./planner.css?v=11",
    "./training.css?v=11",
    "./progress.css?v=11",
    "./routines.css?v=11",
    "./dashboard.css?v=11",
    "./database.js?v=11",
    "./app.js?v=11",
    "./nutrition.js?v=11",
    "./nutrition-ui.js?v=11",
    "./recipes.js?v=11",
    "./recipe-import.js?v=11",
    "./recipes-ui.js?v=11",
    "./wellness.js?v=11",
    "./recommendations.js?v=11",
    "./mealplan.js?v=11",
    "./shopping.js?v=11",
    "./planner-ui.js?v=11",
    "./training.js?v=11",
    "./training-plans.js?v=11",
    "./training-extra-ui.js?v=11",
    "./training-hero.jpg",
    "./training-ui.js?v=11",
    "./progress.js?v=11",
    "./progress-ui.js?v=11",
    "./routines.js?v=11",
    "./routines-ui.js?v=11",
    "./dashboard.js?v=11",
    "./dashboard-ui.js?v=11",
    "./update.js?v=11"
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
