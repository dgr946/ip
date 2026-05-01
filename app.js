const DBKEY = "receptionProIphone.v1";
let state = loadState();
let currentView = "home";
let selectedZone = null;
let selectedPoint = null;
let draftImpacts = [];
let draftPhotos = [];
let signatureData = "";

function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }
function today(){ return new Date().toISOString().slice(0,10); }
function loadState(){
  try { return JSON.parse(localStorage.getItem(DBKEY)) || {clients:[], vehicles:[], receptions:[]}; }
  catch(e){ return {clients:[], vehicles:[], receptions:[]}; }
}
function saveState(){ localStorage.setItem(DBKEY, JSON.stringify(state)); }
function esc(s){ return String(s ?? "").replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m])); }
function byId(id){ return document.getElementById(id); }

function setView(view){
  currentView = view;
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  if(view === "home") renderHome();
  if(view === "clients") renderClients();
  if(view === "newReception") renderNewReception();
  if(view === "receptions") renderReceptions();
}
document.querySelectorAll(".nav-btn").forEach(b => b.addEventListener("click", () => setView(b.dataset.view)));
byId("btnInstallHelp").addEventListener("click", () => alert("Pour installer sur iPhone : ouvrez ce fichier dans Safari, puis Partager → Sur l’écran d’accueil. Les données restent stockées sur l’iPhone."));

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("service-worker.js").catch(()=>{});
}

function renderHome(){
  byId("app").innerHTML = `
    <section class="card">
      <h2>Tableau de bord</h2>
      <div class="grid3">
        <div class="card"><b>${state.clients.length}</b><br><span class="small">clients</span></div>
        <div class="card"><b>${state.vehicles.length}</b><br><span class="small">véhicules</span></div>
        <div class="card"><b>${state.receptions.length}</b><br><span class="small">réceptions</span></div>
      </div>
      <div class="btnrow">
        <button class="btn green" onclick="setView('newReception')">Créer un état des lieux</button>
        <button class="btn" onclick="setView('clients')">Ajouter client / véhicule</button>
        <button class="btn light" onclick="exportData()">Exporter sauvegarde JSON</button>
        <label class="btn light" style="cursor:pointer">Importer sauvegarde JSON
          <input type="file" accept="application/json" style="display:none" onchange="importData(event)">
        </label>
      </div>
      <p class="hint">Version autonome : fonctionne hors ligne une fois installée. Les PDF se font via l’impression Safari : Partager → Imprimer → Enregistrer dans Fichiers.</p>
    </section>
  `;
}

function renderClients(){
  byId("app").innerHTML = `
    <section class="card">
      <h2>Nouveau client</h2>
      <label>Nom</label><input id="cNom" required>
      <label>Téléphone</label><input id="cTel">
      <label>Email</label><input id="cEmail" type="email">
      <label>Adresse</label><textarea id="cAdr"></textarea>
      <button class="btn green" onclick="addClient()">Enregistrer client</button>
    </section>

    <section class="card">
      <h2>Nouveau véhicule</h2>
      <label>Client</label><select id="vClient">${clientOptions()}</select>
      <div class="grid2"><div><label>Marque</label><input id="vMarque"></div><div><label>Modèle</label><input id="vModele"></div></div>
      <div class="grid2"><div><label>Immatriculation</label><input id="vImmat"></div><div><label>Kilométrage</label><input id="vKm"></div></div>
      <label>Date mise en circulation</label><input id="vDate">
      <label>VIN</label><input id="vVin">
      <button class="btn green" onclick="addVehicle()">Enregistrer véhicule</button>
    </section>

    <section class="card">
      <h2>Clients</h2>
      ${state.clients.length ? state.clients.map(c => `
        <div class="item">
          <div class="item-title">${esc(c.nom)}</div>
          <div class="item-sub">${esc(c.telephone)} ${esc(c.email)}</div>
          <div class="btnrow two">
            <button class="btn light" onclick="editClient('${c.id}')">Modifier</button>
            <button class="btn red" onclick="deleteClient('${c.id}')">Supprimer</button>
          </div>
        </div>`).join("") : "<p class='small'>Aucun client.</p>"}
    </section>

    <section class="card">
      <h2>Véhicules</h2>
      ${state.vehicles.length ? state.vehicles.map(v => `
        <div class="item">
          <div class="item-title">${esc(v.marque)} ${esc(v.modele)} — ${esc(v.immatriculation)}</div>
          <div class="item-sub">${esc(clientName(v.clientId))} · ${esc(v.kilometrage)} km</div>
          <div class="btnrow two">
            <button class="btn light" onclick="editVehicle('${v.id}')">Modifier</button>
            <button class="btn red" onclick="deleteVehicle('${v.id}')">Supprimer</button>
          </div>
        </div>`).join("") : "<p class='small'>Aucun véhicule.</p>"}
    </section>
  `;
}

function clientOptions(selected=""){
  if(!state.clients.length) return `<option value="">Ajoutez d'abord un client</option>`;
  return state.clients.map(c => `<option value="${c.id}" ${c.id===selected?"selected":""}>${esc(c.nom)}</option>`).join("");
}
function vehicleOptions(clientId="", selected=""){
  const vs = state.vehicles.filter(v => !clientId || v.clientId === clientId);
  if(!vs.length) return `<option value="">Aucun véhicule</option>`;
  return vs.map(v => `<option value="${v.id}" ${v.id===selected?"selected":""}>${esc(v.marque)} ${esc(v.modele)} - ${esc(v.immatriculation)}</option>`).join("");
}
function clientName(id){ return state.clients.find(c=>c.id===id)?.nom || ""; }
function vehicleName(id){ const v=state.vehicles.find(x=>x.id===id); return v ? `${v.marque||""} ${v.modele||""} - ${v.immatriculation||""}` : ""; }

function addClient(){
  const nom = byId("cNom").value.trim();
  if(!nom) return alert("Nom obligatoire");
  state.clients.push({id:uid(), nom, telephone:byId("cTel").value, email:byId("cEmail").value, adresse:byId("cAdr").value});
  saveState(); renderClients();
}
function editClient(id){
  const c=state.clients.find(x=>x.id===id); if(!c) return;
  const nom=prompt("Nom client", c.nom); if(nom===null) return;
  c.nom=nom; c.telephone=prompt("Téléphone", c.telephone||"")??c.telephone; c.email=prompt("Email", c.email||"")??c.email; c.adresse=prompt("Adresse", c.adresse||"")??c.adresse;
  saveState(); renderClients();
}
function deleteClient(id){
  if(state.vehicles.some(v=>v.clientId===id)) return alert("Impossible : ce client a des véhicules.");
  if(confirm("Supprimer ce client ?")){ state.clients=state.clients.filter(c=>c.id!==id); saveState(); renderClients(); }
}
function addVehicle(){
  const clientId=byId("vClient").value; const marque=byId("vMarque").value.trim(); const modele=byId("vModele").value.trim();
  if(!clientId) return alert("Client obligatoire"); if(!marque||!modele) return alert("Marque et modèle obligatoires");
  state.vehicles.push({id:uid(), clientId, marque, modele, immatriculation:byId("vImmat").value, kilometrage:byId("vKm").value, dateMiseCirculation:byId("vDate").value, vin:byId("vVin").value});
  saveState(); renderClients();
}
function editVehicle(id){
  const v=state.vehicles.find(x=>x.id===id); if(!v) return;
  v.marque=prompt("Marque", v.marque||"")??v.marque; v.modele=prompt("Modèle", v.modele||"")??v.modele; v.immatriculation=prompt("Immatriculation", v.immatriculation||"")??v.immatriculation; v.kilometrage=prompt("Kilométrage", v.kilometrage||"")??v.kilometrage; v.vin=prompt("VIN", v.vin||"")??v.vin;
  saveState(); renderClients();
}
function deleteVehicle(id){
  if(state.receptions.some(r=>r.vehicleId===id)) return alert("Impossible : ce véhicule a des réceptions.");
  if(confirm("Supprimer ce véhicule ?")){ state.vehicles=state.vehicles.filter(v=>v.id!==id); saveState(); renderClients(); }
}

function renderNewReception(){
  if(!state.clients.length || !state.vehicles.length){
    byId("app").innerHTML = `<section class="card"><h2>Préparation nécessaire</h2><p>Ajoute d'abord au moins un client et un véhicule.</p><button class="btn" onclick="setView('clients')">Ajouter client / véhicule</button></section>`;
    return;
  }
  draftImpacts=[]; draftPhotos=[]; selectedZone=null; selectedPoint=null; signatureData="";
  const firstClient = state.clients[0]?.id || "";
  byId("app").innerHTML = `
    <section class="card">
      <h2>Nouvel état des lieux</h2>
      <label>Client</label><select id="rClient" onchange="onReceptionClientChange()">${clientOptions(firstClient)}</select>
      <label>Véhicule</label><select id="rVehicle" onchange="fillVehicleKm()">${vehicleOptions(firstClient)}</select>

      <div class="grid2">
        <div><label>Date</label><input id="rDate" value="${today()}"></div>
        <div><label>Kilométrage</label><input id="rKm"></div>
      </div>
      <label>Motif</label><input id="rMotif" placeholder="Réparation, devis, peinture...">
      <label>Carburant</label><select id="rCarburant"><option>Non relevé</option><option>Réserve</option><option>1/4</option><option>1/2</option><option>3/4</option><option>Plein</option></select>
    </section>

    <section class="card">
      <h2>Schéma tactile</h2>
      <p class="hint">Touchez une pièce, puis ajoutez le défaut.</p>
      <div class="vehicle-wrap" id="vehicleMount"></div>
      <p><span class="badge" id="selectedZoneLabel">Zone sélectionnée : aucune</span></p>
      <div class="grid2">
        <div><label>Type de défaut</label><select id="impactType"><option>Rayure</option><option>Choc</option><option>Enfoncement</option><option>Éclat peinture</option><option>Fissure</option><option>Jante abîmée</option><option>Pneu abîmé</option><option>Clignotant cassé</option><option>Manquant</option><option>Autre</option></select></div>
        <div><label>Gravité</label><select id="impactSeverity"><option>Faible</option><option>Moyen</option><option>Important</option></select></div>
      </div>
      <label>Commentaire</label><input id="impactComment" placeholder="Ex : rayure 8 cm">
      <div class="btnrow two">
        <button class="btn" onclick="addImpact()">Ajouter défaut</button>
        <button class="btn light" onclick="clearLastImpact()">Annuler dernier</button>
      </div>
      <div id="impactList" class="small"></div>
    </section>

    <section class="card">
      <h2>Résumé par zone</h2>
      <label>Avant</label><input id="etatAvant">
      <label>Arrière</label><input id="etatArriere">
      <label>Côté gauche</label><input id="etatGauche">
      <label>Côté droit</label><input id="etatDroite">
      <label>Toit / capot</label><input id="etatToit">
      <label>Vitrage / optiques</label><input id="etatVitrage">
      <label>Jantes / pneus</label><input id="etatJantes">
      <label>Intérieur</label><input id="etatInterieur">
      <label>Accessoires</label><input id="rAccessoires" placeholder="Clés, tapis, roue de secours...">
      <label>Documents remis</label><input id="rDocuments" placeholder="Carte grise, assurance...">
      <div class="grid2"><div><label>Essai route</label><select id="rEssai"><option>Non</option><option>Oui</option></select></div><div><label>Signature client</label><select id="rSignatureOk"><option>Non</option><option>Oui</option></select></div></div>
      <label>Observations générales</label><textarea id="rObservations"></textarea>
    </section>

    <section class="card">
      <h2>Photos</h2>
      <input id="photoInput" type="file" accept="image/*" capture="environment" multiple onchange="handlePhotos(event)">
      <p class="hint">Les photos sont stockées localement sur l’iPhone avec la réception.</p>
      <div class="photo-grid" id="photoGrid"></div>
    </section>

    <section class="card">
      <h2>Signature client</h2>
      <canvas id="signaturePad" class="signature-pad"></canvas>
      <div class="btnrow two">
        <button class="btn light" onclick="clearSignature()">Effacer signature</button>
        <button class="btn green" onclick="saveReception()">Enregistrer l’état des lieux</button>
      </div>
    </section>
  `;
  byId("vehicleMount").appendChild(byId("vehicle-template").content.cloneNode(true));
  setupVehicle();
  setupSignature();
  fillVehicleKm();
  renderImpacts();
  renderPhotos();
}

function onReceptionClientChange(){
  const cid=byId("rClient").value;
  byId("rVehicle").innerHTML=vehicleOptions(cid);
  fillVehicleKm();
}
function fillVehicleKm(){
  const v=state.vehicles.find(x=>x.id===byId("rVehicle")?.value);
  if(v && v.kilometrage) byId("rKm").value=v.kilometrage;
}

function setupVehicle(){
  const svg = byId("vehicleSvg");
  svg.querySelectorAll(".zone").forEach(z=>{
    z.addEventListener("click", e=>{
      svg.querySelectorAll(".zone").forEach(x=>x.classList.remove("selected"));
      z.classList.add("selected");
      selectedZone = z.dataset.zone;
      const pt = svg.createSVGPoint(); pt.x=e.clientX; pt.y=e.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      selectedPoint = {x:p.x,y:p.y};
      byId("selectedZoneLabel").textContent = "Zone sélectionnée : " + selectedZone;
    });
  });
}
function fillState(zone,text){
  const gauche=["Aile avant gauche","Porte avant gauche","Porte arrière gauche","Aile arrière gauche","Bas de caisse gauche","Rétroviseur gauche"];
  const droite=["Aile avant droite","Porte avant droite","Porte arrière droite","Aile arrière droite","Bas de caisse droit","Rétroviseur droit"];
  const avant=["Pare-choc avant","Capot","Feu avant gauche","Feu avant droit","Clignotant avant gauche","Clignotant avant droit"];
  const arriere=["Pare-choc arrière","Hayon","Feu arrière gauche","Feu arrière droit","Clignotant arrière gauche","Clignotant arrière droit"];
  const vitrage=["Vitrage avant","Vitrage arrière"];
  const roues=["Roue avant gauche","Roue avant droite","Roue arrière gauche","Roue arrière droite"];
  let id=null;
  if(gauche.includes(zone)) id="etatGauche"; else if(droite.includes(zone)) id="etatDroite"; else if(avant.includes(zone)) id="etatAvant"; else if(arriere.includes(zone)) id="etatArriere"; else if(zone==="Toit") id="etatToit"; else if(vitrage.includes(zone)) id="etatVitrage"; else if(roues.includes(zone)) id="etatJantes";
  if(id){ const el=byId(id); el.value = el.value ? el.value + " ; " + text : text; }
}
function addImpact(){
  if(!selectedZone || !selectedPoint) return alert("Touchez d'abord une zone du véhicule.");
  const type=byId("impactType").value, gravite=byId("impactSeverity").value, commentaire=byId("impactComment").value.trim();
  const imp={id:uid(), zone:selectedZone, type_defaut:type, gravite, x:selectedPoint.x, y:selectedPoint.y, commentaire};
  draftImpacts.push(imp);
  fillState(selectedZone, `${selectedZone} : ${type} (${gravite})${commentaire ? " - " + commentaire : ""}`);
  byId("impactComment").value="";
  renderImpacts();
}
function clearLastImpact(){ draftImpacts.pop(); renderImpacts(); }
function renderImpacts(){
  const svg=byId("vehicleSvg"); if(!svg) return;
  const layer=byId("impactLayer"); layer.innerHTML="";
  draftImpacts.forEach((imp,i)=>{
    const r=imp.gravite==="Important"?13:(imp.gravite==="Moyen"?10:8);
    const fill=imp.gravite==="Important"?"#cc0000":(imp.gravite==="Moyen"?"#f6b26b":"#ffd966");
    const c=document.createElementNS("http://www.w3.org/2000/svg","circle"); c.setAttribute("class","impact-dot"); c.setAttribute("cx",imp.x); c.setAttribute("cy",imp.y); c.setAttribute("r",r); c.setAttribute("fill",fill); c.setAttribute("stroke","#111"); c.setAttribute("stroke-width","2"); layer.appendChild(c);
    const t=document.createElementNS("http://www.w3.org/2000/svg","text"); t.setAttribute("class","impact-dot"); t.setAttribute("x",imp.x); t.setAttribute("y",imp.y+4); t.setAttribute("text-anchor","middle"); t.setAttribute("font-size","10"); t.setAttribute("font-weight","800"); t.setAttribute("fill",imp.gravite==="Important"?"white":"black"); t.textContent=i+1; layer.appendChild(t);
  });
  const list=byId("impactList"); if(list) list.innerHTML = draftImpacts.length ? draftImpacts.map((x,i)=>`${i+1}. ${esc(x.zone)} — ${esc(x.type_defaut)} (${esc(x.gravite)}) ${esc(x.commentaire)}`).join("<br>") : "Aucun impact.";
}

function compressImage(file, max=1280, quality=.72){
  return new Promise(resolve=>{
    const img=new Image(); const reader=new FileReader();
    reader.onload=e=>{ img.src=e.target.result; };
    img.onload=()=>{
      const scale=Math.min(1, max/img.width, max/img.height);
      const canvas=document.createElement("canvas"); canvas.width=Math.round(img.width*scale); canvas.height=Math.round(img.height*scale);
      const ctx=canvas.getContext("2d"); ctx.drawImage(img,0,0,canvas.width,canvas.height);
      resolve({id:uid(), name:file.name, data:canvas.toDataURL("image/jpeg", quality), date:new Date().toISOString()});
    };
    reader.readAsDataURL(file);
  });
}
async function handlePhotos(e){
  const files=[...e.target.files];
  for(const f of files){ draftPhotos.push(await compressImage(f)); }
  renderPhotos();
}
function renderPhotos(){
  const grid=byId("photoGrid"); if(!grid) return;
  grid.innerHTML = draftPhotos.map(p=>`<div class="photo-card"><img src="${p.data}"><div class="small">${esc(p.name)}</div><button class="btn red" onclick="removePhoto('${p.id}')">Retirer</button></div>`).join("");
}
function removePhoto(id){ draftPhotos=draftPhotos.filter(p=>p.id!==id); renderPhotos(); }

function setupSignature(){
  const canvas=byId("signaturePad"); if(!canvas) return;
  const resize=()=>{ const r=canvas.getBoundingClientRect(); canvas.width=Math.round(r.width*devicePixelRatio); canvas.height=Math.round(r.height*devicePixelRatio); const ctx=canvas.getContext("2d"); ctx.scale(devicePixelRatio,devicePixelRatio); ctx.lineWidth=2; ctx.lineCap="round"; ctx.strokeStyle="#111"; };
  resize();
  let drawing=false,last=null;
  function pos(e){ const r=canvas.getBoundingClientRect(); const t=e.touches?e.touches[0]:e; return {x:t.clientX-r.left,y:t.clientY-r.top};}
  function start(e){e.preventDefault();drawing=true;last=pos(e);}
  function move(e){ if(!drawing)return; e.preventDefault(); const p=pos(e); const ctx=canvas.getContext("2d"); ctx.beginPath(); ctx.moveTo(last.x,last.y); ctx.lineTo(p.x,p.y); ctx.stroke(); last=p; signatureData=canvas.toDataURL("image/png");}
  function end(){drawing=false; signatureData=canvas.toDataURL("image/png");}
  canvas.addEventListener("touchstart",start,{passive:false}); canvas.addEventListener("touchmove",move,{passive:false}); canvas.addEventListener("touchend",end);
  canvas.addEventListener("mousedown",start); canvas.addEventListener("mousemove",move); canvas.addEventListener("mouseup",end); canvas.addEventListener("mouseleave",end);
}
function clearSignature(){ const c=byId("signaturePad"); if(c){ c.getContext("2d").clearRect(0,0,c.width,c.height); signatureData=""; } }

function saveReception(){
  const clientId=byId("rClient").value, vehicleId=byId("rVehicle").value;
  if(!clientId || !vehicleId) return alert("Client et véhicule obligatoires.");
  const rec={
    id:uid(), date:byId("rDate").value||today(), clientId, vehicleId,
    motif:byId("rMotif").value, kilometrage:byId("rKm").value, carburant:byId("rCarburant").value,
    etat_avant:byId("etatAvant").value, etat_arriere:byId("etatArriere").value, etat_gauche:byId("etatGauche").value, etat_droite:byId("etatDroite").value,
    etat_toit:byId("etatToit").value, etat_vitrage:byId("etatVitrage").value, etat_jantes_pneus:byId("etatJantes").value, etat_interieur:byId("etatInterieur").value,
    accessoires:byId("rAccessoires").value, documents_remis:byId("rDocuments").value, essai_route:byId("rEssai").value, signature_client:byId("rSignatureOk").value,
    observations:byId("rObservations").value, impacts:[...draftImpacts], photos:[...draftPhotos], signatureData, createdAt:new Date().toISOString()
  };
  state.receptions.unshift(rec); saveState(); alert("État des lieux enregistré."); renderReceptionDetail(rec.id);
}

function renderReceptions(){
  byId("app").innerHTML = `
    <section class="card">
      <h2>Réceptions enregistrées</h2>
      ${state.receptions.length ? state.receptions.map(r=>`
        <div class="item">
          <div class="item-title">#${esc(r.id.slice(-6))} — ${esc(r.date)}</div>
          <div class="item-sub">${esc(clientName(r.clientId))}<br>${esc(vehicleName(r.vehicleId))}</div>
          <div class="btnrow two">
            <button class="btn" onclick="renderReceptionDetail('${r.id}')">Voir / PDF</button>
            <button class="btn red" onclick="deleteReception('${r.id}')">Supprimer</button>
          </div>
        </div>`).join("") : "<p class='small'>Aucune réception.</p>"}
    </section>
  `;
}
function deleteReception(id){
  if(confirm("Supprimer cette réception ?")){ state.receptions=state.receptions.filter(r=>r.id!==id); saveState(); renderReceptions(); }
}

function renderReceptionDetail(id){
  currentView="receptions";
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.view==="receptions"));
  const r=state.receptions.find(x=>x.id===id); if(!r) return renderReceptions();
  const c=state.clients.find(x=>x.id===r.clientId)||{}, v=state.vehicles.find(x=>x.id===r.vehicleId)||{};
  byId("app").innerHTML = `
    <section class="card">
      <h2>Réception #${esc(r.id.slice(-6))}</h2>
      <p><b>${esc(c.nom)}</b><br>${esc(v.marque)} ${esc(v.modele)} — ${esc(v.immatriculation)}</p>
      <p class="small">Date : ${esc(r.date)} · ${esc(r.kilometrage)} km · carburant ${esc(r.carburant)}</p>
      <div class="btnrow two">
        <button class="btn" onclick="printReception('${r.id}')">Générer PDF / Imprimer</button>
        <button class="btn light" onclick="renderReceptions()">Retour</button>
      </div>
    </section>
    <section class="card"><h2>Impacts</h2>${r.impacts.length ? `<ul>${r.impacts.map(i=>`<li>${esc(i.zone)} — ${esc(i.type_defaut)} (${esc(i.gravite)}) ${esc(i.commentaire)}</li>`).join("")}</ul>` : "<p class='small'>Aucun impact.</p>"}</section>
    <section class="card"><h2>Photos</h2><div class="photo-grid">${r.photos.map(p=>`<div class="photo-card"><img src="${p.data}"><div class="small">${esc(p.name)}</div></div>`).join("") || "<p class='small'>Aucune photo.</p>"}</div></section>
    <section class="card"><h2>Observations</h2><p>${esc(r.observations).replaceAll("\\n","<br>") || "Aucune"}</p></section>
  `;
}

function printReception(id){
  const r=state.receptions.find(x=>x.id===id); if(!r) return;
  const c=state.clients.find(x=>x.id===r.clientId)||{}, v=state.vehicles.find(x=>x.id===r.vehicleId)||{};
  const print = document.createElement("div");
  print.id="printArea";
  print.innerHTML = `
    <div class="print-title">ÉTAT DES LIEUX VÉHICULE #${esc(r.id.slice(-6))}</div>
    <div class="print-section"><b>Client</b><br>${esc(c.nom)}<br>${esc(c.adresse)}<br>Tél : ${esc(c.telephone)}<br>Email : ${esc(c.email)}</div>
    <div class="print-section"><b>Véhicule</b><br>${esc(v.marque)} ${esc(v.modele)}<br>Immatriculation : ${esc(v.immatriculation)}<br>Mise en circulation : ${esc(v.dateMiseCirculation)}<br>VIN : ${esc(v.vin)}<br>Kilométrage : ${esc(r.kilometrage)}</div>
    <div class="print-section"><b>Informations</b><br>Date : ${esc(r.date)}<br>Motif : ${esc(r.motif)}<br>Carburant : ${esc(r.carburant)}<br>Essai route : ${esc(r.essai_route)}<br>Signature client relevée : ${esc(r.signature_client)}</div>
    <div class="print-section"><b>Contrôle par zone</b>
      <table class="print-table">
        <tr><th>Zone</th><th>Observations</th></tr>
        <tr><td>Avant</td><td>${esc(r.etat_avant)}</td></tr>
        <tr><td>Arrière</td><td>${esc(r.etat_arriere)}</td></tr>
        <tr><td>Côté gauche</td><td>${esc(r.etat_gauche)}</td></tr>
        <tr><td>Côté droit</td><td>${esc(r.etat_droite)}</td></tr>
        <tr><td>Toit / capot</td><td>${esc(r.etat_toit)}</td></tr>
        <tr><td>Vitrage / optiques</td><td>${esc(r.etat_vitrage)}</td></tr>
        <tr><td>Jantes / pneus</td><td>${esc(r.etat_jantes_pneus)}</td></tr>
        <tr><td>Intérieur</td><td>${esc(r.etat_interieur)}</td></tr>
      </table>
    </div>
    <div class="print-section"><b>Impacts</b><ol>${r.impacts.map(i=>`<li>${esc(i.zone)} — ${esc(i.type_defaut)} (${esc(i.gravite)}) ${esc(i.commentaire)}</li>`).join("") || "<li>Aucun impact</li>"}</ol></div>
    <div class="print-section"><b>Accessoires / documents / observations</b><br>Accessoires : ${esc(r.accessoires)}<br>Documents remis : ${esc(r.documents_remis)}<br><br>${esc(r.observations).replaceAll("\\n","<br>")}</div>
    <div class="print-section"><b>Signature client</b><br>${r.signatureData ? `<img class="print-sign" src="${r.signatureData}">` : "Non signée"}</div>
    <div class="print-section"><b>Photos</b><br>${r.photos.map(p=>`<img class="print-img" src="${p.data}">`).join("")}</div>
  `;
  const old=document.getElementById("printArea"); if(old) old.remove();
  document.body.appendChild(print);
  setTimeout(()=>window.print(),150);
}

function exportData(){
  const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="sauvegarde_reception_iphone.json"; a.click(); URL.revokeObjectURL(a.href);
}
function importData(e){
  const f=e.target.files[0]; if(!f) return;
  const reader=new FileReader();
  reader.onload=ev=>{ try{ const data=JSON.parse(ev.target.result); if(!data.clients||!data.vehicles||!data.receptions) throw new Error(); state=data; saveState(); alert("Import réussi."); renderHome(); } catch(err){ alert("Fichier invalide."); } };
  reader.readAsText(f);
}

setView("home");
