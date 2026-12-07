// Token buckets: `capacity` events at once, refilled at `perSecond`.
export class Bucket {
  private tokens: number;
  private last = Date.now();

  constructor(
    private readonly capacity: number,
    private readonly perSecond: number,
  ) {
    this.tokens = capacity;
  }

  take(cost = 1) {
    const now = Date.now();
    this.tokens = Math.min(this.capacity, this.tokens + ((now - this.last) / 1000) * this.perSecond);
    this.last = now;
    if (this.tokens < cost) return false;
    this.tokens -= cost;
    return true;
  }

  get idle() {
    return this.tokens >= this.capacity && Date.now() - this.last > 60_000;
  }
}

// Buckets keyed by an id (a socket or a session), swept when idle.
export class Limiter {
  private buckets = new Map<string, Bucket>();

  constructor(
    private readonly capacity: number,
    private readonly perSecond: number,
  ) {
    setInterval(() => {
      for (const [key, bucket] of this.buckets) if (bucket.idle) this.buckets.delete(key);
    }, 60_000).unref();
  }

  take(key: string, cost = 1) {
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = new Bucket(this.capacity, this.perSecond);
      this.buckets.set(key, bucket);
    }
    return bucket.take(cost);
  }

  drop(key: string) {
    this.buckets.delete(key);
  }
}
