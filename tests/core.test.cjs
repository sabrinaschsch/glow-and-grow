/* Run from any directory: node --test tests/core.test.cjs.
   Repository logic is tested with a fresh in-memory DB, never the user's data. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const root=path.resolve(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');

function createApp(initialData = {}) {
    const data = structuredClone(initialData);
    const noop = () => {};
    const document = {addEventListener:noop,getElementById:()=>null};
    const context=vm.createContext({console,URL,Date,crypto:crypto.webcrypto,
        structuredClone,document,window:{addEventListener:noop},navigator:{},alert:noop,
        GlowDB:{load:async(key,defaultValue)=>structuredClone(data[key]??defaultValue),save:async(key,value)=>{data[key]=structuredClone(value)},addRecipesOnce:async(marker,records)=>{
            if (data[marker]) return true;
            const existing=data.recipes??[];
            const key=name=>String(name||"").trim().toLowerCase();
            data.recipes=structuredClone([...existing,...records.filter(r=>!existing.some(e=>e.id===r.id||key(e.name)===key(r.name)))]);
            data[marker]=true;
            return true;
        }}});
    for(const f of ['wellness.js','nutrition.js','recipes.js','recipe-import.js','training.js','training-plans.js','recommendations.js','app.js']) {
        vm.runInContext(read(f), context,{filename:f});
    }
    const evalCode=code=>vm.runInContext(code,context);
    return {data,context,evalCode};
}
const exampleRecipe = {name:'Beispiel-Gemüsepfanne',servings:2,category:'Mittagessen',instructions:'Alles zusammen garen.',cookingTime:20,ingredients:[
    {name:'Gemüse',unit:'g',amount:400,nutrientsPer100:{calories:50,protein:3,carbs:7,fat:1,fiber:2}},
    {name:'Reis',unit:'g',amount:100,nutrientsPer100:{calories:350,protein:8,carbs:75,fat:1,fiber:null}}]};

test('Plan creation, previous weights, actual training, plan edits and deletion preserve sessions', async () => {
    const {evalCode,data}=createApp();
    const result=await evalCode(`(async()=>{
        const today=GlowWellness.dateKey();
        const previous=await GlowTraining.saveSession({date:GlowWellness.addDays(today,-10),type:'Krafttraining',duration:30,exercises:[{name:'Beinpresse',sets:[{reps:8,weight:42.5}]}]});
        const plan=await GlowTrainingPlans.savePlan({name:"Ganzkörper A",exercises:[{name:"Beinpresse",sets:2,reps:10,weight:40},{name:"Rudern",sets:1,reps:8,weight:20}]});
        const draft=await GlowTrainingPlans.prepareSession(plan);
        const initial=draft.exercises[0].sets.map(s=>s.weight);
        draft.exercises[0].sets[0].weight=45; draft.duration=45;
        const saved=await GlowTraining.saveSession(draft);
        const edited=await GlowTrainingPlans.savePlan({...plan,name:"Ganzkörper A – bearbeitet"});
        await GlowTrainingPlans.removePlan(edited.id);
        return {initial,saved,previous,stats:await GlowTraining.getExerciseStats("Beinpresse"),plans:await GlowTrainingPlans.getPlans(),sessions:await GlowTraining.getSessions()};
    })()`);
    assert.deepEqual(Array.from(result.initial),[42.5,42.5]);
    assert.equal(result.saved.planName,'Ganzkörper A');
    assert.equal(result.stats.bestWeight,45);
    assert.equal(result.stats.last.sets[0].weight,45);
    assert.equal(result.plans.length,0);
    assert.equal(result.sessions.length,2);
    assert.equal(data.trainingSessions.length,2);
    await assert.rejects(evalCode('GlowTrainingPlans.savePlan({name:"",exercises:[]})'),/Namen/);
});

test('Run pace, exact-distance best time, edit, general training counts and invalid data',async()=>{
    const {evalCode}=createApp();
    const result=await evalCode(`(async()=>{
        const date=GlowWellness.dateKey();
        const a=await GlowRunning.saveRun({date,distance:5,seconds:1800,pulse:143});
        const b=await GlowRunning.saveRun({date,distance:5,seconds:1680,pulse:""});
        const c=await GlowRunning.saveRun({date,distance:5.1,seconds:1450,pulse:null});
        const edit=await GlowRunning.saveRun({id:b.id,date,distance:5,seconds:1620,pulse:141});
        const runs=await GlowRunning.getRuns();
        return {a,edit,pace:GlowRunning.pace(a.run.distance,a.run.seconds),best:GlowRunning.getBestTimes(runs),runs,week:await GlowTraining.getWeekStats(),last:await GlowTraining.getLastTraining()};
    })()`);
    assert.equal(result.pace,'6:00');
    assert.equal(result.best.length,1);
    assert.equal(result.best[0].distance,5);
    assert.equal(result.best[0].best.seconds,1620);
    assert.equal(result.runs.length,3);
    assert.equal(result.week.count,3);
    assert.equal(result.edit.run.pulse,141);
    await assert.rejects(evalCode('GlowRunning.saveRun({date:GlowWellness.dateKey(),distance:0,seconds:1200})'),/Strecke/);
});

test('Batch import previews without writing, skips duplicates and invalid recipes, preserves incomplete nutrients, scales cooking amounts and tracks personal portion',async()=>{
    const {evalCode,data,context}=createApp();
    context.recipeInput=JSON.stringify({recipes:[exampleRecipe,exampleRecipe,{...exampleRecipe,name:'Fehlerhaft',ingredients:[{name:'X',unit:'g',amount:-1}]}]});
    const preview=await evalCode('GlowRecipeImport.preview(recipeInput)');
    assert.equal(preview.length,3);
    assert(preview[1].duplicate);assert(preview[2].error);
    assert.equal(data.recipes,undefined);
    context.testPreview=preview;
    const result=await evalCode(`(async()=>{
        const added=await GlowRecipeImport.commit(testPreview);
        const second=await GlowRecipeImport.commit(testPreview);
        const recipe=added[0];
        const scaled=GlowRecipes.scaleRecipe(recipe,3);
        const entry=await GlowRecipeTracking.addRecipe({date:GlowNutrition.today(),meal:'Mittagessen',recipe,portions:1});
        const duplicated=await GlowRecipes.duplicateRecipe(recipe.id);
        return {added,second,scaled,entry,duplicated,recommendations:await GlowRecommendations.recommendForToday()};
    })()`);
    assert.equal(result.added.length,1);assert.equal(result.second.length,0);
    assert.equal(result.added[0].nutrition.perServing.calories,275);
    assert.equal(result.added[0].nutritionEstimated,true);
    assert(result.added[0].nutrition.incomplete.includes('fiber'));
    assert.equal(result.scaled.ingredients[0].amount,600);
    assert.equal(result.entry.nutrients.calories,275);
    assert.equal(result.entry.nutrients.fiber,null);
    assert.equal(result.duplicated.nutritionEstimated,true);
    assert(result.recommendations.length>0);
    for(const item of result.recommendations) assert.equal(item.portions,1);
    await assert.rejects(evalCode('GlowRecipeImport.preview("not JSON")'),/JSON/);
    const prompt=evalCode('GlowRecipeImportUI.getPrompt()');
    const template=prompt.split('\n').find(line=>line.startsWith('{"recipes"'));
    assert.doesNotThrow(()=>JSON.parse(template));
});

test('Motivational quote changes per day and does not depend on profile',()=>{
    const {context,evalCode}=createApp();
    const elements={greeting:{},today:{}};
    context.document.getElementById=id=>elements[id];
    evalCode('updateDailyMotivation(new Date(2027,0,1))');
    const a=elements.greeting.textContent;
    evalCode('updateDailyMotivation(new Date(2027,0,2))');
    assert.notEqual(a,elements.greeting.textContent);
    assert(!elements.greeting.textContent.includes('Hey'));
});

test('Backup compatibility and new data schema; service worker includes all scripts and photo',()=>{
    const {context,evalCode}=createApp();
    // Load actual backup validator with no database access (validation is synchronous).
    const db=vm.runInContext(read('database.js')+'\nGlowDB;',vm.createContext({console,Date,GlowTrainingPlans:evalCode('GlowTrainingPlans'),GlowRunning:evalCode('GlowRunning')}));
    const legacy={app:'Glow & Grow',version:1,exportedAt:new Date().toISOString(),data:{mealPlans:{a:1},shoppingLists:{b:2},trainingSessions:[]}};
    assert(db.validateBackup(legacy));
    assert(db.validateBackup({...legacy,data:{...legacy.data,trainingPlans:[{id:'p',name:'A',exercises:[{name:'B',sets:2,reps:8,weight:5}]}],trainingSessions:[{type:'Laufen',run:{distance:5,seconds:1800,pulse:null}}]}}));
    assert.throws(()=>db.validateBackup({...legacy,data:{trainingPlans:{}}}));
    const html = read('index.html'),sw=read('service-worker.js');
    assert(!html.includes('Your personal wellness companion'));
    assert(!html.includes('>Wochenplanung</button>'));
    assert(!html.includes('>Einkaufsliste</button>'));
    for(const match of html.matchAll(/(?:src|href)="([^"]+\?v=14)"/g)){
        assert(sw.includes('./'+match[1]),match[1]);
        assert(fs.existsSync(path.join(root,match[1].split('?')[0])));
    }
    assert(sw.includes('./training-hero.jpg'));
    assert(fs.existsSync(path.join(root,'training-hero.jpg')));
    assert.equal(JSON.parse(read('version.json')).version,'1.2.1');
});

test('New recipes initialize once, preserve existing recipes and can be deleted or scaled', async()=>{
    const {evalCode,data}=createApp();
    data.recipes=[{id:"existing",name:"Mein Rezept",favorite:true}];
    await evalCode('GlowRecipes.initializeDefaults()');
    assert.equal(data.recipes.length,3);
    assert.equal(data.recipes[0].favorite,true);
    const cream=data.recipes.find(r=>r.name==="Protein-Schokocreme");
    const bars=data.recipes.find(r=>r.name.includes("Haselnuss-Riegel"));
    assert.equal(cream.servings,2);
    assert.equal(cream.nutrition.totals.calories,322);
    assert.equal(cream.nutrition.perServing.calories,161);
    assert.equal(bars.servings,8);
    assert.equal(Math.round(bars.nutrition.perServing.calories),227);
    assert.equal(bars.nutritionEstimated,true);
    assert.deepEqual(bars.nutrition.incomplete,[]);
    const one=await evalCode('GlowRecipes.scaleRecipe('+JSON.stringify(cream)+',1)');
    assert.equal(one.ingredients[0].amount,100);
    await evalCode('GlowRecipes.deleteRecipe("'+bars.id+'")');
    await evalCode('GlowRecipes.initializeDefaults()');
    assert.equal(data.recipes.length,2);
    assert(data.recipes.some(r=>r.id==="existing"));
    const restarted=createApp(data);
    await restarted.evalCode('GlowRecipes.initializeDefaults()');
    assert.equal(restarted.data.recipes.length,2);
    const sameName=createApp({recipes:[{id:'custom',name:'Protein-Schokocreme',favorite:true}]});
    await sameName.evalCode('GlowRecipes.initializeDefaults()');
    assert.equal(sameName.data.recipes.length,2);
    assert.equal(sameName.data.recipes[0].id,'custom');
});
