/* Simon Popkov – portfolio. Tiny template renderer for the page templates. */
(function () {
  'use strict';

  var LANG_KEY = 'portfolio-lang';

  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (patch) {
    for (var k in patch) this.state[k] = patch[k];
    if (this.__rerender) this.__rerender();
  };
  window.DCLogic = DCLogic;

  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var SINGLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;

  function lookup(scope, path) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    var parts = path.split('.');
    var v = scope;
    for (var i = 0; i < parts.length; i++) {
      if (v == null) return undefined;
      v = v[parts[i]];
    }
    return v;
  }

  function interpolate(str, scope) {
    return str.replace(HOLE, function (_, p) {
      var v = lookup(scope, p);
      return v == null ? '' : String(v);
    });
  }

  function child(scope, extra) {
    var s = Object.create(scope);
    for (var k in extra) s[k] = extra[k];
    return s;
  }

  function camel(name) {
    return name.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); });
  }

  function renderChildren(parentNode, scope, out) {
    var nodes = parentNode.childNodes;
    for (var i = 0; i < nodes.length; i++) renderNode(nodes[i], scope, out);
  }

  function renderNode(node, scope, out) {
    if (node.nodeType === 3) {
      out.appendChild(document.createTextNode(interpolate(node.nodeValue, scope)));
      return;
    }
    if (node.nodeType !== 1) return;

    if (node.localName === 'template') {
      var src = node.content;
      if (node.hasAttribute('data-for')) {
        var list = lookup(scope, node.getAttribute('data-for')) || [];
        var as = node.getAttribute('data-as') || 'item';
        for (var i = 0; i < list.length; i++) {
          var extra = { $index: i };
          extra[as] = list[i];
          renderChildren(src, child(scope, extra), out);
        }
      } else if (node.hasAttribute('data-if')) {
        if (lookup(scope, node.getAttribute('data-if'))) renderChildren(src, scope, out);
      }
      return;
    }

    if (node.hasAttribute('data-import')) {
      var name = node.getAttribute('data-import');
      var props = {};
      for (var a = 0; a < node.attributes.length; a++) {
        var at = node.attributes[a];
        if (at.name === 'data-import' || at.name.indexOf('hint-') === 0) continue;
        var m = at.value.match(SINGLE);
        props[camel(at.name)] = m ? lookup(scope, m[1]) : interpolate(at.value, scope);
      }
      out.appendChild(renderComponent(name, props));
      return;
    }

    var el = document.importNode(node, false);
    var attrs = Array.prototype.slice.call(el.attributes);
    for (var j = 0; j < attrs.length; j++) {
      var attr = attrs[j];
      if (attr.value.indexOf('{{') < 0) continue;
      if (attr.name.slice(0, 2) === 'on') {
        el.removeAttribute(attr.name);
        var mm = attr.value.match(SINGLE);
        var fn = mm ? lookup(scope, mm[1]) : null;
        if (typeof fn === 'function') el.addEventListener(attr.name.slice(2), fn);
      } else {
        el.setAttribute(attr.name, interpolate(attr.value, scope));
      }
    }
    renderChildren(node, scope, el);
    out.appendChild(el);
  }

  function renderComponent(name, props) {
    var tpl = document.getElementById('tpl-' + name);
    var Cls = window.__components[name];
    var inst = new Cls(props);
    var frag = document.createDocumentFragment();
    renderChildren(tpl.content, inst.renderVals(), frag);
    return frag;
  }

  function storedLang() {
    var q = new URLSearchParams(location.search).get('lang');
    if (q === 'ru' || q === 'en') return q;
    try { return localStorage.getItem(LANG_KEY) || null; } catch (e) { return null; }
  }

  function mount() {
    var Page = window.__components.Page;
    var meta = window.__pageMeta || {};
    var initial = storedLang() || (navigator.language && navigator.language.slice(0, 2) === 'ru' ? 'ru' : 'en');
    var page = new Page({ theme: 'graphite', lang: initial });
    var root = document.getElementById('app');
    var tpl = document.getElementById('tpl-Page');
    page.__rerender = function () {
      var vals = page.renderVals();
      var frag = document.createDocumentFragment();
      renderChildren(tpl.content, vals, frag);
      root.replaceChildren(frag);
      var lang = vals.lang || initial;
      document.documentElement.lang = lang;
      if (meta[lang]) document.title = meta[lang];
      try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* storage unavailable */ }
    };
    page.__rerender();
  }

  window.__components = window.__components || {};
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
