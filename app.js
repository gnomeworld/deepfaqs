
const D=window.DEEPFAQS_DATA, $=s=>document.querySelector(s);
const catMap=Object.fromEntries(D.categories.map(c=>[c.id,c]));
let resourceOffset=0; // Always begin with the first community resources.

function esc(s){return s.replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]))}
function faqHTML(f){
 const paragraph=(p,i)=>`<p>${f.codeParagraphIndices?.includes(i)?`<code>${esc(p)}</code>`:f.boldParagraphIndices?.includes(i)?`<strong>${esc(p)}</strong>`:f.boldNotePrefix&&p.startsWith("Note: ")?`<strong>Note:</strong> ${esc(p.slice(6))}`:esc(p)}</p>`;
 const table=f.table?`<table class="faq-data-table"><thead><tr>${f.table.headers.map(h=>`<th>${esc(String(h))}</th>`).join("")}</tr></thead><tbody>${f.table.rows.map(row=>`<tr>${row.map(cell=>`<td>${esc(String(cell))}</td>`).join("")}</tr>`).join("")}</tbody></table>`:"";
 const bullets=f.bullets?`<ul class="faq-bullets">${f.bullets.map((b,i)=>{const link=f.bulletLinks?.find(l=>l.index===i); if(link&&b.includes(link.text)){const at=b.indexOf(link.text);return `<li>${esc(b.slice(0,at))}<a href="${esc(link.url)}" target="_blank" rel="noopener">${esc(link.text)}</a>${esc(b.slice(at+link.text.length))}</li>`;} const split=f.boldBulletPrefixes?b.indexOf(": "):-1;return `<li>${split>=0?`<strong>${esc(b.slice(0,split))}:</strong> ${esc(b.slice(split+2))}`:esc(b)}</li>`}).join("")}</ul>`:"";
 const links=(f.links||[]).map(l=>`<span class="faq-link-item">See the <a class="faq-link" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a></span>`).join("");
 return `<div class="faq" id="faq-${esc(f.id)}"><b>${esc(f.question)}</b>${f.answer?`${f.paragraphs?(f.bulletsAfterFirstParagraph?f.paragraphs.map((p,i)=>`${paragraph(p,i)}${i===(f.bulletsAfterParagraphIndex??0)?bullets:""}`).join(""):f.paragraphs.map(paragraph).join("")):`<p>${esc(f.answer)}</p>`}${f.bulletsAfterFirstParagraph?"":bullets}${table}${links?`<div class="faq-links">${links}</div>`:""}`:`<span class="pending">${esc(catMap[f.category]?.name||"FAQ")} • Answer coming soon</span>`}</div>`
}

// Search-only accordion: category pages continue using their existing full answers.
function searchFaqHTML(f){
 const full=faqHTML(f);
 const start=full.indexOf('>',full.indexOf('class="faq"'))+1;
 const body=full.slice(start,full.lastIndexOf('</div>'));
 // Remove only the leading question title; keep the original answer markup.
 const answer=body.replace(/^<b>[\s\S]*?<\/b>/,'');
 return `<details class="faq search-faq" id="faq-${esc(f.id)}"><summary>${esc(f.question)}</summary><div class="search-faq-answer">${answer}</div></details>`;
}

function renderCategories(){
 $("#categoryGrid").innerHTML=D.categories.map(c=>{
   const n=D.faqs.filter(f=>(f.category===c.id||(f.secondaryCategories||[]).includes(c.id))).length;
   return `<button class="cat" data-cat="${c.id}"><span class="ico">${c.icon}</span>${esc(c.name)}<small style="display:block;color:#8aa0a7;margin-top:5px">${n} questions</small></button>`
 }).join("");
 document.querySelectorAll("[data-cat]").forEach(b=>b.onclick=()=>openCategory(b.dataset.cat));
}
function orderedFaqs(id){
 const order=D.faqOrder?.[id]||[];
 const ranks=new Map(order.map((fid,i)=>[fid,i]));
 return D.faqs.filter(f=>(f.category===id||(f.secondaryCategories||[]).includes(id))).sort((a,b)=>(ranks.get(a.id)??10000)-(ranks.get(b.id)??10000));
}
function openCategory(id){
 $("#categoryPanel").classList.remove("featured-mode");
 const c=catMap[id]; $("#categoryTitle").textContent=`${c.icon} ${c.name}`;
 $("#categoryQuestions").innerHTML=orderedFaqs(id).map(faqHTML).join("");
 $("#categoryPanel").classList.remove("hidden"); $("#categoryPanel").scrollIntoView({behavior:"smooth",block:"start"});
}
$("#closeCategory").onclick=()=>$("#categoryPanel").classList.add("hidden");

function renderResources(){
 const shown=[0,1,2].map(i=>D.resources[(resourceOffset+i)%D.resources.length]);
 $("#resourceCards").innerHTML=shown.map(r=>`<a class="resource-card" target="_blank" rel="noopener" href="${r.url}"><span class="resource-icon">${r.icon}</span><span><b>${esc(r.name)}</b><small>${esc(r.description)} ↗</small></span></a>`).join("");
}
$("#next").onclick=()=>{resourceOffset=(resourceOffset+1)%D.resources.length;renderResources()};
$("#prev").onclick=()=>{resourceOffset=(resourceOffset-1+D.resources.length)%D.resources.length;renderResources()};

// IS is a case-sensitive search acronym; lowercase "is" is ordinary grammar.
// OOS and its written-out forms are interchangeable search concepts.
const STOP_WORDS=new Set(["a","an","and","are","as","at","be","by","can","could","do","does","for","from","how","i","in","it","my","of","on","or","the","to","was","were","what","when","where","which","who","why","will","with","you","your"]);
function searchWords(value){
 return (String(value||"").toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]);
}
function termMatches(term,words){
 return words.some(w=>w===term||(term.length>=4&&w.startsWith(term)));
}
function faqSearchText(f){
 return [f.question,f.answer,...(f.searchAliases||[]),...(f.paragraphs||[]),...(f.bullets||[]),...(f.table?f.table.rows.flat():[])].join(" ");
}
function seasonMatches(f,acronym){
 const content=faqSearchText(f);
 // Explicit acronyms must be uppercase in FAQ content, or use the expanded phrase.
 // Lowercase "is" in English prose must never count as the IS acronym.
 return acronym==="is" ? /\bIS\b/.test(content)||/\bin[\s-]+season\b/i.test(content)
                       : /\bOOS\b/i.test(content)||/\bout[\s-]+of[\s-]+season\b/i.test(content);
}
function seasonQuestionScore(f,acronym){
 const pattern=acronym==="is"?/\bIS\b|\bin[\s-]+season\b/i:/\bOOS\b|\bout[\s-]+of[\s-]+season\b/i;
 return pattern.test(f.question)?150:pattern.test((f.searchAliases||[]).join(" "))?110:30;
}
function search(rawQuery){
 const panel=$("#searchPanel");
 const raw=rawQuery.trim();
 if(!raw){panel.classList.add("hidden");$("#showMoreResults").hidden=true;return}
 // Normalize both written-out seasonality phrases to their acronyms.
 // Only uppercase IS is recognized as the abbreviation in typed queries.
 const normalizedRaw=raw.replace(/\bout[\s-]+of[\s-]+season\b/gi,"OOS")
                        .replace(/\bin[\s-]+season\b/gi,"IS");
 const originalInput=searchWords(normalizedRaw);
 // Only explicit four-star queries get special matching. Bare "4" stays broad.
 const fourStarQuery=/^4\s*(?:stars?\b|★)$/i.test(raw);
 const landmarkQuery=/^(?:landmarks?|landlark|restoration|restore\s+landmarks?|secondary\s+building(?:\s+quests?)?|building\s+quests?)$/i.test(raw.trim());
 // Only combined rod + durability/breakage/catch-count intent gets this targeted result.
 // Bare "carbon rod" and "how many fish" keep their normal broad matches.
 const rodDurabilityQuery=/\b(?:rod|rods|carbon|fiberglass|fibreglass|wooden)\b/i.test(raw) &&
   (/\b(?:break|breaks|breaking|broken|durability|durable|lifespan|lifetime|wear|last|lasting)\b/i.test(raw) ||
    /\b(?:how many|number of)\s+(?:fish|catches)\b/i.test(raw) ||
    /\b(?:fish|catches)\b.*\b(?:before|until)\b.*\bbreak/i.test(raw));
 // Catch-count phrasing refers to rod lifespan, even when "rod" is omitted.
 const catchCountQuery=/\b(?:number of catches|how many catches|how many fish (?:can i |can you |could i |could you )?catch|fish before (?:it |the rod )?breaks?|catches before (?:it |the rod )?breaks?|rod lifespan)\b/i.test(raw);
 const durabilityTopicQuery=/^\s*(?:rod\s+)?durability\s*$/i.test(raw);
 const sonarQuery=originalInput.length===1 && ["echosounder","echosonar","sonar"].includes(originalInput[0]);
 // XP farming variants use the same matching set as the general XP topic.
 const xpFarmQuery=/^\s*(?:farm\s+xp|xp\s+farm|farming\s+xp|xp\s+farming)\s*$/i.test(raw);
 const xpPriorityQuery=xpFarmQuery||(originalInput.length===1&&originalInput[0]==="xp");
 const input=sonarQuery?["echosounder"]:(xpFarmQuery?["xp"]:originalInput);
 const wantsOOS=input.includes("oos");
 const wantsIS=/\bIS\b/.test(normalizedRaw);
 const terms=input.filter(t=>t!=="is"&&t!=="oos"&&!STOP_WORDS.has(t));
 if(!terms.length&&!wantsIS&&!wantsOOS){
   $("#resultCount").textContent="Try a more specific search";
   $("#results").innerHTML='<div class="faq"><b>Try a more specific search term 🎣</b><p>Search for a topic such as IS, OOS, monsters, lures, or clans.</p></div>';
   $("#showMoreResults").hidden=true;
   panel.classList.remove("hidden");return;
 }
 // Rank the same matching FAQs by how closely their questions match the query.
 // Normalization ignores punctuation and case; it does not alter match eligibility.
 const normalizedQuery=terms.join(" ");
 const scored=D.faqs.filter(f=>f.published!==false&&f.answer).map((f,index)=>{
   if(wantsIS&&!seasonMatches(f,"is"))return null;
   if(wantsOOS&&!seasonMatches(f,"oos"))return null;
   const c=catMap[f.category]?.name||"";
   const question=searchWords(f.question);
   const aliases=searchWords((f.searchAliases||[]).join(" "));
   const answer=searchWords([f.answer,(f.paragraphs||[]).join(" "),(f.bullets||[]).join(" "),f.table?f.table.rows.flat().join(" "):""].join(" "));
   const category=searchWords(c+" "+(f.secondaryCategories||[]).map(id=>catMap[id]?.name||"").join(" "));
   if(fourStarQuery){
     // 4★, 4-star, and 4 star are equivalent; exclude unrelated 4 AM matches.
     if(!/\b4\s*(?:★|[\- ]?stars?\b)/i.test(faqSearchText(f)))return null;
   }else if(!terms.every(t=>[question,aliases,answer,category].some(words=>termMatches(t,words))))return null;
   const score=terms.reduce((sum,t)=>sum+(question.includes(t)?100:termMatches(t,question)?80:aliases.includes(t)?65:termMatches(t,aliases)?55:answer.includes(t)?30:termMatches(t,answer)?20:termMatches(t,category)?5:0),0)
     +(wantsIS?seasonQuestionScore(f,"is"):0)+(wantsOOS?seasonQuestionScore(f,"oos"):0);
   // Search-only ranking. Category pages use orderedFaqs() independently.
   // Prefer precise matches first; for broad topic queries, prioritize
   // explanatory and gameplay-basics questions over narrow details.
   const stem=w=>w.endsWith("ies")?w.slice(0,-3)+"y":w.endsWith("s")&&w.length>3?w.slice(0,-1):w;
   const qWords=question.filter(w=>!STOP_WORDS.has(w));
   const allInQuestion=terms.length>0&&terms.every(t=>termMatches(t,question));
   const phraseInQuestion=terms.length>1&&question.some((_,i)=>
     terms.every((t,j)=>question[i+j]&&stem(question[i+j])===stem(t)));
   const normalizedTitle=qWords.map(stem).join(" ");
   const normalizedTerms=terms.map(stem).join(" ");
   const exactTitle=normalizedTitle===normalizedTerms;
   const title=f.question.trim().toLowerCase();
   const narrowDetail=/\b(rewards?|costs?|prices?|travel costs?|upgrades?|highest|badges?|rankings?|various|fish sets?|locked door|portal|teleporter|calculate|levels?|gold|separate)\b/i.test(title);
   const introductory=/^(what (?:is|are|do|does)|how (?:do|does|can)|when (?:do|does|is|are)|where (?:is|are))\b/i.test(title);
   const basics=/^(what (?:is|are|do|does)|when (?:do|does|is|are)|where (?:is|are))\b/i.test(title);
   const topicFocus=allInQuestion ? (phraseInQuestion||terms.length===1?1:0.75) : 0;
   // Exact titles and phrase coverage take precedence. Within comparable
   // topical matches, favor basic questions; details follow.
   // Currency query: distinguish the exact word "gold" from "golden".
   // Keep the same matches; only prioritize questions explicitly about gold.
   const goldCurrencyBoost=terms.length===1&&terms[0]==="gold"&&question.includes("gold")?320:0;
   // For the ambiguous single-word query "gold", prioritize currency/economy
   // FAQs over equipment named Gold and golden collectibles. Other queries
   // retain their established ranking; matching and result counts are unchanged.
   const goldEconomyBoost=terms.length===1&&terms[0]==="gold"&&
     (f.category==="economy"||(f.secondaryCategories||[]).includes("economy"))?650:0;
   const relevance=score+goldCurrencyBoost+goldEconomyBoost+(exactTitle?1200:0)
     +(allInQuestion?300:0)+(phraseInQuestion?250:0)
     +(topicFocus*100)
     +(allInQuestion&&introductory?140:0)
     +(allInQuestion&&basics?65:0)
     -(allInQuestion&&narrowDetail?170:0)
     +(allInQuestion?Math.max(0,80-qWords.length*10):0);
   return {f,score:relevance,index};
 }).filter(Boolean).sort((a,b)=>b.score-a.score||a.index-b.index);
 // Explicit four-star searches: prioritize the practical new FAQ.
 if(fourStarQuery){
   scored.sort((a,b)=>(a.f.id==="v037-four-star-lures"?-1:b.f.id==="v037-four-star-lures"?1:0)||b.score-a.score||a.index-b.index);
 }
 // Practical catch-count searches lead with the per-rod answer.
 // General durability searches lead with the definition, followed by catch counts.
 if(rodDurabilityQuery||catchCountQuery||durabilityTopicQuery){
   const ids=durabilityTopicQuery
     ?["getting-started-22","v039-rod-durability-comparison"]
     :["v039-rod-durability-comparison"];
   ids.slice().reverse().forEach(id=>{
     const existing=scored.find(item=>item.f.id===id);
     if(existing){scored.splice(scored.indexOf(existing),1);scored.unshift(existing);}
     else {const faq=D.faqs.find(f=>f.id===id&&f.published!==false);
       if(faq)scored.unshift({f:faq,score:9999,index:D.faqs.indexOf(faq)});}
   });
 }
 // Approved landmark/secondary-building queries: put the dedicated guide first,
 // while preserving other relevant results and normal searches.
 if(landmarkQuery){
   const landmarkId="v038-landmark-restoration";
   const main=scored.find(item=>item.f.id===landmarkId);
   if(main){ scored.splice(scored.indexOf(main),1); scored.unshift(main); }
   else { const faq=faqs.find(f=>f.id===landmarkId); if(faq)scored.unshift({f:faq,score:9999,index:faqs.indexOf(faq)}); }
 }
 // Approved XP searches: practical guides first, then XP Booster.
 if(xpPriorityQuery){
   const ids=["xp-progression-1","xp-progression-2","xp-progression-3","getting-started-23"];
   const ranks=new Map(ids.map((id,i)=>[id,i]));
   scored.sort((a,b)=>(ranks.get(a.f.id)??Infinity)-(ranks.get(b.f.id)??Infinity)||b.score-a.score||a.index-b.index);
 }
 // Exact single-word search overrides: no effect on other queries.
 // Curated fish FAQs are prioritized; all other matches keep their score order.
 const fishPriority = ["getting-started-12", "getting-started-13", "v143-02", "v156-03", "getting-started-16", "v143-08", "seasons-2", "fish-fishing-14", "v191-lure-vs-bait", "v194-temporary-luck", "v139-fish-price", "v158-09", "economy-1", "seasons-11", "lures-baits-6", "getting-started-17", "v142-03", "buildings-7", "buildings-4", "buildings-5"];
 if(terms.length===1 && !wantsIS && !wantsOOS && terms[0]==="fish"){
   const priority=new Map(fishPriority.map((id,i)=>[id,i]));
   scored.sort((a,b)=>(priority.get(a.f.id)??Infinity)-(priority.get(b.f.id)??Infinity)||b.score-a.score||a.index-b.index);
 }
 // Exact "season" search: approved first-page order; remaining matches stay in score order.
 const seasonPriority = ["seasons-9", "seasons-1", "seasons-12", "seasons-2", "fish-fishing-14", "seasons-11", "quests-6", "seasons-3", "v158-05", "xp-progression-11"];
 if(terms.length===1 && !wantsIS && !wantsOOS && terms[0]==="season"){
   const priority=new Map(seasonPriority.map((id,i)=>[id,i]));
   scored.sort((a,b)=>(priority.get(a.f.id)??Infinity)-(priority.get(b.f.id)??Infinity)||b.score-a.score||a.index-b.index);
 }
 // For "money", bring the practical gold-farming FAQ to the top.
 if(terms.length===1 && !wantsIS && !wantsOOS && terms[0]==="money"){
   scored.sort((a,b)=>(a.f.id==="economy-1"?-1:b.f.id==="economy-1"?1:0)||b.score-a.score||a.index-b.index);
 }
 // Exact EchoSounder/Sonar aliases: same curated 11 results in approved order.
 // Does not change matching or ranking for longer queries containing these words.
 if(sonarQuery){
   const sonarPriority=[
     "v036-sonar-intro","new-0133-06","new-0133-10","new-0133-07",
     "new-0133-08","new-0133-05","v174-sonar-monster-cost",
     "v175-sonar-daily-monster-location","new-0133-09",
     "v174-sonar-unidentified-cost","v174-sonar-deactivation"
   ];
   const ranks=new Map(sonarPriority.map((id,i)=>[id,i]));
   scored.splice(0,scored.length,...scored.filter(x=>ranks.has(x.f.id))
     .sort((a,b)=>ranks.get(a.f.id)-ranks.get(b.f.id)));
 }
 // Motor/engine aliases: keep the three approved FAQs first, then normal matches.
 if(/^(?:motors?|engines?)$/i.test(raw)){
   const ids=["v048-motor-speed","getting-started-9","v048-other-speed"];
   ids.slice().reverse().forEach(id=>{
     const i=scored.findIndex(x=>x.f.id===id);
     if(i>=0)scored.unshift(scored.splice(i,1)[0]);
     else {const f=D.faqs.find(f=>f.id===id&&f.published!==false&&f.answer);if(f)scored.unshift({f,score:9999,index:D.faqs.indexOf(f)});}
   });
 } else if(/^(?:single|double)\s+(?:motor|engine)s?$|^motor\s+speed$/i.test(raw)){
   const i=scored.findIndex(x=>x.f.id==="v048-motor-speed");if(i>0)scored.unshift(scored.splice(i,1)[0]);
 }
 // Trash Museum: preserve the leading result and move the income FAQ to second.
 if(/^trash\s+museum$/i.test(raw)){
   const i=scored.findIndex(x=>x.f.id==="buildings-19");
   if(i>1){const [income]=scored.splice(i,1);scored.splice(1,0,income);}
 }
 // Exact inventory-price phrases prioritize the gem-based fish slot FAQ.
 if(/^fish\s+(?:inventory(?:\s+upgrade)?|slot)\s+(?:price|cost)$/i.test(raw)){
   const i=scored.findIndex(x=>x.f.id==="fish-fishing-20");
   if(i>0)scored.unshift(scored.splice(i,1)[0]);
 }
 const matches=scored.map(x=>x.f);
 $("#resultCount").textContent=matches.length ? `${matches.length} result${matches.length===1?"":"s"} matching “${raw}”` : `No results matching “${raw}”`;
 // Reset pagination whenever the query changes. Keep previously shown FAQs
 // in the DOM when expanding, preserving their open accordion state.
 const results=$("#results");
 const more=$("#showMoreResults");
 results.innerHTML=matches.length?matches.slice(0,10).map(searchFaqHTML).join(""):`<div class="faq"><b>Nothing biting for that search 🎣</b><span class="pending">Try another phrase.</span></div>`;
 let visible=Math.min(10,matches.length);
 const updateMore=()=>{
   more.hidden=visible>=matches.length;
   if(!more.hidden) more.textContent=`Show 10 more (${matches.length-visible} remaining)`;
 };
 more.onclick=()=>{
   const next=Math.min(visible+10,matches.length);
   results.insertAdjacentHTML("beforeend",matches.slice(visible,next).map(searchFaqHTML).join(""));
   visible=next;
   updateMore();
 };
 updateMore();
 panel.classList.remove("hidden");
}

$("#searchInput").addEventListener("input",e=>search(e.target.value));
document.querySelectorAll(".try button").forEach(b=>b.onclick=()=>{$("#searchInput").value=b.textContent;search(b.textContent);$("#searchPanel").scrollIntoView({behavior:"smooth"})});
$("#clearSearch").onclick=()=>{$("#searchInput").value="";$("#searchPanel").classList.add("hidden")};

// Curated Featured Questions: 25 useful FAQs, eight varied picks per page load.
const featuredIds=[
 "getting-started-1","getting-started-12","fish-fishing-2","fish-fishing-3",
 "getting-started-22","maps-travel-1","buildings-7","buildings-3",
 "npcs-7","quests-5","lures-baits-1","skills-2",
 "economy-1","xp-progression-1","seasons-1","seasons-2",
 "q77","dna-01","dna-07","vip-maps-3",
 "clans-7","pvp-2","tournaments-1","events-1","game-settings-4"
];
// If a curated ID changes, omit it rather than showing a missing question.
const featuredPool=featuredIds.map(id=>D.faqs.find(f=>f.id===id)).filter(f=>f&&f.answer&&f.published!==false);
function selectFeatured(pool,count){
 const shuffled=[...pool].sort(()=>Math.random()-.5);
 const selected=[],categories=new Set();
 for(const f of shuffled){if(!categories.has(f.category)){selected.push(f);categories.add(f.category);if(selected.length===count)return selected}}
 for(const f of shuffled){if(!selected.includes(f)){selected.push(f);if(selected.length===count)break}}
 return selected;
}
const featuredFaqs=selectFeatured(featuredPool,8);
$("#popularGrid").innerHTML=featuredFaqs.map(f=>`<button type="button" class="popular-item" data-faq="${esc(f.id)}">${esc(f.question)} <span aria-hidden="true">›</span></button>`).join("");
function openFaq(id){
 const f=D.faqs.find(item=>item.id===id);if(!f)return;
 const c=catMap[f.category];
 const panel=$("#categoryPanel");
 $("#categoryTitle").textContent=`${c.icon} ${c.name}`;
 // Featured navigation is a focused accordion; normal category browsing stays fully expanded.
 $("#categoryQuestions").innerHTML=orderedFaqs(f.category).map(searchFaqHTML).join("");
 panel.classList.add("featured-mode");
 panel.classList.remove("hidden");
 const target=document.getElementById("faq-"+id);
 if(target){target.open=true;requestAnimationFrame(()=>target.scrollIntoView({behavior:"smooth",block:"center"}));}
}
document.querySelectorAll("[data-faq]").forEach(b=>b.addEventListener("click",()=>openFaq(b.dataset.faq)));
// Unique published questions, not duplicated for secondary categories.
const uniqueFaqCount = new Set(D.faqs.filter(f=>f.published !== false && f.answer).map(f=>f.id)).size;
$("#totalFaqCount").textContent = `${Math.floor(uniqueFaqCount / 25) * 25}+`;
$("#footerFaqCount").textContent = uniqueFaqCount;
renderCategories();renderResources();
// Rotate the three cards gently, while keeping manual navigation available.
window.setInterval(()=>{resourceOffset=(resourceOffset+1)%D.resources.length;renderResources()},7000);
