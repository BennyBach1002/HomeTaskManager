import docPreview from "../assets/design/screen-6.png";

export const familyMembers = [
  {
    id: "hien",
    name: "Hien",
    gradient: "linear-gradient(135deg, #ffe7c8, #ffb974)",
  },
  {
    id: "bang",
    name: "Bang",
    gradient: "linear-gradient(135deg, #8ecae6, #219ebc)",
  },
  {
    id: "mai",
    name: "Mai",
    gradient: "linear-gradient(135deg, #d8c4ff, #a78bfa)",
  },
  {
    id: "phong",
    name: "Phong",
    gradient: "linear-gradient(135deg, #ffd6a5, #fb8500)",
  },
  {
    id: "nicky",
    name: "Nicky",
    gradient: "linear-gradient(135deg, #b7e4c7, #52b788)",
  },
];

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
    // value is filled from the mock devices on the Home page.
    value: "",
    meta: "Devices on",
    tone: "accent",
    delta: "Demo",
    path: "/smart-home",
  },
];

export const taskItems = [
  {
    id: "water-plants",
    name: "Water indoor plants",
    dueDate: "2026-09-03",
    issueDate: "2026-09-02",
    status: "pending",
    description: "Water plants in kitchen and living room.",
    tags: ["kitchen", "home-care", "urgent"],
    issuedBy: "Bang Bach",
    assignee: "Mai Tran",
    checked: false,
    owner: "Bang",
    summary: "Water plants in kitchen and living room.",
  },
  {
    id: "grocery-run",
    name: "Groceries list",
    dueDate: "2026-09-03",
    issueDate: "2026-09-02",
    status: "pending",
    description: "Collect weekly groceries for the household and kitchen.",
    tags: ["kitchen", "daily", "family"],
    issuedBy: "Bang Bach",
    assignee: "Mai Tran",
    checked: false,
    owner: "Bang",
    summary: "Eggs, rice, milk, fruit, and toiletries.",
  },
  {
    id: "toilet-care",
    name: "Toilet care",
    dueDate: "2026-09-02",
    issueDate: "2026-09-01",
    status: "completed",
    description: "Sanitize fixtures and refill supplies.",
    tags: ["cleaning", "completed"],
    issuedBy: "Bang Bach",
    assignee: "Bang Bach",
    checked: true,
    owner: "Bang",
    summary: "Sanitize fixtures and refill supplies.",
  },
  {
    id: "buy-egg",
    name: "Buy egg",
    dueDate: "2026-09-03",
    issueDate: "2026-09-02",
    status: "pending",
    description: "Buy eggs for breakfast and lunch prep.",
    tags: ["kitchen", "groceries", "quick-task"],
    issuedBy: "Bang Bach",
    assignee: "Mai Tran",
    checked: false,
    owner: "Bang",
    summary: "Eggs for breakfast and lunch prep.",
  },
  {
    id: "buy-milk",
    name: "Buy milk",
    dueDate: "2026-09-03",
    issueDate: "2026-09-02",
    status: "pending",
    description: "Get one carton of milk for coffee and cereal.",
    tags: ["kitchen", "groceries", "quick-task"],
    issuedBy: "Bang Bach",
    assignee: "Mai Tran",
    checked: false,
    owner: "Bang",
    summary: "One carton for coffee and cereal.",
  },
  {
    id: "buy-rice",
    name: "Buy rice",
    dueDate: "2026-09-03",
    issueDate: "2026-09-02",
    status: "pending",
    description: "Buy a large rice bag for household meals.",
    tags: ["kitchen", "groceries", "family"],
    issuedBy: "Bang Bach",
    assignee: "Mai Tran",
    checked: false,
    owner: "Bang",
    summary: "Large bag for household meals.",
  },
];

export const myTasks = taskItems.slice(0, 3);
export const availableTasks = taskItems.slice(3);

export const groceryList = [
  "Eggs",
  "Milk",
  "Rice",
  "Bread",
  "Chicken",
  "Tomatoes",
  "Cucumber",
  "Toilet paper",
];

export const documents = [
  {
    id: "home-insurance",
    title: "Home insurance policy",
    type: "Insurance",
    fileSize: "2.4 MB",
    date: "10 Sep 2027",
    preview: docPreview,
    ownerId: "bang",
    owner: "Bang Bach",
    policyNo: "HOM-4821-20",
    renewal: "15 Sep 2027",
    file: "PDF",
  },
  {
    id: "apartment-lease",
    title: "Apartment lease",
    type: "Property",
    fileSize: "1.2 MB",
    date: "15 Jun 2027",
    preview: docPreview,
    ownerId: "bang",
    owner: "Bang Bach",
    policyNo: "APT-4412",
    renewal: "31 Dec 2027",
    file: "PDF",
  },
  {
    id: "electricity-account",
    title: "Electricity account",
    type: "Utility",
    fileSize: "640 KB",
    date: "2 Oct 2026",
    preview: docPreview,
    ownerId: "mai",
    owner: "Mai Tran",
    policyNo: "ELEC-1042",
    renewal: "12 Nov 2027",
    file: "PDF",
  },
  {
    id: "health-record",
    title: "Health record",
    type: "Health",
    fileSize: "3.1 MB",
    date: "17 Aug 2026",
    preview: docPreview,
    ownerId: "minh",
    owner: "Minh Nguyen",
    policyNo: "MED-2104",
    renewal: "08 Apr 2028",
    file: "PDF",
  },
  {
    id: "pet-license",
    title: "Pet license",
    type: "Pet",
    fileSize: "840 KB",
    date: "2 Jan 2027",
    preview: docPreview,
    ownerId: "an",
    owner: "An Le",
    policyNo: "PET-9102",
    renewal: "18 Mar 2028",
    file: "PDF",
  },
];

export const profileSettings = [
  {
    id: "family",
    label: "Household members",
    meta: "4 people · roles and access",
    action: ">",
  },
  {
    id: "notifications",
    label: "Notifications",
    meta: "Tasks, bills and home alerts",
    action: ">",
  },
  {
    id: "privacy",
    label: "Privacy & security",
    meta: "Password, login and devices",
    action: ">",
  },
  {
    id: "support",
    label: "Help & support",
    meta: "Guides, contact and feedback",
    action: ">",
  },
];

// Mock smart home devices. Nothing is connected yet: the Smart home page only
// changes this local copy (see smartHomeSlice).
// For locks, `on` means locked; for cameras, `on` means recording.
export const smartDevices = [
  { id: "living-light", name: "Ceiling light", room: "living", type: "light", on: true, brightness: 80 },
  { id: "living-ac", name: "Air conditioner", room: "living", type: "ac", on: true, temperature: 25 },
  { id: "living-tv", name: "TV", room: "living", type: "tv", on: false },
  { id: "kitchen-light", name: "Kitchen lights", room: "kitchen", type: "light", on: true, brightness: 60 },
  { id: "kitchen-rice-cooker", name: "Rice cooker plug", room: "kitchen", type: "plug", on: true, watts: 450 },
  { id: "bedroom-lamp", name: "Bedside lamp", room: "bedroom", type: "light", on: false, brightness: 30 },
  { id: "bedroom-ac", name: "Bedroom AC", room: "bedroom", type: "ac", on: false, temperature: 26 },
  { id: "bedroom-fan", name: "Ceiling fan", room: "bedroom", type: "fan", on: true, speed: 2 },
  { id: "bathroom-heater", name: "Water heater", room: "bathroom", type: "heater", on: false, watts: 2500 },
  { id: "front-door", name: "Front door lock", room: "outdoor", type: "lock", on: true },
  { id: "gate-camera", name: "Gate camera", room: "outdoor", type: "camera", on: true },
  { id: "garden-lights", name: "Garden lights", room: "outdoor", type: "light", on: false, brightness: 100, offline: true },
];
