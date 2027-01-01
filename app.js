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

// Datensicherung herunterladen
async function downloadBackup() {
    const data = await GlowDB.exportData();

    const blob = new Blob(
        [JSON.stringify(data, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;

    link.download =
        "GlowAndGrow_Backup_" +
        new Date().toISOString().slice(0, 10) +
        ".json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// App initialisieren
async function initializeApp() {
    try {
        await loadProfile();
        updateDashboard();
    } catch (error) {
        console.error("Fehler beim Laden der App:", error);
        alert("Deine gespeicherten Daten konnten nicht geladen werden.");
    }
}

document.addEventListener(
    "DOMContentLoaded",
    initializeApp
);
