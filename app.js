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

// Täglich wechselnde Motivation, unabhängig vom Profil und offline verfügbar.
const dailyMotivation = [
    "Heute ist eine neue Gelegenheit.",
    "Du musst nicht perfekt sein, um weiterzukommen.",
    "Kleine Schritte machen einen großen Unterschied.",
    "Du darfst stolz auf deinen Weg sein.",
    "Mach dir selbst heute etwas Gutes.",
    "Fortschritt beginnt mit einem kleinen Schritt.",
    "Auch eine Pause gehört zum Fortschritt.",
    "Dein Wohlbefinden verdient Zeit.",
    "Du kannst heute neu anfangen.",
    "Ein guter Tag beginnt mit Freundlichkeit zu dir selbst.",
    "Du bist mehr als eine Zahl.",
    "Jeder Tag bringt neue Möglichkeiten.",
    "Beständigkeit ist wertvoller als Perfektion.",
    "Deine Energie darf sich verändern.",
    "Nimm dir Zeit für das, was dir guttut.",
    "Ein kleiner Erfolg ist trotzdem ein Erfolg.",
    "Du darfst deine Ziele an deinen Alltag anpassen.",
    "Feiere, was du bereits geschafft hast.",
    "Du musst niemandem etwas beweisen.",
    "Heute zählt auch, was du für dich selbst tust.",
    "Gib dir dieselbe Geduld wie einem lieben Menschen.",
    "Dein Körper verdient Respekt.",
    "Ein neuer Tag, eine neue Chance.",
    "Du darfst auf dich hören.",
    "Manchmal ist weniger genau richtig.",
    "Jeder Anfang ist ein Erfolg.",
    "Deine Mühe zählt, auch wenn sie nicht sichtbar ist.",
    "Erholung ist kein Rückschritt.",
    "Stärke zeigt sich auch darin, Pausen zuzulassen.",
    "Freude an Bewegung ist ein Gewinn.",
    "Vertrau auf die kleinen Veränderungen.",
    "Ein guter Plan lässt Platz für das Leben.",
    "Du wächst an deinen Erfahrungen.",
    "Heute darf ganz anders aussehen als gestern.",
    "Es ist okay, wenn nicht alles nach Plan läuft.",
    "Stell dein Wohlbefinden an erste Stelle.",
    "Alles beginnt mit einer Entscheidung für dich.",
    "Deine eigenen Fortschritte sind genug.",
    "Gönn dir einen Moment zum Durchatmen.",
    "Du bist auf deinem eigenen Weg.",
    "Nicht jeder Schritt muss groß sein.",
    "Mach Platz für Dinge, die dich glücklich machen.",
    "Gib dir Raum zum Wachsen.",
    "Du darfst heute einfach zufrieden sein.",
    "Genieße die kleinen Dinge.",
    "Deine Routinen sollen dich unterstützen.",
    "Der Weg muss nicht gerade sein.",
    "Sei heute ein bisschen netter zu dir.",
    "Feiere deine Stärke, nicht deine Zahlen.",
    "Ein bisschen Bewegung kann Freude machen.",
    "Es zählt, dass du auf dich achtest.",
    "Du kannst jederzeit einen neuen Anfang machen.",
    "Du darfst langsam wachsen.",
    "Dein heutiges Ich verdient Anerkennung.",
    "Es geht um dich, nicht um einen Vergleich.",
    "Gute Gewohnheiten brauchen Zeit.",
    "Heute ist ein guter Tag, um dir zuzuhören.",
    "Erlaube dir, deine Erfolge zu genießen.",
    "Du darfst ausprobieren, was zu dir passt.",
    "Ein kleiner Schritt bleibt ein Schritt nach vorn.",
    "Du hast Zeit, deinen eigenen Rhythmus zu finden.",
    "Dein Wert hängt nicht von deiner Leistung ab."
];
function updateDailyMotivation(now = new Date()) {
    const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
    const index = ((day % dailyMotivation.length) + dailyMotivation.length) % dailyMotivation.length;
    const greeting = document.getElementById("greeting");
    if (greeting) greeting.textContent = dailyMotivation[index] + " ♡";
    const date = document.getElementById("today");
    if (date) date.textContent = now.toLocaleDateString("de-DE", {weekday:"long", day:"numeric", month:"long",year:"numeric"});
}
window.addEventListener("pageshow", () => updateDailyMotivation());
document.addEventListener("visibilitychange", () => {if (!document.hidden) updateDailyMotivation();});

// Dashboard aktualisieren
function updateDashboard() {
    updateDailyMotivation();
    if (!profile) return;

    const targets = profile.targets;

    function setText(id, value) {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = value;
        }
    }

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

            "Trainingspläne: " + info.trainingPlans + "\n" +
            "Läufe: " + info.runs + "\n" +
            "Rezepte: " + info.recipes + "\n" +
            "Verschlüsselte Finanzen: " + (info.hasFinance ? "Ja" : "Nein – vorhandene Finanzen bleiben erhalten") + "\n" +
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

            "Die aktuellen Daten werden durch die ausgewählte Datensicherung ersetzt. Falls die Sicherung keinen Finanztresor enthält, bleibt der vorhandene Finanztresor erhalten.\n\n" +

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
        await GlowRecipes.initializeDefaults();
    } catch (error) {
        console.error("Neue Kochbuch-Rezepte konnten nicht hinzugefügt werden:", error);
    }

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
