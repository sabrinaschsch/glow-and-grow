const GlowTraining = (() => {

    const STORAGE_KEY = "trainingSessions";

    const types = [
        "Krafttraining",
        "Laufen",
        "Hyrox",
        "Crosstraining",
        "Cardio",
        "Spazieren",
        "Yoga & Pilates",
        "Sonstiges"
    ];

    async function getSessions() {

        const sessions = await GlowDB.load(
            STORAGE_KEY,
            []
        );

        return sessions.sort((a, b) =>

            b.date.localeCompare(a.date) ||

            b.createdAt.localeCompare(a.createdAt)

        );

    }

    async function saveSession(data) {

        const sessions = await getSessions();

        const existing = sessions.find(
            session => session.id === data.id
        );

        const run = data.type === "Laufen" ? GlowRunning.normalize(data.run || {}) : null;
        const duration = run ? run.seconds / 60 : Number(data.duration || 0);

        if (!types.includes(data.type)) {
            throw new Error("Bitte wähle eine Trainingsart.");
        }

        if (
            !data.date ||
            !/^\d{4}-\d{2}-\d{2}$/.test(data.date) ||
            data.date > GlowWellness.dateKey()
        ) {
            throw new Error("Bitte wähle ein gültiges Trainingsdatum.");
        }

        if (!Number.isFinite(duration) || duration < 0) {
            throw new Error("Ungültige Trainingsdauer.");
        }

        const exercises = (data.exercises || []).map(exercise => {

            const name = String(exercise.name || "").trim();

            if (!name) {
                throw new Error("Bitte gib einen Übungsnamen ein.");
            }

            const sets = exercise.sets.map(set => {

                const reps = Number(set.reps);
                const weight = Number(set.weight || 0);

                if (
                    !Number.isInteger(reps) ||
                    reps <= 0 ||
                    !Number.isFinite(weight) ||
                    weight < 0
                ) {
                    throw new Error(
                        "Bitte prüfe Wiederholungen und Gewichte."
                    );
                }

                return { reps, weight };

            });

            if (!sets.length) {
                throw new Error("Bitte erfasse mindestens einen Satz.");
            }

            return { name, sets };

        });

        const session = {

            id: existing?.id || GlowWellness.createId(),

            date: data.date,

            type: data.type,

            duration,

            notes: String(data.notes || "").trim(),

            exercises: run ? [] : exercises,
            ...(run ? {run} : {}),
            ...(data.type === "Krafttraining" && (data.planId || existing?.planId) ? {planId: data.planId || existing.planId, planName: String(data.planName || existing?.planName || "")} : {}),

            createdAt:
                existing?.createdAt ||
                new Date().toISOString(),

            updatedAt: new Date().toISOString()

        };

        const index = sessions.findIndex(
            item => item.id === session.id
        );

        if (index >= 0) {

            sessions[index] = session;

        } else {

            sessions.push(session);

        }

        await GlowDB.save(STORAGE_KEY, sessions);

        return session;

    }

    async function getSession(id) {

        const sessions = await getSessions();

        return sessions.find(
            session => session.id === id
        ) || null;

    }

    async function deleteSession(id) {

        const sessions = await getSessions();

        await GlowDB.save(

            STORAGE_KEY,

            sessions.filter(
                session => session.id !== id
            )

        );

    }

    async function getWeekStats(
        date = GlowWellness.dateKey()
    ) {

        const dates = GlowWellness.getWeekDates(date);

        const sessions = await getSessions();

        const weekSessions = sessions.filter(
            session => dates.includes(session.date)
        );

        return {

            count: weekSessions.length,

            duration: weekSessions.reduce(
                (sum, session) =>
                    sum + session.duration,
                0
            ),

            activeDays: [
                ...new Set(
                    weekSessions.map(
                        session => session.date
                    )
                )
            ],

            sessions: weekSessions

        };

    }

    async function getLastTraining() {

        const sessions = await getSessions();

        return sessions[0] || null;

    }

    async function getExerciseNames() {

        const sessions = await getSessions();

        const names = new Map();

        for (const session of sessions) {

            for (const exercise of session.exercises || []) {

                const key = GlowWellness.normalizeText(
                    exercise.name
                );

                if (!names.has(key)) {
                    names.set(key, exercise.name);
                }

            }

        }

        return [...names.values()].sort(
            (a, b) => a.localeCompare(b, "de")
        );

    }

    async function getExerciseHistory(name) {

        const sessions = await getSessions();

        const key = GlowWellness.normalizeText(name);

        const history = [];

        for (const session of sessions) {

            const exercises = (session.exercises || []).filter(
                exercise =>
                    GlowWellness.normalizeText(
                        exercise.name
                    ) === key
            );

            if (!exercises.length) continue;

            const sets = exercises.flatMap(
                exercise => exercise.sets
            );

            if (!sets.length) continue;

            history.push({

                date: session.date,

                sessionId: session.id,

                sets,

                maxWeight: Math.max(
                    ...sets.map(set => set.weight)
                ),

                volume: sets.reduce(
                    (sum, set) =>
                        sum + set.weight * set.reps,
                    0
                )

            });

        }

        return history;

    }

    async function getExerciseStats(name) {

        const history = await getExerciseHistory(name);

        if (!history.length) {
            return null;
        }

        return {

            name,

            last: history[0],

            first: history[history.length - 1],

            bestWeight: Math.max(
                ...history.map(item => item.maxWeight)
            ),

            bestVolume: Math.max(
                ...history.map(item => item.volume)
            ),

            sessions: history.length,

            history

        };

    }

    async function getExerciseOverview() {

        const names = await getExerciseNames();

        return await Promise.all(

            names.map(name => getExerciseStats(name))

        );

    }

    return {

        types,

        getSessions,

        saveSession,

        getSession,

        deleteSession,

        getWeekStats,

        getLastTraining,

        getExerciseNames,

        getExerciseHistory,

        getExerciseStats,

        getExerciseOverview

    };

})();
