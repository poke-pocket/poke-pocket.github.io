/** A dismissed target becomes eligible again after it has left the nearby area. */
export class InteractionDismissals {
  private readonly targets = new Set<string>();

  dismiss(id: string): void { this.targets.add(id); }

  isDismissed(id: string, stillNearby: boolean): boolean {
    if (!this.targets.has(id)) return false;
    if (!stillNearby) { this.targets.delete(id); return false; }
    return true;
  }

  clear(): void { this.targets.clear(); }
}
