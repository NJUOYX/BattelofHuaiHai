export function storage(db,game){
  // lobster-trace: hh.save.failure
  // lobster-trace: hh.save.invalid
  const slot='huaihai.tactics.1'
  return {
    save(state){
      try {
        const raw=JSON.stringify(state)
        game.restore(raw)
        // A single Web Storage write is atomic even when quota is exhausted.
        db.setItem(slot,raw)
        return true
      } catch {return false}
    },
    load(){
      const raw=db.getItem(slot)
      return raw===null?null:game.restore(raw)
    }
  }
}
