/** In-memory sessions with absolute expiration and bounded capacity. */
export class SessionStore {
  private entries = new Map<string, {id:string; expires:number}>();
  constructor(private ttl=24*60*60*1000, private capacity=10000, private now=Date.now) {}
  get(token:string):string|undefined {
    const entry=this.entries.get(token);
    if (!entry) return undefined;
    if (entry.expires<=this.now()) {this.entries.delete(token); return undefined;}
    return entry.id;
  }
  set(token:string,id:string) {
    for (const [key,entry] of this.entries) if(entry.expires<=this.now()) this.entries.delete(key);
    if(this.entries.size>=this.capacity && !this.entries.has(token)) this.entries.delete(this.entries.keys().next().value!);
    this.entries.set(token,{id,expires:this.now()+this.ttl});
  }
  delete(token:string) {return this.entries.delete(token);}
  *[Symbol.iterator]():IterableIterator<[string,string]> {
    for(const key of this.entries.keys()) {const id=this.get(key); if(id!==undefined) yield [key,id];}
  }
}
