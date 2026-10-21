const separator = String.fromCharCode(31);
const quote = value => JSON.stringify(value);

function roleClause(roles) {
  if (!roles?.length) throw new Error("At least one accessibility role is required.");
  return `role of uiElement is in {${roles.map(quote).join(", ")}}`;
}

function matchClause(query) {
  const { names, identifier, contains, any } = query;
  const matches = [];
  if (names?.length) {
    matches.push(...names.map(name => contains
      ? `(name of uiElement as text) contains ${quote(name)}`
      : `(name of uiElement as text) is ${quote(name)}`));
  }
  if (identifier) {
    matches.push(`value of attribute "AXDOMIdentifier" of uiElement is ${quote(identifier)}`);
  }
  if (!matches.length && any === true) return "true";
  if (!matches.length) throw new Error("An accessibility name or DOM identifier is required.");
  return matches.join(" or ");
}

export function findAccessibilityElementScript(query, action = "find") {
  if (!["find", "press", "exists"].includes(action)) {
    throw new Error(`Unsupported accessibility action: ${action}`);
  }
  const role = roleClause(query.roles);
  const match = matchClause(query);
  if (action === "exists") {
    return `
      set uiElements to entire contents of front window
      repeat with uiElement in uiElements
        try
          if (${role}) then
            if ${match} then return "true"
          end if
        on error errorText number errorNumber
          if errorNumber is not -1719 and errorNumber is not -1728 and errorNumber is not -25205 then error errorText number errorNumber
        end try
      end repeat
      return "false"
    `;
  }
  if (action === "press") {
    return `
      set frontmost to true
      set uiElements to entire contents of front window
      repeat with uiElement in uiElements
        set matchesElement to false
        try
          if (${role}) then
            if ${match} then set matchesElement to true
          end if
        on error errorText number errorNumber
          if errorNumber is not -1719 and errorNumber is not -1728 and errorNumber is not -25205 then error errorText number errorNumber
        end try
        if matchesElement then
          if enabled of uiElement is false then return "disabled"
          perform action "AXPress" of uiElement
          return "pressed"
        end if
      end repeat
      return "missing"
    `;
  }
  return `
    set uiElements to entire contents of front window
    repeat with uiElement in uiElements
      if (${role}) then
        try
          if ${match} then
            set elementName to name of uiElement as text
            set elementRole to role of uiElement as text
            set enabledValue to "true"
            try
              set enabledValue to enabled of uiElement as text
            end try
            set itemPosition to position of uiElement
            set itemSize to size of uiElement
            return elementRole & (character id 31) & elementName & (character id 31) & enabledValue & (character id 31) & (item 1 of itemPosition as text) & "," & (item 2 of itemPosition as text) & "," & (item 1 of itemSize as text) & "," & (item 2 of itemSize as text)
          end if
        end try
      end if
    end repeat
    return ""
  `;
}

export function parseAccessibilityElement(output) {
  if (!output) return null;
  const [role, name, enabled, ...bounds] = output.split(separator);
  const [x, y, width, height] = bounds.join(separator).split(",").map(Number);
  if (!role || bounds.length !== 1 || ![x, y, width, height].every(Number.isFinite)) {
    throw new Error(`Invalid accessibility element result: ${output}`);
  }
  return { role, name, enabled: enabled !== "false", x, y, width, height };
}

export function accessibilityIdentifiersScript(identifiers, roles) {
  if (!identifiers.length) return 'return ""';
  if (!roles?.length) throw new Error("At least one accessibility role is required.");
  return `
    set uiElements to entire contents of front window
    set results to ""
    repeat with uiElement in uiElements
      if role of uiElement is in {${roles.map(quote).join(", ")}} then
        try
          set elementId to value of attribute "AXDOMIdentifier" of uiElement as text
          if elementId is in {${identifiers.map(quote).join(", ")}} then
            set enabledValue to "true"
            try
              set enabledValue to enabled of uiElement as text
            end try
            set results to results & elementId & (character id 31) & enabledValue & linefeed
          end if
        end try
      end if
    end repeat
    return results
  `;
}

export function parseAccessibilityIdentifiers(output) {
  return new Map(output.split("\n").filter(Boolean).map(line => {
    const [id, enabled] = line.split(separator);
    if (!id || (enabled !== "true" && enabled !== "false")) {
      throw new Error(`Invalid accessibility identifier result: ${line}`);
    }
    return [id, { enabled: enabled === "true" }];
  }));
}

export function accessibilityNamesScript(names, roles, contains = false) {
  if (!names.length) return 'return ""';
  if (!roles?.length) throw new Error("At least one accessibility role is required.");
  const matching = names.map(name => contains
    ? `name of uiElement as text contains ${quote(name)}`
    : `name of uiElement as text is ${quote(name)}`).join(" or ");
  return `
    set uiElements to entire contents of front window
    set results to ""
    repeat with uiElement in uiElements
      if role of uiElement is in {${roles.map(quote).join(", ")}} then
        try
          if ${matching} then
            set itemSize to size of uiElement
            if (item 1 of itemSize) > 0 and (item 2 of itemSize) > 0 then
              set results to results & (name of uiElement as text) & (character id 31) & (role of uiElement as text) & linefeed
            end if
          end if
        end try
      end if
    end repeat
    return results
  `;
}

export function parseAccessibilityNames(output) {
  const results = new Map();
  for (const line of output.split("\n").filter(Boolean)) {
    const [name, role] = line.split(separator);
    if (name === undefined || !role) throw new Error(`Invalid accessibility name result: ${line}`);
    const roles = results.get(name) ?? [];
    roles.push(role);
    results.set(name, roles);
  }
  return results;
}
