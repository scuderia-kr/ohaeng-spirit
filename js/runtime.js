// 작은 화면 런타임: <template> 안의 {{ 값 }}, <sc-if>, <sc-for> 를 그려서 바뀐 부분만 고쳐 넣는다.
(function () {
  const HOLE = /\{\{\s*([\w.$]+)\s*\}\}/g;
  const ONLY = /^\s*\{\{\s*([\w.$]+)\s*\}\}\s*$/;
  const BOOL = { checked: 1, disabled: 1, selected: 1 };
  const VOID = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, source: 1, track: 1, wbr: 1 };
  const escT = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const escA = (s) => escT(s).replace(/"/g, '&quot;');

  function look(scope, path) {
    let v = scope;
    for (const k of path.split('.')) { if (v == null) return undefined; v = v[k]; }
    return v;
  }
  const show = (v) => (v == null || v === false ? '' : v);

  function renderNodes(nodes, scope, out) { for (const n of nodes) renderNode(n, scope, out); }

  function renderNode(n, scope, out) {
    if (n.nodeType === 3) { out.push(escT(n.nodeValue.replace(HOLE, (_, p) => show(look(scope, p))))); return; }
    if (n.nodeType !== 1) return;
    const tag = n.tagName.toLowerCase();
    if (tag === 'sc-if') {
      const m = ONLY.exec(n.getAttribute('value') || '');
      if (m && look(scope, m[1])) renderNodes(n.childNodes, scope, out);
      return;
    }
    if (tag === 'sc-for') {
      const m = ONLY.exec(n.getAttribute('list') || '');
      const as = n.getAttribute('as') || 'item';
      const list = (m && look(scope, m[1])) || [];
      list.forEach((item, i) => { const s = Object.create(scope); s[as] = item; s.$index = i; renderNodes(n.childNodes, s, out); });
      return;
    }
    let s = '<' + tag;
    for (const a of n.attributes) {
      const name = a.name;
      if (name.startsWith('hint-')) continue;
      const m = ONLY.exec(a.value);
      if (name.startsWith('on') && m) {
        const fn = look(scope, m[1]);
        if (typeof fn === 'function') { out.handlers.push(fn); s += ' data-on-' + name.slice(2) + '="' + (out.handlers.length - 1) + '"'; }
        continue;
      }
      if (BOOL[name] && m) { if (look(scope, m[1])) s += ' ' + name; continue; }
      s += ' ' + name + '="' + escA(a.value.replace(HOLE, (_, p) => show(look(scope, p)))) + '"';
    }
    s += '>';
    out.push(s);
    const kids = tag === 'template' ? n.content.childNodes : n.childNodes;
    renderNodes(kids, scope, out);
    if (!VOID[tag]) out.push('</' + tag + '>');
  }

  function syncAttrs(a, b) {
    for (const at of [...a.attributes]) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
    for (const at of b.attributes) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
    if (a.tagName === 'INPUT') {
      if (a.type === 'checkbox') a.checked = b.hasAttribute('checked');
      else if (document.activeElement !== a && b.hasAttribute('value') && a.value !== b.getAttribute('value')) a.value = b.getAttribute('value');
      a.disabled = b.hasAttribute('disabled');
    }
  }

  function patch(live, next) {
    const an = [...live.childNodes], bn = [...next.childNodes];
    const n = Math.max(an.length, bn.length);
    for (let i = 0; i < n; i++) {
      const a = an[i], b = bn[i];
      if (!b) { live.removeChild(a); continue; }
      if (!a) { live.appendChild(b); continue; }
      if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { live.replaceChild(b, a); continue; }
      if (a.nodeType === 3 || a.nodeType === 8) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; continue; }
      syncAttrs(a, b);
      if (!a.hasAttribute('data-keep')) patch(a, b);
    }
  }

  window.mount = function (root, tpl, comp) {
    const nodes = tpl.content.childNodes;
    let handlers = [], queued = false;
    const draw = () => {
      queued = false;
      const out = []; out.handlers = [];
      renderNodes(nodes, comp.renderVals(), out);
      handlers = out.handlers;
      const t = document.createElement('template');
      t.innerHTML = out.join('');
      patch(root, t.content);
      if (comp.afterDraw) comp.afterDraw(root);
    };
    comp.setState = function (o) {
      Object.assign(this.state, typeof o === 'function' ? o(this.state) : o);
      if (this.onState) this.onState(this.state);
      if (!queued) { queued = true; requestAnimationFrame(draw); }
    };
    const fire = (type) => (e) => {
      const el = e.target.closest('[data-on-' + type + ']');
      if (!el || !root.contains(el)) return;
      const fn = handlers[+el.getAttribute('data-on-' + type)];
      if (fn) fn(e);
    };
    root.addEventListener('click', fire('click'));
    root.addEventListener('change', fire('change'));
    draw();
  };
})();
