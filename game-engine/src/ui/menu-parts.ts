// Small pieces the menu screens share: a labelled text field and a plaque button.

/** A `<label>` with `caption` and a text input holding `value`, at most `maxLength` characters long. */
export function menuField(caption: string, value: string, maxLength: number): HTMLLabelElement {
  const label = document.createElement('label');
  label.className = 'field';
  label.appendChild(document.createElement('span')).textContent = caption;
  const input = label.appendChild(document.createElement('input'));
  input.value = value;
  input.maxLength = maxLength;
  input.autocomplete = 'off';
  input.spellcheck = false;
  return label;
}

/** A button saying `text` that runs `onClick`; with `onClick` null it submits its form instead. */
export function menuButton(text: string, onClick: (() => void) | null): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = onClick ? 'button' : 'submit';
  button.textContent = text;
  if (onClick) button.addEventListener('click', onClick);
  return button;
}
