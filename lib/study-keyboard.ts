export function isStudyTextInput(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    Boolean(target.closest('input,textarea,select,[contenteditable="true"],[role="textbox"]'))
  );
}

export function isStudyControl(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    Boolean(target.closest('button,a,summary,[role="button"],[role="menuitem"],[role="switch"]'))
  );
}

export function studyOverlayOpen() {
  return Boolean(document.querySelector('dialog[open], [popover]:popover-open'));
}

export function ignoreStudyShortcut(event: KeyboardEvent) {
  return (
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey ||
    studyOverlayOpen()
  );
}
