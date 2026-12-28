import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createSkate} from '../src/game/skate.js'
import {skateboard} from '../src/player/skateboard.js'

const flight = (mode='air',extra={}) => ({
  mode, hand:1, tension:.6, anchor:{x:4,y:18,z:12},
  velocity:{x:8,y:5,z:20}, ...extra
})

test('the board starts stowed, deploys only in air, and can be put away in flight',()=>{
  const skate=createSkate()
  assert.equal(skate.state.deployed,false)
  skate.step({skateDown:true},flight('ground'),1/60)
  assert.equal(skate.state.deployed,false)
  skate.step({skateDown:true},flight(),1/60)
  assert.equal(skate.state.deployed,true)
  skate.step({skateDown:true},flight('swing'),1/60)
  assert.equal(skate.state.deployed,false)
})

test('board tricks work during a tether swing without mutating its physics state',()=>{
  const skate=createSkate()
  const action=Object.freeze({
    ...flight('swing'),
    anchor:Object.freeze({x:4,y:18,z:12}),
    velocity:Object.freeze({x:8,y:5,z:20})
  })
  skate.step({skateDown:true},action,1/60)
  skate.step({trick:true,trickDown:true,x:-1},action,1/60)
  assert.equal(skate.state.trick,'kickflip')
  assert.equal(skate.state.boardAxis,'z')
  assert.equal(action.mode,'swing')
  assert.deepEqual(action.velocity,{x:8,y:5,z:20})
  assert.deepEqual(action.anchor,{x:4,y:18,z:12})
  assert.equal(action.tension,.6)
})

test('heelflips, grabs, and body rotations have distinct aerial actions',()=>{
  const skate=createSkate()
  const action=flight()
  skate.step({skateDown:true},action,1/60)
  skate.step({trick:true,trickDown:true,x:1},action,1/60)
  assert.equal(skate.state.trick,'heelflip')
  skate.step({},action,1)
  assert.equal(skate.state.trick,null)
  skate.step({trick:true,trickDown:true},action,1/60)
  assert.equal(skate.state.grab,true)
  skate.step({trick:true},action,1/60)
  assert.equal(skate.state.grab,true)
  skate.step({},action,.2)
  assert.equal(skate.state.grab,false)
  skate.step({trick:true,trickDown:true,y:1},action,1/60)
  assert.equal(skate.state.trick,'frontside-180')
  assert.ok(skate.state.bodyAngle>0)
  skate.step({},action,.53)
  assert.ok(Math.abs(skate.state.bodyAngle-Math.PI)<.01)
})

test('the board stays deployed on a landing and stows on entering water',()=>{
  const skate=createSkate()
  skate.step({skateDown:true},flight(),1/60)
  skate.step({},flight('land'),1/60)
  assert.equal(skate.state.deployed,true)
  skate.step({},flight('swim'),1/60)
  assert.equal(skate.state.deployed,false)
})

test('the board stows on the back and follows the animated feet in world space',()=>{
  const player=new T.Group()
  player.position.set(10,2,-4)
  player.rotation.y=Math.PI/2
  const board=skateboard()
  player.add(board.root)
  player.updateMatrixWorld(true)
  const feet=[new T.Vector3(10,4,-4),new T.Vector3(10,4,-4)]

  board.update(player,feet,{deployed:false})
  assert.deepEqual(board.root.position.toArray(),[0,1.08,-.2])
  assert.ok(Math.abs(board.root.rotation.x-Math.PI/2)<1e-8)

  board.update(player,feet,{deployed:true,boardAxis:'z',boardAngle:Math.PI/2})
  player.updateMatrixWorld(true)
  const world=board.root.getWorldPosition(new T.Vector3())
  assert.ok(Math.abs(world.x-10)<1e-8)
  assert.ok(Math.abs(world.y-4.045)<1e-8)
  assert.ok(Math.abs(world.z+4)<1e-8)
})
