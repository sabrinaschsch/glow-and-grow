const GlowRoutinesUI = (() => {

    let selectedDate = GlowWellness.dateKey();

    function root() {

        return document.getElementById("routinesPage");

    }

    function esc(value) {

        return String(value ?? "")

            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");

    }

    function showError(error) {

        alert(error.message || String(error));

    }

    async function render(date = selectedDate) {

        selectedDate = date;

        const day = await GlowRoutines.getDay(date);

        const week = await GlowRoutines.getWeek(date);

        const today = GlowWellness.dateKey();

        root().innerHTML = `

            <button class="routine-back"
                onclick="showPage('more')">

                ‹ Zurück

            </button>

            <h2 class="routine-title">

                My Daily Rituals ♡

            </h2>

            <p class="muted">

                Kleine Gewohnheiten, die dir guttun.

            </p>

            <div class="routine-card routine-sage">

                <small>Deine täglichen Routinen</small>

                <div class="routine-big">

                    ${day.done} / ${day.total}

                </div>

                <div class="routine-progress">

                    <span style="width:${day.percentage}%"></span>

                </div>

                <p>

                    ${day.total === 0

                        ? "Noch keine Routinen geplant."

                        : day.done === day.total

                            ? "Alle geplanten Routinen erledigt."

                            : (day.total - day.done) +
                              " Routinen noch offen."

                    }

                </p>

            </div>

            <div class="routine-date">

                <button

                    onclick="GlowRoutinesUI.changeDay(-1).catch(alert)">

                    ‹

                </button>

                <strong>

                    ${date === today

                        ? "Heute"

                        : esc(GlowWellness.formatDate(date))}

                </strong>

                <button

                    onclick="GlowRoutinesUI.changeDay(1).catch(alert)">

                    ›

                </button>

            </div>

            <div class="routine-week">

                ${week.map((item, index) => `

                    <button

                        class="${item.date === date ? "selected" : ""}"

                        onclick="GlowRoutinesUI.render('${item.date}').catch(alert)">

                        <small>

                            ${["Mo","Di","Mi","Do","Fr","Sa","So"][index]}

                        </small>

                        <span class="routine-week-circle

                            ${item.total > 0 &&
                              item.done === item.total
                                ? "complete"
                                : ""}">

                            ${item.total > 0 &&
                              item.done === item.total

                                ? "✓"

                                : new Date(
                                    item.date + "T12:00:00"
                                  ).getDate()}

                        </span>

                    </button>

                `).join("")}

            </div>

            <h3>Meine Supplemente</h3>

            ${renderGroup(
                day.items.filter(
                    item => item.type === "Supplement"
                ),
                date > today
            )}

            <button class="primary secondary"

                onclick="GlowRoutinesUI.openEditor(null, 'Supplement').catch(alert)">

                + Supplement hinzufügen

            </button>

            <h3 class="routine-heading">

                Meine Gewohnheiten

            </h3>

            ${renderGroup(
                day.items.filter(
                    item => item.type === "Gewohnheit"
                ),
                date > today
            )}

            <button class="primary secondary"

                onclick="GlowRoutinesUI.openEditor(null, 'Gewohnheit').catch(alert)">

                + Gewohnheit hinzufügen

            </button>

            <button class="routine-outline"

                onclick="GlowRoutinesUI.renderManagement().catch(alert)">

                Meine Routinen verwalten

            </button>

        `;

        root().querySelectorAll("[data-routine-check]")

            .forEach(input => {

                input.onchange = async () => {

                    input.disabled = true;

                    try {

                        await GlowRoutines.toggleCompleted(

                            selectedDate,

                            input.dataset.routineCheck

                        );

                        await render();

                    } catch (error) {

                        input.checked = !input.checked;

                        showError(error);

                    } finally {

                        input.disabled = false;

                    }

                };

            });

    }

    function renderGroup(items, disabled) {

        if (!items.length) {

            return `

                <div class="routine-card">

                    <p class="muted">

                        Für diesen Tag ist noch nichts geplant.

                    </p>

                </div>

            `;

        }

        return `

            <div class="routine-card">

                ${items.map(item => `

                    <label class="routine-item

                        ${item.completed ? "completed" : ""}">

                        <input

                            type="checkbox"

                            data-routine-check="${esc(item.id)}"

                            ${item.completed ? "checked" : ""}

                            ${disabled ? "disabled" : ""}>

                        <div class="routine-item-content">

                            <strong>${esc(item.name)}</strong>

                            <small>

                                ${item.dosage
                                    ? esc(item.dosage) + " · "
                                    : ""}

                                ${esc(item.time)}

                            </small>

                            ${item.notes

                                ? `<small>${esc(item.notes)}</small>`

                                : ""}

                        </div>

                    </label>

                `).join("")}

            </div>

        `;

    }

    async function changeDay(direction) {

        await render(

            GlowWellness.addDays(
                selectedDate,
                direction
            )

        );

    }

    async function openEditor(
        id = null,
        type = "Supplement"
    ) {

        const existing = id

            ? await GlowRoutines.getRoutine(id)

            : null;

        if (id && !existing) {

            throw new Error("Routine nicht gefunden.");

        }

        const routine = existing || {

            name: "",

            type,

            dosage: "",

            time: "Morgens",

            days: [0,1,2,3,4,5,6],

            notes: "",

            active: true

        };

        root().innerHTML = `

            <button class="routine-back"

                onclick="GlowRoutinesUI.render().catch(alert)">

                ‹ Zurück

            </button>

            <h2>

                ${id ? "Routine bearbeiten" : "Neue Routine"}

            </h2>

            <form id="routineForm">

                <div class="routine-card">

                    <label>Kategorie</label>

                    <select id="routineType">

                        ${GlowRoutines.types.map(type => `

                            <option

                                value="${esc(type)}"

                                ${type === routine.type
                                    ? "selected"
                                    : ""}>

                                ${esc(type)}

                            </option>

                        `).join("")}

                    </select>

                    <label>Name</label>

                    <input

                        id="routineName"

                        required

                        value="${esc(routine.name)}"

                        placeholder="z. B. Magnesium oder Lesen">

                    <label>Menge / persönliches Ziel (optional)</label>

                    <input

                        id="routineDosage"

                        value="${esc(routine.dosage)}"

                        placeholder="z. B. 1 Kapsel oder 20 Minuten">

                    <label>Tageszeit</label>

                    <select id="routineTime">

                        ${GlowRoutines.times.map(time => `

                            <option

                                value="${esc(time)}"

                                ${time === routine.time
                                    ? "selected"
                                    : ""}>

                                ${esc(time)}

                            </option>

                        `).join("")}

                    </select>

                </div>

                <div class="routine-card">

                    <h3>Wiederholung</h3>

                    <div class="routine-day-options">

                        ${[
                            [1,"Mo"],
                            [2,"Di"],
                            [3,"Mi"],
                            [4,"Do"],
                            [5,"Fr"],
                            [6,"Sa"],
                            [0,"So"]
                        ].map(([day, label]) => `

                            <label>

                                <input

                                    type="checkbox"

                                    name="routineDays"

                                    value="${day}"

                                    ${routine.days.includes(day)
                                        ? "checked"
                                        : ""}>

                                <span>${label}</span>

                            </label>

                        `).join("")}

                    </div>

                </div>

                <div class="routine-card">

                    <label>Notizen (optional)</label>

                    <textarea

                        id="routineNotes"

                        rows="3"

                        placeholder="Persönliche Hinweise">${esc(routine.notes)}</textarea>

                </div>

                <button class="primary" type="submit">

                    Routine speichern

                </button>

            </form>

        `;

        document.getElementById("routineForm")

            .onsubmit = async event => {

                event.preventDefault();

                const button =
                    event.currentTarget.querySelector(
                        'button[type="submit"]'
                    );

                button.disabled = true;

                try {

                    const value = id =>
                        document.getElementById(id).value;

                    await GlowRoutines.saveRoutine({

                        id,

                        type: value("routineType"),

                        name: value("routineName"),

                        dosage: value("routineDosage"),

                        time: value("routineTime"),

                        notes: value("routineNotes"),

                        active: routine.active,

                        days: [...root().querySelectorAll(

                            'input[name="routineDays"]:checked'

                        )].map(input => Number(input.value))

                    });

                    await render();

                } catch (error) {

                    showError(error);

                } finally {

                    button.disabled = false;

                }

            };

    }

    async function renderManagement() {

        const routines = await GlowRoutines.getRoutines();

        root().innerHTML = `

            <button class="routine-back"

                onclick="GlowRoutinesUI.render().catch(alert)">

                ‹ Zurück

            </button>

            <h2>Meine Routinen verwalten</h2>

            ${routines.length

                ? routines.map(item => `

                    <div class="routine-card">

                        <small>${esc(item.type)}</small>

                        <h3>${esc(item.name)}</h3>

                        <p class="muted">

                            ${esc(item.dosage)}

                            ${item.dosage ? " · " : ""}

                            ${esc(item.time)}

                        </p>

                        <p class="muted">

                            ${item.active ? "Aktiv" : "Pausiert"}

                            ·

                            ${item.days.length} Tage pro Woche

                        </p>

                        <div class="routine-actions">

                            <button

                                data-action="edit"

                                data-id="${esc(item.id)}">

                                Bearbeiten

                            </button>

                            <button

                                data-action="toggle"

                                data-id="${esc(item.id)}">

                                ${item.active
                                    ? "Pausieren"
                                    : "Aktivieren"}

                            </button>

                            <button

                                data-action="delete"

                                data-id="${esc(item.id)}">

                                Löschen

                            </button>

                        </div>

                    </div>

                `).join("")

                : `<div class="routine-card">

                    <p class="muted">

                        Noch keine Routinen angelegt.

                    </p>

                   </div>`

            }

        `;

        root().querySelectorAll("[data-action]")

            .forEach(button => {

                button.onclick = async () => {

                    button.disabled = true;

                    try {

                        const id = button.dataset.id;

                        if (button.dataset.action === "edit") {

                            await openEditor(id);

                        }

                        if (button.dataset.action === "toggle") {

                            await GlowRoutines.toggleActive(id);

                            await renderManagement();

                        }

                        if (button.dataset.action === "delete") {

                            if (confirm("Diese Routine löschen?")) {

                                await GlowRoutines.deleteRoutine(id);

                                await renderManagement();

                            }

                        }

                    } catch (error) {

                        showError(error);

                    } finally {

                        button.disabled = false;

                    }

                };

            });

    }

    return {

        render,

        changeDay,

        openEditor,

        renderManagement

    };

})();
