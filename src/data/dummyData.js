export const overviewCards = [
  {
    name: "Finance",
    // value, meta and delta are filled from real expenses on the Home page.
    value: "",
    meta: "Paid this month",
    tone: "accent",
    delta: "+6%",
    path: "/finance",
  },
  {
    name: "Electricity",
    // value, meta and delta are filled from the meter readings on the Home page.
    value: "",
    meta: "",
    tone: "electric",
    delta: null,
    path: "/electricity",
  },
  {
    name: "Water",
    // value, meta and delta are filled from the meter readings on the Home page.
    value: "",
    meta: "",
    tone: "water",
    delta: null,
    path: "/water",
  },
  {
    name: "Smart home",
    // value and meta are filled from the Aqara switches on the Home page.
    value: "",
    meta: "Devices on",
    tone: "accent",
    delta: null,
    path: "/smart-home",
  },
];
