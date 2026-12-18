import type { MemorialRepository } from './memorial.repository.js';
import type { CreateMemorialInput, MemorialEntry } from './memorial.schema.js';

export class MemorialService {
  constructor(private readonly repository: MemorialRepository) {}

  list(): Promise<MemorialEntry[]> {
    return this.repository.list(30);
  }

  create(input: CreateMemorialInput): Promise<MemorialEntry> {
    return this.repository.create(input);
  }
}
