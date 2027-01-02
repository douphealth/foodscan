// src/domain/grade.js
var ORDER = Object.freeze({ A: 0, B: 1, C: 2, D: 3, E: 4 });
var INFO = {
  A: ["Excellent", "Most favourable nutrient profile"],
  B: ["Good", "Favourable nutrient profile"],
  C: ["Fair", "Middling nutrient profile"],
  D: ["Poor", "Less favourable nutrient profile"],
  E: ["Very poor", "Least favourable nutrient profile"]
};
var GRADE_INFO = Object.freeze(Object.fromEntries(Object.entries(INFO).map(([g, [word, line]]) => [g, Object.freeze({ get word() {
  return t(word);
}, get line() {
  return t(line);
} })])));
var isGrade = (g) => typeof g === "string" && Object.hasOwn(ORDER, g);
// 112.0.1: one rule for every shown amount, as on the coloured card: two decimals below 1, one below 10, none from 10 on (1.2 g salt, 27 g sugars). One formatter per case.
var figureDigits = (v) => { const a = Math.abs(v); return a < 1 ? 2 : a < 10 ? 1 : 0; }, figures = {};
var figure = (v) => { const d = figureDigits(v), l = globalThis.__fsLocale?.(), k = l + d; return (figures[k] || (figures[k] = new Intl.NumberFormat(l, { maximumFractionDigits: d }))).format(v); }; // 112.0.3: in the language of the app
var SEVERE = /nutrition.*(?:values-are-all-identical|energy-value-in-kcal-does-not-match-value-in-kj|energy-value-in-kj-does-not-match-value-in-kcal|100g-.*greater-than-100)|foodscan:(?:energy-contradiction|identity-unconfirmed)/i;
var SOUPLIKE = /soup|broth|bouillon|stock|sauce|condiment|brine|pickl|seasoning/i;
function implausible(p) {
  const n = p?.nutrition || {}, out = [], unit = p?.basis === "ml" ? "100 ml" : "100 g";
  const g = (v) => `${figure(v)} g`;
  for (const [key, label] of [["fat", "Fat"], ["carbohydrates", "Carbohydrate"], ["protein", "Protein"], ["sugars", "Sugars"], ["salt", "Salt"]])
    if (known(n[key]) && n[key] > 100.5) out.push({ key, text: t("{label} of {amount} per {unit} is impossible", { label: t(label), amount: g(n[key]), unit }) });
  if (known(n.kcal) && n.kcal > 910 && !(known(n.kj) && n.kj / 4.184 <= 910)) out.push({ key: "kcal", text: t("{kcal} kcal per {unit} is more than pure fat contains", { kcal: Math.round(n.kcal), unit }) });
  const macros = (known(n.fat) ? n.fat : 0) + (known(n.carbohydrates) ? n.carbohydrates : 0) + (known(n.protein) ? n.protein : 0);
  if (macros > 105) out.push({ key: "fat", text: t("Fat, carbohydrate and protein add up to {amount} per {unit}", { amount: g(macros), unit }) });
  const drink = p?.nutriScoreData ? p.nutriScoreData.beverage : (p?.categories || []).some((t2) => /^en:(?:beverages|sodas|fruit-juices|juices|waters|soft-drinks)/.test(t2));
  const context = `${(p?.categories || []).join(" ")} ${p?.name || ""}`;
  if (drink && known(n.salt) && n.salt > 2 && !SOUPLIKE.test(context)) out.push({ key: "salt", text: t("{amount} of salt per {unit} is not plausible for a drink; it looks like a data-entry mistake", { amount: g(n.salt), unit }) });
  return out;
}
// Conservative source-conflict flag, not a correction or ingredient-based sugar estimate.
// Only explicit bulk sugar ingredients are considered; sugar-free claims and polyols
// are excluded. Reported trace percentages at or below 0.5% are not contradictions.
function zeroSugarIngredientConflict(p) {
  if (p?.nutrition?.sugars !== 0 || !p?.ingredients) return false;
  let text = p.ingredients.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const start=text.match(/(?:ingredients?|\u03c3\u03c5\u03c3\u03c4\u03b1\u03c4\u03b9\u03ba\u03b1)\s*:/);
  if(start)text=text.slice(start.index+start[0].length);
  text=text.split(/(?:nutrition(?:al)?\s+(?:facts|information|values)|\u03b4\u03b9\u03b1\u03c4\u03c1\u03bf\u03c6\u03b9\u03ba\u03b7\s+\u03b1\u03be\u03b9\u03b1)/)[0];
  const parts=text.split(/[,;\n]/).map(x=>x.trim()).filter(Boolean).slice(0,2);
  const sugars=/^(?:sugar|sucrose|fructose|glucose|dextrose|sucres?|saccharose|\u03b6\u03b1\u03c7\u03b1\u03c1\u03b7|\u03c6\u03c1\u03bf\u03c5\u03ba\u03c4\u03bf\u03b6\u03b7|\u03b3\u03bb\u03c5\u03ba\u03bf\u03b6\u03b7|\u03b4\u03b5\u03be\u03c4\u03c1\u03bf\u03b6\u03b7)(?=$|[\s(\-*])/;
  const jam=(p.categories||[]).some(c=>/^en:(?:[a-z-]+-)?jams$/.test(c));
  return parts.some((part,index)=>{
    if(!sugars.test(part)||/sugar[- ]free|sugar alcohol|no added|without|sans|\u03c7\u03c9\u03c1\u03b9\u03c3/.test(part))return false;
    const percent=part.match(/(\d+(?:\.\d+)?)\s*%/);
    if(percent)return Number(percent[1])>0.5;
    if(index===0)return true;
    return jam&&/\b(?:[1-8]?\d|90)\s*%/.test(parts[0])&&!/^water|^\u03bd\u03b5\u03c1\u03bf/.test(parts[0]);
  });
}
function contradictions(p) {
  const n = p?.nutrition || {}, out = implausible(p).map((x) => x.text);
  if (zeroSugarIngredientConflict(p)) out.push(t("The source reports zero sugars, but its ingredient list names a bulk sugar ingredient. Confirm the nutrition table on the package; this record is held for review."));
  if (known(n.sugars) && known(n.carbohydrates) && n.sugars > n.carbohydrates + 0.5) out.push(t("Sugars exceed carbohydrates"));
  if (known(n.saturatedFat) && known(n.fat) && n.saturatedFat > n.fat + 0.5) out.push(t("Saturated fat exceeds total fat"));
  const lower = 9 * (known(n.fat) ? n.fat : 0) + 4 * (known(n.carbohydrates) ? n.carbohydrates : 0) + 4 * (known(n.protein) ? n.protein : 0);
  if (known(n.kcal) && lower > 0 && n.kcal + Math.max(20, lower * 0.18) < lower && !(known(n.kj) && n.kj / 4.184 + Math.max(20, lower * 0.18) >= lower)) out.push(t("Calories contradict the reported macronutrients"));
  return out;
}
function untrustedNutrients(p) {
  const keys = /* @__PURE__ */ new Set(), n = p?.nutrition || {}, q = dataQuality(p), blocked = q.state === "blocked";
  let all = blocked;
  if (known(n.sugars) && known(n.carbohydrates) && n.sugars > n.carbohydrates + 0.5) { keys.add("sugars"); keys.add("carbohydrates"); }
  if (known(n.saturatedFat) && known(n.fat) && n.saturatedFat > n.fat + 0.5) { keys.add("saturatedFat"); keys.add("fat"); }
  if (zeroSugarIngredientConflict(p)) keys.add("sugars");
  for (const x of implausible(p)) {
    if (x.key === "fat" && (known(n.fat) ? n.fat : 0) + (known(n.carbohydrates) ? n.carbohydrates : 0) + (known(n.protein) ? n.protein : 0) > 105) all = true;
    keys.add(x.key);
  }
  for (const d of disagreements(p)) keys.add(d.k);
  return { all, keys, blocked, reasons: q.reasons || [] };
}
function trustedNutrient(p, key) {
  if (!p || !known(p?.nutrition?.[key])) return false;
  const u = untrustedNutrients(p);
  return !u.all && !u.keys.has(key);
}
var fieldCount = (p) => NUTRIENT_KEYS.filter((k) => known(p?.nutrition?.[k])).length;
var isUnnamed = (p) => p?.nameMissing === true || !p?.name || p.name === `Product ${p.barcode}`;
function dataQuality(p) {
  if (p?.provenance === "local") {
    const check=dataQuality({...p,provenance:"off"});
    return check.state==="blocked"?check:{state:"local",short:t("Your label entry"),title:t("Entered from your package"),detail:t("These facts were entered on this device and have not been independently checked."),reasons:[]};
  }
  const reasons = [];
  if (p?.nutriScoreConflict) reasons.push(t("Conflicting Nutri-Score grades in the source record"));
  if (p?.nutritionInvalid) reasons.push(t("Invalid negative nutritional values in the source record"));
  const ordinary=p?.nutriScoreMethod==="2023" && p?.basis==="g" && p.categories?.length &&
    !p.categories.some(c=>SPECIAL_TAG.test(c)||OUTSIDE_TAG.test(c)) && !beverageByCategory(p.categories);
  if(ordinary&&isGrade(p.nutriScore)&&Number.isFinite(p.nutriScoreValue)&&gradeOfScore(p.nutriScoreValue)!==p.nutriScore)
    reasons.push(t("The reported grade does not match the reported 2023 points for this food."));
  if (Array.isArray(p?.qualityWarnings) && p.qualityWarnings.some((x) => SEVERE.test(x))) reasons.push(t("The database flags inconsistent nutritional values"));
  reasons.push(...contradictions(p));
  if (reasons.length) return { state: "blocked", short: t("Needs verification"), title: t("This label needs checking"), detail: t("The record contradicts itself, so no dependable conclusion can be drawn from it."), reasons };
  if (isUnnamed(p)) return { state: "limited", unnamed: true, short: t("Name missing"), title: t("The source has no product name"), detail: t("The barcode matched and nothing in the numbers contradicts itself, so they are shown. Check that the photo matches your pack."), reasons: [] };
  if (p.partial) return { state: "limited", short: t("Preview"), title: t("Preview record"), detail: t("This is a short search preview. Open the product for the full record."), reasons: [] };
  if (!["g", "ml"].includes(p.basis) || fieldCount(p) < 2) return { state: "limited", short: t("Partial source"), title: t("Some label facts are missing"), detail: t("The record is incomplete, so only the facts it reports are shown."), reasons: [] };
  if (disagreements(p).length) return { state: "limited", disagree: true, short: t("Numbers do not agree"), title: t("The source's numbers do not agree"), detail: t(NOT_AGREED), reasons: [] };
  return { state: "usable", short: t("Source-reported"), title: t("Source-reported nutrition"), detail: t("Numbers come from a community database and are not laboratory-verified."), reasons: [] };
}
/* 112.0.1: do the numbers of a record agree with each other? Two or more statements about the same thing that cannot all be true. Each limit leaves room for label rounding:
 *   added   more added sugar than sugar in all. A US label rounds both to a whole gram per serving, so one gram per serving is allowed (4 g in 100 g for a 25 g serving)
 *   sodium  salt is sodium times 2.5 by definition; both stated, and more than a fifth and 0.2 g apart
 *   kj      the same energy in kJ and in kcal, more than 15 % and 20 kcal apart. Not when the kJ are the database's own sum of the nutrients (marked "~", or equal to that sum):
 *           a chocolate with maltitol has fewer kcal on its pack than that sum, and is right
 * Not here, because a true label can look like this: polyols and fibre (less energy than 4 kcal per gram), sweeteners, alcohol, added sugar given in another unit or guessed by the database.
 * -> [{ k: the number in doubt, why, a, b: the two values }] ; what a visitor typed is never judged by the source's other numbers. */
function disagreements(p) {
  const n = p?.nutrition, out = []; if (!n || p.provenance === "local" || p.provenance === "own" || p.own?.all || p.own?.moved) return out;
  const added = p.addedSugarsSaid, serving = p.servingAmount;
  if (known(added) && known(n.sugars) && added - n.sugars > Math.max(1, n.sugars * 0.1, known(serving) && serving > 0 && serving < 100 ? 100 / serving : 0)) out.push({ k: "sugars", why: "added", a: added, b: n.sugars });
  if (!p.sodiumDerived && known(n.salt) && known(n.sodium)) { const x = n.sodium / 400; if (Math.abs(n.salt - x) > Math.max(0.2, 0.2 * Math.max(n.salt, x))) out.push({ k: "salt", why: "sodium", a: n.salt, b: x }); }
  if (known(n.kcal) && known(n.kj) && !p.kjGuessed) { const x = n.kj / 4.184, sum = 37 * (n.fat || 0) + 17 * ((n.carbohydrates || 0) + (n.protein || 0)) + 8 * (n.fiber || 0); if (Math.abs(n.kj - sum) > Math.max(10, sum * 0.03) && Math.abs(n.kcal - x) > Math.max(20, 0.15 * Math.max(n.kcal, x))) out.push({ k: "kcal", why: "kj", a: n.kcal, b: x }); }
  return out;
}
var NOT_AGREED = "The source's numbers do not agree with each other. Trust the pack.";
/* A letter FoodScan worked out itself never stands on such numbers. A letter the source published stays the source's letter and is marked, with low confidence. */
function agreeing(p, r) {
  const d = r?.grade || r?.correctedGrade ? disagreements(p) : []; if (!d.length) return r;
  if (!r.grade) return { ...r, correctedGrade: null };
  if (r.status === "estimated" && !r.reproducedSourceGrade) return { status: "withheld", grade: null, score: null, confidence: null, caveats: [], reasons: [t(NOT_AGREED)], anatomy: null, method: null, quality: r.quality, ...(r.sourceGrade ? { sourceGrade: r.sourceGrade } : {}), disagree: d };
  return { ...r, confidence: "low", caveats: [t(NOT_AGREED), ...(r.caveats || [])], disagree: d };
}
function assessGrade(p, how) { return agreeing(p, gradeOf(p, how)); }
function gradeOf(p, { estimate = true } = {}) {
  const none = (status, why, extra = {}) => ({ status, grade: null, score: null, confidence: null, caveats: [], reasons: [why], anatomy: null, method: null, ...extra });
  if (!p) return none("missing", t("No product"));
  if(p.provenance==="local") {
    const quality=dataQuality(p),said=t("You entered these values yourself. This is not a source-reported grade.");
    if(quality.state==="blocked")return none("withheld",quality.reasons.join(". "),{quality});
    return estimate?calculated(p,quality,said):none("local",said,{quality});
  }
  const quality = dataQuality(p);
  if (quality.state === "blocked") return none("withheld", quality.reasons.join(". ") + ".", { quality });
  if (p.partial) return none("preview", t("Search preview: open the full record before comparing grades."), {quality});
  if (!isGrade(p.nutriScore)) {
    const said = t("The source does not report a Nutri-Score for this product. FoodScan will not guess one.");
    if (!estimate) return none("missing", said, { quality });
    // 62.0: the bulk export blends in nutrients Open Food Facts estimated from ingredients (a live read of 16 such records: 2 had no salt on the label),
    // so a dated catalogue copy never yields a grade FoodScan calculates itself. Open the product to read the current record.
    if (p.catalogueSnapshot) return none("missing", `${said} ${t("This is a dated catalogue copy: refresh it from the live database to see whether the label supports a calculated grade.")}`, { quality });
    return calculated(p, quality, said);
  }
  // 103: a drink the source graded with the table for solid foods (a soda at B, a sweetened iced tea at A) is recalculated with the drinks table
  // 104: the check also runs for callers that want published grades only (estimate:false: the week bar, the public pages, swap candidates).
  // They never get the letter back as "reported": it is withheld, and correctedGrade carries the single letter the drinks table gives, if any.
  const unpublished = r => none("withheld", r.caveats?.[0] || r.reasons?.[0] || "", { quality, sourceGrade: p.nutriScore, wrongTable: r.wrongTable === true, sweetenersAdded: r.sweetenersAdded === true, correctedGrade: isGrade(r.grade) ? r.grade : null });
  const drinkFix = ns23DrinkCheck(p);
  if (drinkFix) { const r = drinkRegraded(p, quality, drinkFix); return estimate ? r : unpublished(r); }
  // 103: a drink whose published points leave out the sweeteners its own ingredient list names gets the 4 points the rules add for them
  const sweetFix = ns23SweetenerCheck(p);
  if (sweetFix) { const r = sweetenerRegraded(p, quality, sweetFix); return estimate ? r : unpublished(r); }
  if (!p.nutriScoreMethod && !p.nutriScoreData && estimate && !quality.unnamed) {
    // 62.0: every Nutri-Score table (drinks, cheese, fats, nuts and seeds as well as ordinary foods) is recomputed from the nutrition we
    // hold and compared with the POINTS the source published. Equal points reproduce the grade; a letter no table can give for those
    // points is a contradiction and is withheld. Differing points leave the grade unversioned and out of every "higher grade" claim.
    const proof = ns23Verify(p);
    if (proof.status === "contradicts") return none("withheld", t("The reported grade cannot follow from the reported 2023 points for this food."), { quality, sourceGrade: p.nutriScore, calculationConflict: true });
    if (proof.status === "reproduced") return reproducedByPoints(p, quality, proof);
    if (proof.status === "consistent" && proof.reason === "points-differ") p = { ...p, pointsDiffer: proof.tried?.[0]?.score };
    const check = estimateNutriScore(p);
    if (check.ok) {
      if (check.grade !== p.nutriScore) return none("withheld", t("The unversioned source grade does not match the supported 2023 calculation. Check the current package before relying on a grade."), {quality, sourceGrade:p.nutriScore, calculationConflict:true});
      // 64.0: a dated catalogue copy whose letter merely AGREES with an estimate (no matching points) is not a verified grade: it stays the source's own, unversioned.
      if (!p.catalogueSnapshot) {
      const result = calculated(p, quality, "");
      return {...result, sourceGrade:p.nutriScore, sourceGradeVersion:null, reproducedSourceGrade:true,
        caveats:[t("The source did not identify its grade version. FoodScan independently reproduced this grade using the 2023 rules; this is not a physical-package verification."), ...result.caveats]};
      }
    }
  }
  const caveats = [];
  if (!p.nutriScoreMethod) caveats.push(t("The source did not identify the grade algorithm version. It is not used to claim a higher grade than another product."));
  if (Number.isFinite(p.pointsDiffer)) caveats.push(p.nutritionEstimated
    ? t("Some values in this record were estimated from the ingredient list, so the nutrition shown works out to {score} points, not the {published} the source published from the label. Check the package.", { score: p.pointsDiffer, published: p.nutriScoreValue })
    : t("The nutrition shown works out to {score} points, not the {published} the source published, so the record may have been edited after it was graded. Check the package.", { score: p.pointsDiffer, published: p.nutriScoreValue }));
  if (snapshotExpired(p)) caveats.push(t("This catalogue snapshot is more than 90 days old, so its grade may not be current. Check the live record or the package."));
  if (quality.unnamed) caveats.push(t("The source has no product name. The grade follows the barcode and the numbers; check that the photo matches your pack."));
  if (p.basisSource === "assumed") caveats.push(t("The record does not say whether values are per 100 g or 100 ml, so per 100 g was assumed for the facts below."));
  const fields = fieldCount(p);
  if (fields < 4) caveats.push(t("Few label values are reported for this product."));
  const anatomy = explainGrade(p);
  if (!anatomy && !p.partial) caveats.push(t("The source did not publish the point-by-point calculation for this record."));
  // 84.0 audit: a grade whose core label values (energy, sugars, saturated fat, salt) are absent from the record cannot be checked against the label;
  // say exactly which are missing and never present it with more than low confidence.
  const coreN = p?.nutrition || {}, coreKnown = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;
  const coreMissing = [!coreKnown(coreN.kj) && !coreKnown(coreN.kcal) && "energy", !coreKnown(coreN.sugars) && "sugars", !coreKnown(coreN.saturatedFat) && "saturated fat", !coreKnown(coreN.salt) && "salt"].filter(Boolean);
  if (coreMissing.length && !p.partial) caveats.unshift(t("Unverified grade: the record is missing {list}, so this grade cannot be checked against the label. Check the package.", { list: coreMissing.map((x) => t(x)).join(", ") }));
  const confidence = p.partial || coreMissing.length ? "low" : fields >= 6 && anatomy ? "high" : fields >= 3 ? "medium" : "low";
  return { status: p.partial ? "preview" : "reported", missingInputs: coreMissing.length ? coreMissing : void 0, unverified: coreMissing.length > 0 || void 0, grade: p.nutriScore, score: Number.isFinite(p.nutriScoreValue) ? p.nutriScoreValue : null, confidence, caveats, reasons: [], anatomy, method: p.nutriScoreMethod || (anatomy ? "2023" : null), quality };
}
const snapshotExpired = p => Number.isFinite(p?.catalogueSnapshot?.exportedAt) && Date.now() - p.catalogueSnapshot.exportedAt > 90 * 864e5;
function sweetenerRegraded(p, quality, d) {
  const source = p.nutriScore, extra = { quality, sourceGrade: source, sweetenersAdded: true };
  // a dated catalogue copy blends in estimated nutrients, so it never carries a grade FoodScan calculated itself: the live record does
  if (p.catalogueSnapshot || p.nutritionEstimated) return { status: "withheld", grade: null, score: null, confidence: null, caveats: [], reasons: [t("Open Food Facts published {source} for this drink without counting the sweeteners its own record shows. Open the product to see the grade with them counted.", { source })], anatomy: null, method: null, ...extra };
  const data = ns23Data(d.calc, d.input, "beverage");
  const anatomy = explainGrade({ ...p, nutriScore: d.calc.grade, nutriScoreValue: d.calc.score, nutriScoreData: data });
  if (anatomy) { anatomy.estimated = true; anatomy.range = [d.calc.score, d.calc.score]; anatomy.flags = { beverage: true, water: false, fatOil: false }; }
  return { status: "estimated", grade: d.calc.grade, score: d.calc.score, scoreRange: [d.calc.score, d.calc.score], confidence: "high", caveats: [t("Open Food Facts published {source} for this drink without the 4 points the Nutri-Score 2023 rules add for sweeteners. Its own record shows it contains them ({evidence}), so the drinks table gives {grade}. This is FoodScan's calculation, not a grade printed on the pack.", { source, grade: d.calc.grade, evidence: t(d.evidence === "category" ? "filed under artificially sweetened drinks" : "named in the ingredient list") })], reasons: [], anatomy, method: "2023-calculated",
    estimate: { ok: true, grade: d.calc.grade, score: d.calc.score, range: [d.calc.score, d.calc.score], data, assumptions: [] }, ...extra };
}
function drinkRegraded(p, quality, d) {
  const source = p.nutriScore, extra = { quality, sourceGrade: source, wrongTable: true, drinkLetters: d.state === 'band' ? d.letters : d.state === 'corrected' ? [d.calc.grade] : null };
  const held = why => ({ status: "withheld", grade: null, score: null, confidence: null, caveats: [], reasons: [why], anatomy: null, method: null, ...extra });
  if (d.state === "impossible") return held(t("Open Food Facts published A for this drink, calculated with the table for solid foods. Under the Nutri-Score 2023 rules only water can be A among drinks, and the record lacks the values to calculate the drink's own grade. Check the package."));
  if (d.state === "band") return held(t("Open Food Facts published {source} for this drink, calculated with the table for solid foods. With the drinks table the same values give {letters}, depending on {list}, which the record does not report.", { source, letters: d.letters.join(", "), list: d.missing.map(x => t(x)).join(", ") }));
  // a dated catalogue copy blends in estimated nutrients, so it never carries a grade FoodScan calculated itself: the live record does
  if (p.catalogueSnapshot || p.nutritionEstimated) return held(t("Open Food Facts published {source} for this drink, calculated with the table for solid foods. Open the product to see the grade the drinks table gives for its current label values.", { source }));
  const data = ns23Data(d.calc, d.input, "beverage");
  const anatomy = explainGrade({ ...p, nutriScore: d.calc.grade, nutriScoreValue: d.calc.score, nutriScoreData: data });
  if (anatomy) { anatomy.estimated = true; anatomy.range = [d.calc.score, d.calc.score]; anatomy.flags = { beverage: true, water: false, fatOil: false }; }
  const caveats = [t("Open Food Facts published {source} for this drink, calculated with the table for solid foods. The Nutri-Score 2023 rules score drinks with their own table, where the same label values give {grade}. This is FoodScan's calculation, not a grade printed on the pack.", { source, grade: d.calc.grade })];
  if (d.juice) caveats.push(t("The fruit share (100 %) is read from the product name, which states a pure juice. A pure juice contains no sweeteners."));
  if (d.tier !== "complete") caveats.push(t("Values the record does not report could change the points, but not the letter."));
  return { status: "estimated", grade: d.calc.grade, score: d.calc.score, scoreRange: [d.calc.score, d.calc.score], confidence: d.tier === "complete" ? "high" : "medium", caveats, reasons: [], anatomy, method: "2023-calculated",
    estimate: { ok: true, grade: d.calc.grade, score: d.calc.score, range: [d.calc.score, d.calc.score], data, assumptions: [] }, ...extra };
}
function reproducedByPoints(p, quality, proof) {
  const data = ns23Data(proof.calc, proof.input, proof.kind);
  const anatomy = explainGrade({ ...p, nutriScore: proof.calc.grade, nutriScoreValue: proof.calc.score, nutriScoreData: data });
  if (anatomy) { anatomy.estimated = false; anatomy.flags = { beverage: proof.kind === "beverage", water: false, fatOil: proof.kind === "fat" }; }
  const comparable = proof.tier !== "partial";
  const caveat = comparable
    ? t("The source did not identify its grade version. FoodScan independently reproduced this grade and its {points} points with the 2023 rules for this kind of food; this is not a physical-package verification.", { points: proof.calc.score })
    : t("The published points ({points}) agree with the nutrition shown, but the record does not report {list}, and the letter could be {letters} depending on it. This is the source's own grade, not used to claim a higher grade than another product.", { points: proof.calc.score, list: proof.missing.map(x => t(x)).join(", "), letters: proof.letters.join(" or ") });
  // Status stays "reported": the grade is the SOURCE's, and FoodScan's own calculation reproduced it point for point. Only grades FoodScan
  // had to calculate itself are "estimated" (and shown as calculated). The method marks it comparable with other 2023 grades.
  return { status: "reported", grade: proof.calc.grade, score: proof.calc.score, confidence: proof.tier === "complete" ? "high" : proof.tier === "robust" ? "medium" : "low", caveats: snapshotExpired(p) ? [caveat, t("This catalogue snapshot is more than 90 days old, so its grade may not be current. Check the live record or the package.")] : [caveat], reasons: [], anatomy, method: comparable ? "2023-calculated" : null, evidenceTier: proof.tier === "complete" ? "complete-input" : proof.tier === "robust" ? "robust-to-missing-inputs" : "partial-input-agreement", missingInputs: proof.missing, quality,
    estimate: { ok: true, grade: proof.calc.grade, score: proof.calc.score, range: [proof.calc.score, proof.calc.score], data, assumptions: [] }, sourceGrade: p.nutriScore, sourceGradeVersion: null, reproducedSourceGrade: true, reproducedByPoints: true, reproducedKind: proof.kind };
}
function calculated(p, quality, said) {
  const e = estimateNutriScore(p);
  if (!e.ok) return { status: "missing", grade: null, score: null, confidence: null, caveats: [], reasons: [e.reason === "unusable" ? said : `${said} ${e.message}`], anatomy: null, method: null, quality, estimate: e };
  const anatomy = explainGrade({ ...p, nutriScore: e.grade, nutriScoreValue: e.score, nutriScoreData: e.data });
  const [low, high] = e.range;
  if (anatomy) {
    anatomy.estimated = true;
    anatomy.range = e.range;
    anatomy.flags = { beverage: false, water: false, fatOil: false };
    if (low !== high) anatomy.summary = t("Points: about {score}, anywhere from {low} to {high}", { score: e.score, low, high });
  }
  return { status: "estimated", grade: e.grade, score: e.score, scoreRange: e.range, confidence: "medium", caveats: e.assumptions, reasons: [], anatomy, method: "2023-calculated", quality, estimate: e };
}
var LABEL = {
  energy: "Energy",
  sugars: "Sugars",
  saturated_fat: "Saturated fat",
  salt: "Salt",
  non_nutritive_sweeteners: "Sweeteners",
  proteins: "Protein",
  fiber: "Fibre",
  fruits_vegetables_legumes: "Fruit, veg & legumes",
  energy_from_saturated_fat: "Energy from saturated fat",
  saturated_fat_ratio: "Saturated share of fat"
};
var labelOf = (id) => LABEL[id] ? t(LABEL[id]) : id.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
function amount(item) {
  if (item.value === null) return "";
  return `${figure(item.value)} ${item.unit || ""}`.trim();
}
function explainGrade(p) {
  const d = p?.nutriScoreData;
  if (!d || !isGrade(p.nutriScore) || !d.negative.length) return null;
  const row = (x) => ({ id: x.id, label: labelOf(x.id), points: x.points, max: x.max, amount: amount(x), share: x.max ? x.points / x.max : 0 });
  const negative = d.negative.map(row), positive = d.positive.map(row);
  const maxOf = (list2) => list2.reduce((a, x) => a + x.max, 0);
  const score = Number.isFinite(p.nutriScoreValue) ? p.nutriScoreValue : null;
  const counted = d.countProteins;
  const note = !counted && !d.water ? /greater_than_or_equal_to_11|negative_points/.test(d.proteinReason) && !d.cheese ? (/greater_than_or_equal_to_7/.test(d.proteinReason) ? t("Protein is not counted here: for fats, oils, nuts and seeds the Nutri-Score rules leave it out when a product has 7 or more unfavourable points.") : t("Protein is not counted here: the Nutri-Score rules leave it out when a product has 11 or more unfavourable points.")) : t("Protein is not counted for this product under the Nutri-Score rules.") : "";
  const why = [], what = (x) => x.amount ? t("{label} at {amount}", { label: x.label.toLowerCase(), amount: x.amount }) : x.label.toLowerCase();
  const parts = (x, side) => ({ label: x.label, amount: x.amount, points: x.points, max: x.max, side });
  for (const x of [...negative].filter((x2) => x2.points > 0).sort((a, b) => b.share - a.share || b.points - a.points).slice(0, 2))
    why.push({ tone: x.share >= 0.34 ? "down" : "minor", ...parts(x, "against"), text: t(x.points >= x.max ? "Against it: {what}, {points} of {max} points (the maximum)." : "Against it: {what}, {points} of {max} points.", { what: what(x), points: x.points, max: x.max }) });
  for (const x of [...positive].filter((x2) => x2.points > 0).sort((a, b) => b.points - a.points).slice(0, 2))
    why.push({ tone: "up", ...parts(x, "favour"), text: t("In its favour: {what}, {points} of {max} points.", { what: what(x), points: x.points, max: x.max }) });
  if (!why.some((w) => w.tone === "down" || w.tone === "minor")) why.unshift({ tone: "up", text: t("No unfavourable points were recorded for energy, sugars, saturated fat or salt.") });
  if (["A", "B"].includes(p.nutriScore)) why.sort((a, b) => (a.tone === "up" ? 0 : 1) - (b.tone === "up" ? 0 : 1));
  if (note) why.push({ tone: "note", text: note });
  return {
    score,
    grade: p.nutriScore,
    version: d.version,
    beverage: d.beverage,
    negative: { points: d.negativePoints, max: maxOf(negative), items: negative },
    positive: { points: d.positivePoints, max: maxOf(positive), items: positive, counted },
    why,
    note,
    summary: score === null ? "" : tn(d.negativePoints, "Points {score}: {n} point against it", "Points {score}: {n} points against it", { score }) + (d.positivePoints ? t(", minus {n} in its favour", { n: d.positivePoints }) : "")
  };
}

