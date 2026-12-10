// Small pieces the menu screens share: a labelled text field and a plaque button, their words bound in a TextScope.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';

/** A `<label>` with `caption` and a text input holding `value`, at most `maxLength` characters long. */
export function menuField(caption: TextPick, value: string, maxLength: number, texts: TextScope): HTMLLabelElement {
  const label = document.createElement('label');
  label.className = 'field';
  texts.bind(label.appendChild(document.createElement('span')), caption);
  const input = label.appendChild(document.createElement('input'));
  input.value = value;
  input.maxLength = maxLength;
  input.autocomplete = 'off';
  input.spellcheck = false;
  return label;
}

/** A button saying `text` that runs `onClick`; with `onClick` null it submits its form instead. */
export function menuButton(text: TextPick, onClick: (() => void) | null, texts: TextScope): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = onClick ? 'button' : 'submit';
  texts.bind(button, text);
  if (onClick) button.addEventListener('click', onClick);
  return button;
}

/** Forgets the text bindings of everything inside `list`. Call before replacing a list's children. */
export function unbindChildren(texts: TextScope, list: Element): void {
  for (const element of list.querySelectorAll('*')) texts.unbind(element);
}
