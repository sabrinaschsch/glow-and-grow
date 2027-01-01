const GlowProgress = (() => {

    const STORAGE_KEY = "bodyMeasurements";

    const fields = {

        weight: {
            label: "Körpergewicht",
            unit: "kg"
        },

        waist: {
            label: "Taille",
            unit: "cm"
        },

        belly: {
            label: "Bauch",
            unit: "cm"
        },

        hips: {
            label: "Hüfte",
            unit: "cm"
        },

        chest: {
            label: "Brust",
            unit: "cm"
        },

        thigh: {
            label: "Oberschenkel",
            unit: "cm"
        },

        arm: {
            label: "Oberarm",
            unit: "cm"
        },

        bodyFat: {
            label: "Körperfett",
            unit: "%"
        }

    };

    async function getMeasurements() {

        const entries = await GlowDB.load(
            STORAGE_KEY,
            []
        );

        return entries.sort(
            (a, b) => b.date.localeCompare(a.date)
        );

    }

    async function getMeasurement(date) {

        const entries = await getMeasurements();

        return entries.find(
            entry => entry.date === date
        ) || null;

    }

    async function saveMeasurement(data) {

        if (
            !data.date ||
            !/^\d{4}-\d{2}-\d{2}$/.test(data.date) ||
            data.date > GlowWellness.dateKey()
        ) {

            throw new Error(
                "Bitte wähle ein gültiges Datum."
            );

        }

        const entries = await getMeasurements();

        const existing = entries.find(
            entry => entry.date === data.date
        );

        const entry = {

            id: existing?.id ||
                GlowWellness.createId(),

            date: data.date,

            notes: String(
                data.notes || ""
            ).trim(),

            createdAt: existing?.createdAt ||
                new Date().toISOString(),

            updatedAt: new Date().toISOString()

        };

        let hasMeasurement = false;

        for (const key of Object.keys(fields)) {

            const value = data[key];

            if (
                value === "" ||
                value === null ||
                value === undefined
            ) {

                entry[key] = null;

                continue;

            }

            const number = Number(value);

            if (
                !Number.isFinite(number) ||
                number <= 0 ||
                (key === "bodyFat" && number > 100)
            ) {

                throw new Error(
                    "Ungültiger Wert für " +
                    fields[key].label
                );

            }

            entry[key] = number;

            hasMeasurement = true;

        }

        if (!hasMeasurement) {

            throw new Error(
                "Bitte erfasse mindestens einen Messwert."
            );

        }

        const index = entries.findIndex(
            item => item.date === data.date
        );

        if (index >= 0) {

            entries[index] = entry;

        } else {

            entries.push(entry);

        }

        await GlowDB.save(
            STORAGE_KEY,
            entries
        );

        return entry;

    }

    async function deleteMeasurement(id) {

        const entries = await getMeasurements();

        await GlowDB.save(

            STORAGE_KEY,

            entries.filter(
                entry => entry.id !== id
            )

        );

    }

    async function getHistory(field, days = null) {

        if (!fields[field]) {

            throw new Error(
                "Unbekannter Messwert."
            );

        }

        const entries = await getMeasurements();

        const earliest = days

            ? GlowWellness.addDays(
                GlowWellness.dateKey(),
                -(days - 1)
            )

            : null;

        return entries

            .filter(entry =>

                entry[field] !== null &&

                entry[field] !== undefined &&

                (!earliest || entry.date >= earliest)

            )

            .map(entry => ({

                date: entry.date,

                value: Number(entry[field])

            }))

            .sort(
                (a, b) => a.date.localeCompare(b.date)
            );

    }

    async function getStats(field) {

        const history = await getHistory(field);

        if (!history.length) {
            return null;
        }

        const first = history[0];

        const latest = history[history.length - 1];

        return {

            first,

            latest,

            difference: GlowWellness.round(
                latest.value - first.value,
                2
            ),

            minimum: Math.min(
                ...history.map(item => item.value)
            ),

            maximum: Math.max(
                ...history.map(item => item.value)
            ),

            count: history.length

        };

    }

    async function getWeightTrend(days = null) {

        const history = await getHistory("weight");

        const earliest = days

            ? GlowWellness.addDays(
                GlowWellness.dateKey(),
                -(days - 1)
            )

            : null;

        return history.map(item => {

            const start = GlowWellness.addDays(
                item.date,
                -6
            );

            const recent = history.filter(
                entry =>
                    entry.date >= start &&
                    entry.date <= item.date
            );

            const average = recent.reduce(

                (sum, entry) =>
                    sum + entry.value,

                0

            ) / recent.length;

            return {

                date: item.date,

                value: item.value,

                average: GlowWellness.round(
                    average,
                    2
                ),

                measurements: recent.length

            };

        }).filter(
            item => !earliest || item.date >= earliest
        );

    }

    async function getGoalProgress() {

        const profile =
            await GlowWellness.getProfile();

        const stats =
            await getStats("weight");

        const goal = Number(
            profile?.goalWeight
        );

        if (
            !stats ||
            !Number.isFinite(goal) ||
            goal <= 0
        ) {

            return null;

        }

        const start = stats.first.value;

        const current = stats.latest.value;

        const distance = Math.abs(goal - start);

        const reached = goal <= start

            ? current <= goal

            : current >= goal;

        const progress = distance === 0

            ? (reached ? 100 : 0)

            : Math.min(

                100,

                Math.max(

                    0,

                    (current - start) /
                    (goal - start) * 100

                )

            );

        return {

            start,

            current,

            goal,

            reached,

            difference: GlowWellness.round(
                current - start,
                2
            ),

            remaining: reached

                ? 0

                : GlowWellness.round(
                    Math.abs(current - goal),
                    2
                ),

            progress: GlowWellness.round(
                progress
            )

        };

    }

    async function getOverview() {

        const overview = {};

        for (const field of Object.keys(fields)) {

            overview[field] =
                await getStats(field);

        }

        return overview;

    }

    return {

        fields,

        getMeasurements,

        getMeasurement,

        saveMeasurement,

        deleteMeasurement,

        getHistory,

        getStats,

        getWeightTrend,

        getGoalProgress,

        getOverview

    };

})();
