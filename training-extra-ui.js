const GlowTrainingExtras = (() => {
    const root = () => document.getElementById("training");
    const esc = value => String(value ?? "").replace(/[&<>"']/g, ch =>
        ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[ch]);
    const fmt = value => Number(value).toLocaleString("de-DE", {maximumFractionDigits: 2});
    const date = value => new Date(value + "T12:00:00").toLocaleDateString("de-DE");
    const back = label => `<button class="training-back" id="extraBack" type="button">‹ ${label}</button>`;
    const error = e => alert(e.message || String(e));
    const on = (id, handler) => {
        const element = document.getElementById(id);
        if (element) element.onclick = async () => {
            element.disabled = true;
            try { await handler(); } catch (e) { error(e); }
            finally { element.disabled = false; }
        };
    };
    let planDraft = null;

    function overviewHTML(plans, runs) {
        const last = runs[0];
        return `
            <div class="training-feature training-plan-hero">
                <div class="training-feature-photo" role="img" aria-label="Hanteln und Trainingsmatte in einem hellen Fitnessstudio"></div>
                <div class="training-feature-content">
                    <h3>Mein Trainingsplan</h3>
                    <p class="muted">Dein persönliches Ganzkörpertraining – mit deinen Übungen, Sätzen und Gewichten.</p>
                    <button class="primary" id="openPlans">${plans.length ? "Meine Pläne ansehen" : "+ Ersten Plan erstellen"}</button>
                    ${plans.length ? `<small>${plans.length} ${plans.length === 1 ? "gespeicherter Plan" : "gespeicherte Pläne"}</small>` : ""}
                </div>
            </div>
            <div class="training-card training-running-card">
                <div class="training-session-row">
                    <div><h3>🏃🏼‍♀️ Laufen</h3>
                    <p class="muted">${last ? `Letzter Lauf: ${fmt(last.run.distance)} km · ${GlowRunning.pace(last.run.distance,last.run.seconds)} min/km` : "Strecke, Zeit und Fortschritte deiner Läufe."}</p></div>
                </div>
                <button class="primary secondary" id="openRuns">Meine Läufe ansehen</button>
                <button class="training-outline" id="quickRun">+ Lauf eintragen</button>
            </div>`;
    }

    function bindOverview(plans) {
        on("openPlans", () => plans.length ? renderPlans() : editPlan());
        on("openRuns", renderRuns);
        on("quickRun", () => openRun());
    }

    async function renderPlans() {
        const plans = await GlowTrainingPlans.getPlans();
        root().innerHTML = `${back("Training")}<h2>Meine Trainingspläne</h2>
            <div class="training-feature-photo training-photo-wide" role="img" aria-label="Hanteln und Trainingsmatte im Fitnessstudio"></div>
            <p class="muted">Stelle deine Pläne selbst zusammen. Beim Training kannst du jedes Gewicht und jede Wiederholung anpassen.</p>
            <button class="primary" id="newPlan">+ Trainingsplan erstellen</button>
            ${plans.length ? plans.map((plan, i) => `<article class="training-card plan-card">
                <h3>${esc(plan.name)}</h3>
                <p class="muted">${plan.exercises.length} Übungen · ${plan.exercises.reduce((sum,e)=>sum+e.sets,0)} Sätze</p>
                ${plan.notes ? `<p class="training-notes">${esc(plan.notes)}</p>` : ""}
                ${plan.exercises.map(exercise => `<div class="training-history-set"><span>${esc(exercise.name)}</span><strong>${exercise.sets} × ${exercise.reps}${exercise.weight !== null ? " · "+fmt(exercise.weight)+" kg" : ""}</strong></div>`).join("")}
                <button class="primary" data-start-plan="${i}">Training starten</button>
                <div class="training-grid"><button class="training-outline" data-edit-plan="${i}">Bearbeiten</button><button class="training-outline" data-delete-plan="${i}">Löschen</button></div>
            </article>`).join("") : '<div class="training-card"><p class="muted">Du hast noch keinen Trainingsplan angelegt.</p></div>'}`;
        on("extraBack", GlowTrainingUI.render);
        on("newPlan", () => editPlan());
        bindIndex("start-plan", plans, plan => GlowTrainingUI.openPlan(plan));
        bindIndex("edit-plan", plans, editPlan);
        bindIndex("delete-plan", plans, async plan => {
            if (confirm("Trainingsplan löschen? Bereits erfasste Trainings bleiben erhalten.")) {
                await GlowTrainingPlans.removePlan(plan.id);
                await renderPlans();
            }
        });
    }

    function bindIndex(action, items, handler) {
        root().querySelectorAll("[data-"+action+"]").forEach(button => button.onclick = async () => {
            button.disabled = true;
            try { await handler(items[Number(button.getAttribute("data-"+action))]); }
            catch (e) { error(e); } finally { button.disabled = false; }
        });
    }

    async function editPlan(plan = null) {
        planDraft = plan ? structuredClone(plan) : {name:"", notes:"", exercises: [{name:"", sets:3, reps:10, weight:""}]};
        const historyNames = await GlowTraining.getExerciseNames();
        root().innerHTML = `${back("Trainingspläne")}<h2>${plan ? "Plan bearbeiten" : "Neuer Trainingsplan"}</h2>
            <form id="planForm">
                <div class="training-card">
                    <label for="planName">Name</label><input id="planName" maxlength="120" placeholder="z. B. Ganzkörper A" value="${esc(planDraft.name)}" required>
                    <label for="planNotes">Notizen (optional)</label><textarea id="planNotes" maxlength="2000" rows="2" placeholder="Was möchtest du für diesen Plan festhalten?">${esc(planDraft.notes)}</textarea>
                </div>
                <h3>Deine Übungen</h3>
                <p class="muted">Das Startgewicht ist optional. Bei späteren Trainings werden die zuletzt erfassten Gewichte vorgeschlagen.</p>
                <datalist id="planExerciseNames">${historyNames.map(name=>`<option value="${esc(name)}"></option>`).join("")}</datalist>
                <div id="planExercises"></div>
                <button class="primary secondary" type="button" id="addPlanExercise">+ Übung hinzufügen</button>
                <button class="primary" type="submit">Plan speichern</button>
            </form>`;
        on("extraBack", async () => {
            if (confirm("Plan ohne Speichern verlassen?")) await renderPlans();
        });
        on("addPlanExercise", () => {
            if (planDraft.exercises.length >= 40) throw new Error("Maximal 40 Übungen pro Plan.");
            planDraft.exercises.push({name:"", sets:3, reps:10, weight:""});
            renderPlanExercises();
        });
        renderPlanExercises();
        document.getElementById("planForm").onsubmit = async ev => {
            ev.preventDefault();
            const btn = ev.currentTarget.querySelector('[type=submit]');
            btn.disabled = true;
            try {
                planDraft.name = document.getElementById("planName").value;
                planDraft.notes = document.getElementById("planNotes").value;
                await GlowTrainingPlans.savePlan(planDraft);
                planDraft = null;
                await renderPlans();
            } catch (e) {error(e);} finally {btn.disabled = false;}
        };
    }

    function renderPlanExercises() {
        const target = document.getElementById("planExercises");
        target.innerHTML = planDraft.exercises.map((exc,i) => `<div class="training-card plan-exercise">
            <div class="training-session-row"><strong>Übung ${i+1}</strong><button type="button" aria-label="Übung entfernen" data-remove-exercise="${i}">×</button></div>
            <label for="planExerciseName${i}">Übungsname</label><input id="planExerciseName${i}" list="planExerciseNames" maxlength="120" data-field="name" data-index="${i}" placeholder="z. B. Beinpresse" value="${esc(exc.name)}" required>
            <div class="plan-input-grid">
                <label>Sätze<input type="number" min="1" max="30" step="1" data-field="sets" data-index="${i}" value="${esc(exc.sets)}" required></label>
                <label>Wdh.<input type="number" min="1" max="1000" step="1" data-field="reps" data-index="${i}" value="${esc(exc.reps)}" required></label>
                <label>Start (kg)<input type="number" min="0" step="any" data-field="weight" data-index="${i}" value="${esc(exc.weight)}" placeholder="Optional"></label>
            </div>
        </div>`).join("");
        target.querySelectorAll("input[data-field]").forEach(input => input.oninput = () => {
            planDraft.exercises[Number(input.dataset.index)][input.dataset.field] = input.value;
        });
        target.querySelectorAll("[data-remove-exercise]").forEach(button => button.onclick = () => {
            if (planDraft.exercises.length === 1) return error("Mindestens eine Übung muss vorhanden sein.");
            planDraft.exercises.splice(Number(button.dataset.removeExercise),1);
            renderPlanExercises();
        });
    }

    async function renderRuns() {
        const runs = await GlowRunning.getRuns();
        const month = GlowWellness.dateKey().slice(0,7);
        const thisMonth = runs.filter(run => run.date.startsWith(month));
        const first = runs[0];
        const best = GlowRunning.getBestTimes(runs);
        root().innerHTML = `${back("Training")}<h2>🏃🏼‍♀️ Meine Läufe</h2>
            <div class="training-card training-sage">
                <small>Diesen Monat</small>
                <div class="training-number">${fmt(thisMonth.reduce((sum,r)=>sum+r.run.distance,0))} km</div>
                <p>${thisMonth.length} ${thisMonth.length===1?"Lauf":"Läufe"} · ${GlowRunning.duration(thisMonth.reduce((sum,r)=>sum+r.run.seconds,0))} Gesamtzeit</p>
            </div>
            <div class="training-grid">
                <div class="training-card"><small>Letzte Strecke</small><div class="training-number">${first ? fmt(first.run.distance)+" km" : "–"}</div><small>${first ? date(first.date) : "Noch kein Lauf"}</small></div>
                <div class="training-card"><small>Letzte Pace</small><div class="training-number">${first ? GlowRunning.pace(first.run.distance,first.run.seconds) : "–"}</div><small>min/km</small></div>
            </div>
            <button class="primary" id="addRun">+ Lauf erfassen</button>
            <div class="training-card"><h3>Meine Bestzeiten</h3><p class="muted">Verglichen werden nur Läufe mit exakt derselben eingetragenen Strecke.</p>
            ${best.length ? best.map(item=>`<div class="training-history-set"><span>${fmt(item.distance)} km · ${item.count} Läufe</span><strong>${GlowRunning.duration(item.best.seconds)}</strong></div>`).join("") : '<p class="muted">Sobald du eine Strecke mindestens zweimal gelaufen bist, erscheint hier deine Bestzeit.</p>'}
            </div>
            <h3 class="training-heading">Laufhistorie</h3>
            ${runs.length ? runs.map((session,i)=>`<div class="training-card">
                <div class="training-session-row"><div><strong>${fmt(session.run.distance)} km</strong><small>${date(session.date)} · ${GlowRunning.duration(session.run.seconds)}</small></div>
                <button aria-label="Lauf bearbeiten" data-edit-run="${i}">✎</button><button aria-label="Lauf löschen" data-delete-run="${i}">×</button></div>
                <p class="muted">Pace: ${GlowRunning.pace(session.run.distance,session.run.seconds)} min/km ${session.run.pulse ? " · Ø "+session.run.pulse+" bpm" : ""}</p>
                ${session.notes ? `<p class="training-notes">${esc(session.notes)}</p>` : ""}
            </div>`).join("") : '<p class="muted">Noch keine Läufe erfasst.</p>'}`;
        on("extraBack", GlowTrainingUI.render);
        on("addRun", () => openRun());
        bindIndex("edit-run", runs, run => openRun(run.id));
        bindIndex("delete-run", runs, async run => {
            if (confirm("Diesen Lauf löschen?")) {await GlowTraining.deleteSession(run.id); await renderRuns();}
        });
    }

    async function openRun(id = null) {
        const session = id ? await GlowTraining.getSession(id) : null;
        if (id && (!session || session.type !== "Laufen" || !session.run)) throw new Error("Lauf nicht gefunden.");
        const run = session?.run || {};
        root().innerHTML = `${back("Meine Läufe")}<h2>${id?"Lauf bearbeiten":"Lauf erfassen"}</h2>
            <form id="runForm"><div class="training-card">
              <label for="runDate">Datum</label><input id="runDate" type="date" max="${GlowWellness.dateKey()}" value="${esc(session?.date || GlowWellness.dateKey())}" required>
              <label for="runDistance">Strecke (km)</label><input id="runDistance" type="number" min="0.01" max="1000" step="any" value="${esc(run.distance)}" placeholder="z. B. 5,2" required>
              <label>Laufzeit</label>
              <div class="plan-input-grid">
                <label>Std.<input id="runHours" type="number" min="0" max="168" step="1" value="${Math.floor((run.seconds||0)/3600)}" required></label>
                <label>Min.<input id="runMinutes" type="number" min="0" max="59" step="1" value="${Math.floor((run.seconds||0)%3600/60)}" required></label>
                <label>Sek.<input id="runSeconds" type="number" min="0" max="59" step="1" value="${(run.seconds||0)%60}" required></label>
              </div>
              <div class="run-pace-preview"><small>Durchschnittliche Pace</small><strong id="runPace">–</strong><small>min/km</small></div>
              <label for="runPulse">Ø Puls (optional)</label><input id="runPulse" type="number" min="1" max="300" step="1" value="${esc(run.pulse)}" placeholder="bpm">
              <label for="runNotes">Notizen (optional)</label><textarea id="runNotes" rows="3" maxlength="2000">${esc(session?.notes)}</textarea>
            </div><button class="primary" type="submit">Lauf speichern</button></form>`;
        on("extraBack", async () => {if (confirm("Lauf ohne Speichern verlassen?")) await renderRuns();});
        const val = id => document.getElementById(id).value;
        const seconds = () => Number(val("runHours"))*3600+Number(val("runMinutes"))*60+Number(val("runSeconds"));
        const preview = () => document.getElementById("runPace").textContent = GlowRunning.pace(Number(val("runDistance")),seconds());
        ["runDistance","runHours","runMinutes","runSeconds"].forEach(id=>document.getElementById(id).oninput=preview);
        preview();
        document.getElementById("runForm").onsubmit = async ev => {
            ev.preventDefault();
            const btn = ev.currentTarget.querySelector('[type=submit]');
            btn.disabled=true;
            try {
                await GlowRunning.saveRun({id,date:val("runDate"),distance:val("runDistance"),seconds:seconds(),pulse:val("runPulse"),notes:val("runNotes")});
                await renderRuns();
            } catch(e) {error(e);} finally {btn.disabled=false;}
        };
    }
    return {overviewHTML, bindOverview, renderPlans, renderRuns, openRun};
})();
