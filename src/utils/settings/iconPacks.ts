import { ref } from "vue";

export const iconPacks = [
  {
    id: "phosphor",
    label: "Phosphor",
    packageNames: ["@phosphor-icons/vue"],
    visualStyle: "Expressive with multiple weights",
  },
  {
    id: "lucide",
    label: "Lucide",
    packageNames: ["lucide-vue-next"],
    visualStyle: "Modern, lightweight outline icons",
  },
  {
    id: "heroicons",
    label: "Heroicons",
    packageNames: ["@heroicons/vue"],
    visualStyle: "Modern outline and solid icons",
  },
  {
    id: "tabler",
    label: "Tabler Icons",
    packageNames: ["@tabler/icons-vue"],
    visualStyle: "Consistent outline icons with broad coverage",
  },
  {
    id: "font-awesome",
    label: "Font Awesome",
    packageNames: [
      "@fortawesome/vue-fontawesome",
      "@fortawesome/free-solid-svg-icons",
    ],
    visualStyle: "Classic, widely recognized solid icons",
  },
  {
    id: "material-design-icons",
    label: "Material Design Icons",
    packageNames: ["@mdi/js"],
    visualStyle: "Familiar Material Design iconography",
  },
  {
    id: "bootstrap",
    label: "Bootstrap Icons",
    packageNames: ["@iconify-json/bi"],
    visualStyle: "Clean and familiar interface icons",
  },
  {
    id: "remix",
    label: "Remix Icon",
    packageNames: ["@iconify-json/ri"],
    visualStyle: "Neutral outline interface icons",
  },
  {
    id: "pixelarticons",
    label: "Pixelarticons",
    packageNames: ["@iconify-json/pixelarticons"],
    visualStyle: "Pixel art interface icons",
  },
  {
    id: "withicons-retro",
    label: "with icons Retro",
    packageNames: ["@iconify-json/withicons-retro"],
    visualStyle: "Colorful retro interface icons",
  },
  {
    id: "tango",
    label: "Tango Icon Theme",
    packageNames: ["Tango Desktop Project"],
    visualStyle: "Classic Tango icons with Phosphor fallback",
  },
  {
    id: "oxygen",
    label: "Oxygen (KDE)",
    packageNames: ["Oxygen Icon Theme"],
    visualStyle: "Classic KDE icons with Phosphor fallback",
  },
  {
    id: "gnome",
    label: "GNOME Icon Theme (classic)",
    packageNames: ["GNOME Icon Theme"],
    visualStyle: "Classic GNOME icons with Phosphor fallback",
  },
  {
    id: "win95-inspired",
    label: "Windows 95 Classic + Pixelarticons",
    packageNames: ["win95-vscode-theme", "@iconify-json/pixelarticons"],
    visualStyle: "Windows 95 inspired icons with pixel art fallback",
  },
] as const;

export type IconPackId = (typeof iconPacks)[number]["id"];

const storageKey = "carteiro-icon-pack";
const storedPack = localStorage.getItem(storageKey);

function isIconPackId(value: string | null): value is IconPackId {
  return iconPacks.some((pack) => pack.id === value);
}

export const selectedIconPack = ref<IconPackId>(
  isIconPackId(storedPack) ? storedPack : "phosphor",
);

export function setIconPack(pack: IconPackId) {
  localStorage.setItem(storageKey, pack);
  selectedIconPack.value = pack;
}
