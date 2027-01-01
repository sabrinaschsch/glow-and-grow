const GlowDashboard = (() => {

    async function getData() {

        const today = GlowWellness.dateKey();

        const [
            profile,
            nutrition,
            insights,
            lastTraining,
            trainingWeek,
            weight,
            routines,
            plan
        ] = await Promise.all([

            GlowWellness.getProfile(),

            GlowWellness.getNutritionStatus(today),

            GlowWellness.getNutritionInsights(today),

            GlowTraining.getLastTraining(),

            GlowTraining.getWeekStats(today),

            GlowProgress.getStats("weight"),

            GlowRoutines.getTodaySummary(),

            GlowMealPlan.getPlan(today)

        ]);

        return {

            today,

            profile,

            nutrition,

            insights,

            lastTraining,

            trainingWeek,

            weight,

            routines,

            plannedMeals: plan.days[today] || []

        };

    }

    async function getRecommendations() {

        return await GlowRecommendations
            .recommendForToday();

    }

    return {

        getData,

        getRecommendations

    };

})();
