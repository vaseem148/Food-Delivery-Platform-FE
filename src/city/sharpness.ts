/** How many points to draw for one of the screen. A computer that cannot follow gets fewer points, not fewer pictures. */
export class Sharpness {
  // Nothing is decided in the first seconds, while everything else is still loading.
  private spent = -2000;
  private slow = 0;
  private all = 0;
  private readonly most: number;
  /** For how long it has gone well, and how long that has to be before more points are tried. */
  private well = 0;
  private patience = 8000;
  private trying = false;
  private away = false;

  constructor(
    public scale: number,
    /** Milliseconds from one picture to the next, when all is well. */
    private readonly want: number,
  ) {
    this.most = scale;
  }

  /** To be told how long it has been since the last picture. */
  took(gap: number) {
    // Then the page was in the background, but not twice in a row.
    this.away = gap > 3000 && !this.away;
    if (this.away) return;
    this.all++;
    this.spent += gap;
    if (gap > this.want + 14) this.slow++;
    if (this.spent < 1200 || (this.all < 5 && this.spent < 3000)) return;
    if (this.slow * 2 > this.all) {
      const each = this.spent / this.all;
      this.scale = Math.max(0.5, this.scale * (each > 90 ? 0.6 : 0.82));
      // It was not another program that kept the computer busy, so the next try comes much later.
      if (this.trying) this.patience *= 3;
      this.trying = false;
      this.well = 0;
    } else if (this.slow * 8 < this.all) {
      this.well += this.spent;
      if (this.well > this.patience) {
        this.trying = this.scale < this.most;
        this.scale = Math.min(this.most, this.scale / 0.82);
        this.well = 0;
      }
    }
    this.spent = this.slow = this.all = 0;
  }
}
