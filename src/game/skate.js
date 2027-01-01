const airborne = mode => mode === 'air' || mode === 'jump' || mode === 'swing'
const onGround = mode => mode === 'ground' || mode === 'land'
const tau = Math.PI * 2
const ease = t => t * t * (3 - 2 * t)

export function skateDrive(velocity,heading,input,grade,dt) {
  let {x,z}=velocity
  let speed=Math.hypot(x,z)
  if(speed<.05) {
    x=heading.x
    z=heading.z
  }
  const steering=Math.hypot(input.x||0,input.y||0)
  if(steering>.05) {
    const target=Math.atan2(heading.x,heading.z)
    const angle=Math.atan2(x,z)
    const error=Math.atan2(Math.sin(target-angle),Math.cos(target-angle))
    const turn=Math.max(-1.05*dt,Math.min(1.05*dt,error))
    const c=Math.cos(turn),s=Math.sin(turn)
    ;[x,z]=[x*c+z*s,z*c-x*s]
  }

  const forward=input.y||0
  if(forward>.08) {
    const push=input.run?7.2:3.8
    speed=Math.min(input.run?19:12.5,speed+push*forward*dt)
  } else if(forward<-.08) {
    speed=Math.max(0,speed-12*Math.abs(forward)*dt)
  } else {
    speed=Math.max(0,speed-(.45+.035*speed)*dt)
  }

  if(speed>.0001) {
    const length=Math.hypot(x,z)||1
    x=x/length*speed
    z=z/length*speed
  } else x=z=0

  const gx=grade?.x||0,gz=grade?.z||0
  const slope=1+gx*gx+gz*gz
  x-=23.5*gx/slope*dt
  z-=23.5*gz/slope*dt
  return {x,z}
}

export function createSkate() {
  const state = {
    deployed:false,
    extension:0,
    riding:false,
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
    state.extension = 0
    state.riding = false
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
      } else if (inAir || onGround(action.mode)) state.deployed = true
    }

    const target=state.deployed?1:0
    state.extension+=Math.sign(target-state.extension)*Math.min(Math.abs(target-state.extension),dt/.32)
    state.riding=state.deployed&&state.extension>=.98&&onGround(action.mode)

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
