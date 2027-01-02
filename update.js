const GlowUpdate = (() => {

    const CURRENT_VERSION = "1.2.2";

    let availableVersion = null;
    let checking = false;

    // Versionsnummern vergleichen
    function isNewerVersion(remote, local) {

        const remoteParts = remote.split(".").map(Number);
        const localParts = local.split(".").map(Number);

        const length = Math.max(
            remoteParts.length,
            localParts.length
        );

        for (let i = 0; i < length; i++) {

            const a = remoteParts[i] || 0;
            const b = localParts[i] || 0;

            if (a > b) return true;
            if (a < b) return false;

        }

        return false;

    }

    // Nach neuen Updates suchen
    async function checkForUpdate(manual = false) {

        if (checking) return;

        checking = true;

        setStatus("Suche nach Updates …");

        try {

            const response = await fetch(

                "./version.json?t=" + Date.now(),

                { cache: "no-store" }

            );

            if (!response.ok) {

                throw new Error(
                    "Versionsprüfung fehlgeschlagen."
                );

            }

            const latest = await response.json();

            if (
                typeof latest.version !== "string" ||
                !/^\d+(\.\d+)*$/.test(latest.version)
            ) {

                throw new Error(
                    "Ungültige Versionsnummer."
                );

            }

            if (
                isNewerVersion(
                    latest.version,
                    CURRENT_VERSION
                )
            ) {

                availableVersion = latest;

                showUpdate(latest);

                setStatus(
                    "Version " + latest.version +
                    " ist verfügbar."
                );

            } else {

                availableVersion = null;

                hideUpdate();

                setStatus(
                    "Deine App ist auf dem neuesten Stand. ♡"
                );

                if (manual) {

                    alert(
                        "Du verwendest bereits die aktuellste Version."
                    );

                }

            }

        } catch (error) {

            console.error(
                "Update-Prüfung:",
                error
            );

            setStatus(
                "Updates konnten momentan nicht geprüft werden."
            );

            if (manual) {

                alert(
                    "Bitte überprüfe deine Internetverbindung."
                );

            }

        } finally {

            checking = false;

        }

    }

    // Status anzeigen
    function setStatus(message) {

        const element = document.getElementById(
            "updateStatus"
        );

        if (element) {

            element.textContent = message;

        }

    }

    // Update-Hinweis anzeigen
    function showUpdate(latest) {

        const banner = document.getElementById(
            "updateBanner"
        );

        const version = document.getElementById(
            "newVersionNumber"
        );

        const changes = document.getElementById(
            "updateChanges"
        );

        if (version) {

            version.textContent = latest.version;

        }

        if (changes) {

            changes.replaceChildren();

            if (Array.isArray(latest.changes)) {

                latest.changes.forEach(change => {

                    if (typeof change !== "string") return;

                    const item =
                        document.createElement("li");

                    item.textContent = change;

                    changes.appendChild(item);

                });

            }

        }

        if (banner) {

            banner.hidden = false;

        }

    }

    // Update-Hinweis ausblenden
    function hideUpdate() {

        const banner = document.getElementById(
            "updateBanner"
        );

        if (banner) {

            banner.hidden = true;

        }

    }

    // Neue Version laden
    async function installUpdate() {

        if (!availableVersion) {

            await checkForUpdate(true);

            if (!availableVersion) return;

        }

        const approved = confirm(

            "Möchtest du Glow & Grow jetzt aktualisieren?\n\n" +

            "Deine gespeicherten App-Daten werden dabei nicht gelöscht."

        );

        if (!approved) return;

        setStatus("Update wird geladen …");

        try {

            if ("serviceWorker" in navigator) {

                const registration =
                    await navigator.serviceWorker.getRegistration();

                if (registration) {

                    await registration.update();

                }

            }

        } catch (error) {

            console.error(
                "Service-Worker-Aktualisierung:",
                error
            );

        }

        // Neue Seite ohne alten URL-Cache laden
        const url = new URL(window.location.href);

        url.searchParams.set(
            "v",
            availableVersion.version
        );

        url.searchParams.set(
            "refresh",
            Date.now().toString()
        );

        window.location.replace(url.toString());

    }

    // Automatische Update-Prüfung starten
    function initialize() {

        const version = document.getElementById(
            "currentAppVersion"
        );

        if (version) {

            version.textContent = CURRENT_VERSION;

        }

        checkForUpdate();

        // Beim erneuten Öffnen prüfen
        document.addEventListener(
            "visibilitychange",
            () => {

                if (
                    document.visibilityState === "visible"
                ) {

                    checkForUpdate();

                }

            }
        );

        // Bei wiederhergestellter Internetverbindung prüfen
        window.addEventListener(
            "online",
            () => checkForUpdate()
        );

        // Bei geöffneter App alle 5 Minuten prüfen
        setInterval(
            () => {

                if (
                    document.visibilityState === "visible"
                ) {

                    checkForUpdate();

                }

            },
            5 * 60 * 1000
        );

    }

    document.addEventListener(
        "DOMContentLoaded",
        initialize
    );

    return {

        checkForUpdate,
        installUpdate,
        CURRENT_VERSION

    };

})();
