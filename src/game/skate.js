const airborne = mode => mode === 'air' || mode === 'jump' || mode === 'swing'
const tau = Math.PI * 2
const ease = t => t * t * (3 - 2 * t)

export function createSkate() {
  const state = {
    deployed:false,
    trick:null,
    progress:0,
    boardAxis:'z',
    boardAngle:0,
    bodyAxis:'y',
    bodyAngle:0,
    grab:false,
    grabSide:1
  }
  let current = null, grabAge = 0

  function clearTrick() {
    current = null
    state.trick = null
    state.progress = 0
    state.boardAxis = 'z'
    state.boardAngle = 0
    state.bodyAxis = 'y'
    state.bodyAngle = 0
    state.grab = false
    grabAge = 0
  }

  function reset() {
    state.deployed = false
    clearTrick()
  }

  function start(name, boardAxis, boardAngle, bodyAngle=0, span=.56) {
    current = {name,boardAxis,boardAngle,bodyAngle,span,elapsed:0}
    state.trick = name
    state.progress = 0
    state.boardAxis = boardAxis
    state.bodyAxis = 'y'
  }

  function step(input={},action={},dt=0) {
    const inAir = airborne(action.mode)
    if (action.mode === 'swim') reset()
    else if (input.skateDown) {
      if (state.deployed) {
        state.deployed = false
        clearTrick()
      } else if (inAir) state.deployed = true
    }

    if (!state.deployed) return state
    if (!inAir) {
      clearTrick()
      return state
    }

    if (input.trickDown && !current && !state.grab) {
      const x = input.x || 0, y = input.y || 0
      if (Math.abs(x) > .42) {
        const kick = x < 0
        start(kick ? 'kickflip' : 'heelflip','z',kick ? tau : -tau)
      } else if (y > .42) {
        start('frontside-180','y',Math.PI,Math.PI)
      } else if (y < -.42) {
        start('backside-360','y',-tau,-tau)
      } else {
        state.grab = true
        state.grabSide = action.mode === 'swing' ? -(Math.sign(action.hand) || 1) : 1
        grabAge = 0
      }
    }

    if (state.grab) {
      grabAge += dt
      if (!input.trick && grabAge >= .2) state.grab = false
    }
    if (current) {
      current.elapsed += dt
      state.progress = Math.min(1,current.elapsed/current.span)
      const turn = ease(state.progress)
      state.boardAngle = current.boardAngle * turn
      state.bodyAngle = current.bodyAngle * turn
      if (current.elapsed >= current.span) {
        current = null
        state.trick = null
        state.progress = 0
        state.boardAngle = 0
        state.bodyAngle = 0
      }
    }
    return state
  }

  reset()
  return {state,step,reset}
}
