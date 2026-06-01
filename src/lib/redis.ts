/**
 * Lightweight in-memory OTP store — replaces Redis for single-server dev/prod.
 * Stores { value, expiresAt } per key. Expired entries are lazily cleaned up.
 */

interface Entry {
  value: string;
  expiresAt: number;
}

const store = new Map<string, Entry>();

export const redis = {
  async setex(key: string, ttlSeconds: number, value: string): Promise<void> {
    store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  },

  async get(key: string): Promise<string | null> {
    const entry = store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      store.delete(key);
      return null;
    }
    return entry.value;
  },

  async del(key: string): Promise<void> {
    store.delete(key);
  },
};
