import "./native";

declare global {
  interface Window {
    lanCarbonWritingKey?: (session: number, key: string, shift: boolean, alt: boolean) => void;
  }
}

// ArkWeb can lose the letter keydown to the IME even while Ctrl reaches CodeMirror.
export function installWritingKeyboard() {
  const bridge = window.LanCarbonNative;
  if (!bridge?.setWritingFocus) return;
  let owner: HTMLElement | null = null, session = 0;
  const focus = (element: EventTarget | null) => {
    const next = element instanceof HTMLElement && element.matches(".tablet-editor .cm-content") ? element : null;
    if (owner === next) return;
    owner = next;
    session++;
    bridge.setWritingFocus?.(owner ? session : 0);
  };
  document.addEventListener("focusin", event => focus(event.target));
  document.addEventListener("focusout", event => focus(event.relatedTarget));
  document.addEventListener("compositionstart", () => focus(null), true);
  document.addEventListener("compositionend", () => focus(document.activeElement), true);
  window.addEventListener("blur", () => focus(null));
  window.addEventListener("focus", () => focus(document.activeElement));
  window.lanCarbonWritingKey = (captured, key, shift, alt) => {
    if (!owner || owner !== document.activeElement || captured !== session) return;
    owner.dispatchEvent(new KeyboardEvent("keydown", {
      key: shift ? key.toUpperCase() : key, code: "Key" + key.toUpperCase(), keyCode: key.toUpperCase().charCodeAt(0),
      ctrlKey: true, shiftKey: shift, altKey: alt, bubbles: true, cancelable: true,
    }));
  };
}
