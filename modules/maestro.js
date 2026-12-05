/* Maestro — o Claude comandando a Alexa e o Gemini.
   O pedido vai para a caixa de entrada do app (planilha "Painéis - Entradas do App", tipo maestro_pedido).
   No notebook do Rafa, o Claude Maestro confere a fila a cada 10 s, executa e grava a resposta (tipo maestro_resposta).
   Combinado em 05/12/2026: só Alexa, Gemini e leitura; nada de compras, envios ou alterações por aqui.
   Gemini: primeiro pela API; se falhar, pelo Chrome do notebook. */
(function () {
  const CFG = window.PAINEIS_CONFIG, E = P.esc, C = P.caixa;
  const ls = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch (e) { return d; } };
  const gv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const MODOS = [["auto", "🎯", "Claude decide"], ["gemini", "✨", "Gemini"], ["alexa", "🔵", "Alexa"]];
  const modoAt = () => MODOS.some(m => m[0] === ls("paineis_maestro_modo", "auto")) ? ls("paineis_maestro_modo", "auto") : "auto";
  const apAt = () => CFG.aparelhos.includes(ls("paineis_maestro_ap", "")) ? ls("paineis_maestro_ap", "") : CFG.aparelhos[0];
  const ROT = { auto: "🎯 Claude decide", gemini: "✨ Gemini", alexa: "🔵 Alexa", falar: "📢 Aviso na Alexa" };
  [["maestro_pedido", "🎼", "Pedido ao Maestro"], ["maestro_resposta", "🎼", "Resposta do Maestro"]].forEach(t => { if (!C.TIPOS.some(x => x[0] === t[0])) C.TIPOS.push(t); });

  async function load() { return { em: Date.now() }; } // a conversa vem da caixa de entrada, lida pelo núcleo

  /* ---------- Conversa ---------- */
  function conversa() {
    const xs = C.todas(), resp = new Map();
    xs.filter(o => o.tipo === "maestro_resposta" && o.extra.k).forEach(o => resp.set(o.extra.k, o));
    return xs.filter(o => o.tipo === "maestro_pedido").map(o => ({ p: o, r: resp.get(o.id) || null })).reverse();
  }
  const hora = s => { const d = new Date(s); return isNaN(d) ? "" : d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); };
  function estado(x) {
    if (x.r) return x.r.extra.ok === false ? ['<span class="pill warn">não deu certo</span>', ""] : ['<span class="pill good">respondido</span>', ""];
    if (x.p.local) return ['<span class="pill warn">só neste aparelho</span>', "Ainda não foi para a fila. Toque em Enviar no aviso amarelo, lá em cima."];
    if (/^em andamento/i.test(x.p.sit)) return ['<span class="pill">🎼 trabalhando…</span>', "O Claude está cuidando do pedido no notebook."];
    const min = (Date.now() - new Date(x.p.em)) / 60000;
    if (min > 5) return ['<span class="pill bad">sem resposta</span>', "O notebook pode estar desligado ou sem o Claude Maestro rodando. O pedido continua na fila por 24 horas."];
    return ['<span class="pill">⏳ na fila</span>', "O notebook confere a fila a cada 10 segundos."];
  }
  function lista(n) {
    const xs = conversa().slice(0, n || 30);
    if (!xs.length) return '<p class="empty">Nenhum pedido ainda. Escreva ou fale o que quer e toque em Enviar.</p>';
    return xs.map(x => { const [pl, dica] = estado(x), m = x.p.extra.modo || "auto";
      return `<div class="itv"><div class="lin" style="justify-content:space-between;gap:8px"><span class="small muted">${E(hora(x.p.em))} · ${E(ROT[m] || m)}${x.p.extra.aparelho && m !== "gemini" ? " · " + E(x.p.extra.aparelho) : ""}</span>${pl}</div>
        <div style="margin:6px 0;font-weight:600;white-space:pre-wrap">${E(x.p.desc)}</div>
        ${x.r ? `<div style="white-space:pre-wrap;background:var(--surface-2);border-radius:10px;padding:10px">${E(x.r.desc)}</div>` : `<div class="small muted">${E(dica)}</div>`}</div>`; }).join("");
  }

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
  const atualizaLista = () => document.querySelectorAll("[data-conversa]").forEach(el => el.innerHTML = lista(+el.dataset.conversa || 30));
  const aviso = t => { const a = document.querySelector("[data-aviso]"); if (a) { a.textContent = t; a.hidden = !t; } };

  async function pedir(texto, modo, ap) {
    texto = String(texto || "").trim(); if (!texto) return false;
    if (texto.length > 4000) { alert("Pedido muito longo (máximo 4.000 letras)."); return false; }
    const e = C.add("maestro_pedido", { desc: texto, quem: "Rafa", extra: { modo, aparelho: modo === "gemini" ? "" : (ap || apAt()), canal: "app" } });
    if (!e) return false;
    atualizaLista();
    try { await C.enviar({ gesto: true }); aviso(""); }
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
  function microfone(btn, campo) {
    if (!SR) { btn.hidden = true; return; }
    let rec = null, base = "";
    btn.onclick = () => {
      if (rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = "pt-BR"; rec.interimResults = true; rec.continuous = false; base = campo.value ? campo.value.trim() + " " : "";
      rec.onresult = ev => { campo.value = base + [...ev.results].map(r => r[0].transcript).join(""); };
      rec.onerror = ev => { aviso(ev.error === "not-allowed" ? "O microfone está bloqueado para este app. Libere nas permissões do site." : "Não entendi o áudio (" + ev.error + "). Tente de novo."); };
      rec.onend = () => { rec = null; btn.textContent = "🎤 Falar"; btn.classList.remove("primary"); campo.focus(); };
      rec.start(); btn.textContent = "⏹ Parar"; btn.classList.add("primary"); aviso("");
    };
  }

  function seletor(modo) {
    return `<div class="filters" role="group" aria-label="Quem vai cuidar">${MODOS.map(m => `<button class="chip" data-modo="${m[0]}" aria-pressed="${m[0] === modo}"><span aria-hidden="true">${m[1]}</span> ${m[2]}</button>`).join("")}</div>`;
  }
  function aparelhos(ap) {
    return `<div class="filters" role="group" aria-label="Aparelho Alexa">${CFG.aparelhos.map(a => `<button class="chip" data-ap="${E(a)}" aria-pressed="${a === ap}">${E(a)}</button>`).join("")}</div>`;
  }
  function liga(el, onModo) {
    el.querySelectorAll("[data-modo]").forEach(b => b.onclick = () => { gv("paineis_maestro_modo", b.dataset.modo); onModo(); });
    el.querySelectorAll("[data-ap]").forEach(b => b.onclick = () => { gv("paineis_maestro_ap", b.dataset.ap); el.querySelectorAll("[data-ap]").forEach(x => x.setAttribute("aria-pressed", x === b)); });
  }
  const DICA = { auto: "Eu escolho: Gemini, Alexa ou os dois. Ex.: \"pergunta ao Gemini a previsão para Foz e manda o Echo avisar a família\".", gemini: "Vai só para o Gemini (API; se falhar, pelo Chrome do notebook).", alexa: "Vai só para a Alexa, como se você tivesse falado com ela." };

  function telaConversa(el) {
    const desenha = () => {
      const modo = modoAt(), rascunho = (el.querySelector("[data-txt]") || {}).value || sessionStorage.getItem("maestro_rascunho") || "";
      el.innerHTML = `<section class="card"><h2>O que você quer?</h2>${seletor(modo)}
        ${modo === "alexa" ? aparelhos(apAt()) : ""}<p class="small muted" style="margin:6px 0 10px">${E(DICA[modo])}</p>
        <textarea data-txt rows="3" maxlength="4000" placeholder="Escreva ou toque em 🎤 e fale…" style="width:100%;font-size:17px;font-family:inherit;box-sizing:border-box">${E(rascunho)}</textarea>
        <div class="filters" style="margin-top:8px"><button class="primary" data-env>➤ Enviar ao Claude</button><button data-mic>🎤 Falar</button><button data-tg>📨 Pelo Telegram</button></div>
        <p class="small" data-aviso role="status" hidden></p></section>
        <section class="card"><h2>Conversa</h2><div data-conversa="30">${lista(30)}</div></section>`;
      const txt = el.querySelector("[data-txt]");
      txt.oninput = () => sessionStorage.setItem("maestro_rascunho", txt.value);
      liga(el, desenha); microfone(el.querySelector("[data-mic]"), txt);
      el.querySelector("[data-env]").onclick = async () => { const b = el.querySelector("[data-env]"); b.disabled = true; if (await pedir(txt.value, modoAt(), apAt())) { txt.value = ""; sessionStorage.removeItem("maestro_rascunho"); } b.disabled = false; };
      el.querySelector("[data-tg]").onclick = () => telegram(txt.value, modoAt(), apAt());
    };
    desenha(); vigiar();
  }

  function telaAlexa(el) {
    const RAP = [["🕒", "Que horas são?"], ["🌦️", "Como está o tempo hoje?"], ["📰", "Quais são as notícias?"], ["🎵", "Toque música relaxante"], ["⏹️", "Pare"], ["🔉", "Diminua o volume"], ["🔊", "Aumente o volume"], ["📅", "O que tenho na agenda hoje?"]];
    el.innerHTML = `<section class="card"><h2>🔵 Alexa</h2><p class="sub">Em qual aparelho?</p>${aparelhos(apAt())}
      <h3 class="catv">Atalhos</h3><div class="escolhas duas">${RAP.map((r, i) => `<button data-r="${i}"><span aria-hidden="true">${r[0]}</span>${E(r[1])}</button>`).join("")}</div>
      <h3 class="catv">📢 Avisar a família</h3><p class="small muted">O aparelho fala exatamente o texto, em voz alta.</p>
      <textarea data-fala rows="2" maxlength="500" placeholder="Ex.: o jantar está pronto" style="width:100%;font-size:17px;font-family:inherit;box-sizing:border-box"></textarea>
      <div class="filters" style="margin-top:8px"><button class="primary" data-falar>📢 Falar no aparelho</button><button data-mic>🎤 Ditar</button></div>
      <p class="small" data-aviso role="status" hidden></p></section>
      <section class="card"><h2>Últimos pedidos</h2><div data-conversa="8">${lista(8)}</div></section>`;
    liga(el, () => {});
    el.querySelectorAll("[data-r]").forEach(b => b.onclick = () => pedir(RAP[+b.dataset.r][1], "alexa", apAt()));
    const f = el.querySelector("[data-fala]"); microfone(el.querySelector("[data-mic]"), f);
    el.querySelector("[data-falar]").onclick = async () => { if (await pedir(f.value, "falar", apAt())) f.value = ""; };
    vigiar();
  }

  function telaGemini(el) {
    const RAP = [["📰", "Resuma as principais notícias do Brasil hoje em 5 tópicos."], ["🍽️", "Me dê 3 ideias de jantar rápido para a família hoje."], ["✈️", "Quais cuidados ter numa viagem com crianças para Foz do Iguaçu?"], ["💡", "Explique em linguagem simples o que é taxa Selic."]];
    el.innerHTML = `<section class="card"><h2>✨ Gemini</h2><p class="sub">Primeiro pela API do Gemini; se falhar, o Claude usa o Gemini no Chrome do notebook (sua conta).</p>
      <h3 class="catv">Sugestões</h3><div class="escolhas">${RAP.map((r, i) => `<button data-r="${i}"><span aria-hidden="true">${r[0]}</span>${E(r[1])}</button>`).join("")}</div>
      <p class="small muted" style="margin-top:10px">Para perguntar outra coisa, use a tela Conversa com ✨ Gemini marcado.</p>
      <p class="small" data-aviso role="status" hidden></p><p><a class="btn" href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer">Abrir o Gemini direto</a></p></section>
      <section class="card"><h2>Últimos pedidos</h2><div data-conversa="8">${lista(8)}</div></section>`;
    el.querySelectorAll("[data-r]").forEach(b => b.onclick = () => pedir(RAP[+b.dataset.r][1], "gemini"));
    vigiar();
  }

  function telaOpcoes(el) {
    el.innerHTML = `<section class="card"><h2>Como funciona</h2>
      <p>1. Você pede aqui (escrevendo ou falando) ou no Telegram.</p>
      <p>2. O pedido vai para a caixa de entrada dos apps, no seu Google Drive.</p>
      <p>3. No notebook, o <b>Claude Maestro</b> confere a fila a cada 10 segundos, comanda a Alexa e o Gemini e devolve a resposta aqui.</p>
      <p class="small muted">O notebook precisa estar ligado. Desligado, o pedido espera na fila por até 24 horas.</p></section>
      <section class="card"><h2>O que o Maestro faz e o que não faz</h2>
      <p>✅ Perguntas e comandos para a Alexa (Echo, Fire TV, TV…), avisos falados, perguntas ao Gemini, consultas.</p>
      <p>⛔ Compras, envio de mensagens, alterações ou exclusões. Para isso, fale com o Claude numa sessão normal, que pede sua confirmação.</p>
      <p class="small muted">Compras por voz da Alexa estão desligadas na conta (05/12/2026).</p></section>
      <section class="card"><h2>Pelo Telegram</h2><p>Mande para o bot. Comece com <b>Gemini:</b> ou <b>Alexa:</b> para escolher; sem isso, o Claude decide. Áudio gravado funciona quando a chave da API do Gemini estiver configurada; o ditado do teclado funciona sempre.</p>
      <p><a class="btn" href="${E(CFG.telegram)}" target="_blank" rel="noopener noreferrer">📨 Abrir o bot</a></p></section>
      <section class="card"><h2>Outros apps</h2><div class="filters">${CFG.outros.map(o => `<a class="btn small" href="${E(o.url)}">${E(o.nome)}</a>`).join("")}</div><p class="small muted">Mesmo login e mesma caixa de entrada.</p></section>`;
  }

  P.mais = () => { P.irPara("conversa"); setTimeout(() => { const t = document.querySelector("[data-txt]"); if (t) t.focus(); }, 50); };

  function render(raw, root) {
    const n = conversa().filter(x => !x.r && !x.p.local).length;
    P.tabs(root, [
      { id: "conversa", label: "Conversa" + (n ? " (" + n + ")" : ""), curto: "Conversa", ic: "💬", ini: true, render: telaConversa },
      { id: "alexa", label: "Alexa", ic: "🔵", render: telaAlexa },
      { id: "gemini", label: "Gemini", ic: "✨", render: telaGemini },
      { id: "opcoes", label: "Opções", ic: "⚙️", render: telaOpcoes }
    ], "maestro");
  }

  P._maestro = { conversa, estado, pedir };
  P.start({ id: "maestro", title: "Maestro", home: "/paineis/", load, render });
})();
