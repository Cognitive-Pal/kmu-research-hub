/* @ds-bundle: {"format":4,"namespace":"ResearchHub","components":[{"name":"Icon"},{"name":"Wordmark"},{"name":"Button"},{"name":"Field"},{"name":"TextInput"},{"name":"TextArea"},{"name":"Select"},{"name":"Checkbox"},{"name":"KeywordInput"},{"name":"SearchBar"},{"name":"StatusBadge"},{"name":"SimilarityBadge"},{"name":"SimilarityMeter"},{"name":"LayerScores"},{"name":"MatchItem"},{"name":"ResearchId"},{"name":"ResearchCard"},{"name":"FacetGroup"},{"name":"JourneyTrack"},{"name":"Steps"},{"name":"Avatar"},{"name":"Person"},{"name":"AvatarStack"},{"name":"Team"},{"name":"RequestCard"},{"name":"Notice"},{"name":"Tabs"},{"name":"DataTable"},{"name":"EmptyState"},{"name":"MetaList"},{"name":"Panel"},{"name":"Dialog"},{"name":"ColumnMapper"},{"name":"Pagination"},{"name":"AppShell"},{"name":"PublicHeader"},{"name":"MobileTopBar"},{"name":"BottomNav"},{"name":"ActionBar"}]} */
(function () {
  "use strict";
  var React = window.React;
  var h = React.createElement;
  var useState = React.useState;

  function cx() {
    var out = [];
    for (var i = 0; i < arguments.length; i++) if (arguments[i]) out.push(arguments[i]);
    return out.join(" ");
  }
  function omit(obj, keys) {
    var o = {};
    for (var k in obj) if (Object.prototype.hasOwnProperty.call(obj, k) && keys.indexOf(k) < 0) o[k] = obj[k];
    return o;
  }

  /* ---------- Similarity bands: one rule everywhere ---------- */
  var BANDS = {
    original: { label: "Looks original", short: "Original", icon: "check-circle" },
    review: { label: "Similar work exists", short: "Similar", icon: "alert" },
    blocked: { label: "Blocked", short: "Blocked", icon: "block" }
  };
  function band(score) { return score >= 80 ? "blocked" : score >= 50 ? "review" : "original"; }

  /* ---------- Icons: drawn for this system on a 24px grid, 1.75 stroke ---------- */
  var P = {
    search: [["circle", { cx: 11, cy: 11, r: 6.5 }], ["path", { d: "M16 16l4.5 4.5" }]],
    check: [["path", { d: "M5 12.5l4.5 4.5L19 7.5" }]],
    "check-circle": [["circle", { cx: 12, cy: 12, r: 8.5 }], ["path", { d: "M8.5 12.2l2.4 2.4 4.6-4.8" }]],
    x: [["path", { d: "M6.5 6.5l11 11M17.5 6.5l-11 11" }]],
    block: [["circle", { cx: 12, cy: 12, r: 8.5 }], ["path", { d: "M6 18L18 6" }]],
    alert: [["path", { d: "M12 4.2L20.6 19H3.4z" }], ["path", { d: "M12 10v4" }], ["circle", { className: "fill", cx: 12, cy: 16.6, r: 1 }]],
    info: [["circle", { cx: 12, cy: 12, r: 8.5 }], ["path", { d: "M12 11v5.2" }], ["circle", { className: "fill", cx: 12, cy: 7.9, r: 1 }]],
    clock: [["circle", { cx: 12, cy: 12, r: 8.5 }], ["path", { d: "M12 7.5V12l3 2" }]],
    "chevron-down": [["path", { d: "M6.5 9.5l5.5 5.5 5.5-5.5" }]],
    "chevron-right": [["path", { d: "M9.5 6.5l5.5 5.5-5.5 5.5" }]],
    "chevron-left": [["path", { d: "M14.5 6.5L9 12l5.5 5.5" }]],
    "arrow-right": [["path", { d: "M4.5 12h15M13.5 6l6 6-6 6" }]],
    "arrow-left": [["path", { d: "M19.5 12h-15M10.5 6l-6 6 6 6" }]],
    file: [["path", { d: "M7 3.5h7l4.5 4.5v12.5H7z" }], ["path", { d: "M14 3.5V8h4.5M9.5 13h6M9.5 16.5h4" }]],
    book: [["path", { d: "M5 5.5A1.5 1.5 0 0 1 6.5 4H19v13.5H6.5A1.5 1.5 0 0 0 5 19z" }], ["path", { d: "M5 19a1.5 1.5 0 0 0 1.5 1.5H19v-3" }], ["path", { d: "M9 8h6" }]],
    library: [["path", { d: "M4.5 4.5h3v15h-3zM9.5 4.5h3v15h-3z" }], ["path", { d: "M14.6 5.6l2.9-.8 3.9 14.5-2.9.8z" }]],
    user: [["circle", { cx: 12, cy: 8.5, r: 3.5 }], ["path", { d: "M5 20c1.2-3.6 4-5.5 7-5.5s5.8 1.9 7 5.5" }]],
    users: [["circle", { cx: 9, cy: 9, r: 3.2 }], ["path", { d: "M3 19.5c.9-3.2 3.2-4.9 6-4.9s5.1 1.7 6 4.9" }], ["path", { d: "M15.5 5.9a3.2 3.2 0 0 1 0 6.2M17.5 14.9c1.7.6 2.9 2.1 3.5 4.6" }]],
    upload: [["path", { d: "M12 15V4.5M7.5 9L12 4.5 16.5 9" }], ["path", { d: "M4.5 14.5v5h15v-5" }]],
    download: [["path", { d: "M12 4.5V15M7.5 10.5L12 15l4.5-4.5" }], ["path", { d: "M4.5 14.5v5h15v-5" }]],
    inbox: [["path", { d: "M3.5 13.5L6 5h12l2.5 8.5V19h-17z" }], ["path", { d: "M3.5 13.5h5l1 2h5l1-2h5" }]],
    shield: [["path", { d: "M12 3.5L19 6v5.5c0 4.4-3 7.8-7 9-4-1.2-7-4.6-7-9V6z" }], ["path", { d: "M9 12l2.2 2.2L15.5 10" }]],
    home: [["path", { d: "M4 10.5L12 4l8 6.5V20h-5.5v-6h-5v6H4z" }]],
    sliders: [["path", { d: "M4 7h8.5M16.5 7H20M4 17h3M11 17h9" }], ["circle", { cx: 14.5, cy: 7, r: 2 }], ["circle", { cx: 9, cy: 17, r: 2 }]],
    logout: [["path", { d: "M14 4.5h5.5v15H14" }], ["path", { d: "M10 8l-4 4 4 4M6 12h9" }]],
    plus: [["path", { d: "M12 5v14M5 12h14" }]],
    filter: [["path", { d: "M4 6.5h16M7 12h10M10 17.5h4" }]],
    external: [["path", { d: "M14 4.5h5.5V10M19.5 4.5L11 13" }], ["path", { d: "M17 14v5.5H4.5V7H10" }]],
    more: [["circle", { className: "fill", cx: 6, cy: 12, r: 1.4 }], ["circle", { className: "fill", cx: 12, cy: 12, r: 1.4 }], ["circle", { className: "fill", cx: 18, cy: 12, r: 1.4 }]],
    bell: [["path", { d: "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" }], ["path", { d: "M10 20.5a2 2 0 0 0 4 0" }]],
    calendar: [["rect", { x: 4, y: 5.5, width: 16, height: 14.5, rx: 1.5 }], ["path", { d: "M4 10h16M8.5 3.5v4M15.5 3.5v4" }]],
    mail: [["rect", { x: 3.5, y: 5.5, width: 17, height: 13, rx: 1.5 }], ["path", { d: "M4 7l8 6 8-6" }]],
    hash: [["path", { d: "M9.5 4L7.5 20M16.5 4l-2 16M4.5 9h15M3.5 15h15" }]],
    cap: [["path", { d: "M2.5 9.5L12 5l9.5 4.5L12 14z" }], ["path", { d: "M6.5 11.6v4.4c1.5 1.5 3.5 2.3 5.5 2.3s4-.8 5.5-2.3v-4.4M21.5 9.5v5" }]],
    menu: [["path", { d: "M4 7h16M4 12h16M4 17h16" }]],
    edit: [["path", { d: "M15 5l4 4L8.5 19.5h-4v-4z" }], ["path", { d: "M13 7l4 4" }]],
    copy: [["rect", { x: 8.5, y: 8.5, width: 11, height: 11, rx: 1.5 }], ["path", { d: "M15.5 8.5V5.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3" }]],
    message: [["path", { d: "M4.5 5.5h15v10.5h-9L6.5 19.5V16h-2z" }]],
    table: [["rect", { x: 3.5, y: 5, width: 17, height: 14, rx: 1.5 }], ["path", { d: "M3.5 10h17M3.5 14.5h17M9.5 10v9" }]],
    eye: [["path", { d: "M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" }], ["circle", { cx: 12, cy: 12, r: 2.8 }]],
    lock: [["rect", { x: 5, y: 10.5, width: 14, height: 10, rx: 1.5 }], ["path", { d: "M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" }]],
    layers: [["path", { d: "M12 4l8.5 4.5L12 13 3.5 8.5z" }], ["path", { d: "M3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5" }]],
    building: [["path", { d: "M4.5 20.5V6.5L12 3.5l7.5 3v14" }], ["path", { d: "M3 20.5h18M9 20.5v-4h6v4M8.5 9.5h1M14.5 9.5h1M8.5 13h1M14.5 13h1" }]],
    printer: [["path", { d: "M7 9V3.5h10V9" }], ["rect", { x: 3.5, y: 9, width: 17, height: 8, rx: 1.5 }], ["path", { d: "M7 13.5h10v7H7z" }]],
    key: [["circle", { cx: 8, cy: 15.5, r: 4 }], ["path", { d: "M11 12.5l8.5-8.5M16 7l2.5 2.5M13.5 9.5l2 2" }]]
  };

  function Icon(props) {
    var name = props.name, size = props.size || 20;
    var parts = P[name] || P.info;
    var rest = omit(props, ["name", "size", "className", "title"]);
    return h("svg", Object.assign({
      className: cx("rh-icon", props.className), width: size, height: size, viewBox: "0 0 24 24",
      "aria-hidden": props.title ? undefined : "true", role: props.title ? "img" : undefined, focusable: "false"
    }, rest),
      props.title ? h("title", null, props.title) : null,
      parts.map(function (p, i) { return h(p[0], Object.assign({ key: i }, p[1])); }));
  }
  Icon.names = Object.keys(P);

  /* ---------- Brand ---------- */
  function Mark(props) {
    var s = props.size || 28;
    return h("svg", { className: "rh-mark", width: s, height: s, viewBox: "0 0 28 28", "aria-hidden": "true" },
      h("rect", { className: "spine", x: 3, y: 6, width: 5, height: 18, rx: 1 }),
      h("rect", { className: "foil", x: 3, y: 9, width: 5, height: 1.6 }),
      h("rect", { className: "spine", x: 9.5, y: 3, width: 5.5, height: 21, rx: 1 }),
      h("rect", { className: "foil", x: 9.5, y: 6.2, width: 5.5, height: 1.6 }),
      h("rect", { className: "foil", x: 9.5, y: 19.4, width: 5.5, height: 1.6 }),
      h("rect", { className: "lean", x: 18.6, y: 6.4, width: 4.6, height: 18, rx: 1, transform: "rotate(14 20.9 24.4)" }));
  }
  function Wordmark(props) {
    var compact = props.compact;
    return h(props.href ? "a" : "span", { className: cx("rh-wordmark", props.className), href: props.href },
      h(Mark, { size: compact ? 24 : 28 }),
      compact ? h("span", { className: "rh-wordmark__name" }, "Research Hub") :
        h("span", { className: "rh-wordmark__text" },
          h("span", { className: "rh-wordmark__name" }, "Research Hub"),
          h("span", { className: "rh-wordmark__org" }, "Khyber Medical University")));
  }

  /* ---------- Actions ---------- */
  function Button(props) {
    var variant = props.variant || "secondary", size = props.size || "md";
    var el = props.href ? "a" : "button";
    var rest = omit(props, ["variant", "size", "icon", "iconRight", "loading", "block", "className", "children", "iconOnly"]);
    if (el === "button" && !rest.type) rest.type = "button";
    if (props.loading) { rest["aria-busy"] = "true"; rest.disabled = true; }
    return h(el, Object.assign({
      className: cx("rh-btn", "rh-btn--" + variant, size !== "md" && "rh-btn--" + size, props.block && "rh-btn--block", props.iconOnly && "rh-iconbtn", props.className)
    }, rest),
      props.loading ? h("span", { className: "rh-btn__spin", "aria-hidden": "true" }) : props.icon ? h(Icon, { name: props.icon }) : null,
      props.iconOnly ? h("span", { className: "rh-sr" }, props.children) : props.children,
      props.iconRight && !props.loading ? h(Icon, { name: props.iconRight }) : null);
  }

  /* ---------- Forms ---------- */
  var fid = 0;
  function useId(given) { var s = useState(function () { fid += 1; return given || "rh-f" + fid; }); return s[0]; }

  function Field(props) {
    var id = props.htmlFor;
    return h("div", { className: cx("rh-field", props.className) },
      (props.label || props.count) ? h("div", { className: "rh-field__top" },
        h("label", { className: "rh-field__label", htmlFor: id }, props.label,
          props.optional ? h("span", { className: "rh-field__opt" }, " (optional)") : null),
        props.count ? h("span", { className: "rh-field__count" }, props.count) : null) : null,
      props.children,
      props.error ? h("p", { className: "rh-field__error", id: id ? id + "-err" : undefined }, h(Icon, { name: "alert" }), props.error) :
        props.hint ? h("p", { className: "rh-field__hint", id: id ? id + "-hint" : undefined }, props.hint) : null);
  }
  function TextInput(props) {
    var rest = omit(props, ["icon", "invalid", "mono", "className"]);
    var input = h("input", Object.assign({ className: cx("rh-input", props.mono && "rh-input--mono", props.className), "aria-invalid": props.invalid ? "true" : undefined, type: "text" }, rest));
    return props.icon ? h("div", { className: "rh-inputwrap" }, h(Icon, { name: props.icon }), input) : input;
  }
  function TextArea(props) {
    var rest = omit(props, ["invalid", "className"]);
    return h("textarea", Object.assign({ className: cx("rh-textarea", props.className), "aria-invalid": props.invalid ? "true" : undefined }, rest));
  }
  function Select(props) {
    var rest = omit(props, ["options", "placeholder", "className", "value", "defaultValue"]);
    var opts = (props.options || []).map(function (o) {
      var v = typeof o === "string" ? { value: o, label: o } : o;
      return h("option", { key: v.value, value: v.value }, v.label);
    });
    if (props.placeholder) opts.unshift(h("option", { key: "__p", value: "", disabled: true }, props.placeholder));
    var initial = props.value !== undefined ? props.value : props.defaultValue !== undefined ? props.defaultValue : props.placeholder ? "" : undefined;
    return h("div", { className: cx("rh-select", props.className) },
      h("select", Object.assign({ defaultValue: initial === null ? "" : initial }, rest), opts),
      h(Icon, { name: "chevron-down" }));
  }
  function Checkbox(props) {
    var s = useState(!!props.defaultChecked);
    var checked = props.checked !== undefined ? props.checked : s[0];
    return h("label", { className: cx("rh-check", props.className) },
      h("input", { type: "checkbox", checked: checked, onChange: function (e) { s[1](e.target.checked); if (props.onChange) props.onChange(e.target.checked); } }),
      h("span", { className: "rh-check__box", "aria-hidden": "true" }, h(Icon, { name: "check" })),
      h("span", null, props.label));
  }
  function KeywordInput(props) {
    var max = props.max || 6;
    var st = useState(props.keywords || []);
    var draft = useState("");
    var list = st[0];
    function add(v) {
      v = v.trim().replace(/,$/, "");
      if (!v || list.length >= max || list.indexOf(v) >= 0) return;
      st[1](list.concat([v])); draft[1]("");
    }
    return h("div", { className: "rh-kw", id: props.id },
      list.map(function (k) {
        return h("span", { className: "rh-tag", key: k }, k,
          h("button", { type: "button", "aria-label": "Remove " + k, onClick: function () { st[1](list.filter(function (x) { return x !== k; })); } }, h(Icon, { name: "x" })));
      }),
      list.length < max ? h("input", {
        value: draft[0], placeholder: list.length ? "Add another" : (props.placeholder || "Type a keyword, press Enter"),
        onChange: function (e) { draft[1](e.target.value); },
        onKeyDown: function (e) { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(draft[0]); } }
      }) : null);
  }
  function SearchBar(props) {
    var size = props.size || "lg";
    return h("form", { className: cx("rh-search", size === "md" && "rh-search--md", props.className), role: "search", onSubmit: function (e) { e.preventDefault(); } },
      h(Icon, { name: "search" }),
      h("input", { type: "search", "aria-label": props.label || "Search research", placeholder: props.placeholder || "Search by title, keyword or supervisor", defaultValue: props.value }),
      size === "lg" ? h(Button, { variant: "primary", type: "submit" }, "Search") : null);
  }

  /* ---------- Status ---------- */
  var STATUS = {
    draft: ["Draft", "edit"], awaiting: ["Waiting for supervisor", "clock"], accepted: ["Supervisor accepted", "check"],
    revision: ["Revision requested", "edit"], approved: ["Title approved", "check"], rejected: ["Rejected", "x"],
    declined: ["Declined", "x"], completed: ["Thesis completed", "book"], pending: ["Pending verification", "clock"], verified: ["Verified", "shield"]
  };
  function StatusBadge(props) {
    var s = STATUS[props.status] || STATUS.draft;
    return h("span", { className: cx("rh-status", "rh-status--" + props.status, props.className) }, h(Icon, { name: s[1] }), props.children || s[0]);
  }
  function SimilarityBadge(props) {
    var b = band(props.score);
    return h("span", { className: cx("rh-simbadge", "rh-simbadge--" + b, props.className) },
      h(Icon, { name: BANDS[b].icon }), props.score + "%", h("span", null, BANDS[b].short));
  }

  var EXPLAIN = {
    original: "No past research is close to this idea. You can send it to your supervisor.",
    review: "Similar research exists. Read the matches below and make clear how your study is different. You can still submit.",
    blocked: "This idea is very close to research KMU already has. You need your supervisor's permission to continue, for example if you study a different population or method."
  };
  function SimilarityMeter(props) {
    var score = Math.max(0, Math.min(100, props.score));
    var b = band(score);
    return h("div", { className: cx("rh-meter", "rh-meter--" + b, props.plain && "rh-meter--plain", props.className), role: "group", "aria-label": "Similarity " + score + " percent, " + BANDS[b].label },
      h("div", { className: "rh-meter__head" },
        h("div", { className: "rh-meter__fig" }, score, h("small", null, "%")),
        h("div", { className: "rh-meter__txt" },
          h("div", { className: "rh-meter__verdict" }, h(Icon, { name: BANDS[b].icon }), props.verdict || (b === "blocked" ? "Blocked: very similar research exists" : BANDS[b].label)),
          props.compact ? null : h("p", { className: "rh-meter__expl" }, props.explanation || EXPLAIN[b]))),
      h("div", { className: "rh-scale", "aria-hidden": "true" },
        h("div", { className: "rh-scale__track" },
          h("span", { className: "rh-scale__zone rh-scale__zone--original" }),
          h("span", { className: "rh-scale__zone rh-scale__zone--review" }),
          h("span", { className: "rh-scale__zone rh-scale__zone--blocked" })),
        h("span", { className: "rh-scale__needle", style: { left: score + "%" } }),
        h("div", { className: "rh-scale__ticks" },
          h("span", { style: { left: "0%" } }, "0"),
          h("span", { style: { left: "50%" } }, "50"),
          h("span", { style: { left: "80%" } }, "80"),
          h("span", { style: { left: "100%" } }, "100"))));
  }
  function Bar(props) {
    return h("span", { className: cx("rh-bar", "rh-bar--" + band(props.value)) }, h("i", { style: { width: props.value + "%" } }));
  }
  function LayerScores(props) {
    return h("div", { className: cx("rh-layers", props.className) },
      h("span", { className: "rh-layers__name" }, "Exact title"), h("span", null, props.exact ? h(StatusBadge, { status: "rejected" }, "Same title") : h("span", { className: "muted", style: { fontSize: 13 } }, "No exact match")), h("span", null),
      h("span", { className: "rh-layers__name" }, "Wording"), h(Bar, { value: props.wording }), h("span", { className: "rh-layers__val" }, props.wording + "%"),
      h("span", { className: "rh-layers__name" }, "Meaning"), h(Bar, { value: props.meaning }), h("span", { className: "rh-layers__val" }, props.meaning + "%"));
  }
  function MatchItem(props) {
    var overall = props.exact ? 100 : Math.max(props.wording || 0, props.meaning || 0);
    var b = band(overall);
    return h("a", { className: cx("rh-match", "rh-match--" + b, props.className), href: props.href || "#" },
      h("div", { className: "rh-match__main" },
        h("span", { className: "rh-match__title" }, props.title),
        h("span", { className: "rh-match__meta" },
          h(ResearchId, { value: props.id, plain: true }),
          h("span", null, props.year), h("span", null, props.program),
          props.supervisor ? h("span", null, props.supervisor) : null),
        props.hideLayers ? null : h("span", { className: "rh-match__layers" },
          h("span", { className: "rh-match__layer" }, "Wording", h(Bar, { value: props.wording }), h("b", null, props.wording + "%")),
          h("span", { className: "rh-match__layer" }, "Meaning", h(Bar, { value: props.meaning }), h("b", null, props.meaning + "%")))),
      h("div", { className: "rh-match__score" },
        h("span", { className: "rh-match__pct" }, overall + "%"),
        h("span", { className: "rh-match__band" }, BANDS[b].short)));
  }

  /* ---------- Records ---------- */
  function ResearchId(props) {
    if (props.size === "lg") {
      return h("div", { className: cx("rh-rid", "rh-rid--lg", props.className) },
        h("span", { className: "rh-rid__label" }, props.label || "Research ID"),
        h("span", { className: "rh-rid__value" }, props.value));
    }
    return h("span", { className: cx("rh-rid", props.plain && "rh-rid--plain", props.className), title: "Research ID" },
      props.value,
      props.copyable ? h("button", { className: "rh-rid__copy", type: "button", "aria-label": "Copy Research ID", onClick: function () { try { navigator.clipboard.writeText(props.value); } catch (e) { /* ignore */ } } }, h(Icon, { name: "copy" })) : null);
  }
  function highlight(text, term) {
    if (!term) return text;
    var i = text.toLowerCase().indexOf(term.toLowerCase());
    if (i < 0) return text;
    return [text.slice(0, i), h("mark", { key: "m" }, text.slice(i, i + term.length)), text.slice(i + term.length)];
  }
  function ResearchCard(props) {
    return h("article", { className: cx("rh-rcard", props.className) },
      h("a", { className: "rh-rcard__title", href: props.href || "#" }, highlight(props.title, props.highlight)),
      h("p", { className: "rh-rcard__people" }, props.student, h("span", null, " · Supervised by "), props.supervisor),
      props.abstract ? h("p", { className: "rh-rcard__abs" }, highlight(props.abstract, props.highlight)) : null,
      h("div", { className: "rh-rcard__meta" },
        h(ResearchId, { value: props.id }),
        h("span", null, props.program), h("i", { className: "sep" }), h("span", null, props.institute || props.department), h("i", { className: "sep" }), h("span", { className: "tnum" }, props.year),
        props.pdf ? h("span", { className: "rh-rcard__pdf" }, h(Icon, { name: "file" }), "Thesis PDF") : null));
  }
  function FacetGroup(props) {
    var open = useState(props.open !== false);
    var more = useState(false);
    var limit = props.limit || 5;
    var opts = props.options || [];
    var shown = more[0] ? opts : opts.slice(0, limit);
    return h("div", { className: "rh-facet", "data-open": String(open[0]) },
      h("button", { className: "rh-facet__head", type: "button", "aria-expanded": open[0], onClick: function () { open[1](!open[0]); } }, props.title, h(Icon, { name: "chevron-down" })),
      open[0] ? h("div", { className: "rh-facet__list" },
        shown.map(function (o) {
          return h("div", { className: "rh-facet__opt", key: o.label },
            h(Checkbox, { label: o.label, defaultChecked: o.checked }),
            h("span", { className: "rh-facet__count" }, o.count.toLocaleString("en-US")));
        }),
        opts.length > limit ? h("button", { className: "rh-facet__more", type: "button", onClick: function () { more[1](!more[0]); } }, more[0] ? "Show fewer" : "Show " + (opts.length - limit) + " more") : null) : null);
  }
  function JourneyTrack(props) {
    return h("ol", { className: cx("rh-journey", props.direction === "row" && "rh-journey--row", props.className) },
      (props.steps || []).map(function (s, i) {
        return h("li", { className: "rh-journey__step", key: i, "data-state": s.state || "upcoming", "aria-current": s.state === "current" ? "step" : undefined },
          h("span", { className: "rh-journey__dot" }, s.state === "done" ? h(Icon, { name: "check" }) : null),
          h("span", { className: "rh-journey__body" },
            h("span", { className: "rh-journey__label" }, s.label),
            s.meta ? h("span", { className: "rh-journey__meta" }, s.meta) : null));
      }));
  }
  function Steps(props) {
    var items = props.items || [], cur = props.current || 0, out = [];
    items.forEach(function (label, i) {
      var state = i < cur ? "done" : i === cur ? "current" : "upcoming";
      if (i > 0) out.push(h("span", { className: "rh-steps__line", key: "l" + i }));
      out.push(h("span", { className: "rh-steps__item", key: i, "data-state": state, "aria-current": state === "current" ? "step" : undefined },
        h("span", { className: "rh-steps__num" }, state === "done" ? h(Icon, { name: "check" }) : i + 1),
        props.labels === "current" && state !== "current" ? null : label));
    });
    return h("div", { className: cx("rh-steps", props.className), role: "list" }, out);
  }

  /* ---------- People ---------- */
  function initials(name) {
    var parts = String(name || "").replace(/^(Dr|Prof)\.?\s+/i, "").split(/\s+/).filter(Boolean);
    return ((parts[0] || "")[0] || "").toUpperCase() + ((parts[1] || "")[0] || "").toUpperCase();
  }
  function tone(name) { var n = 0; for (var i = 0; i < name.length; i++) n = (n + name.charCodeAt(i)) % 4; return n; }
  function Avatar(props) {
    var n = props.name || "";
    return h("span", { className: cx("rh-avatar", "rh-avatar--t" + tone(n), props.size && "rh-avatar--" + props.size, props.className), "aria-hidden": "true" }, initials(n));
  }
  function Person(props) {
    return h("div", { className: cx("rh-person", props.className) },
      h(Avatar, { name: props.name, size: props.size }),
      h("div", { className: "rh-person__txt" },
        h("span", { className: "rh-person__name" }, props.name),
        props.sub ? h("span", { className: "rh-person__sub" }, props.sub) : null));
  }
  function AvatarStack(props) {
    var names = props.names || [], max = props.max || 3;
    var shown = names.slice(0, max), rest = names.length - shown.length;
    return h("span", { className: cx("rh-astack", props.size && "rh-astack--" + props.size, props.className), "aria-label": names.join(", ") },
      shown.map(function (n) { return h(Avatar, { key: n, name: n, size: props.size }); }),
      rest > 0 ? h("span", { className: cx("rh-avatar", "rh-avatar--t3", props.size && "rh-avatar--" + props.size) }, "+" + rest) : null);
  }
  function listNames(names) {
    if (names.length < 2) return names[0] || "";
    if (names.length > 3) return names[0] + " and " + (names.length - 1) + " others";
    return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
  }
  var TEAM_STATUS = { joined: ["accepted", "Joined"], invited: ["awaiting", "Invite sent"], declined: ["declined", "Declined"], approval: ["pending", "Waiting for admin"] };
  function Team(props) {
    return h("ul", { className: cx("rh-team", props.className) },
      (props.members || []).map(function (m) {
        var st = TEAM_STATUS[m.status];
        return h("li", { className: "rh-team__row", key: m.name },
          h(Person, { name: m.name, sub: m.sub }),
          h("span", { className: "rh-team__role" }, m.role, m.you ? h("span", { className: "rh-team__you" }, "You") : null),
          h("span", { className: "rh-team__status" }, st ? h(StatusBadge, { status: st[0] }, st[1]) : null),
          props.removable && !m.locked ? h(Button, { variant: "quiet", size: "sm", icon: "x", iconOnly: true }, "Remove " + m.name) : h("span"));
      }));
  }
  function RequestCard(props) {
    var team = props.team && props.team.length > 1 ? props.team : null;
    var who = team
      ? h("div", { className: "rh-person" }, h(AvatarStack, { names: team }),
          h("div", { className: "rh-person__txt" }, h("span", { className: "rh-person__name" }, listNames(team)),
            h("span", { className: "rh-person__sub" }, "Group of " + team.length + " · " + props.program + " · Semester " + props.semester)))
      : h(Person, { name: props.student, sub: props.program + " · Semester " + props.semester });
    return h("article", { className: cx("rh-req", props.className), "data-selected": props.selected ? "true" : undefined },
      h("div", { className: "rh-req__head" }, who,
        h("span", { className: "rh-req__time" }, h(Icon, { name: "clock" }), props.when)),
      h("p", { className: "rh-req__title" }, props.title),
      h("div", { className: "rh-req__row" },
        h(SimilarityBadge, { score: props.score }),
        team ? h("span", { className: "muted", style: { fontSize: 12.5 } }, "All " + team.length + " verified") : h("span", { className: "rh-mono muted", style: { fontSize: 12.5 } }, props.enrollment),
        props.keywords ? h("span", { className: "muted", style: { fontSize: 12.5 } }, props.keywords.join(" · ")) : null),
      props.actions === false ? null : h("div", { className: "rh-req__foot" },
        h(Button, { variant: "link", size: "sm", iconRight: "arrow-right" }, "View similarity report"),
        h("div", { className: "rh-req__actions" },
          h(Button, { size: "sm" }, "Decline"),
          h(Button, { variant: "primary", size: "sm", icon: "check" }, team ? "Accept group" : "Accept student"))));
  }

  /* ---------- Feedback ---------- */
  var NOTICE_ICON = { info: "info", original: "check-circle", review: "alert", blocked: "block", success: "check-circle" };
  function Notice(props) {
    var t = props.tone || "info";
    return h("div", { className: cx("rh-notice", "rh-notice--" + t, props.className), role: t === "blocked" ? "alert" : "status" },
      h(Icon, { name: props.icon || NOTICE_ICON[t] }),
      h("div", null,
        props.title ? h("p", { className: "rh-notice__title" }, props.title) : null,
        props.children ? h("div", { className: "rh-notice__body" }, props.children) : null),
      props.action ? h("div", { className: "rh-notice__action" }, props.action) : h("span"));
  }
  function EmptyState(props) {
    return h("div", { className: cx("rh-empty", props.className) },
      h("span", { className: "rh-empty__icon" }, h(Icon, { name: props.icon || "inbox" })),
      h("p", { className: "rh-empty__title" }, props.title),
      props.body ? h("p", { className: "rh-empty__body" }, props.body) : null,
      props.action || null);
  }

  /* ---------- Structure ---------- */
  function Tabs(props) {
    var st = useState(props.active || (props.items[0] && props.items[0].id));
    var active = props.onChange ? props.active : st[0];
    return h("div", { className: cx("rh-tabs", props.className), role: "tablist" },
      props.items.map(function (t) {
        return h("button", {
          key: t.id, type: "button", role: "tab", className: "rh-tab", "aria-selected": String(active === t.id),
          onClick: function () { st[1](t.id); if (props.onChange) props.onChange(t.id); }
        }, t.label, t.count !== undefined ? h("span", { className: "rh-count" }, t.count) : null);
      }));
  }
  function DataTable(props) {
    return h("div", { className: cx("rh-tablewrap", props.className) },
      h("table", { className: "rh-table" },
        h("thead", null, h("tr", null, props.columns.map(function (c) { return h("th", { key: c.key, className: c.numeric ? "num" : undefined, style: c.width ? { width: c.width } : undefined }, c.label); }))),
        h("tbody", null, props.rows.map(function (r, i) {
          return h("tr", { key: r.key || i }, props.columns.map(function (c) { return h("td", { key: c.key, className: c.numeric ? "num" : undefined }, r[c.key]); }));
        }))));
  }
  function MetaList(props) {
    return h("dl", { className: cx("rh-meta", props.stacked && "rh-meta--stack", props.className) },
      (props.items || []).map(function (it, i) { return [h("dt", { key: "t" + i }, it.label), h("dd", { key: "d" + i }, it.value)]; }));
  }
  function Panel(props) {
    return h("section", { className: cx("rh-panel", props.className), style: props.style },
      props.title ? h("header", { className: "rh-panel__head" }, h("h2", { className: "rh-panel__title" }, props.title), props.action || null) : null,
      props.flush ? props.children : h("div", { className: "rh-panel__body" }, props.children));
  }
  function Dialog(props) {
    return h("div", { className: "rh-dialog-scrim", style: props.style },
      h("div", { className: "rh-dialog", role: "dialog", "aria-modal": "true", "aria-label": props.title },
        h("div", { className: "rh-dialog__head" }, h("h2", { className: "rh-dialog__title" }, props.title),
          h(Button, { variant: "quiet", size: "sm", icon: "x", iconOnly: true }, "Close")),
        h("div", { className: "rh-dialog__body" }, props.children),
        props.actions ? h("div", { className: "rh-dialog__foot" }, props.actions) : null));
  }
  var MAP_STATE = { auto: ["check-circle", "Matched"], choose: ["alert", "Needs a field"], skip: ["x", "Skipped"] };
  function ColumnMapper(props) {
    var fields = props.fields || [];
    return h("div", { className: "rh-tablewrap" },
      h("table", { className: "rh-table rh-map" },
        h("thead", null, h("tr", null, h("th", null, "Column in your file"), h("th", { style: { width: 24 } }), h("th", { style: { width: 196 } }, "Research Hub field"), h("th", { style: { width: 124 } }, "Status"))),
        h("tbody", null, (props.rows || []).map(function (r) {
          var st = MAP_STATE[r.state] || MAP_STATE.choose;
          return h("tr", { key: r.column },
            h("td", null, h("div", { className: "rh-map__src" }, h("span", { className: "rh-map__col" }, r.column), h("span", { className: "rh-map__sample" }, r.sample))),
            h("td", { className: "rh-map__arrow" }, h(Icon, { name: "arrow-right" })),
            h("td", null, h(Select, { options: fields, placeholder: "Choose a field", defaultValue: r.target || "", "aria-label": "Field for " + r.column })),
            h("td", null, h("span", { className: "rh-map__state rh-map__state--" + r.state }, h(Icon, { name: st[0] }), st[1])));
        }))));
  }
  function Pagination(props) {
    var pages = props.pages || [1, 2, 3, "…", 65], cur = props.current || 1;
    return h("nav", { className: cx("rh-pager", props.className), "aria-label": "Pages" },
      h("span", null, props.summary),
      h("div", { className: "rh-pager__pages" },
        h("button", { type: "button", "aria-label": "Previous page", disabled: cur === 1 }, h(Icon, { name: "chevron-left" })),
        pages.map(function (p, i) { return p === "…" ? h("span", { key: i, style: { padding: "6px 4px" } }, "…") : h("button", { key: i, type: "button", "aria-current": p === cur ? "page" : undefined }, p); }),
        h("button", { type: "button", "aria-label": "Next page" }, h(Icon, { name: "chevron-right" }))));
  }

  /* ---------- Layout ---------- */
  function AppShell(props) {
    var u = props.user || {};
    return h("div", { className: cx("rh rh-shell", props.className), style: props.style },
      h("aside", { className: "rh-side" },
        h("div", { className: "rh-side__brand" }, h(Wordmark, null)),
        (props.nav || []).map(function (sec, si) {
          return h("div", { key: si },
            sec.label ? h("p", { className: "rh-overline rh-side__label" }, sec.label) : null,
            h("nav", { className: "rh-nav" }, sec.items.map(function (it) {
              return h("a", { key: it.label, href: "#", className: "rh-nav__item", "aria-current": it.label === props.active ? "page" : undefined },
                h(Icon, { name: it.icon }), it.label, it.count ? h("span", { className: "rh-count" + (it.label === props.active ? " rh-count--strong" : "") }, it.count) : null);
            })));
        }),
        h("div", { className: "rh-side__foot" },
          h(Person, { name: u.name || "", sub: u.role }),
          h(Button, { variant: "quiet", size: "sm", icon: "logout", iconOnly: true }, "Sign out"))),
      h("div", { className: "rh-main" },
        props.crumbs ? h("div", { className: "rh-topbar" },
          h("div", { className: "rh-crumbs" }, props.crumbs.map(function (c, i) {
            return i === props.crumbs.length - 1 ? h("b", { key: i }, c) : [h("span", { key: "c" + i }, c), h(Icon, { key: "i" + i, name: "chevron-right" })];
          })),
          props.topRight || null) : null,
        h("main", { className: "rh-content" }, props.children)));
  }
  function PublicHeader(props) {
    return h("header", { className: "rh-pubhead" },
      h(Wordmark, { href: "#" }),
      h("nav", { className: "rh-pubhead__nav" }, (props.links || ["Library", "Research of the month", "About"]).map(function (l, i) {
        return h("a", { key: l, href: "#", "aria-current": i === 0 ? "page" : undefined }, l);
      })),
      h("div", { style: { display: "flex", gap: 8 } },
        h(Button, { variant: "quiet" }, "Register"),
        h(Button, { variant: "primary" }, "Sign in")));
  }
  function MobileTopBar(props) {
    return h("header", { className: "rh-mtop" },
      h("div", { className: "rh-mtop__left" },
        props.back ? h(Button, { variant: "quiet", icon: "arrow-left", iconOnly: true, style: { marginLeft: -8 } }, "Back") : null,
        props.title ? h("span", { className: "rh-mtop__title" }, props.title) : h(Wordmark, { compact: true })),
      h("div", { style: { display: "flex" } }, props.right || h(Button, { variant: "quiet", icon: "bell", iconOnly: true }, "Notifications")));
  }
  function BottomNav(props) {
    var items = props.items || [{ label: "Home", icon: "home" }, { label: "Submit", icon: "plus" }, { label: "Library", icon: "library" }, { label: "Profile", icon: "user" }];
    return h("nav", { className: "rh-bnav", "aria-label": "Main" }, items.map(function (it) {
      return h("a", { key: it.label, href: "#", className: "rh-bnav__item", "aria-current": it.label === props.active ? "page" : undefined }, h(Icon, { name: it.icon }), it.label);
    }));
  }
  function ActionBar(props) { return h("div", { className: cx("rh-actionbar", props.className) }, props.children); }

  var api = {
    Icon: Icon, Mark: Mark, Wordmark: Wordmark, Button: Button, Field: Field, TextInput: TextInput, TextArea: TextArea, Select: Select,
    Checkbox: Checkbox, KeywordInput: KeywordInput, SearchBar: SearchBar, StatusBadge: StatusBadge, SimilarityBadge: SimilarityBadge,
    SimilarityMeter: SimilarityMeter, LayerScores: LayerScores, MatchItem: MatchItem, ResearchId: ResearchId, ResearchCard: ResearchCard,
    FacetGroup: FacetGroup, JourneyTrack: JourneyTrack, Steps: Steps, Avatar: Avatar, Person: Person, RequestCard: RequestCard,
    Notice: Notice, Tabs: Tabs, DataTable: DataTable, EmptyState: EmptyState, MetaList: MetaList, Panel: Panel, Dialog: Dialog,
    ColumnMapper: ColumnMapper, Pagination: Pagination, AppShell: AppShell, PublicHeader: PublicHeader, MobileTopBar: MobileTopBar,
    BottomNav: BottomNav, ActionBar: ActionBar, AvatarStack: AvatarStack, Team: Team, band: band, BANDS: BANDS, useId: useId
  };
  window.ResearchHub = Object.assign(window.ResearchHub || {}, api);
})();
