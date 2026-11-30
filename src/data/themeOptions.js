// How each theme in THEMES (appPreferences.js) is shown in a picker. Labels and
// descriptions are translation keys.
export const themeOptions = [
  {
    id: "light",
    label: "Light",
    description: "Bright and clear",
    icon: "sun",
    colors: ["bg-white", "bg-slate-100", "bg-violet-500"],
  },
  {
    id: "black",
    label: "Black",
    description: "Dark and focused",
    icon: "moon",
    colors: ["bg-neutral-950", "bg-neutral-800", "bg-violet-500"],
  },
  {
    id: "dark",
    label: "Dark",
    description: "Classic clean dark mode",
    icon: "moon-stars",
    colors: ["bg-gray-900", "bg-gray-800", "bg-indigo-500"],
  },
  {
    id: "ghibli",
    label: "Ghibli",
    description: "Soft, storybook colors",
    icon: "sparkles",
    colors: ["bg-[#f7f3e8]", "bg-[#dce9da]", "bg-[#669477]"],
  },
  {
    id: "spotify",
    label: "Spotify",
    description: "Vibrant dark with green accents",
    icon: "headphones",
    colors: ["bg-[#121212]", "bg-[#181818]", "bg-[#1db954]"],
  },
  {
    id: "valorant",
    label: "Valorant",
    description: "Tactical dark with red highlights",
    icon: "sword",
    colors: ["bg-[#0f1923]", "bg-[#1b2733]", "bg-[#ff4655]"],
  },
];
