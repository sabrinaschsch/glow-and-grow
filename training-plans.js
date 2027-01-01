/* Personal plans and running records. No preset workouts. */
const GlowTrainingPlans = (() => {
    const key = "trainingPlans";
    async function getPlans() {
        return await GlowDB.load(key, []);
    }
    function normalizePlan(data) {
        const name = String(data.name || "").trim();
        if (!name || name.length > 120) throw new Error("Bitte gib deinem Plan einen Namen (max. 120 Zeichen).");
        if (!Array.isArray(data.exercises) || !data.exercises.length || data.exercises.length > 40) {
            throw new Error("Bitte füge 1 bis 40 Übungen hinzu.");
        }
        const exercises = data.exercises.map(item => {
            const name = String(item.name || "").trim();
            const sets = Number(item.sets), reps = Number(item.reps);
            const weight = item.weight === "" || item.weight == null ? null : Number(item.weight);
            if (!name || name.length > 120 || !Number.isInteger(sets) || sets < 1 || sets > 30 ||
                !Number.isInteger(reps) || reps < 1 || reps > 1000 ||
                (weight !== null && (!Number.isFinite(weight) || weight < 0))) {
                throw new Error("Bitte prüfe Übungsnamen, Sätze, Wiederholungen und Gewichte.");
            }
            return {name, sets, reps, weight};
        });
        return {name, notes: String(data.notes || "").trim().slice(0, 2000), exercises};
    }
    async function savePlan(data) {
        const fields = normalizePlan(data);
        const plans = await getPlans();
        const previous = plans.find(plan => plan.id === data.id);
        if (data.id && !previous) throw new Error("Der Trainingsplan wurde nicht gefunden.");
        const plan = {...fields, id: previous?.id || GlowWellness.createId(),
            createdAt: previous?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString()};
        await GlowDB.save(key, [...plans.filter(item => item.id !== plan.id), plan]);
        return plan;
    }
    async function removePlan(id) {
        await GlowDB.save(key, (await getPlans()).filter(plan => plan.id !== id));
    }
    async function prepareSession(plan) {
        const exercises = await Promise.all(plan.exercises.map(async exercise => {
            const history = await GlowTraining.getExerciseHistory(exercise.name);
            const previous = history[0]?.sets || [];
            return {name: exercise.name, sets: Array.from({length: exercise.sets}, (_, i) => ({
                reps: exercise.reps,
                weight: previous[i]?.weight ?? previous.at(-1)?.weight ?? exercise.weight ?? ""
            }))};
        }));
        return {date: GlowWellness.dateKey(), type: "Krafttraining", notes: "", duration: "", exercises, planId: plan.id, planName: plan.name};
    }
    return {getPlans, normalizePlan, savePlan, removePlan, prepareSession};
})();

const GlowRunning = (() => {
    function normalize(data) {
        const distance = Number(data.distance);
        const seconds = Number(data.seconds);
        const pulse = data.pulse == null || data.pulse === "" ? null : Number(data.pulse);
        if (!Number.isFinite(distance) || distance <= 0 || distance > 1000 ||
            !Number.isInteger(seconds) || seconds <= 0 || seconds > 604800 ||
            (pulse !== null && (!Number.isInteger(pulse) || pulse <= 0 || pulse > 300))) {
            throw new Error("Bitte prüfe Strecke, Laufzeit und optionalen Durchschnittspuls.");
        }
        return {distance, seconds, pulse};
    }
    function pace(distance, seconds) {
        if (!(distance > 0) || !(seconds > 0)) return "–";
        const value = Math.round(seconds / distance);
        return Math.floor(value / 60) + ":" + String(value % 60).padStart(2, "0");
    }
    function duration(seconds) {
        const s = Math.round(seconds || 0);
        const hours = Math.floor(s / 3600);
        return (hours ? hours + ":" : "") + String(Math.floor(s % 3600 / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
    }
    async function getRuns() {
        return (await GlowTraining.getSessions()).filter(session => session.type === "Laufen" && session.run);
    }
    async function saveRun(data) {
        const run = normalize(data);
        return GlowTraining.saveSession({...data, type: "Laufen", duration: run.seconds / 60, run, exercises: []});
    }
    function getBestTimes(runs) {
        const groups = new Map();
        for (const {run, date} of runs) {
            const entries = groups.get(run.distance) || [];
            entries.push({...run, date});
            groups.set(run.distance, entries);
        }
        return [...groups.entries()].filter(([, entries]) => entries.length >= 2)
            .sort(([a],[b]) => a-b).map(([distance, entries]) => ({
                distance, count: entries.length, best: entries.reduce((a,b) => a.seconds <= b.seconds ? a : b)
            }));
    }
    return {normalize, pace, duration, getRuns, saveRun, getBestTimes};
})();
