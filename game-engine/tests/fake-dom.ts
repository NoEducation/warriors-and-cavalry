import { vi } from 'vitest';

/** Just enough of an HTML element for the start menu; every one made is kept by `installFakeDocument`. */
export class FakeElement extends EventTarget {
  public textContent: string | null = '';
  public className = '';
  public type = '';
  public name = '';
  public value = '';
  public checked = false;
  private isDisabled = false;
  public hidden = true;
  public inputMode = '';
  public autocomplete = '';
  public spellcheck = true;
  public readonly dataset: Record<string, string> = {};
  public readonly children: FakeElement[] = [];
  public readonly classList = { add: (): void => {}, toggle: (): void => {} };
  public readonly style = {
    getPropertyValue: (name: string): string => this.properties[name] ?? '',
    setProperty: (name: string, value: string): void => { this.properties[name] = value; },
    removeProperty: (name: string): void => { delete this.properties[name]; },
  };
  /** The CSS properties set through `style`. */
  public readonly properties: Record<string, string> = {};
  public max = 0;
  public focused = false;
  public open = false;

  public showModal(): void {
    this.open = true;
  }

  public close(): void {
    this.open = false;
  }

  /** Like a browser, a control that becomes disabled loses the keyboard focus. */
  public get disabled(): boolean {
    return this.isDisabled;
  }
  public set disabled(value: boolean) {
    this.isDisabled = value;
    if (value) this.focused = false;
  }

  public constructor(public readonly tagName: string) {
    super();
  }

  public appendChild<T>(child: T): T {
    this.children.push(child as FakeElement);
    return child;
  }

  public innerHTML = '';
  public title = '';
  public readonly attributes: Record<string, string> = {};

  public replaceChildren(): void {}
  public remove(): void {
    this.removed = true;
  }
  public removed = false;
  public blur(): void {
    this.focused = false;
  }
  public focus(): void {
    this.focused = true;
  }
  public select(): void {}
  public setAttribute(name: string, value: string): void {
    this.attributes[name] = value;
  }
}

/** Replaces the global `document` with one that makes FakeElements; returns the list every one made is pushed to. */
export function installFakeDocument(): FakeElement[] {
  const made: FakeElement[] = [];
  vi.stubGlobal('document', {
    createElement: (tag: string): FakeElement => {
      const element = new FakeElement(tag);
      made.push(element);
      return element;
    },
  });
  return made;
}

/** A keydown event for `key`, cancelable. */
export function keyEvent(key: string): Event {
  const event = new Event('keydown', { cancelable: true });
  Object.defineProperty(event, 'key', { value: key });
  return event;
}
