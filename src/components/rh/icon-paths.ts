/** Icon drawings on a 24px grid with a 1.75 stroke, copied from design/research-hub-ds/bundle.js. */
type IconPart = readonly [
  "circle" | "path" | "rect",
  Readonly<Record<string, string | number>>,
]

export const ICON_PATHS = {
  search: [
    ["circle", { cx: 11, cy: 11, r: 6.5 }],
    ["path", { d: "M16 16l4.5 4.5" }],
  ],
  check: [["path", { d: "M5 12.5l4.5 4.5L19 7.5" }]],
  "check-circle": [
    ["circle", { cx: 12, cy: 12, r: 8.5 }],
    ["path", { d: "M8.5 12.2l2.4 2.4 4.6-4.8" }],
  ],
  x: [["path", { d: "M6.5 6.5l11 11M17.5 6.5l-11 11" }]],
  block: [
    ["circle", { cx: 12, cy: 12, r: 8.5 }],
    ["path", { d: "M6 18L18 6" }],
  ],
  alert: [
    ["path", { d: "M12 4.2L20.6 19H3.4z" }],
    ["path", { d: "M12 10v4" }],
    ["circle", { className: "fill", cx: 12, cy: 16.6, r: 1 }],
  ],
  info: [
    ["circle", { cx: 12, cy: 12, r: 8.5 }],
    ["path", { d: "M12 11v5.2" }],
    ["circle", { className: "fill", cx: 12, cy: 7.9, r: 1 }],
  ],
  clock: [
    ["circle", { cx: 12, cy: 12, r: 8.5 }],
    ["path", { d: "M12 7.5V12l3 2" }],
  ],
  "chevron-down": [["path", { d: "M6.5 9.5l5.5 5.5 5.5-5.5" }]],
  "chevron-right": [["path", { d: "M9.5 6.5l5.5 5.5-5.5 5.5" }]],
  "chevron-left": [["path", { d: "M14.5 6.5L9 12l5.5 5.5" }]],
  "arrow-right": [["path", { d: "M4.5 12h15M13.5 6l6 6-6 6" }]],
  "arrow-left": [["path", { d: "M19.5 12h-15M10.5 6l-6 6 6 6" }]],
  file: [
    ["path", { d: "M7 3.5h7l4.5 4.5v12.5H7z" }],
    ["path", { d: "M14 3.5V8h4.5M9.5 13h6M9.5 16.5h4" }],
  ],
  book: [
    [
      "path",
      { d: "M5 5.5A1.5 1.5 0 0 1 6.5 4H19v13.5H6.5A1.5 1.5 0 0 0 5 19z" },
    ],
    ["path", { d: "M5 19a1.5 1.5 0 0 0 1.5 1.5H19v-3" }],
    ["path", { d: "M9 8h6" }],
  ],
  library: [
    ["path", { d: "M4.5 4.5h3v15h-3zM9.5 4.5h3v15h-3z" }],
    ["path", { d: "M14.6 5.6l2.9-.8 3.9 14.5-2.9.8z" }],
  ],
  user: [
    ["circle", { cx: 12, cy: 8.5, r: 3.5 }],
    ["path", { d: "M5 20c1.2-3.6 4-5.5 7-5.5s5.8 1.9 7 5.5" }],
  ],
  users: [
    ["circle", { cx: 9, cy: 9, r: 3.2 }],
    ["path", { d: "M3 19.5c.9-3.2 3.2-4.9 6-4.9s5.1 1.7 6 4.9" }],
    [
      "path",
      { d: "M15.5 5.9a3.2 3.2 0 0 1 0 6.2M17.5 14.9c1.7.6 2.9 2.1 3.5 4.6" },
    ],
  ],
  upload: [
    ["path", { d: "M12 15V4.5M7.5 9L12 4.5 16.5 9" }],
    ["path", { d: "M4.5 14.5v5h15v-5" }],
  ],
  download: [
    ["path", { d: "M12 4.5V15M7.5 10.5L12 15l4.5-4.5" }],
    ["path", { d: "M4.5 14.5v5h15v-5" }],
  ],
  inbox: [
    ["path", { d: "M3.5 13.5L6 5h12l2.5 8.5V19h-17z" }],
    ["path", { d: "M3.5 13.5h5l1 2h5l1-2h5" }],
  ],
  shield: [
    ["path", { d: "M12 3.5L19 6v5.5c0 4.4-3 7.8-7 9-4-1.2-7-4.6-7-9V6z" }],
    ["path", { d: "M9 12l2.2 2.2L15.5 10" }],
  ],
  home: [["path", { d: "M4 10.5L12 4l8 6.5V20h-5.5v-6h-5v6H4z" }]],
  sliders: [
    ["path", { d: "M4 7h8.5M16.5 7H20M4 17h3M11 17h9" }],
    ["circle", { cx: 14.5, cy: 7, r: 2 }],
    ["circle", { cx: 9, cy: 17, r: 2 }],
  ],
  logout: [
    ["path", { d: "M14 4.5h5.5v15H14" }],
    ["path", { d: "M10 8l-4 4 4 4M6 12h9" }],
  ],
  plus: [["path", { d: "M12 5v14M5 12h14" }]],
  filter: [["path", { d: "M4 6.5h16M7 12h10M10 17.5h4" }]],
  external: [
    ["path", { d: "M14 4.5h5.5V10M19.5 4.5L11 13" }],
    ["path", { d: "M17 14v5.5H4.5V7H10" }],
  ],
  more: [
    ["circle", { className: "fill", cx: 6, cy: 12, r: 1.4 }],
    ["circle", { className: "fill", cx: 12, cy: 12, r: 1.4 }],
    ["circle", { className: "fill", cx: 18, cy: 12, r: 1.4 }],
  ],
  bell: [
    ["path", { d: "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" }],
    ["path", { d: "M10 20.5a2 2 0 0 0 4 0" }],
  ],
  calendar: [
    ["rect", { x: 4, y: 5.5, width: 16, height: 14.5, rx: 1.5 }],
    ["path", { d: "M4 10h16M8.5 3.5v4M15.5 3.5v4" }],
  ],
  mail: [
    ["rect", { x: 3.5, y: 5.5, width: 17, height: 13, rx: 1.5 }],
    ["path", { d: "M4 7l8 6 8-6" }],
  ],
  hash: [["path", { d: "M9.5 4L7.5 20M16.5 4l-2 16M4.5 9h15M3.5 15h15" }]],
  cap: [
    ["path", { d: "M2.5 9.5L12 5l9.5 4.5L12 14z" }],
    [
      "path",
      {
        d: "M6.5 11.6v4.4c1.5 1.5 3.5 2.3 5.5 2.3s4-.8 5.5-2.3v-4.4M21.5 9.5v5",
      },
    ],
  ],
  sidebar: [
    ["rect", { x: 3.5, y: 5, width: 17, height: 14, rx: 1.5 }],
    ["path", { d: "M9.5 5v14" }],
  ],
  menu: [["path", { d: "M4 7h16M4 12h16M4 17h16" }]],
  edit: [
    ["path", { d: "M15 5l4 4L8.5 19.5h-4v-4z" }],
    ["path", { d: "M13 7l4 4" }],
  ],
  copy: [
    ["rect", { x: 8.5, y: 8.5, width: 11, height: 11, rx: 1.5 }],
    [
      "path",
      { d: "M15.5 8.5V5.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3" },
    ],
  ],
  message: [["path", { d: "M4.5 5.5h15v10.5h-9L6.5 19.5V16h-2z" }]],
  table: [
    ["rect", { x: 3.5, y: 5, width: 17, height: 14, rx: 1.5 }],
    ["path", { d: "M3.5 10h17M3.5 14.5h17M9.5 10v9" }],
  ],
  eye: [
    [
      "path",
      {
        d: "M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z",
      },
    ],
    ["circle", { cx: 12, cy: 12, r: 2.8 }],
  ],
  lock: [
    ["rect", { x: 5, y: 10.5, width: 14, height: 10, rx: 1.5 }],
    ["path", { d: "M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" }],
  ],
  layers: [
    ["path", { d: "M12 4l8.5 4.5L12 13 3.5 8.5z" }],
    ["path", { d: "M3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5" }],
  ],
  building: [
    ["path", { d: "M4.5 20.5V6.5L12 3.5l7.5 3v14" }],
    [
      "path",
      { d: "M3 20.5h18M9 20.5v-4h6v4M8.5 9.5h1M14.5 9.5h1M8.5 13h1M14.5 13h1" },
    ],
  ],
  printer: [
    ["path", { d: "M7 9V3.5h10V9" }],
    ["rect", { x: 3.5, y: 9, width: 17, height: 8, rx: 1.5 }],
    ["path", { d: "M7 13.5h10v7H7z" }],
  ],
  key: [
    ["circle", { cx: 8, cy: 15.5, r: 4 }],
    ["path", { d: "M11 12.5l8.5-8.5M16 7l2.5 2.5M13.5 9.5l2 2" }],
  ],
} satisfies Record<string, ReadonlyArray<IconPart>>

export type IconName = keyof typeof ICON_PATHS
