function escapeXmlAttribute(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatXmlNode(node: Node, depth: number): string {
  const indentation = "  ".repeat(depth);
  if (node.nodeType === Node.ELEMENT_NODE) {
    const element = node as Element;
    const attributes = Array.from(element.attributes)
      .map(
        (attribute) =>
          ` ${attribute.name}="${escapeXmlAttribute(attribute.value)}"`,
      )
      .join("");
    const children = Array.from(element.childNodes);
    const content = children.filter(
      (child) =>
        child.nodeType !== Node.TEXT_NODE || child.textContent?.trim(),
    );
    if (content.length === 0) return `${indentation}<${element.tagName}${attributes}/>`;
    if (content.every((child) =>
      child.nodeType === Node.TEXT_NODE || child.nodeType === Node.CDATA_SECTION_NODE,
    )) {
      const text = content.map((child) =>
        child.nodeType === Node.CDATA_SECTION_NODE
          ? `<![CDATA[${child.textContent || ""}]]>`
          : child.textContent || "",
      ).join("");
      return `${indentation}<${element.tagName}${attributes}>${text}</${element.tagName}>`;
    }
    if (content.some((child) => child.nodeType === Node.TEXT_NODE)) {
      return `${indentation}${new XMLSerializer().serializeToString(element)}`;
    }
    return [
      `${indentation}<${element.tagName}${attributes}>`,
      ...content.map((child) => formatXmlNode(child, depth + 1)),
      `${indentation}</${element.tagName}>`,
    ].join("\n");
  }
  if (node.nodeType === Node.COMMENT_NODE) {
    return `${indentation}<!--${node.textContent || ""}-->`;
  }
  return `${indentation}${new XMLSerializer().serializeToString(node)}`;
}

export function formatXmlBody(body: string) {
  const document = new DOMParser().parseFromString(body, "application/xml");
  if (document.getElementsByTagName("parsererror").length) return body;

  const declaration = body.match(/^\s*(<\?xml\b[^?]*\?>)/i)?.[1];
  const documentType = document.doctype
    ? new XMLSerializer().serializeToString(document.doctype)
    : "";
  const root = document.documentElement;
  const formatted = formatXmlNode(root, 0);
  return [declaration, documentType, formatted].filter(Boolean).join("\n");
}

export function formatResponseBody(body: string, contentType: string) {
  const mime = contentType.split(";")[0].trim().toLowerCase();
  if (mime.includes("json")) {
    try {
      return JSON.stringify(JSON.parse(body), null, 2);
    } catch {
      return body;
    }
  }
  if (
    mime.includes("xml") ||
    (!mime.includes("html") && /^\s*<\?xml\b|^\s*<[A-Za-z_:][\w:.-]*(?:\s|>)/.test(body))
  ) {
    return formatXmlBody(body);
  }
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
}
