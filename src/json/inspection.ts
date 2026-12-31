/** Shared reading controls; hosts do not reach into component shadow trees. */
export interface EvidenceReader extends HTMLElement {
  readonly hasExpandedDetails: boolean;
  collapseDetails(): void;
}

export function evidenceReaders(root: ParentNode): EvidenceReader[] {
  return [...root.querySelectorAll<EvidenceReader>("axm-json, axm-prose")];
}

export function visibleEvidenceReader(reader: EvidenceReader): boolean {
  for (let node: HTMLElement | null = reader; node; node = node.parentElement) {
    if (node.hidden) return false;
    if (node instanceof HTMLDetailsElement && !node.open) return false;
  }
  return true;
}

/**
 * Locate an immediate child `<script type="application/json">` payload for
 * declarative HTML initialization.
 */
export function findDeclarativeJsonScript(
  host: HTMLElement,
): HTMLScriptElement | null {
  for (const child of host.children) {
    if (
      child instanceof HTMLScriptElement &&
      child.type.trim().toLowerCase() === "application/json"
    ) {
      return child;
    }
  }
  return null;
}
