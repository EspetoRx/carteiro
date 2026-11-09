import { defineComponent, h, type Component, type PropType } from "vue";
import { Icon } from "@iconify/vue/offline";
import iconData from "virtual:carteiro-icon-data";
import { selectedIconPack } from "./iconPacks";

export function createPackIcon(name: string, phosphor: Component) {
  return defineComponent({
    name,
    inheritAttrs: false,
    props: {
      size: [String, Number],
      color: String,
      weight: String as PropType<"bold" | "fill" | "thin" | "light" | "regular" | "duotone">,
      mirrored: Boolean,
    },
    setup(props, { attrs, slots }) {
      return () => {
        if (selectedIconPack.value === "phosphor" ||
          ((selectedIconPack.value === "tango" || selectedIconPack.value === "oxygen" || selectedIconPack.value === "gnome") &&
            !iconData[name]?.[selectedIconPack.value])) {
          return h(phosphor, { ...attrs, ...props }, slots);
        }
        const icon = iconData[name]?.[selectedIconPack.value];
        if (!icon) throw new Error(`Missing icon mapping for ${name} (${selectedIconPack.value})`);
        return h(Icon, {
          ...attrs,
          class: selectedIconPack.value === "withicons-retro"
            ? [attrs.class, "icon-pack-retro"]
            : attrs.class,
          icon,
          width: props.size ?? "1em",
          height: props.size ?? "1em",
          color: props.color,
          hFlip: props.mirrored,
          style: (selectedIconPack.value === "font-awesome" || selectedIconPack.value === "pixelarticons" || selectedIconPack.value === "win95-inspired") &&
            (name === "PhArrowDownLeft" || name === "PhArrowUpRight")
            ? [attrs.style, { transform: "rotate(45deg)" }]
            : attrs.style,
        });
      };
    },
  });
}
