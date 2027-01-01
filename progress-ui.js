const GlowProgressUI = (() => {

    let selectedField = "weight";

    let selectedPeriod = 90;

    let editingDate = null;

    function root() {

        return document.getElementById("progress");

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

        if (
            value === null ||
            value === undefined
        ) {

            return "–";

        }

        return Number(value).toLocaleString(
            "de-DE",
            { maximumFractionDigits: 2 }
        );

    }

    function signed(value) {

        return (value > 0 ? "+" : "") +
            format(value);

    }

    function formatDate(date) {

        return new Date(
            date + "T12:00:00"
        ).toLocaleDateString("de-DE");

    }

    function shortDate(date) {

        return new Date(
            date + "T12:00:00"
        ).toLocaleDateString("de-DE", {

            day: "2-digit",

            month: "2-digit"

        });

    }

    function showError(error) {

        alert(error.message || String(error));

    }

    async function render() {

        const overview =
            await GlowProgress.getOverview();

        const goal =
            await GlowProgress.getGoalProgress();

        const entries =
            await GlowProgress.getMeasurements();

        const weight = overview.weight;

        root().innerHTML = `

            <h2 class="progress-title">
                My Glow Journey ♡
            </h2>

            <p class="muted">
                Fortschritt bedeutet mehr als eine Zahl auf der Waage.
            </p>

            <div class="progress-card progress-sage">

                <small>Dein aktuelles Gewicht</small>

                <div class="progress-big">

                    ${weight
                        ? format(weight.latest.value) + " kg"
                        : "Noch offen"}

                </div>

                ${weight

                    ? `<p>

                        Zuletzt gemessen am

                        ${formatDate(weight.latest.date)}

                       </p>`

                    : `<p>
                        Erfasse deinen ersten Messwert.
                       </p>`

                }

                ${goal ? `

                    <div class="progress-track">

                        <span style="width:${goal.progress}%"></span>

                    </div>

                    <div class="progress-goal-labels">

                        <span>
                            Start: ${format(goal.start)} kg
                        </span>

                        <span>
                            Ziel: ${format(goal.goal)} kg
                        </span>

                    </div>

                    <p>

                        ${goal.reached

                            ? "Dein hinterlegtes Gewichtsziel ist erreicht."

                            : "Noch " +
                              format(goal.remaining) +
                              " kg bis zu deinem Wunschgewicht."

                        }

                    </p>

                ` : ""}

            </div>

            <div class="progress-grid">

                <div class="progress-card">

                    <small>Gesamtveränderung</small>

                    <div class="progress-number">

                        ${weight
                            ? signed(weight.difference) + " kg"
                            : "–"}

                    </div>

                    <small>Seit erster Messung</small>

                </div>

                <div class="progress-card">

                    <small>Wunschgewicht</small>

                    <div class="progress-number">

                        ${goal
                            ? format(goal.goal) + " kg"
                            : "–"}

                    </div>

                    <small>Dein persönliches Ziel</small>

                </div>

            </div>

            <button class="primary"

                onclick="GlowProgressUI.openEditor().catch(alert)">

                + Messwerte erfassen

            </button>

            <div class="progress-card">

                <h3>Deine Entwicklung</h3>

                <select id="progressField">

                    ${Object.entries(
                        GlowProgress.fields
                    ).map(([key, field]) => `

                        <option

                            value="${key}"

                            ${key === selectedField
                                ? "selected"
                                : ""}>

                            ${esc(field.label)}

                        </option>

                    `).join("")}

                </select>

                <div class="progress-periods">

                    ${[
                        [30, "30 Tage"],
                        [90, "3 Monate"],
                        [365, "1 Jahr"],
                        [0, "Gesamt"]
                    ].map(([days, label]) => `

                        <button

                            class="${days === selectedPeriod
                                ? "selected"
                                : ""}"

                            onclick="GlowProgressUI.changePeriod(${days}).catch(alert)">

                            ${label}

                        </button>

                    `).join("")}

                </div>

                <div id="progressChart"></div>

            </div>

            <h3 class="progress-heading">
                Meine Körpermaße
            </h3>

            <div class="progress-card">

                ${Object.entries(
                    GlowProgress.fields
                ).filter(
                    ([key]) => key !== "weight"
                ).map(([key, field]) => {

                    const stats = overview[key];

                    return `

                        <button

                            class="progress-measurement-row"

                            data-progress-field="${key}">

                            <div>

                                <strong>
                                    ${esc(field.label)}
                                </strong>

                                <small>

                                    ${stats

                                        ? formatDate(
                                            stats.latest.date
                                          )

                                        : "Noch nicht erfasst"}

                                </small>

                            </div>

                            <div class="progress-measurement-value">

                                <strong>

                                    ${stats

                                        ? format(stats.latest.value) +
                                          " " + field.unit

                                        : "–"}

                                </strong>

                                <small>

                                    ${stats

                                        ? signed(stats.difference) +
                                          " " + field.unit

                                        : ""}

                                </small>

                            </div>

                        </button>

                    `;

                }).join("")}

            </div>

            <h3 class="progress-heading">
                Messhistorie
            </h3>

            ${entries.length

                ? entries.slice(0, 5)
                    .map(entryHTML)
                    .join("")

                : `<div class="progress-card">

                    <p class="muted">
                        Noch keine Messwerte gespeichert.
                    </p>

                   </div>`

            }

            ${entries.length > 5

                ? `<button

                    class="progress-outline"

                    onclick="GlowProgressUI.renderHistory().catch(alert)">

                    Alle Messungen anzeigen

                   </button>`

                : ""

            }

        `;

        document.getElementById("progressField")

            .onchange = event => {

                selectedField = event.target.value;

                renderChart().catch(showError);

            };

        root().querySelectorAll("[data-progress-field]")

            .forEach(button => {

                button.onclick = async () => {

                    selectedField =
                        button.dataset.progressField;

                    await render();

                    document.getElementById(
                        "progressChart"
                    ).scrollIntoView({

                        behavior: "smooth",

                        block: "center"

                    });

                };

            });

        bindEntryActions();

        await renderChart();

    }

    function entryHTML(entry) {

        return `

            <div class="progress-card">

                <div class="progress-entry-header">

                    <strong>

                        ${formatDate(entry.date)}

                    </strong>

                    <button

                        data-progress-edit="${esc(entry.date)}">

                        ✎

                    </button>

                    <button

                        data-progress-delete="${esc(entry.id)}">

                        ×

                    </button>

                </div>

                <div class="progress-entry-values">

                    ${Object.entries(
                        GlowProgress.fields
                    ).filter(([key]) =>

                        entry[key] !== null &&
                        entry[key] !== undefined

                    ).map(([key, field]) => `

                        <div>

                            <small>
                                ${esc(field.label)}
                            </small>

                            <strong>

                                ${format(entry[key])}

                                ${esc(field.unit)}

                            </strong>

                        </div>

                    `).join("")}

                </div>

                ${entry.notes

                    ? `<p class="progress-notes">

                        ${esc(entry.notes)}

                       </p>`

                    : ""}

            </div>

        `;

    }

    function bindEntryActions() {

        root().querySelectorAll("[data-progress-edit]")

            .forEach(button => {

                button.onclick = () =>

                    openEditor(
                        button.dataset.progressEdit
                    ).catch(showError);

            });

        root().querySelectorAll("[data-progress-delete]")

            .forEach(button => {

                button.onclick = () =>

                    remove(
                        button.dataset.progressDelete
                    ).catch(showError);

            });

    }

    async function changePeriod(days) {

        selectedPeriod = days;

        await render();

    }

    async function renderChart() {

        const field = selectedField;

        const period = selectedPeriod;

        const history = field === "weight"

            ? await GlowProgress.getWeightTrend(
                period || null
              )

            : await GlowProgress.getHistory(
                field,
                period || null
              );

        const target = document.getElementById(
            "progressChart"
        );

        if (
            !target ||
            field !== selectedField ||
            period !== selectedPeriod
        ) return;

        if (!history.length) {

            target.innerHTML = `

                <p class="muted progress-empty">

                    Für diesen Zeitraum liegen noch keine Messwerte vor.

                </p>

            `;

            return;

        }

        const unit =
            GlowProgress.fields[field].unit;

        const width = 340;

        const height = 190;

        const left = 43;

        const right = 12;

        const top = 15;

        const bottom = 25;

        const values = history.flatMap(item =>

            item.average === undefined

                ? [item.value]

                : [item.value, item.average]

        );

        const min = Math.min(...values);

        const max = Math.max(...values);

        const margin = Math.max(
            0.5,
            (max - min) * 0.15
        );

        const lower = Math.max(
            0,
            min - margin
        );

        const upper = max + margin;

        const firstDate = new Date(
            history[0].date + "T12:00:00"
        ).getTime();

        const lastDate = new Date(
            history[history.length - 1].date +
            "T12:00:00"
        ).getTime();

        function x(date) {

            if (firstDate === lastDate) {

                return (left + width - right) / 2;

            }

            const time = new Date(
                date + "T12:00:00"
            ).getTime();

            return left +

                (time - firstDate) /

                (lastDate - firstDate) *

                (width - left - right);

        }

        function y(value) {

            return height - bottom -

                (value - lower) /

                (upper - lower) *

                (height - top - bottom);

        }

        const points = history.map(item =>

            x(item.date) + "," + y(item.value)

        ).join(" ");

        const trend = field === "weight"

            ? history.map(item =>

                x(item.date) + "," +
                y(item.average)

              ).join(" ")

            : "";

        const grid = Array.from(

            { length: 5 },

            (_, index) => {

                const value = lower +

                    (upper - lower) *

                    index / 4;

                return `

                    <line

                        x1="${left}"

                        y1="${y(value)}"

                        x2="${width - right}"

                        y2="${y(value)}"

                        stroke="#E5DAD4"

                        stroke-dasharray="3 4"/>

                    <text

                        x="${left - 7}"

                        y="${y(value) + 4}"

                        text-anchor="end"

                        font-size="10"

                        fill="#806F68">

                        ${format(
                            GlowWellness.round(value)
                        )}

                    </text>

                `;

            }

        ).join("");

        target.innerHTML = `

            <svg

                class="progress-chart"

                viewBox="0 0 ${width} ${height}"

                role="img"

                aria-label="Verlauf der Messwerte in ${esc(unit)}">

                ${grid}

                <polyline

                    points="${points}"

                    fill="none"

                    stroke="#B78386"

                    stroke-width="2"

                    stroke-linejoin="round"/>

                ${trend ? `

                    <polyline

                        points="${trend}"

                        fill="none"

                        stroke="#929D80"

                        stroke-width="3"

                        stroke-linejoin="round"/>

                ` : ""}

                ${history.map(item => `

                    <circle

                        cx="${x(item.date)}"

                        cy="${y(item.value)}"

                        r="3.5"

                        fill="#B78386">

                        <title>

                            ${formatDate(item.date)}

                            ·

                            ${format(item.value)}

                            ${esc(unit)}

                        </title>

                    </circle>

                `).join("")}

                <text

                    x="${left}"

                    y="${height - 5}"

                    font-size="10"

                    fill="#806F68">

                    ${shortDate(history[0].date)}

                </text>

                ${history.length > 1 ? `

                    <text

                        x="${width - right}"

                        y="${height - 5}"

                        text-anchor="end"

                        font-size="10"

                        fill="#806F68">

                        ${shortDate(
                            history[history.length - 1].date
                        )}

                    </text>

                ` : ""}

            </svg>

            <div class="progress-chart-legend">

                <span>

                    <i class="progress-dot rose"></i>

                    Messwerte

                </span>

                ${field === "weight" ? `

                    <span>

                        <i class="progress-dot sage"></i>

                        7-Tage-Durchschnitt

                    </span>

                ` : ""}

            </div>

            ${field === "weight" ? `

                <p class="muted">

                    Der Durchschnitt berücksichtigt deine
                    tatsächlich erfassten Gewichte der
                    vergangenen sieben Kalendertage.

                </p>

            ` : ""}

        `;

    }

    async function openEditor(
        date = GlowWellness.dateKey()
    ) {

        editingDate = date;

        const existing =
            await GlowProgress.getMeasurement(date);

        root().innerHTML = `

            <button

                class="progress-back"

                onclick="GlowProgressUI.cancelEditor()">

                ‹ Zurück

            </button>

            <h2>Meine Messwerte</h2>

            <p class="muted">

                Du entscheidest selbst, welche Werte
                du dokumentieren möchtest.

            </p>

            <form id="progressForm">

                <div class="progress-card">

                    <label>Datum</label>

                    <input

                        type="date"

                        id="measurementDate"

                        max="${GlowWellness.dateKey()}"

                        value="${esc(date)}"

                        required>

                </div>

                <div class="progress-card">

                    <h3>Körpergewicht</h3>

                    <label>Gewicht in kg</label>

                    <input

                        type="number"

                        id="measurement-weight"

                        min="0.1"

                        step="any"

                        inputmode="decimal"

                        value="${esc(existing?.weight)}"

                        placeholder="Optional">

                </div>

                <div class="progress-card">

                    <h3>Körpermaße</h3>

                    <div class="progress-input-grid">

                        ${Object.entries(
                            GlowProgress.fields
                        ).filter(([key]) =>

                            key !== "weight"

                        ).map(([key, field]) => `

                            <div>

                                <label>

                                    ${esc(field.label)}

                                    (${esc(field.unit)})

                                </label>

                                <input

                                    type="number"

                                    id="measurement-${key}"

                                    min="0.1"

                                    step="any"

                                    inputmode="decimal"

                                    value="${esc(existing?.[key])}"

                                    placeholder="Optional">

                            </div>

                        `).join("")}

                    </div>

                </div>

                <div class="progress-card">

                    <label>Persönliche Notizen</label>

                    <textarea

                        id="measurementNotes"

                        rows="3"

                        placeholder="Wie fühlst du dich heute?">${esc(existing?.notes)}</textarea>

                </div>

                <button

                    class="primary"

                    type="submit">

                    Messwerte speichern

                </button>

            </form>

        `;

        document.getElementById("measurementDate")

            .onchange = event => {

                if (event.target.value) {

                    const date = event.target.value;

                    if (

                        confirm(
                            "Messwerte für das ausgewählte Datum laden? Noch nicht gespeicherte Eingaben werden verworfen."
                        )

                    ) {

                        openEditor(date).catch(showError);

                    } else {

                        event.target.value = editingDate;

                    }

                }

            };

        document.getElementById("progressForm")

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

    async function save() {

        const data = {

            date: document.getElementById(
                "measurementDate"
            ).value,

            notes: document.getElementById(
                "measurementNotes"
            ).value

        };

        for (const key of Object.keys(
            GlowProgress.fields
        )) {

            data[key] = document.getElementById(
                "measurement-" + key
            ).value;

        }

        await GlowProgress.saveMeasurement(data);

        editingDate = null;

        await render();

    }

    function cancelEditor() {

        if (
            confirm("Ohne Speichern zurückkehren?")
        ) {

            editingDate = null;

            render().catch(showError);

        }

    }

    async function remove(id) {

        if (
            !confirm("Diese Messwerte löschen?")
        ) return;

        await GlowProgress.deleteMeasurement(id);

        await render();

    }

    async function renderHistory() {

        const entries =
            await GlowProgress.getMeasurements();

        root().innerHTML = `

            <button

                class="progress-back"

                onclick="GlowProgressUI.render().catch(alert)">

                ‹ Zurück

            </button>

            <h2>Meine Messhistorie</h2>

            ${entries.map(entryHTML).join("")}

        `;

        bindEntryActions();

    }

    return {

        render,

        renderChart,

        changePeriod,

        openEditor,

        cancelEditor,

        renderHistory

    };

})();
