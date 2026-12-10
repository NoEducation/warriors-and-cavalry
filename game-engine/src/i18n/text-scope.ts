// One widget's texts that follow the language: each bound element is written now and again after every change.
import type { Messages, TextPick } from './messages';

/** Something whose text can be set: an HTML element. */
export interface TextTarget {
  textContent: string | null;
}

/** Something with attributes: an HTML element whose `title`, `placeholder` or `aria-label` is text. */
export interface AttributeTarget {
  setAttribute(name: string, value: string): void;
}

/** Where a scope reads the current messages and hears of a change: the `Translator`. */
export interface TextSource {
  readonly messages: Messages;
  /** Calls `listener` after every change of language; returns the call that stops it. */
  onChange(listener: () => void): () => void;
}

export class TextScope {
  /** Each bound element or attribute and how to write it, keyed by the element (and attribute name). */
  private readonly writers = new Map<object, Map<string, () => void>>();
  private stop: (() => void) | null = null;
  private disposed = false;

  /** A scope reading from `source`; it starts listening with its first binding. */
  public constructor(private readonly source: TextSource) {}

  /** The current language's messages, for text a widget redraws itself (every frame or on each update). */
  public get messages(): Messages {
    return this.source.messages;
  }

  /**
   * Shows `pick`'s text in `target` now and after every language change, replacing an earlier binding of it. Writes
   * only when the text differs, so it is cheap to call every frame.
   */
  public bind(target: TextTarget, pick: TextPick): void {
    this.add(target, '', () => {
      const text = pick(this.source.messages);
      if (target.textContent !== text) target.textContent = text;
    });
  }

  /** Sets attribute `name` of `target` to `pick`'s text now and after every language change. */
  public bindAttribute(target: AttributeTarget, name: string, pick: TextPick): void {
    this.add(target, name, () => target.setAttribute(name, pick(this.source.messages)));
  }

  /** Forgets `target`'s text and attribute bindings. Call before taking an element away while the scope lives on. */
  public unbind(target: object): void {
    this.writers.delete(target);
  }

  /**
   * Forgets every binding and stops listening, for good: a later `bind` is ignored. Call when the widget is taken off
   * the screen.
   */
  public dispose(): void {
    this.stop?.();
    this.stop = null;
    this.writers.clear();
    this.disposed = true;
  }

  private add(target: object, key: string, write: () => void): void {
    if (this.disposed) return;
    let byKey = this.writers.get(target);
    if (!byKey) this.writers.set(target, (byKey = new Map()));
    byKey.set(key, write);
    write();
    this.stop ??= this.source.onChange(() => this.writeAll());
  }

  private writeAll(): void {
    for (const byKey of this.writers.values()) for (const write of byKey.values()) write();
  }
}
