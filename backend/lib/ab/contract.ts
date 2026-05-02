export interface AbFlagsAdapter {
  getFlags(input: {
    userId: string | null;
    keys: string[];
  }): Promise<Record<string, unknown>>;
}
