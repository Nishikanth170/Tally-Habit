/** Tiny DOM helpers. No framework, no virtual DOM. */

const BOOLEAN_PROPS = new Set(['disabled', 'hidden', 'required', 'draggable', 'open', 'autofocus'])

export function h(tag, props, ...children) {
  const el = document.createElement(tag)

  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue

    if (key === 'class') el.className = value
    else if (key === 'dataset') Object.assign(el.dataset, value)
    else if (key === 'style' && typeof value === 'object') {
      for (const [prop, val] of Object.entries(value)) {
        if (prop.startsWith('--')) el.style.setProperty(prop, val)
        else el.style[prop] = val
      }
    } else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value)
    } else if (key === 'text') el.textContent = value
    else if (key === 'html') el.innerHTML = value
    else if (BOOLEAN_PROPS.has(key)) el[key] = Boolean(value)
    else if (key === 'value' || key === 'checked') el[key] = value
    else el.setAttribute(key, value === true ? '' : value)
  }

  append(el, children)
  return el
}

function append(parent, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue
    parent.append(child instanceof Node ? child : document.createTextNode(String(child)))
  }
}

export const frag = (...children) => {
  const node = document.createDocumentFragment()
  append(node, children)
  return node
}

export function clear(node) {
  node.replaceChildren()
  return node
}

/** Inline SVG icon from a path spec — keeps icons out of the HTML strings. */
export function icon(name) {
  const paths = {
    check: 'M4.5 12.5l5 5 10-11',
    chevron: 'M6 9l6 6 6-6',
    grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
    plus: 'M12 5v14M5 12h14',
    x: 'M6 6l12 12M18 6L6 18',
    note: 'M4 5h16v11l-4 4H4zM16 20v-4h4',
    pencil: 'M4 20h4L20 8l-4-4L4 16z',
    archive: 'M3 5h18v4H3zM5 9v11h14V9M10 13h4',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',
    bell: 'M18 16v-5a6 6 0 10-12 0v5l-2 3h16zM10 21a2 2 0 004 0',
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  if (name === 'grip') {
    for (const d of paths.grip.split('M').filter(Boolean)) {
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      const [cx, cy] = d.trim().split(/\s+/)
      dot.setAttribute('cx', cx)
      dot.setAttribute('cy', cy.replace('h.01', ''))
      dot.setAttribute('r', '1.4')
      dot.setAttribute('fill', 'currentColor')
      svg.append(dot)
    }
  } else {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', paths[name] || '')
    path.setAttribute('fill', 'none')
    path.setAttribute('stroke', 'currentColor')
    path.setAttribute('stroke-width', '1.8')
    path.setAttribute('stroke-linecap', 'round')
    path.setAttribute('stroke-linejoin', 'round')
    svg.append(path)
  }
  return svg
}
