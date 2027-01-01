const GlowTrainingUI = (() => {

    let draft = null;

    let exerciseNames = [];

    function root() {

        return document.getElementById("training");

    }

    function esc(value) {

        return String(value ?? "")

            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");

    }

    function format(value) {

        return Number(value || 0).toLocaleString(
            "de-DE",
            { maximumFractionDigits: 2 }
        );

    }

    function formatDate(date) {

        return new Date(
            date + "T12:00:00"
        ).toLocaleDateString("de-DE");

    }

    function relativeDate(date) {

        const today = GlowWellness.dateKey();

        if (date === today) {
            return "Heute";
        }

        if (
            date === GlowWellness.addDays(today, -1)
        ) {
            return "Gestern";
        }

        return formatDate(date);

    }

    function showError(error) {

        alert(error.message || String(error));

    }

    function bindActions() {

        root().querySelectorAll("[data-training-action]")

            .forEach(button => {

                button.onclick = async () => {

                    button.disabled = true;

                    try {

                        const id = button.dataset.id;

                        switch (button.dataset.trainingAction) {

                            case "edit":

                                await openEditor(id);

                                break;

                            case "delete":

                                await removeSession(id);

                                break;

                            case "exercise":

                                await openExercise(id);

                                break;

                        }

                    } catch (error) {

                        showError(error);

                    } finally {

                        button.disabled = false;

                    }

                };

            });

    }

    async function render() {

        const last =
            await GlowTraining.getLastTraining();

        const week =
            await GlowTraining.getWeekStats();

        const exercises =
            await GlowTraining.getExerciseOverview();

        const sessions =
            await GlowTraining.getSessions();

        const dates = GlowWellness.getWeekDates();
        const plans = await GlowTrainingPlans.getPlans();
        const runs = await GlowRunning.getRuns();

        root().innerHTML = `

            <h2 class="training-title">
                Strong & Balanced ♡
            </h2>

            <p class="muted">
                Jeder Schritt zählt.
            </p>

            <div class="training-card training-sage">

                <small>Dein letztes Training</small>

                <h2>

                    ${last
                        ? esc(last.planName || last.type)
                        : "Bereit für dein erstes Training?"}

                </h2>

                <p>

                    ${last

                        ? esc(relativeDate(last.date)) +

                            (last.duration
                                ? " · " + format(last.duration) + " Minuten"
                                : "")

                        : "Hier erscheint deine letzte Trainingseinheit."

                    }

                </p>

            </div>

            <div class="training-grid">

                <div class="training-card">

                    <small>Diese Woche</small>

                    <div class="training-number">
                        ${week.count}
                    </div>

                    <small>Trainingseinheiten</small>

                </div>

                <div class="training-card">

                    <small>Trainingszeit</small>

                    <div class="training-number">
                        ${format(week.duration)} min
                    </div>

                    <small>Diese Woche</small>

                </div>

            </div>

            <div class="training-card">

                <h3>Deine Trainingswoche</h3>

                <div class="training-week">

                    ${dates.map((date, index) => `

                        <div>

                            <small>
                                ${["Mo","Di","Mi","Do","Fr","Sa","So"][index]}
                            </small>

                            <span class="training-day

                                ${week.activeDays.includes(date)
                                    ? "completed"
                                    : ""}">

                                ${week.activeDays.includes(date)
                                    ? "✓"
                                    : "·"}

                            </span>

                        </div>

                    `).join("")}

                </div>

            </div>

            <button class="primary"

                onclick="GlowTrainingUI.openEditor().catch(alert)">

                + Training erfassen

            </button>

            ${GlowTrainingExtras.overviewHTML(plans, runs)}

            <h3 class="training-heading">
                Mein Krafttraining
            </h3>

            <p class="muted">
                Deine zuletzt verwendeten Gewichte und Bestleistungen.
            </p>

            ${exercises.length

                ? exercises.map(exercise => `

                    <button class="training-card training-exercise-card"

                        data-training-action="exercise"

                        data-id="${esc(exercise.name)}">

                        <div>

                            <strong>
                                ${esc(exercise.name)}
                            </strong>

                            <small>

                                Zuletzt:

                                ${format(exercise.last.maxWeight)} kg

                                ·

                                ${formatDate(exercise.last.date)}

                            </small>

                        </div>

                        <div class="training-best">

                            <strong>
                                ${format(exercise.bestWeight)} kg
                            </strong>

                            <small>Bestleistung</small>

                        </div>

                    </button>

                `).join("")

                : `<div class="training-card">

                    <p class="muted">
                        Erfasse bei deinem nächsten Krafttraining
                        deine Übungen und Gewichte.
                        Deine Fortschritte erscheinen anschließend hier.
                    </p>

                   </div>`

            }

            <button class="primary secondary"

                onclick="GlowTrainingUI.openStrength().catch(alert)">

                + Krafttraining erfassen

            </button>

            <h3 class="training-heading">
                Trainingshistorie
            </h3>

            ${sessions.length

                ? sessions.slice(0, 5).map(sessionHTML).join("")

                : `<div class="training-card">
                    <p class="muted">
                        Noch keine Trainingseinheiten erfasst.
                    </p>
                   </div>`

            }

            ${sessions.length > 5

                ? `<button class="training-outline"

                    onclick="GlowTrainingUI.renderHistory().catch(alert)">

                    Alle Trainingseinheiten anzeigen

                   </button>`

                : ""

            }

        `;

        bindActions();
        GlowTrainingExtras.bindOverview(plans);

    }

    function sessionHTML(session) {

        return `

            <div class="training-card">

                <div class="training-session-row">

                    <div>

                        <strong>${esc(session.planName || session.type)}</strong>

                        <small>

                            ${formatDate(session.date)}

                            ${session.duration
                                ? " · " + format(session.duration) + " min"
                                : ""}

                        </small>

                    </div>

                    <button

                        data-training-action="edit"

                        data-id="${esc(session.id)}">

                        ✎

                    </button>

                    <button

                        data-training-action="delete"

                        data-id="${esc(session.id)}">

                        ×

                    </button>

                </div>

                ${session.run ? `<p class="muted">${format(session.run.distance)} km · ${GlowRunning.pace(session.run.distance, session.run.seconds)} min/km</p>` : ""}

                ${(session.exercises || []).length

                    ? `<p class="muted">

                        ${session.exercises.length} Kraftübungen

                       </p>`

                    : ""

                }

                ${session.notes

                    ? `<p class="training-notes">

                        ${esc(session.notes)}

                       </p>`

                    : ""

                }

            </div>

        `;

    }

    async function openStrength() {

        await openEditor(null, "Krafttraining");

    }

    async function openEditor(id = null, type = "Sonstiges", plan = null) {

        const existing = id

            ? await GlowTraining.getSession(id)

            : null;

        if (id && !existing) {
            throw new Error("Training nicht gefunden.");
        }

        if (existing?.type === "Laufen" || type === "Laufen") return GlowTrainingExtras.openRun(id);

        draft = plan ? await GlowTrainingPlans.prepareSession(plan) : existing

            ? JSON.parse(JSON.stringify(existing))

            : {

                id: null,

                date: GlowWellness.dateKey(),

                type,

                duration: "",

                notes: "",

                exercises: []

            };

        exerciseNames =
            await GlowTraining.getExerciseNames();

        renderEditor();

    }

    async function openPlan(plan) {
        await openEditor(null, "Krafttraining", plan);
    }

    function renderEditor() {

        root().innerHTML = `

            <button class="training-back"

                onclick="GlowTrainingUI.cancelEditor()">

                ‹ Zurück

            </button>

            <h2>

                ${draft.id
                    ? "Training bearbeiten"
                    : esc(draft.planName || "Training erfassen")}

            </h2>

            <form id="trainingForm">

                <div class="training-card">

                    <label>Datum</label>

                    <input

                        type="date"

                        id="trainingDate"

                        max="${GlowWellness.dateKey()}"

                        value="${esc(draft.date)}"

                        required>

                    <label>Trainingsart</label>

                    <select id="trainingType" ${draft.planId ? "disabled" : ""}>

                        ${GlowTraining.types.filter(type => type !== "Laufen").map(type => `

                            <option

                                value="${esc(type)}"

                                ${type === draft.type
                                    ? "selected"
                                    : ""}>

                                ${esc(type)}

                            </option>

                        `).join("")}

                    </select>

                    <label>Dauer in Minuten (optional)</label>

                    <input

                        type="number"

                        id="trainingDuration"

                        min="0"

                        step="1"

                        value="${esc(draft.duration)}"

                        placeholder="z. B. 60">

                    <label>Notizen (optional)</label>

                    <textarea

                        id="trainingNotes"

                        rows="3"

                        placeholder="Wie lief dein Training?">${esc(draft.notes)}</textarea>

                </div>

                ${draft.planId ? `<p class="muted">Die letzten Gewichte sind als Vorschlag übernommen. Bitte trage die tatsächlich absolvierten Sätze und Gewichte ein.</p>` : ""}
                <h3>Kraftübungen (optional)</h3>

                <p class="muted">
                    Erfasse einzelne Sätze, Wiederholungen und Gewichte.
                    Bei Übungen mit dem eigenen Körpergewicht kannst du
                    0 kg eintragen.
                </p>

                <datalist id="trainingExerciseNames">

                    ${exerciseNames.map(name => `

                        <option value="${esc(name)}"></option>

                    `).join("")}

                </datalist>

                <div id="trainingExercises"></div>

                <button

                    type="button"

                    class="primary secondary"

                    onclick="GlowTrainingUI.addExercise()">

                    + Übung hinzufügen

                </button>

                <button

                    class="primary"

                    type="submit">

                    Training speichern

                </button>

            </form>

        `;

        renderExercises();

        document.getElementById("trainingForm")

            .onsubmit = async event => {

                event.preventDefault();

                const button =
                    event.currentTarget.querySelector(
                        'button[type="submit"]'
                    );

                button.disabled = true;

                try {

                    await save();

                } catch (error) {

                    showError(error);

                } finally {

                    button.disabled = false;

                }

            };

    }

    function renderExercises() {

        const target = document.getElementById(
            "trainingExercises"
        );

        target.innerHTML = draft.exercises.map(
            (exercise, index) => `

                <div class="training-card">

                    <div class="training-session-row">

                        <strong>Übung ${index + 1}</strong>

                        <button

                            type="button"

                            onclick="GlowTrainingUI.removeExercise(${index})">

                            ×

                        </button>

                    </div>

                    <label>Übungsname</label>

                    <input

                        list="trainingExerciseNames"

                        value="${esc(exercise.name)}"

                        placeholder="z. B. Beinpresse"

                        oninput="GlowTrainingUI.changeName(${index}, this.value)"

                        onchange="GlowTrainingUI.showPrevious(${index}).catch(alert)"

                        required>

                    <p class="muted"

                        id="trainingPrevious${index}">

                    </p>

                    <button

                        type="button"

                        class="training-outline"

                        onclick="GlowTrainingUI.copyPrevious(${index}).catch(alert)">

                        Letzte Sätze übernehmen

                    </button>

                    <div class="training-set-row training-set-labels">

                        <small>Satz</small>

                        <small>Wdh.</small>

                        <small>Gewicht (kg)</small>

                        <span></span>

                    </div>

                    ${exercise.sets.map((set, setIndex) => `

                        <div class="training-set-row">

                            <span>${setIndex + 1}</span>

                            <input

                                type="number"

                                min="1"

                                step="1"

                                value="${esc(set.reps)}"

                                oninput="GlowTrainingUI.changeSet(${index}, ${setIndex}, 'reps', this.value)"

                                required>

                            <input

                                type="number"

                                min="0"

                                step="any"

                                value="${esc(set.weight)}"

                                oninput="GlowTrainingUI.changeSet(${index}, ${setIndex}, 'weight', this.value)"

                                required>

                            <button

                                type="button"

                                onclick="GlowTrainingUI.removeSet(${index}, ${setIndex})">

                                ×

                            </button>

                        </div>

                    `).join("")}

                    <button

                        type="button"

                        class="training-outline"

                        onclick="GlowTrainingUI.addSet(${index})">

                        + Satz hinzufügen

                    </button>

                </div>

            `
        ).join("");

        draft.exercises.forEach((exercise, index) => {

            if (exercise.name) {

                showPrevious(index).catch(console.error);

            }

        });

    }

    function addExercise() {

        draft.exercises.push({

            name: "",

            sets: [
                { reps: 12, weight: 0 }
            ]

        });

        renderExercises();

    }

    function removeExercise(index) {

        draft.exercises.splice(index, 1);

        renderExercises();

    }

    function changeName(index, name) {

        draft.exercises[index].name = name;

    }

    function changeSet(index, setIndex, field, value) {

        draft.exercises[index].sets[setIndex][field] = value;

    }

    function addSet(index) {

        const sets = draft.exercises[index].sets;

        const previous = sets[sets.length - 1];

        sets.push({

            reps: previous?.reps || 12,

            weight: previous?.weight || 0

        });

        renderExercises();

    }

    function removeSet(index, setIndex) {

        const sets = draft.exercises[index].sets;

        if (sets.length <= 1) {

            alert("Mindestens ein Satz muss vorhanden sein.");

            return;

        }

        sets.splice(setIndex, 1);

        renderExercises();

    }

    async function showPrevious(index) {

        const exercise = draft?.exercises[index];

        if (!exercise) return;

        const name = exercise.name;

        const history =
            await GlowTraining.getExerciseHistory(name);

        const previous = history.find(
            item => item.sessionId !== draft?.id
        );

        const target = document.getElementById(
            "trainingPrevious" + index
        );

        if (
            !target ||
            draft?.exercises[index] !== exercise ||
            exercise.name !== name
        ) return;

        target.textContent = previous

            ? "Zuletzt: " +

                previous.sets.map(set =>
                    set.reps + " × " + format(set.weight) + " kg"
                ).join(" · ")

            : "Noch keine früheren Gewichte erfasst.";

    }

    async function copyPrevious(index) {

        const exercise = draft.exercises[index];

        const history =
            await GlowTraining.getExerciseHistory(
                exercise.name
            );

        const previous = history.find(
            item => item.sessionId !== draft.id
        );

        if (!previous) {

            alert("Für diese Übung gibt es noch keine früheren Sätze.");

            return;

        }

        if (
            !confirm(
                "Die aktuell eingegebenen Sätze durch die letzten gespeicherten Sätze ersetzen?"
            )
        ) return;

        exercise.sets = JSON.parse(
            JSON.stringify(previous.sets)
        );

        renderExercises();

    }

    async function save() {

        draft.date = document.getElementById(
            "trainingDate"
        ).value;

        draft.type = document.getElementById(
            "trainingType"
        ).value;

        draft.duration = document.getElementById(
            "trainingDuration"
        ).value;

        draft.notes = document.getElementById(
            "trainingNotes"
        ).value;

        await GlowTraining.saveSession(draft);

        draft = null;

        await render();

    }

    function cancelEditor() {

        if (
            confirm("Training ohne Speichern verlassen?")
        ) {

            draft = null;

            render().catch(showError);

        }

    }

    async function removeSession(id) {

        if (
            !confirm("Diese Trainingseinheit löschen?")
        ) return;

        await GlowTraining.deleteSession(id);

        await render();

    }

    async function renderHistory() {

        const sessions =
            await GlowTraining.getSessions();

        root().innerHTML = `

            <button class="training-back"

                onclick="GlowTrainingUI.render().catch(alert)">

                ‹ Zurück

            </button>

            <h2>Meine Trainingshistorie</h2>

            ${sessions.map(sessionHTML).join("")}

        `;

        bindActions();

    }

    function chartHTML(history) {

        const values = [...history].reverse();

        if (!values.length) return "";

        const width = 300;
        const height = 145;
        const padding = 22;

        const max = Math.max(
            1,
            ...values.map(item => item.maxWeight)
        );

        const min = Math.min(
            ...values.map(item => item.maxWeight)
        );

        const lower = Math.max(0, min - 5);
        const upper = Math.max(lower + 5, max + 5);

        const points = values.map((item, index) => ({

            x: values.length === 1

                ? width / 2

                : padding +

                    index /

                    (values.length - 1) *

                    (width - padding * 2),

            y: height - padding -

                (item.maxWeight - lower) /

                (upper - lower) *

                (height - padding * 2)

        }));

        return `

            <svg

                viewBox="0 0 ${width} ${height}"

                class="training-chart"

                role="img"

                aria-label="Verlauf des höchsten Gewichts je Training">

                <line

                    x1="${padding}"

                    y1="${height - padding}"

                    x2="${width - padding}"

                    y2="${height - padding}"

                    stroke="#E5DAD4"/>

                <polyline

                    points="${points.map(
                        point => point.x + "," + point.y
                    ).join(" ")}"

                    fill="none"

                    stroke="#929D80"

                    stroke-width="3"

                    stroke-linejoin="round"/>

                ${points.map((point, index) => `

                    <circle

                        cx="${point.x}"

                        cy="${point.y}"

                        r="4"

                        fill="#929D80">

                        <title>

                            ${formatDate(values[index].date)}

                            ·

                            ${format(values[index].maxWeight)} kg

                        </title>

                    </circle>

                `).join("")}

            </svg>

            <div class="training-chart-labels">

                <small>
                    ${formatDate(values[0].date)}
                </small>

                <small>
                    ${formatDate(values[values.length - 1].date)}
                </small>

            </div>

        `;

    }

    async function openExercise(name) {

        const stats =
            await GlowTraining.getExerciseStats(name);

        if (!stats) return;

        const difference =
            stats.last.maxWeight -
            stats.first.maxWeight;

        root().innerHTML = `

            <button class="training-back"

                onclick="GlowTrainingUI.render().catch(alert)">

                ‹ Zurück

            </button>

            <h2>${esc(name)}</h2>

            <div class="training-card training-sage">

                <small>Persönliche Bestleistung</small>

                <div class="training-number">

                    ${format(stats.bestWeight)} kg

                </div>

                <p>

                    ${stats.sessions} dokumentierte Trainingseinheiten

                </p>

            </div>

            <div class="training-grid">

                <div class="training-card">

                    <small>Letztes Gewicht</small>

                    <div class="training-number">

                        ${format(stats.last.maxWeight)} kg

                    </div>

                </div>

                <div class="training-card">

                    <small>Seit erster Erfassung</small>

                    <div class="training-number">

                        ${difference > 0 ? "+" : ""}

                        ${format(difference)} kg

                    </div>

                </div>

            </div>

            <div class="training-card">

                <h3>Dein Gewichtsverlauf</h3>

                <p class="muted">
                    Höchstes verwendetes Gewicht je Training
                </p>

                ${chartHTML(stats.history.slice(0, 30))}

            </div>

            <h3>Deine bisherigen Sätze</h3>

            ${stats.history.map(item => `

                <div class="training-card">

                    <strong>

                        ${formatDate(item.date)}

                    </strong>

                    ${item.sets.map((set, index) => `

                        <div class="training-history-set">

                            <span>Satz ${index + 1}</span>

                            <strong>

                                ${set.reps} × ${format(set.weight)} kg

                            </strong>

                        </div>

                    `).join("")}

                    <p class="muted">

                        Trainingsvolumen:

                        ${format(item.volume)} kg

                    </p>

                </div>

            `).join("")}

        `;

    }

    return {

        render,

        openEditor,
        openPlan,

        openStrength,

        addExercise,

        removeExercise,

        changeName,

        changeSet,

        addSet,

        removeSet,

        showPrevious,

        copyPrevious,

        cancelEditor,

        renderHistory,

        openExercise

    };

})();
