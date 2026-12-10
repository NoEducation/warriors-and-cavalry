import { describe, expect, it } from 'vitest';
import { Translator } from '../src/i18n/translator';
import { unbindChildren } from '../src/ui/menu-parts';

/** An element with text and children, found by `querySelectorAll('*')` as a browser would. */
class FakeElement {
  public textContent: string | null = '';
  public readonly children: FakeElement[] = [];

  public append(...children: FakeElement[]): this {
    this.children.push(...children);
    return this;
  }

  public querySelectorAll(): FakeElement[] {
    return this.children.flatMap((child) => [child, ...child.querySelectorAll()]);
  }
}

describe('unbindChildren', () => {
  it('forgets every element inside a list, keeping the list and the rest bound', () => {
    const translator = new Translator('en');
    const texts = translator.scope();
    const button = new FakeElement();
    const row = new FakeElement().append(button);
    const list = new FakeElement().append(row);
    const other = new FakeElement();
    for (const el of [list, row, button, other]) texts.bind(el, (m) => m.lobby.join);
    unbindChildren(texts, list as unknown as Element);
    translator.setLanguage('pl');
    expect([row.textContent, button.textContent]).toEqual(['Join', 'Join']);
    expect([list.textContent, other.textContent]).toEqual(['Dołącz', 'Dołącz']);
  });
});
