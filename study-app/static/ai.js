"use strict";
/* Any AI as Study Desk's engine: one OpenAI-compatible form, shared by Settings and the setup guide.
   Needs the page's esc() and api(); the page sets window.onAiChanged to redraw after a change. */

const AI_PRESETS = [
  { id: "kimi", name: "Kimi (Kimi Code, in the Plus plan and up)", base: "https://api.kimi.com/coding/v1", model: "kimi-for-coding",
    help: `Uses your Kimi membership. Create an API key in the Kimi Code console (<a href="https://www.kimi.com/en/help/kimi-code/membership-guide" target="_blank" rel="noopener">how</a>). If the address doesn't work outside China, try https://api.kimi.ai/coding/v1.` },
  { id: "moonshot", name: "Kimi API (pay per use)", base: "https://api.moonshot.ai/v1", model: "",
    help: `A key from <a href="https://platform.moonshot.ai" target="_blank" rel="noopener">platform.moonshot.ai</a>. Then press Load models.` },
  { id: "openai", name: "OpenAI (ChatGPT models)", base: "https://api.openai.com/v1", model: "",
    help: `A key from <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener">platform.openai.com</a> (paid separately: a ChatGPT Plus subscription doesn't include it).` },
  { id: "deepseek", name: "DeepSeek", base: "https://api.deepseek.com", model: "",
    help: `A key from <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noopener">platform.deepseek.com</a>. DeepSeek models can't look at photos.` },
  { id: "openrouter", name: "OpenRouter (hundreds of models with one key)", base: "https://openrouter.ai/api/v1", model: "",
    help: `A key from <a href="https://openrouter.ai/keys" target="_blank" rel="noopener">openrouter.ai</a>, including Claude, GPT, Gemini, Kimi and free models.` },
  { id: "ollama", name: "Ollama on this Mac (free, works offline)", base: "http://localhost:11434/v1", model: "",
    help: `Install <a href="https://ollama.com" target="_blank" rel="noopener">Ollama</a> and download a model. No key needed. In Ollama's settings set the context length to 64k or more (Study Desk sends whole topics), and expect weaker lessons from small models.` },
  { id: "custom", name: "Another service (any OpenAI-compatible API)", base: "", model: "",
    help: "Paste the API address from the service's docs (it usually ends in /v1), your key and the model name." },
];

function aiProviderHTML(ai) {
  const on = ai?.engine === "openai";
  const cur = on ? (AI_PRESETS.find(p => p.base && p.base === ai.base) || AI_PRESETS.at(-1)) : AI_PRESETS[0];
  return `<div class="ai-prov">
    ${on ? `<p class="ai-now"><b>In use:</b> ${esc(ai.model)}${ai.fast && ai.fast !== ai.model ? ` (and ${esc(ai.fast)} for quick jobs)` : ""} at ${esc(ai.base)}</p>` : ""}
    <label class="field"><span>Service</span>
      <select id="ai-preset">${AI_PRESETS.map(p => `<option value="${p.id}" ${p === cur ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>
    <p class="small muted ai-help">${cur.help}</p>
    <label class="field"><span>API address</span><input type="text" inputmode="url" id="ai-base" value="${esc(on ? ai.base : cur.base)}" placeholder="https://…/v1" autocomplete="off"></label>
    <label class="field"><span>API key</span><input type="password" id="ai-key" autocomplete="off"
      placeholder="${on && ai.has_key ? "Saved. Paste a new key to replace it" : "Paste your key"}"></label>
    <label class="field"><span>Model</span><span class="ai-row"><input type="text" id="ai-model" list="ai-models" value="${esc(on ? ai.model : cur.model)}" placeholder="Model name" autocomplete="off">
      <button class="btn" type="button" data-ai-act="models">Load models</button></span></label>
    <label class="field"><span>Model for quick jobs <span class="hint">Optional: a cheaper, faster one for sorting files</span></span>
      <input type="text" id="ai-fast" list="ai-models" value="${esc(on && ai.fast !== ai.model ? ai.fast : "")}" placeholder="Same as above" autocomplete="off"></label>
    <datalist id="ai-models"></datalist>
    <div class="ai-row"><button class="btn primary" type="button" data-ai-act="save">Save and test</button>
      ${on ? `<button class="btn quiet" type="button" data-ai-act="off">Stop using it</button>` : ""}</div>
    <p class="small ai-msg" role="status"></p></div>`;
}

document.addEventListener("change", e => {
  if (e.target.id !== "ai-preset") return;
  const root = e.target.closest(".ai-prov"), p = AI_PRESETS.find(x => x.id === e.target.value);
  root.querySelector(".ai-help").innerHTML = p.help;
  root.querySelector("#ai-base").value = p.base;
  root.querySelector("#ai-model").value = p.model;
  root.querySelector("#ai-fast").value = "";
});

document.addEventListener("click", async e => {
  const b = e.target.closest("[data-ai-act]");
  if (!b) return;
  const root = b.closest(".ai-prov, .ai-cli"), q = s => root.querySelector(s), act = b.dataset.aiAct;
  const say = (t, color) => { const m = q(".ai-msg"); m.textContent = t; m.style.color = color || ""; };
  const body = act === "off" ? { action: "off" } : { action: act, base: q("#ai-base").value.trim(), key: q("#ai-key").value.trim(),
                 model: q("#ai-model").value.trim(), fast: q("#ai-fast").value.trim() };
  b.disabled = true;
  try {
    if (act === "models") {
      say("Asking the service for its models…");
      const r = await api("/api/ai/provider", body);
      q("#ai-models").innerHTML = r.models.map(m => `<option value="${esc(m)}">`).join("");
      say(r.models.length ? `${r.models.length} models found. Click the Model box to pick one.` : "The service listed no models. Type the model name from its website.");
    } else if (act === "save") {
      say("Saving and sending a test question. Slow models take up to a minute…");
      const r = await api("/api/ai/provider", body);
      toast(`Connected: ${r.model} answered in ${r.seconds} s. Study Desk now uses it for everything.`);
      window.onAiChanged?.();
    } else if (act === "off") {
      await api("/api/ai/provider", body);
      toast("Back to Gemini (Antigravity or your Gemini key).");
      window.onAiChanged?.();
    }
  } catch (err) { say(err.message, "var(--red)"); }
  b.disabled = false;
});

/* ---------- your subscription through the AI's own app (Claude Code, Codex, Kimi Code) ---------- */
const AI_CLIS = [["claude", "Claude (Pro or Max subscription)"], ["codex", "ChatGPT (Plus or Pro subscription)"], ["kimi", "Kimi (Plus plan and up)"]];
let cliStatus = null;

function aiCliHTML(ai) {
  const on = ai?.engine === "cli", cur = on ? ai.cli : "claude";
  return `<div class="ai-cli">
    ${on ? `<p class="ai-now"><b>In use:</b> ${esc(ai.cli_name)}${ai.cli_model ? ` with ${esc(ai.cli_model)}` : ""}</p>` : ""}
    <p class="small muted">Study Desk runs the AI's own Mac app signed in with your account, so your subscription pays and no key is needed. The app can only answer: its tools are switched off.</p>
    <label class="field"><span>Subscription</span>
      <select id="cli-tool">${AI_CLIS.map(([k, l]) => `<option value="${k}" ${k === cur ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
    <p class="small cli-state" role="status">Checking this Mac…</p>
    <div class="ai-row"><button class="btn" type="button" data-cli-act="install" hidden>Install</button>
      <button class="btn" type="button" data-cli-act="login" hidden>Sign in</button>
      <button class="btn quiet" type="button" data-cli-act="recheck">Check again</button></div>
    <label class="field"><span>Model <span class="hint cli-models"></span></span>
      <input type="text" id="cli-model" value="${esc(on ? ai.cli_model : "")}" placeholder="Leave empty for the app's default" autocomplete="off"></label>
    <label class="field"><span>Model for quick jobs <span class="hint">Optional: a faster one for sorting files</span></span>
      <input type="text" id="cli-fast" value="${esc(on && ai.cli_fast !== ai.cli_model ? ai.cli_fast : "")}" placeholder="Same as above" autocomplete="off"></label>
    <div class="ai-row"><button class="btn primary" type="button" data-cli-act="save">Save and test</button>
      ${on ? `<button class="btn quiet" type="button" data-ai-act="off">Stop using it</button>` : ""}</div>
    <p class="small ai-msg" role="status"></p></div>`;
}

function cliPaint(root) {
  const tool = root.querySelector("#cli-tool").value, s = cliStatus?.tools?.[tool];
  const state = root.querySelector(".cli-state"), ins = root.querySelector('[data-cli-act="install"]'), log = root.querySelector('[data-cli-act="login"]');
  root.querySelector(".cli-models").textContent = s ? `For example: ${s.models}` : "";
  if (!s) { state.textContent = "Checking this Mac…"; return; }
  ins.hidden = s.installed; log.hidden = !s.installed;
  log.textContent = s.signed_in ? "Sign in again" : "Sign in";
  state.innerHTML = !s.installed ? `${esc(s.name)} isn't installed on this Mac. <b>Install</b> opens Terminal and runs the official installer: <code>${esc(s.install)}</code>`
    : s.signed_in === true ? `${esc(s.name)} is installed and signed in. Press <b>Save and test</b>.`
    : s.signed_in === false ? `${esc(s.name)} is installed. <b>Sign in</b> once with your account: Terminal opens, follow the steps there, then press <b>Check again</b>.`
    : `${esc(s.name)} is installed. If you haven't yet, <b>Sign in</b> once (Terminal opens), then press <b>Save and test</b>.`;
}

async function cliRefresh(root) {
  try { cliStatus = await api("/api/ai/cli", { action: "status" }); }
  catch (e) { root.querySelector(".cli-state").textContent = e.message; return; }
  document.querySelectorAll(".ai-cli").forEach(cliPaint);
}

document.addEventListener("toggle", e => {               // the status is read when the section is opened
  const root = e.target.open && e.target.querySelector?.(".ai-cli");
  if (root) cliStatus ? cliPaint(root) : cliRefresh(root);
}, true);
document.addEventListener("change", e => { if (e.target.id === "cli-tool") cliPaint(e.target.closest(".ai-cli")); });

document.addEventListener("click", async e => {
  const b = e.target.closest("[data-cli-act]");
  if (!b) return;
  const root = b.closest(".ai-cli"), q = s => root.querySelector(s), act = b.dataset.cliAct, tool = q("#cli-tool").value;
  const say = (t, color) => { const m = q(".ai-msg"); m.textContent = t; m.style.color = color || ""; };
  b.disabled = true;
  try {
    if (act === "recheck") { say(""); q(".cli-state").textContent = "Checking this Mac…"; await cliRefresh(root); }
    else if (act === "install" || act === "login") {
      await api("/api/ai/cli", { action: act, tool });
      say(act === "install" ? "Terminal opened and is installing. When it says it's done, press Check again."
                            : "Terminal opened. Sign in there (a browser page may open), then press Check again.");
    } else if (act === "save") {
      say("Saving and asking a test question. This takes up to a minute…");
      const r = await api("/api/ai/cli", { action: "save", tool, model: q("#cli-model").value.trim(), fast: q("#cli-fast").value.trim() });
      toast(`Connected: ${r.name} answered in ${r.seconds} s. Study Desk now uses it for everything.`);
      window.onAiChanged?.();
    }
  } catch (err) { say(err.message, "var(--red)"); }
  b.disabled = false;
});

/* ---------- every AI saved on this Mac: use one, or remove it ---------- */
function aiListHTML(ai) {
  const rows = ai?.connected || [];
  if (!rows.length) return "";
  return `<div class="ai-list">${rows.map(r => `<div class="ai-item">
      <div><b>${esc(r.name)}</b> ${r.in_use ? `<span class="tag good">In use</span>` : r.off ? `<span class="tag">Removed</span>` : ""}
        ${r.detail ? `<div class="small muted">${esc(r.detail)}</div>` : ""}</div>
      <div class="ai-row">${r.in_use ? "" : `<button class="btn sm" type="button" data-eng-act="use" data-eng="${r.id}">Use this</button>`}
        ${r.off ? "" : `<button class="btn sm quiet" type="button" data-eng-act="remove" data-eng="${r.id}" data-name="${esc(r.name)}">Remove</button>`}</div>
    </div>`).join("")}<p class="small ai-msg" role="status"></p></div>`;
}

document.addEventListener("click", async e => {
  const b = e.target.closest("[data-eng-act]");
  if (!b) return;
  const act = b.dataset.engAct, id = b.dataset.eng, m = b.closest(".ai-list").querySelector(".ai-msg");
  if (act === "remove" && !confirm(`Remove ${b.dataset.name} from Study Desk?\n\n` + (id === "agy"
      ? "Study Desk stops using Antigravity. The Antigravity app itself stays installed and signed in."
      : id === "cli" ? "Study Desk forgets it. The app stays installed and signed in on this Mac."
      : "Its key is deleted from this Mac."))) return;
  b.disabled = true;
  try {
    const r = await api("/api/ai/engine", { action: act, id });
    toast(act === "use" ? "Done: Study Desk now uses it for everything."
      : r.engine ? "Removed. Study Desk carries on with the next AI in the list." : "Removed. No AI is connected now.");
    window.onAiChanged?.();
  } catch (err) { m.textContent = err.message; m.style.color = "var(--red)"; b.disabled = false; }
});

/* ---------- start over: the AI in use sorts every file again and rewrites the notes ---------- */
function aiRebuildHTML() {
  return `<div class="ai-rebuild">
    <p class="small muted">The AI in use sorts every file into its topic again and rewrites all review notes, then Guided learn
      writes its lessons again as you open them. Your progress, test results, own notes, flashcards, mocks and the files you
      put in a topic yourself stay.</p>
    <div class="ai-row"><button class="btn" type="button" id="ai-rebuild">Reset and rebuild everything</button></div>
    <p class="small ai-rebuild-state" role="status"></p></div>`;
}

let rebuildTimer = null;
async function rebuildPoll(start) {
  const el = document.querySelector(".ai-rebuild-state"), b = document.getElementById("ai-rebuild");
  if (!el) { clearTimeout(rebuildTimer); return; }
  try {
    const r = await api("/api/ai/rebuild", { action: start ? "start" : "status" });
    el.textContent = r.step || "";
    el.style.color = r.state === "error" ? "var(--red)" : r.state === "done" ? "var(--green)" : "";
    b.disabled = r.state === "running";
    clearTimeout(rebuildTimer);
    if (r.state === "running") rebuildTimer = setTimeout(() => rebuildPoll(false), 3000);
  } catch (err) { el.textContent = err.message; el.style.color = "var(--red)"; b.disabled = false; }
}

document.addEventListener("click", e => {
  if (e.target.id !== "ai-rebuild") return;
  if (!confirm("Reset and rebuild everything with the AI in use?\n\nIt sorts every file again and rewrites all review notes and lessons. It takes a while and uses your AI's limits. Your progress and your own notes stay.")) return;
  rebuildPoll(true);
});
