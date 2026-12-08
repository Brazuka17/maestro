/* Maestro — o Claude comandando a Alexa e o Gemini.
   O pedido vai para a caixa de entrada do app (planilha "Painéis - Entradas do App", tipo maestro_pedido).
   No notebook do Rafa, o Claude Maestro confere a fila a cada 10 s, executa e grava a resposta (tipo maestro_resposta).
   Combinado em 05/12/2026: só Alexa, Gemini e leitura; nada de compras, envios ou alterações por aqui.
   Gemini: primeiro pela API; se falhar, pelo Chrome do notebook.
   v2 (08/12/2026): 5 telas no estilo do app de Viagens. "Pedir" no meio, com situação, atalhos de um toque e os últimos pedidos;
   Alexa e Gemini com caixa própria (sem trocar de tela para perguntar); Conversa com tópicos; Opções recolhidas. */
(function () {
  const CFG = window.PAINEIS_CONFIG, E = P.esc, C = P.caixa;
  const ls = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch (e) { return d; } };
  const gv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const MODOS = [["auto", "🎯", "Claude decide"], ["gemini", "✨", "Gemini"], ["alexa", "🔵", "Alexa"]];
  const modoAt = () => MODOS.some(m => m[0] === ls("paineis_maestro_modo", "auto")) ? ls("paineis_maestro_modo", "auto") : "auto";
  const apAt = () => CFG.aparelhos.includes(ls("paineis_maestro_ap", "")) ? ls("paineis_maestro_ap", "") : CFG.aparelhos[0];
  const ROT = { auto: "🎯 Claude decide", gemini: "✨ Gemini", alexa: "🔵 Alexa", falar: "📢 Aviso na Alexa" };
  const COR = { alexa: "#1a8fd6", gemini: "#7b5cd6", aviso: "#e0892b", auto: "#2a9d8f" };
  const GRUPO = { alexa: m => m === "alexa" || m === "falar", gemini: m => m === "gemini", todos: () => true };
  [["maestro_pedido", "🎼", "Pedido ao Maestro"], ["maestro_resposta", "🎼", "Resposta do Maestro"]].forEach(t => { if (!C.TIPOS.some(x => x[0] === t[0])) C.TIPOS.push(t); });

  async function load() { return { em: Date.now() }; } // a conversa vem da caixa de entrada, lida pelo núcleo

  /* ---------- Conversa ---------- */
  function conversa() {
    const xs = C.todas(), resp = new Map();
    xs.filter(o => o.tipo === "maestro_resposta" && o.extra.k).forEach(o => resp.set(o.extra.k, o));
    return xs.filter(o => o.tipo === "maestro_pedido").map(o => ({ p: o, r: resp.get(o.id) || null })).reverse();
  }
  const hora = s => { const d = new Date(s); return isNaN(d) ? "" : d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); };
  const ha = s => { const m = Math.round((Date.now() - new Date(s)) / 60000); return isNaN(m) ? "" : m < 1 ? "agora" : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : hora(s); };
  function estado(x) {
    if (x.r) return x.r.extra.ok === false ? ['<span class="pill warn">não deu certo</span>', ""] : ['<span class="pill good">respondido</span>', ""];
    if (x.p.local) return ['<span class="pill warn">só neste aparelho</span>', "Ainda não foi para a fila. Toque em Enviar no aviso amarelo, lá em cima."];
    if (/^em andamento/i.test(x.p.sit)) return ['<span class="pill">🎼 trabalhando…</span>', "O Claude está cuidando do pedido no notebook."];
    const min = (Date.now() - new Date(x.p.em)) / 60000;
    if (min > 5) return ['<span class="pill bad">sem resposta</span>', "O notebook pode estar desligado ou sem o Claude Maestro rodando. O pedido continua na fila por 24 horas."];
    return ['<span class="pill">⏳ na fila</span>', "O notebook confere a fila a cada 10 segundos."];
  }
  function lista(n, f) {
    const xs = conversa().filter(x => (GRUPO[f] || GRUPO.todos)(x.p.extra.modo || "auto")).slice(0, n || 30);
    if (!xs.length) return `<p class="empty">${f === "alexa" ? "Nenhum pedido à Alexa ainda." : f === "gemini" ? "Nenhuma pergunta ao Gemini ainda." : "Nenhum pedido ainda. Escreva ou fale o que quer e toque em Enviar."}</p>`;
    return xs.map(x => { const [pl, dica] = estado(x), m = x.p.extra.modo || "auto";
      return `<div class="itv"><div class="lin" style="justify-content:space-between;gap:8px"><span class="small muted">${E(hora(x.p.em))} · ${E(ROT[m] || m)}${x.p.extra.aparelho && m !== "gemini" ? " · " + E(x.p.extra.aparelho) : ""}</span>${pl}</div>
        <div style="margin:6px 0;font-weight:600;white-space:pre-wrap">${E(x.p.desc)}</div>
        ${x.r ? `<div style="white-space:pre-wrap;background:var(--surface-2);border-radius:10px;padding:10px">${E(x.r.desc)}</div>` : `<div class="small muted">${E(dica)}</div>`}</div>`; }).join("");
  }

  // Situação para o topo da tela Pedir
  function situacao() {
    const xs = conversa(), loc = xs.filter(x => x.p.local), pend = xs.filter(x => !x.r && !x.p.local && (Date.now() - new Date(x.p.em)) < 24 * 3600000);
    const parado = pend.filter(x => (Date.now() - new Date(x.p.em)) / 60000 > 5 && !/^em andamento/i.test(x.p.sit)), ult = xs.find(x => x.r);
    if (loc.length) return ["⚠️", "warn", loc.length === 1 ? "1 pedido só neste aparelho" : loc.length + " pedidos só neste aparelho", "Toque em Enviar no aviso amarelo, lá em cima."];
    if (parado.length) return ["😴", "down", "O notebook não respondeu", "Pode estar desligado ou sem o Claude Maestro. O pedido espera na fila por 24 horas."];
    if (pend.length) return ["⏳", "", pend.length === 1 ? "1 pedido na fila" : pend.length + " pedidos na fila", "O notebook confere a fila a cada 10 segundos."];
    if (ult) return ["✅", "up", "Tudo respondido", "Última resposta " + ha(ult.r.em)];
    return ["🎼", "", "Pronto para pedir", "Escreva, fale ou use um atalho."];
  }
  const htmlSit = () => { const [ic, cl, t, s] = situacao(); return `<div class="totR"><span aria-hidden="true">${ic}</span><div><h2 class="${cl}">${E(t)}</h2><div class="small muted">${E(s)}</div></div></div>`; };

  // Espera a resposta: relê a caixa de entrada a cada 5 s (2 leituras), por até 6 min
  let vigia = 0, fim = 0;
  function vigiar() {
    clearTimeout(vigia); fim = Date.now() + 6 * 60000;
    const passo = async () => {
      const falta = conversa().some(x => !x.r && !x.p.local && (Date.now() - new Date(x.p.em)) < 10 * 60000);
      if (!falta || Date.now() > fim || document.visibilityState !== "visible") return;
      try { await C.carregar(); } catch (e) { if (e instanceof P.AuthError) { aviso("O acesso de 1 hora venceu. Toque em ↻ para renovar e ver a resposta."); return; } }
      atualizaLista(); vigia = setTimeout(passo, 5000);
    };
    vigia = setTimeout(passo, 4000);
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") vigiar(); });
  const atualizaLista = () => {
    document.querySelectorAll("[data-conversa]").forEach(el => el.innerHTML = lista(+el.dataset.conversa || 30, el.dataset.f));
    document.querySelectorAll("[data-sit]").forEach(el => el.innerHTML = htmlSit());
  };
  const aviso = t => { const a = document.querySelector("[data-aviso]"); if (a) { a.textContent = t; a.hidden = !t; } };

  async function pedir(texto, modo, ap) {
    texto = String(texto || "").trim(); if (!texto) { aviso("Escreva ou fale o pedido primeiro."); return false; }
    if (texto.length > 4000) { alert("Pedido muito longo (máximo 4.000 letras)."); return false; }
    const e = C.add("maestro_pedido", { desc: texto, quem: "Rafa", extra: { modo, aparelho: modo === "gemini" ? "" : (ap || apAt()), canal: "app" } });
    if (!e) return false;
    atualizaLista();
    try { await C.enviar({ gesto: true }); aviso("Enviado. A resposta aparece aqui embaixo."); }
    catch (err) { aviso("O pedido ficou guardado neste aparelho: " + err.message); }
    atualizaLista(); vigiar(); return true;
  }

  // Telegram: copia o texto (com "Gemini:" ou "Alexa:") e abre o bot
  async function telegram(texto, modo, ap) {
    texto = String(texto || "").trim();
    const pre = modo === "gemini" ? "Gemini: " : modo === "alexa" ? `Alexa (${ap || apAt()}): ` : "";
    if (texto) { try { await navigator.clipboard.writeText(pre + texto); aviso("Texto copiado. No Telegram, é só colar e enviar."); } catch (e) { aviso("Não consegui copiar; escreva no Telegram começando com " + (pre || "o pedido")); } }
    window.open(CFG.telegram, "_blank", "noopener");
  }

  // Microfone: o Chrome transforma a fala em texto (serviço do Google); a pessoa confere antes de enviar
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function microfone(btn, campo, rot) {
    if (!btn) return; if (!SR) { btn.hidden = true; return; }
    let rec = null, base = ""; rot = rot || btn.textContent;
    btn.onclick = () => {
      if (rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = "pt-BR"; rec.interimResults = true; rec.continuous = false; base = campo.value ? campo.value.trim() + " " : "";
      rec.onresult = ev => { campo.value = base + [...ev.results].map(r => r[0].transcript).join(""); campo.dispatchEvent(new Event("input")); };
      rec.onerror = ev => { aviso(ev.error === "not-allowed" ? "O microfone está bloqueado para este app. Libere nas permissões do site." : "Não entendi o áudio (" + ev.error + "). Tente de novo."); };
      rec.onend = () => { rec = null; btn.textContent = rot; btn.classList.remove("primary"); campo.focus(); };
      rec.start(); btn.textContent = "⏹ Parar"; btn.classList.add("primary"); aviso("");
    };
  }

  function seletor(modo) {
    return `<div class="filters" role="group" aria-label="Quem vai cuidar">${MODOS.map(m => `<button class="chip" data-modo="${m[0]}" aria-pressed="${m[0] === modo}"><span aria-hidden="true">${m[1]}</span> ${m[2]}</button>`).join("")}</div>`;
  }
  function aparelhos(ap) {
    return `<div class="filters" role="group" aria-label="Aparelho Alexa">${CFG.aparelhos.map(a => `<button class="chip" data-ap="${E(a)}" aria-pressed="${a === ap}">${E(a)}</button>`).join("")}</div>`;
  }
  function ligaAp(el) {
    el.querySelectorAll("[data-ap]").forEach(b => b.onclick = () => { gv("paineis_maestro_ap", b.dataset.ap); el.querySelectorAll("[data-ap]").forEach(x => x.setAttribute("aria-pressed", x === b)); el.querySelectorAll("[data-apnome]").forEach(x => x.textContent = b.dataset.ap); });
  }
  const caixa = (attr, ph, rows) => `<textarea ${attr} rows="${rows || 3}" maxlength="4000" placeholder="${E(ph)}" style="width:100%;font-size:17px;font-family:inherit;box-sizing:border-box"></textarea>`;
  const lb = (ic, cor, tit, sub, at) => `<button type="button" class="lc" style="--c1:${cor}" ${at}><span class="em" aria-hidden="true">${ic}</span><span class="tx"><b>${tit}</b>${sub ? `<small>${sub}</small>` : ""}</span></button>`;
  const DICA = { auto: "Eu escolho: Gemini, Alexa ou os dois. Ex.: \"pergunta ao Gemini a previsão para Foz e manda o Echo avisar a família\".", gemini: "Vai só para o Gemini (API; se falhar, pelo Chrome do notebook).", alexa: "Vai só para a Alexa, como se você tivesse falado com ela." };

  const RAP_ALEXA = [["🕒", "Que horas são?"], ["🌦️", "Como está o tempo hoje?"], ["📰", "Quais são as notícias?"], ["🎵", "Toque música relaxante"], ["⏹️", "Pare"], ["🔉", "Diminua o volume"], ["🔊", "Aumente o volume"], ["📅", "O que tenho na agenda hoje?"]];
  const RAP_GEMINI = [["📰", "Resuma as principais notícias do Brasil hoje em 5 tópicos."], ["🍽️", "Me dê 3 ideias de jantar rápido para a família hoje."], ["✈️", "Quais cuidados ter numa viagem com crianças para Foz do Iguaçu?"], ["💡", "Explique em linguagem simples o que é taxa Selic."]];

  /* ---------- Pedir (tela do meio) ---------- */
  function telaPedir(el) {
    const ap = apAt();
    el.innerHTML = `<section class="card topo"><p class="sub">Maestro no notebook</p><div data-sit>${htmlSit()}</div></section>
      <section class="card"><h2>O que você quer?</h2><div data-comp></div><p class="small" data-aviso role="status" hidden></p></section>
      <h3 class="tit">Atalhos de um toque</h3>
      <div class="grade">
        ${lb("🌦️", COR.alexa, "Tempo hoje", `Alexa no <span data-apnome>${E(ap)}</span>`, 'data-q="alexa|1"')}
        ${lb("📰", COR.alexa, "Notícias", `Alexa no <span data-apnome>${E(ap)}</span>`, 'data-q="alexa|2"')}
        ${lb("🍽️", COR.gemini, "Ideias de jantar", "Pergunta ao Gemini", 'data-q="gemini|1"')}
        ${lb("📢", COR.aviso, "Avisar a família", "O aparelho fala o seu texto em voz alta", 'data-ir="alexa"')}
      </div>
      <h3 class="tit">Últimos pedidos</h3><div data-conversa="3">${lista(3)}</div>
      <p><button class="btn small" data-ir="conversa">💬 Ver a conversa toda</button></p>`;
    const comp = el.querySelector("[data-comp]");
    const desenha = () => {
      const modo = modoAt(), rascunho = (comp.querySelector("[data-txt]") || {}).value || sessionStorage.getItem("maestro_rascunho") || "";
      comp.innerHTML = `${seletor(modo)}${modo === "alexa" ? aparelhos(apAt()) : ""}<p class="small muted" style="margin:6px 0 10px">${E(DICA[modo])}</p>
        ${caixa("data-txt", "Escreva ou toque em 🎤 e fale…")}
        <div class="filters" style="margin-top:8px"><button class="primary" data-env>➤ Enviar</button><button data-mic>🎤 Falar</button><button data-tg>📨 Telegram</button></div>`;
      const txt = comp.querySelector("[data-txt]"); txt.value = rascunho;
      txt.oninput = () => sessionStorage.setItem("maestro_rascunho", txt.value);
      comp.querySelectorAll("[data-modo]").forEach(b => b.onclick = () => { gv("paineis_maestro_modo", b.dataset.modo); desenha(); });
      ligaAp(el); microfone(comp.querySelector("[data-mic]"), txt);
      comp.querySelector("[data-env]").onclick = async () => { const b = comp.querySelector("[data-env]"); b.disabled = true; if (await pedir(txt.value, modoAt(), apAt())) { txt.value = ""; sessionStorage.removeItem("maestro_rascunho"); } b.disabled = false; };
      comp.querySelector("[data-tg]").onclick = () => telegram(txt.value, modoAt(), apAt());
    };
    desenha();
    el.querySelectorAll("[data-q]").forEach(b => b.onclick = () => { const [m, i] = b.dataset.q.split("|"); pedir((m === "gemini" ? RAP_GEMINI : RAP_ALEXA)[+i][1], m, apAt()); });
    el.querySelectorAll("[data-ir]").forEach(b => b.onclick = () => { P.irPara(b.dataset.ir); window.scrollTo(0, 0); if (b.dataset.ir === "alexa") setTimeout(() => { const t = document.querySelector("[data-fala]"); if (t) t.focus(); }, 60); });
    vigiar();
  }

  /* ---------- Alexa: uma caixa, dois jeitos (pedir ou falar em voz alta) ---------- */
  function telaAlexa(el) {
    el.innerHTML = `<section class="card"><h2>🔵 Alexa</h2><p class="sub">Em qual aparelho?</p>${aparelhos(apAt())}
      ${caixa("data-fala", "Ex.: toque música na sala  ·  ou o aviso: o jantar está pronto", 2)}
      <div class="filters" style="margin-top:8px"><button class="primary" data-cmd>🔵 Pedir à Alexa</button><button data-falar>📢 Falar em voz alta</button><button data-mic>🎤 Ditar</button></div>
      <p class="small muted" style="margin:6px 0 0"><b>Pedir:</b> como se você falasse com ela. <b>Falar em voz alta:</b> o aparelho lê o seu texto, palavra por palavra (aviso para a família).</p>
      <p class="small" data-aviso role="status" hidden></p></section>
      <h3 class="tit">Atalhos</h3><div class="escolhas duas">${RAP_ALEXA.map((r, i) => `<button data-r="${i}"><span aria-hidden="true">${r[0]}</span>${E(r[1])}</button>`).join("")}</div>
      <h3 class="tit">Últimos pedidos à Alexa</h3><div data-conversa="5" data-f="alexa">${lista(5, "alexa")}</div>`;
    ligaAp(el);
    el.querySelectorAll("[data-r]").forEach(b => b.onclick = () => pedir(RAP_ALEXA[+b.dataset.r][1], "alexa", apAt()));
    const f = el.querySelector("[data-fala]"); microfone(el.querySelector("[data-mic]"), f);
    el.querySelector("[data-cmd]").onclick = async () => { if (await pedir(f.value, "alexa", apAt())) f.value = ""; };
    el.querySelector("[data-falar]").onclick = async () => { if (await pedir(f.value, "falar", apAt())) f.value = ""; };
    vigiar();
  }

  /* ---------- Gemini: pergunta direto aqui ---------- */
  function telaGemini(el) {
    el.innerHTML = `<section class="card"><h2>✨ Gemini</h2><p class="sub">Primeiro pela API do Gemini; se falhar, o Claude usa o Gemini no Chrome do notebook (sua conta).</p>
      ${caixa("data-gq", "Pergunte qualquer coisa ao Gemini…")}
      <div class="filters" style="margin-top:8px"><button class="primary" data-gen>✨ Perguntar</button><button data-mic>🎤 Falar</button><a class="btn" href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer">Abrir o Gemini direto</a></div>
      <p class="small" data-aviso role="status" hidden></p></section>
      <h3 class="tit">Sugestões</h3><div class="escolhas">${RAP_GEMINI.map((r, i) => `<button data-r="${i}"><span aria-hidden="true">${r[0]}</span>${E(r[1])}</button>`).join("")}</div>
      <h3 class="tit">Últimas respostas do Gemini</h3><div data-conversa="5" data-f="gemini">${lista(5, "gemini")}</div>`;
    const q = el.querySelector("[data-gq]"); microfone(el.querySelector("[data-mic]"), q);
    el.querySelector("[data-gen]").onclick = async () => { const b = el.querySelector("[data-gen]"); b.disabled = true; if (await pedir(q.value, "gemini")) q.value = ""; b.disabled = false; };
    el.querySelectorAll("[data-r]").forEach(b => b.onclick = () => pedir(RAP_GEMINI[+b.dataset.r][1], "gemini"));
    vigiar();
  }

  /* ---------- Conversa: tudo, com tópicos ---------- */
  function telaConversa(el) {
    const TT = [["todos", "Tudo", "💬"], ["alexa", "Alexa", "🔵"], ["gemini", "Gemini", "✨"]];
    let sub = sessionStorage.getItem("maestro2_conv"); if (!TT.some(t => t[0] === sub)) sub = "todos";
    el.innerHTML = `<div class="subtabs" role="group" aria-label="Tópicos">${TT.map(t => `<button data-s="${t[0]}"><span aria-hidden="true">${t[2]}</span> ${t[1]}</button>`).join("")}</div>
      <p class="small" data-aviso role="status" hidden></p><section class="card"><div data-conversa="40"></div></section>`;
    const box = el.querySelector("[data-conversa]");
    const go = s => { sessionStorage.setItem("maestro2_conv", s); el.querySelectorAll("[data-s]").forEach(b => b.setAttribute("aria-pressed", b.dataset.s === s)); box.dataset.f = s; box.innerHTML = lista(40, s); };
    el.querySelectorAll("[data-s]").forEach(b => b.onclick = () => go(b.dataset.s));
    go(sub); vigiar();
  }

  /* ---------- Opções: recolhidas ---------- */
  function telaOpcoes(el) {
    const rec = (ic, cor, tit, sub, corpo, open) => `<details class="recolhe lc" style="--c1:${cor}"${open ? " open" : ""}><summary><span class="em" aria-hidden="true">${ic}</span><span class="tx"><b>${tit}</b><small>${sub}</small></span></summary><div style="padding:0 14px 14px">${corpo}</div></details>`;
    el.innerHTML = rec("🎼", COR.auto, "Como funciona", "Do pedido à resposta, em 3 passos",
        `<p>1. Você pede aqui (escrevendo ou falando) ou no Telegram.</p>
         <p>2. O pedido vai para a caixa de entrada dos apps, no seu Google Drive.</p>
         <p>3. No notebook, o <b>Claude Maestro</b> confere a fila a cada 10 segundos, comanda a Alexa e o Gemini e devolve a resposta aqui.</p>
         <p class="small muted">O notebook precisa estar ligado. Desligado, o pedido espera na fila por até 24 horas.</p>`)
      + rec("🛡️", "#2e9e5b", "O que faz e o que não faz", "Só Alexa, Gemini e consultas",
        `<p>✅ Perguntas e comandos para a Alexa (Echo, Fire TV, TV…), avisos falados, perguntas ao Gemini, consultas.</p>
         <p>⛔ Compras, envio de mensagens, alterações ou exclusões. Para isso, fale com o Claude numa sessão normal, que pede sua confirmação.</p>
         <p class="small muted">Compras por voz da Alexa estão desligadas na conta (05/12/2026).</p>`)
      + rec("📨", "#229ed9", "Pelo Telegram", "Comece com Gemini: ou Alexa:",
        `<p>Mande para o bot. Comece com <b>Gemini:</b> ou <b>Alexa:</b> para escolher; sem isso, o Claude decide. Áudio gravado funciona quando a chave da API do Gemini estiver configurada; o ditado do teclado funciona sempre.</p>
         <p><a class="btn" href="${E(CFG.telegram)}" target="_blank" rel="noopener noreferrer">📨 Abrir o bot</a></p>`)
      + rec("🧭", "#8a8f98", "Outros apps", "Mesmo login e mesma caixa de entrada",
        `<div class="filters">${CFG.outros.map(o => `<a class="btn small" href="${E(o.url)}">${E(o.nome)}</a>`).join("")}</div>`);
  }

  P.mais = () => { P.irPara("pedir"); setTimeout(() => { const t = document.querySelector("[data-txt]"); if (t) t.focus(); }, 50); };

  function render(raw, root) {
    const n = conversa().filter(x => !x.r && !x.p.local).length;
    P.tabs(root, [
      { id: "alexa", label: "Alexa", ic: "🔵", render: telaAlexa },
      { id: "gemini", label: "Gemini", ic: "✨", render: telaGemini },
      { id: "pedir", label: "Pedir", ic: "🎼", ini: true, render: telaPedir },
      { id: "conversa", label: "Conversa" + (n ? " (" + n + ")" : ""), curto: "Conversa", ic: "💬", render: telaConversa },
      { id: "opcoes", label: "Opções", ic: "⚙️", render: telaOpcoes }
    ], "maestro2");
  }

  P._maestro = { conversa, estado, pedir, situacao };
  P.start({ id: "maestro", title: "Maestro", home: "/paineis/", load, render });
})();
