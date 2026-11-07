import { tangoIconMappings } from "./tango-icon-mappings.mjs";

export const gnomeIconMappings = Object.fromEntries(
  Object.entries(tangoIconMappings).filter(([name]) => name !== "PhGlobe"),
);
