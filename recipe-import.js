/* Local batch import for recipes prepared in ChatGPT or entered as JSON.
   No API key, account details, or private app data are transmitted. */
const GlowRecipeImport = (() => {
    const keys = ["calories", "protein", "carbs", "fat", "fiber"];
    const normalizeName = name => GlowWellness.normalizeText(name).replace(/\s+/g," ");
    function boundedText(value, maxLength, label, required = false) {
        if (value == null) value = "";
        if (typeof value !== "string" || value.length > maxLength || (required && !value.trim()))
            throw new Error(label + " fehlt oder ist zu lang.");
        return value.trim();
    }
    function normalizeRecipe(data) {
        if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Ungültiges Rezeptobjekt.");
        const name = boundedText(data.name, 160, "Rezeptname", true);
        const servings = data.servings ?? 2;
        const cookingTime = data.cookingTime ?? 0;
        if (!Number.isInteger(servings) || servings < 1 || servings > 100)
            throw new Error("Portionen müssen eine ganze Zahl zwischen 1 und 100 sein.");
        if (!Number.isInteger(cookingTime) || cookingTime < 0 || cookingTime > 10080)
            throw new Error("Ungültige Zubereitungszeit.");
        const category = data.category ?? "Sonstiges";
        if (!GlowRecipes.categories.includes(category)) throw new Error("Unbekannte Rezeptkategorie.");
        const tags = data.tags ?? [];
        if (!Array.isArray(tags) || tags.some(tag => !GlowRecipes.tags.includes(tag))) throw new Error("Unbekannte Rezepteigenschaft.");
        const source = boundedText(data.source, 2048, "Quelle");
        if (source) {
            let url;
            try { url = new URL(source); } catch {throw new Error("Die Rezeptquelle muss ein gültiger Link sein.");}
            if (!["http:","https:"].includes(url.protocol)) throw new Error("Die Rezeptquelle muss ein HTTP(S)-Link sein.");
        }
        if (!Array.isArray(data.ingredients) || !data.ingredients.length || data.ingredients.length > 100)
            throw new Error("Bitte gib 1 bis 100 Zutaten an.");
        const ingredients = data.ingredients.map((item, index) => {
            if (!item || typeof item !== "object") throw new Error("Ungültige Zutat "+(index+1)+".");
            const label = boundedText(item.name, 160, "Zutatenname", true);
            const amount = item.amount, unit = item.unit ?? "g";
            if (!["g","ml"].includes(unit) || typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0 || amount > 100000)
                throw new Error("Ungültige Menge oder Einheit bei "+label+". Nur g/ml sind zulässig.");
            const values = item.nutrientsPer100 ?? {};
            if (typeof values !== "object" || Array.isArray(values)) throw new Error("Ungültige Nährwerte bei "+label+".");
            const nutrients = {};
            for (const key of keys) {
                const value = values[key];
                if (value == null) {nutrients[key] = null; continue;}
                if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > (key === "calories" ? 1000 : 100))
                    throw new Error("Ungültiger Nährwert ("+key+") bei "+label+". Angaben müssen sich auf 100 "+unit+" beziehen.");
                nutrients[key] = value;
            }
            return {amount, food: {id: "import-"+GlowWellness.createId(), name:label, brand:"", source:"Rezeptimport (Schätzwerte)", unit, nutritionBasis:100, nutrients}};
        });
        return {name, servings, cookingTime, category, tags:[...new Set(tags)], source,
            description:boundedText(data.description, 2000, "Beschreibung"),
            instructions:boundedText(data.instructions, 20000, "Zubereitung"),
            sourceText:boundedText(data.sourceText, 12000, "Quellnotizen"),
            nutritionEstimated: true, ingredients, nutrition: GlowRecipes.calculateNutrition(ingredients, servings)};
    }
    async function preview(text) {
        if (typeof text !== "string" || text.length > 2_000_000) throw new Error("Importdatei ist zu groß (maximal 2 MB).");
        text = text.trim().replace(/^\x60{3}(?:json)?\s*/i,"").replace(/\s*\x60{3}$/,"");
        let input;
        try { input = JSON.parse(text); } catch {throw new Error("Das ist kein gültiger JSON-Rezeptimport. Bitte kopiere die vollständige JSON-Antwort.");}
        const recipes = Array.isArray(input) ? input : input?.recipes;
        if (!Array.isArray(recipes) || !recipes.length || recipes.length > 100)
            throw new Error("Bitte importiere 1 bis 100 Rezepte als Array oder unter dem Feld recipes.");
        const existing = new Set((await GlowRecipes.getRecipes()).map(recipe => normalizeName(recipe.name)));
        const results = [];
        for (const [index, raw] of recipes.entries()) {
            try {
                const recipe = normalizeRecipe(raw);
                const nameKey = normalizeName(recipe.name);
                const duplicate = existing.has(nameKey);
                existing.add(nameKey);
                results.push({recipe, duplicate, index});
            } catch (error) {
                results.push({index,error:error.message});
            }
        }
        return results;
    }
    async function commit(results) {
        const existing = await GlowRecipes.getRecipes();
        const used = new Set(existing.map(recipe=>normalizeName(recipe.name)));
        const added = [];
        const now = new Date().toISOString();
        for (const item of results) {
            if (item.error || item.duplicate || !item.recipe) continue;
            const key = normalizeName(item.recipe.name);
            if (used.has(key)) continue;
            used.add(key);
            added.push({...item.recipe, id:GlowWellness.createId(), favorite:false, createdAt:now, updatedAt:now});
        }
        if (added.length) await GlowDB.save("recipes", [...existing, ...added]);
        return added;
    }
    return {normalizeRecipe, preview, commit};
})();

const GlowRecipeImportUI = (() => {
    const esc = value => String(value ?? "").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[ch]);
    const fmt = value => Number(value).toLocaleString("de-DE",{maximumFractionDigits:1});
    let results = [];
    function getPrompt(extra = "") {
        return `Erstelle oder übertrage meine Rezepte für meine private Glow & Grow App. Nutze meine Wünsche und die von mir bereitgestellten Rezepttexte, Screenshots oder Videos. Wenn wesentliche Informationen fehlen, frage nach und erfinde keine Details aus nicht zugänglichen Quellen. Gib eine praktikable Zubereitung in eigenen Worten an, standardmäßig für 2 Portionen. Nährwerte sind Schätzwerte, sofern ich keine Produktangaben liefere. Berechne die Werte auf Zutatenbasis pro 100 g bzw. 100 ml (nicht für die gesamte Zutat). Unbekannte Nährwerte bitte als null (niemals als erfundene 0) eintragen. Mengen in g oder ml, auch wenn die ursprüngliche Angabe Stück oder EL war; unsichere Umrechnungen in sourceText erläutern. Bitte ausschließlich gültiges JSON ausgeben (keine Markdown-Blöcke), im folgenden Format. Du kannst bis zu 100 Rezepte in einem Array zurückgeben.

{"recipes":[{"name":"Rezeptname","servings":2,"cookingTime":20,"category":"Mittagessen","tags":[],"description":"Kurze Beschreibung","instructions":"1. Erster Schritt\\n2. Zweiter Schritt","source":"","sourceText":"Herkunft und Annahmen zu Mengen/Nährwerten","ingredients":[{"name":"Zutat","amount":100,"unit":"g","nutrientsPer100":{"calories":null,"protein":null,"carbs":null,"fat":null,"fiber":null}}]}]}

Erlaubte Kategorien: ${GlowRecipes.categories.join(", ")}.
Erlaubte Eigenschaften: ${GlowRecipes.tags.join(", ")}.
Nur vorhandene Eigenschaften verwenden; source ist entweder ein HTTP(S)-Link oder leer.

Meine Wünsche / Quellen:
${extra || "Hier gebe ich meine Rezeptwünsche oder gespeicherten Rezepttexte an und lade bei Bedarf Screenshots oder Videos hoch."}`;
    }
    function render() {
        results = [];
        const root = document.getElementById("recipesPage");
        root.innerHTML = `<button class="recipe-back" id="importBack">‹ Zurück zum Kochbuch</button>
            <h2>Rezepte mit KI erstellen</h2>
            <div class="recipe-card recipe-import-intro"><h3>Mit ChatGPT vorbereiten</h3>
                <p>Erstelle neue Gerichte oder verwandle deine gespeicherten Rezepttexte, Screenshots und Videos in Kochbuch-Rezepte. Die App benötigt dafür keinen zusätzlichen KI-API-Zugang.</p>
                <label for="importWishes">Rezeptwünsche oder Quelltext (optional)</label>
                <textarea id="importWishes" rows="4" placeholder="z. B. Drei einfache Gerichte für 2 Personen oder Rezepttext aus Instagram …"></textarea>
                <button class="recipe-primary" id="copyImportPrompt">ChatGPT-Vorlage kopieren</button>
                <a class="recipe-source-link" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPT öffnen ↗</a>
                <p class="recipe-note">Füge die Vorlage in ChatGPT ein und lade bei Bedarf deine Dateien dort hoch. Links können nur verarbeitet werden, wenn ChatGPT Zugriff darauf hat.</p>
                <textarea id="importPromptFallback" rows="7" readonly hidden></textarea>
                <p id="copyImportStatus" role="status" class="recipe-note"></p>
            </div>
            <div class="recipe-card"><h3>Rezepte übernehmen</h3>
                <label for="importJSON">JSON-Antwort einfügen</label>
                <textarea id="importJSON" rows="6" spellcheck="false" placeholder="Hier die vollständige JSON-Antwort einfügen …"></textarea>
                <label for="importFile">Oder JSON-Datei auswählen</label><input id="importFile" type="file" accept=".json,.txt,application/json,text/plain">
                <button class="recipe-primary" id="previewRecipes">Import prüfen</button>
                <p id="recipeImportStatus" role="status" class="recipe-note"></p>
            </div>
            <div id="importPreview"></div>`;
        document.getElementById("importBack").onclick = () => GlowRecipesUI.render().catch(e=>alert(e.message));
        document.getElementById("copyImportPrompt").onclick = async () => {
            const prompt = getPrompt(document.getElementById("importWishes").value);
            const status = document.getElementById("copyImportStatus");
            try {await navigator.clipboard.writeText(prompt); status.textContent="Vorlage kopiert.";}
            catch {
                const fallback=document.getElementById("importPromptFallback"); fallback.hidden=false; fallback.value=prompt; fallback.select();
                status.textContent="Bitte markiere und kopiere die Vorlage manuell.";
            }
        };
        const input = document.getElementById("importJSON");
        const status = document.getElementById("recipeImportStatus");
        const reset = () => {results=[]; document.getElementById("importPreview").innerHTML=""; status.textContent="";};
        input.oninput=reset;
        document.getElementById("importFile").onchange = async ev => {
            const file=ev.target.files[0]; if (!file) return;
            reset();
            if(file.size>2_000_000){status.textContent="Die Datei ist größer als 2 MB.";return;}
            try {input.value=await file.text();} catch(e){status.textContent=e.message;}
        };
        document.getElementById("previewRecipes").onclick = async ev => {
            const button=ev.currentTarget; button.disabled=true; reset();
            const snapshot=input.value;
            try {
                const checked=await GlowRecipeImport.preview(snapshot);
                if (input.value!==snapshot || !document.getElementById("importPreview")) return;
                results=checked; renderPreview();
            } catch(e){status.textContent=e.message;} finally {button.disabled=false;}
        };
    }
    function renderPreview() {
        const valid = results.filter(item=>item.recipe&&!item.duplicate);
        const target = document.getElementById("importPreview");
        target.innerHTML = `<h3>Vorschau – ${valid.length} neue Rezepte</h3>
            <p class="recipe-note">Alle importierten Nährwerte gelten als geschätzt. Fehlende Angaben bleiben unbekannt. Prüfe Rezeptmengen, Zubereitung und mögliche Allergene vor dem Speichern.</p>
            ${results.map(item=>item.error ? `<div class="recipe-card"><strong>Rezept ${item.index+1}: nicht importierbar</strong><p class="recipe-note">${esc(item.error)}</p></div>` : `<div class="recipe-card"><h3>${esc(item.recipe.name)}</h3>
            ${item.duplicate ? '<p class="recipe-note">Name bereits vorhanden – wird übersprungen.</p>' : ''}
            <p class="muted">${item.recipe.servings} Portionen · ${item.recipe.ingredients.length} Zutaten</p>
            <p class="recipe-note">Geschätzt pro Portion: ${["calories","protein","carbs","fat","fiber"].map((key,i)=>item.recipe.nutrition.incomplete.includes(key) ? "– "+["kcal","g Eiweiß","g KH","g Fett","g Ballaststoffe"][i] : fmt(item.recipe.nutrition.perServing[key])+" "+["kcal","g Eiweiß","g KH","g Fett","g Ballaststoffe"][i]).join(" · ")}</p>
            <details><summary>Zutaten und Zubereitung prüfen</summary>
            ${item.recipe.ingredients.map(i=>`<p>${fmt(i.amount)} ${esc(i.food.unit)} ${esc(i.food.name)}</p>`).join("")}
            <p class="recipe-instructions">${esc(item.recipe.instructions)}</p><p class="recipe-instructions recipe-note">${esc(item.recipe.sourceText)}</p></details></div>`).join("")}
            <button class="recipe-primary" id="commitRecipes" ${valid.length?"":"disabled"}>${valid.length} Rezepte ins Kochbuch übernehmen</button>`;
        document.getElementById("commitRecipes").onclick = async ev => {
            const button=ev.currentTarget; button.disabled=true;
            try{
                const added=await GlowRecipeImport.commit(results);
                results=[];
                alert(added.length+" Rezepte gespeichert. Vorhandene Rezepte wurden nicht verändert.");
                await GlowRecipesUI.render(true);
            }catch(e){alert(e.message);button.disabled=false;}
        };
    }
    return {render, getPrompt};
})();
