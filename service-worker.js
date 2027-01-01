const CACHE_NAME = "glow-and-grow-v12";
const CACHE_PREFIX = "glow-and-grow-";

const APP_FILES = [
    "./",
    "./index.html",
    "./nutrition.css?v=12",
    "./recipes.css?v=12",
    "./planner.css?v=12",
    "./training.css?v=12",
    "./progress.css?v=12",
    "./routines.css?v=12",
    "./dashboard.css?v=12",
    "./database.js?v=12",
    "./app.js?v=12",
    "./nutrition.js?v=12",
    "./nutrition-ui.js?v=12",
    "./recipes.js?v=12",
    "./recipe-import.js?v=12",
    "./recipes-ui.js?v=12",
    "./wellness.js?v=12",
    "./recommendations.js?v=12",
    "./mealplan.js?v=12",
    "./shopping.js?v=12",
    "./planner-ui.js?v=12",
    "./training.js?v=12",
    "./training-plans.js?v=12",
    "./training-extra-ui.js?v=12",
    "./training-hero.jpg",
    "./training-ui.js?v=12",
    "./progress.js?v=12",
    "./progress-ui.js?v=12",
    "./routines.js?v=12",
    "./routines-ui.js?v=12",
    "./dashboard.js?v=12",
    "./dashboard-ui.js?v=12",
    "./update.js?v=12"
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
