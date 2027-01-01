const GlowRoutines = (() => {

    const STORAGE_KEY = "wellnessRoutines";
    const LOG_KEY = "wellnessRoutineLog";

    const times = [
        "Morgens",
        "Mittags",
        "Nachmittags",
        "Abends",
        "Vor dem Schlafen",
        "Flexibel"
    ];

    const types = [
        "Supplement",
        "Gewohnheit"
    ];

    async function getRoutines() {

        return await GlowDB.load(STORAGE_KEY, []);

    }

    async function getLogs() {

        return await GlowDB.load(LOG_KEY, {});

    }

    async function saveRoutine(data) {

        const routines = await getRoutines();

        const name = String(data.name || "").trim();

        if (!name) {
            throw new Error("Bitte gib einen Namen ein.");
        }

        if (!types.includes(data.type)) {
            throw new Error("Ungültige Kategorie.");
        }

        const days = [...new Set(
            (data.days || [])
                .map(Number)
                .filter(day =>
                    Number.isInteger(day) &&
                    day >= 0 &&
                    day <= 6
                )
        )];

        if (!days.length) {
            throw new Error(
                "Bitte wähle mindestens einen Wochentag."
            );
        }

        const existing = routines.find(
            item => item.id === data.id
        );

        const routine = {

            id: existing?.id ||
                GlowWellness.createId(),

            name,

            type: data.type,

            dosage: String(data.dosage || "").trim(),

            time: times.includes(data.time)
                ? data.time
                : "Flexibel",

            days,

            notes: String(data.notes || "").trim(),

            active: data.active !== false,

            createdAt: existing?.createdAt ||
                new Date().toISOString(),

            startDate: existing?.startDate ||
                GlowWellness.dateKey(),

            updatedAt: new Date().toISOString()

        };

        const index = routines.findIndex(
            item => item.id === routine.id
        );

        if (index >= 0) {

            routines[index] = routine;

        } else {

            routines.push(routine);

        }

        await GlowDB.save(STORAGE_KEY, routines);

        return routine;

    }

    async function getRoutine(id) {

        const routines = await getRoutines();

        return routines.find(
            item => item.id === id
        ) || null;

    }

    async function toggleActive(id) {

        const routines = await getRoutines();

        const routine = routines.find(
            item => item.id === id
        );

        if (!routine) return;

        routine.active = !routine.active;

        await GlowDB.save(STORAGE_KEY, routines);

    }

    async function deleteRoutine(id) {

        const routines = await getRoutines();

        await GlowDB.save(

            STORAGE_KEY,

            routines.filter(
                item => item.id !== id
            )

        );

    }

    function isScheduled(routine, date) {

        const weekday = new Date(
            date + "T12:00:00"
        ).getDay();

        return routine.active &&

            date >= routine.startDate &&

            routine.days.includes(weekday);

    }

    async function getDay(date = GlowWellness.dateKey()) {

        const routines = await getRoutines();

        const logs = await getLogs();

        const completed = logs[date] || {};

        const items = routines

            .filter(routine =>
                isScheduled(routine, date)
            )

            .map(routine => ({

                ...routine,

                completed: Boolean(
                    completed[routine.id]
                ),

                completedAt:
                    completed[routine.id] || null

            }))

            .sort((a, b) =>

                times.indexOf(a.time) -
                times.indexOf(b.time)

            );

        const done = items.filter(
            item => item.completed
        ).length;

        return {

            date,

            items,

            total: items.length,

            done,

            percentage: items.length

                ? Math.round(
                    done / items.length * 100
                )

                : 0

        };

    }

    async function toggleCompleted(date, id) {

        if (date > GlowWellness.dateKey()) {

            throw new Error(
                "Zukünftige Routinen können noch nicht abgehakt werden."
            );

        }

        const routine = await getRoutine(id);

        if (!routine || !isScheduled(routine, date)) {

            throw new Error(
                "Diese Routine ist für den Tag nicht vorgesehen."
            );

        }

        const logs = await getLogs();

        if (!logs[date]) {

            logs[date] = {};

        }

        if (logs[date][id]) {

            delete logs[date][id];

        } else {

            logs[date][id] =
                new Date().toISOString();

        }

        await GlowDB.save(LOG_KEY, logs);

        return await getDay(date);

    }

    async function getWeek(
        date = GlowWellness.dateKey()
    ) {

        const dates =
            GlowWellness.getWeekDates(date);

        return await Promise.all(

            dates.map(day => getDay(day))

        );

    }

    async function getTodaySummary() {

        const day = await getDay();

        return {

            total: day.total,

            done: day.done,

            percentage: day.percentage,

            open: day.items.filter(
                item => !item.completed
            ),

            supplements: day.items.filter(
                item => item.type === "Supplement"
            ),

            habits: day.items.filter(
                item => item.type === "Gewohnheit"
            )

        };

    }

    return {

        times,

        types,

        getRoutines,

        getRoutine,

        saveRoutine,

        toggleActive,

        deleteRoutine,

        getDay,

        getWeek,

        toggleCompleted,

        getTodaySummary

    };

})();
