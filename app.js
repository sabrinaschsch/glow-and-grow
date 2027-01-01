let profile = null;

// Persönliches Profil laden
async function loadProfile() {
    profile = await GlowDB.load("profile", null);
    return profile;
}

// Persönliches Profil speichern
async function saveProfile(data) {
    await GlowDB.save("profile", data);
    profile = data;
    updateDashboard();
}

// Energiebedarf berechnen
function calculateTargets(data) {
    const weight = Number(data.weight);
    const height = Number(data.height);
    const age = Number(data.age);
    const activity = Number(data.activity);

    if (
        !Number.isFinite(weight) || weight <= 0 ||
        !Number.isFinite(height) || height <= 0 ||
        !Number.isFinite(age) || age < 18 ||
        !Number.isFinite(activity) || activity < 1
    ) {
        throw new Error("Bitte überprüfe deine Angaben.");
    }

    // Mifflin-St.-Jeor-Formel für Frauen
    const bmr = 10 * weight + 6.25 * height - 5 * age - 161;

    const tdee = bmr * activity;

    let calories = tdee;

    if (data.goal === "lose") {
        calories = tdee * 0.85;
    }

    if (data.goal === "gain") {
        calories = tdee * 1.05;
    }

    calories = Math.round(calories);

    const protein = Math.round(
        calories * 0.30 / 4
    );

    const fat = Math.round(
        calories * 0.30 / 9
    );

    const carbs = Math.round(
        (calories - protein * 4 - fat * 9) / 4
    );

    return {
        bmr: Math.round(bmr),
        tdee: Math.round(tdee),
        calories: calories,
        protein: protein,
        fat: fat,
        carbs: carbs,
        fiber: 30
    };
}

// Dashboard aktualisieren
function updateDashboard() {
    if (!profile) return;

    const targets = profile.targets;

    function setText(id, value) {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = value;
        }
    }

    setText(
        "greeting",
        "Hey " + (profile.name || "") + ", schön, dass du da bist! ♡"
    );

    if (!targets) return;

    setText("calorieTarget", targets.calories);
    setText("proteinTarget", targets.protein);
    setText("carbsTarget", targets.carbs);
    setText("fatTarget", targets.fat);
    setText("fiberTarget", targets.fiber);
}

// Verbleibende Nährwerte berechnen
function calculateRemaining(consumed, targets) {
    const remaining = {};

    for (const key of [
        "calories",
        "protein",
        "carbs",
        "fat",
        "fiber"
    ]) {
        remaining[key] = Math.round(
            (Number(targets[key]) || 0) -
            (Number(consumed[key]) || 0)
        );
    }

    return remaining;
}

// Persönliche Ernährungsempfehlung
function getNutritionTip(consumed, targets) {
    const remaining = calculateRemaining(
        consumed,
        targets
    );

    if (remaining.protein > 25) {
        return "Eine eiweißreiche Mahlzeit könnte dir helfen, dein Eiweißziel zu erreichen.";
    }

    if (remaining.fiber > 10) {
        return "Gemüse, Hülsenfrüchte oder Vollkornprodukte könnten deine Ballaststoffaufnahme ergänzen.";
    }

    if (remaining.calories < 0) {
        return "Dein Kalorienrichtwert ist heute erreicht. Orientiere dich weiterhin an Hunger und Sättigung.";
    }

    return "Achte heute auf eine ausgewogene Ernährung und ausreichend Erholung.";
}


/* =========================================
   DATENSICHERUNG
   ========================================= */

// Datum und Uhrzeit formatieren
function formatBackupDate(value) {

    if (!value) {
        return "Noch keine";
    }

    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) {
        return "Unbekannt";
    }

    return date.toLocaleString("de-DE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    }) + " Uhr";

}


// Datensicherungsinformationen aktualisieren
async function updateBackupInfo() {

    const lastBackup = await GlowDB.getLastBackup();

    const lastRestore = await GlowDB.getLastRestore();

    const backupElement = document.getElementById(
        "lastBackupDate"
    );

    const restoreElement = document.getElementById(
        "lastRestoreDate"
    );

    if (backupElement) {

        backupElement.textContent =
            formatBackupDate(lastBackup);

    }

    if (restoreElement) {

        restoreElement.textContent =
            formatBackupDate(lastRestore);

    }

}


// Datensicherung herunterladen
async function downloadBackup() {

    try {

        const data = await GlowDB.exportData();

        const blob = new Blob(

            [JSON.stringify(data, null, 2)],

            { type: "application/json" }

        );

        const date = new Date();

        const dateString = [

            date.getFullYear(),

            String(date.getMonth() + 1)
                .padStart(2, "0"),

            String(date.getDate())
                .padStart(2, "0")

        ].join("-");

        const timeString = [

            String(date.getHours())
                .padStart(2, "0"),

            String(date.getMinutes())
                .padStart(2, "0"),

            String(date.getSeconds())
                .padStart(2, "0")

        ].join("-");

        const filename =

            "GlowAndGrow_Backup_" +

            dateString + "_" +

            timeString +

            ".json";

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;

        link.download = filename;

        document.body.appendChild(link);

        link.click();

        link.remove();

        setTimeout(() => {

            URL.revokeObjectURL(url);

        }, 60000);

        await GlowDB.markBackupCreated(
            data.exportedAt
        );

        await updateBackupInfo();

        alert(

            "Deine Datensicherung wurde erstellt. ♡\n\n" +

            "Bitte überprüfe, ob die Datei in deinen Downloads oder in der Dateien-App gespeichert wurde."

        );

    } catch (error) {

        console.error(
            "Fehler bei der Datensicherung:",
            error
        );

        alert(

            "Die Datensicherung konnte nicht vollständig abgeschlossen werden.\n\n" +

            error.message

        );

    }

}


/* =========================================
   DATEN WIEDERHERSTELLEN
   ========================================= */

// Dateiauswahl öffnen
function selectBackupFile() {

    const input = document.getElementById(
        "backupFileInput"
    );

    if (!input) {

        alert(
            "Die Dateiauswahl ist noch nicht eingerichtet."
        );

        return;

    }

    input.value = "";

    input.click();

}


// Sicherungsdatei einlesen
async function restoreBackup(event) {

    const input = event.target;

    const file = input.files?.[0];

    if (!file) {
        return;
    }

    try {

        if (!file.name.toLowerCase().endsWith(".json")) {

            throw new Error(

                "Bitte wähle eine Glow & Grow Datensicherung im JSON-Format aus."

            );

        }

        // Datei einlesen
        const text = await file.text();

        let backup;

        try {

            backup = JSON.parse(text);

        } catch {

            throw new Error(

                "Die Datei konnte nicht gelesen werden oder ist beschädigt."

            );

        }

        // Datensicherung prüfen
        GlowDB.validateBackup(backup);

        const info = GlowDB.getBackupInfo(
            backup
        );

        // Vorschau der enthaltenen Daten
        const preview =

            "DATENSICHERUNG WIEDERHERSTELLEN\n\n" +

            "Erstellt am: " +

            formatBackupDate(info.exportedAt) +

            "\n\n" +

            "Enthaltene Daten:\n\n" +

            "Persönliches Profil: " +

            (info.hasProfile ? "Ja" : "Nein") +

            "\n" +

            "Erfasste Ernährungstage: " +

            info.nutritionDays +

            "\n" +

            "Lebensmitteleinträge: " +

            info.nutritionEntries +

            "\n" +

            "Favoriten: " +

            info.favorites +

            "\n" +

            "Eigene Lebensmittel: " +

            info.customFoods +

            "\n" +

            "Gespeicherte Datenbereiche: " +

            info.dataFields +

            "\n\n" +

            "Möchtest du diese Datensicherung wiederherstellen?";

        const approved = confirm(preview);

        if (!approved) {
            return;
        }

        // Zusätzliche Sicherheitsabfrage
        const finalApproval = confirm(

            "ACHTUNG!\n\n" +

            "Alle aktuell gespeicherten Daten werden durch die ausgewählte Datensicherung ersetzt.\n\n" +

            "Wenn du deine aktuellen Daten behalten möchtest, brich jetzt ab und erstelle zuerst eine neue Datensicherung.\n\n" +

            "Möchtest du wirklich fortfahren?"

        );

        if (!finalApproval) {
            return;
        }

        // Datensicherung importieren
        await GlowDB.importData(backup);

        alert(

            "Deine Daten wurden erfolgreich wiederhergestellt. ♡\n\n" +

            "Glow & Grow wird jetzt neu geladen."

        );

        window.location.reload();

    } catch (error) {

        console.error(
            "Fehler bei der Wiederherstellung:",
            error
        );

        alert(

            "Die Datensicherung konnte nicht wiederhergestellt werden.\n\n" +

            error.message

        );

    } finally {

        input.value = "";

    }

}


// Dateiauswahl vorbereiten
function initializeBackupControls() {

    const input = document.getElementById(
        "backupFileInput"
    );

    if (input) {

        input.addEventListener(
            "change",
            restoreBackup
        );

    }

}


/* =========================================
   APP INITIALISIEREN
   ========================================= */

async function initializeApp() {

    try {

        await loadProfile();

        updateDashboard();

    } catch (error) {

        console.error(
            "Fehler beim Laden der App:",
            error
        );

        alert(

            "Deine gespeicherten Daten konnten nicht geladen werden."

        );

    }

    try {

        initializeBackupControls();

        await updateBackupInfo();

    } catch (error) {

        console.error(

            "Fehler beim Laden der Datensicherungsinformationen:",

            error

        );

    }

}

document.addEventListener(

    "DOMContentLoaded",

    initializeApp

);
