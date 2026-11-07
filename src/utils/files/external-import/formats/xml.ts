import { decodeXml } from "../shared";

export interface XmlNode {
  name: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
}

const TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>!?]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)/g;
const ATTRIBUTE = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g;

/** Minimal XML reader (elements, attributes, text and CDATA); enough for Paw and SoapUI exports. */
export function parseXml(content: string): XmlNode {
  const root: XmlNode = { name: "#document", attrs: {}, children: [], text: "" };
  const stack = [root];
  for (const match of content.matchAll(TOKEN)) {
    const current = stack[stack.length - 1];
    const [, cdata, closing, opening, rawAttributes, selfClosing, text] = match;
    if (cdata !== undefined) {
      current.text += cdata;
    } else if (closing) {
      const index = stack.map((node) => node.name).lastIndexOf(closing);
      if (index > 0) stack.length = index;
    } else if (opening) {
      const attrs: Record<string, string> = {};
      for (const attribute of (rawAttributes ?? "").matchAll(ATTRIBUTE)) {
        attrs[attribute[1]] = decodeXml(attribute[3] ?? attribute[4] ?? "");
      }
      const node: XmlNode = { name: opening, attrs, children: [], text: "" };
      current.children.push(node);
      if (!selfClosing) stack.push(node);
    } else if (text !== undefined) {
      current.text += decodeXml(text);
    }
  }
  return root;
}

export function localName(node: XmlNode) {
  return node.name.replace(/^.*:/, "");
}

export function childrenNamed(node: XmlNode | undefined, name: string): XmlNode[] {
  return node ? node.children.filter((child) => localName(child) === name) : [];
}

export function childNamed(node: XmlNode | undefined, name: string): XmlNode | undefined {
  return childrenNamed(node, name)[0];
}

export function descendants(node: XmlNode, name: string): XmlNode[] {
  return node.children.flatMap((child) => [...(localName(child) === name ? [child] : []), ...descendants(child, name)]);
}

export function textOf(node: XmlNode | undefined): string {
  return node ? (node.text + node.children.map(textOf).join("")).trim() : "";
}
