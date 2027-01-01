import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createSkate,skateDrive} from '../src/game/skate.js'
import {skateboard} from '../src/player/skateboard.js'

const flight = (mode='air',extra={}) => ({
  mode, hand:1, tension:.6, anchor:{x:4,y:18,z:12},
  velocity:{x:8,y:5,z:20}, ...extra
})

test('the board deploys on the ground, transitions onto the feet, and stows in flight',()=>{
  const skate=createSkate()
  assert.equal(skate.state.deployed,false)
  skate.step({skateDown:true},flight('ground'),1/60)
  assert.equal(skate.state.deployed,true)
  assert.ok(skate.state.extension>0&&skate.state.extension<1)
  assert.equal(skate.state.riding,false)
  skate.step({},flight('ground'),.32)
  assert.equal(skate.state.riding,true)
  skate.step({skateDown:true},flight('swing'),1/60)
  assert.equal(skate.state.deployed,false)
  assert.ok(skate.state.extension>=0&&skate.state.extension<1)
  assert.equal(skate.state.riding,false)
})

test('the board can deploy during a tether swing and remains deployed on landing',()=>{
  const skate=createSkate()
  skate.step({skateDown:true},flight('swing'),1/60)
  assert.equal(skate.state.deployed,true)
  skate.step({},flight('land'),.32)
  assert.equal(skate.state.deployed,true)
  assert.equal(skate.state.riding,true)
  skate.step({},flight('ground'),1/60)
  assert.equal(skate.state.riding,true)
})

test('skate drive accelerates, coasts, brakes, turns, and gains speed downhill',()=>{
  const heading={x:0,z:1}
  const pushed=skateDrive({x:0,z:0},heading,{x:0,y:1},null,1)
  assert.ok(Math.abs(pushed.z-3.8)<.001)
  const coasting=skateDrive(pushed,heading,{x:0,y:0},null,1)
  assert.ok(coasting.z<pushed.z&&coasting.z>0)
  const braking=skateDrive(pushed,heading,{x:0,y:-1},null,.1)
  assert.ok(braking.z<pushed.z)
  const turned=skateDrive({x:0,z:8},{x:1,z:0},{x:1,y:0},null,.1)
  assert.ok(turned.x>0&&turned.z<8)
  const downhill=skateDrive({x:0,z:0},heading,{x:0,y:0},{x:0,z:-.2},1/60)
  assert.ok(downhill.z>0)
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
  assert.equal(skate.state.extension,0)
})

test('the board mounts to the animated hip and blends between the back and feet',()=>{
  const player=new T.Group()
  player.position.set(10,2,-4)
  player.rotation.y=Math.PI/2
  const scene=new T.Group()
  player.add(scene)
  const hip=new T.Bone()
  hip.name='hip'
  hip.position.y=.97
  scene.add(hip)
  const mesh=new T.SkinnedMesh(new T.BufferGeometry(),new T.MeshBasicMaterial())
  mesh.bind(new T.Skeleton([hip]))
  scene.add(mesh)
  const board=skateboard(scene)
  player.updateMatrixWorld(true)
  const feet=[new T.Vector3(10,4,-4),new T.Vector3(10,4,-4)]

  board.update(player,feet,{deployed:false,extension:0})
  const back=board.root.getWorldPosition(new T.Vector3())
  assert.ok(Math.abs(back.x-9.795)<1e-8)
  assert.ok(Math.abs(back.y-2.97)<1e-8)
  assert.ok(Math.abs(back.z+4)<1e-8)
  assert.ok(Math.abs(board.root.rotation.x-Math.PI/2)<1e-8)

  board.update(player,feet,{deployed:true,extension:.5,boardAxis:'z',boardAngle:0})
  player.updateMatrixWorld(true)
  const halfway=board.root.getWorldPosition(new T.Vector3())
  assert.ok(halfway.y>back.y&&halfway.y<4.045)
  board.update(player,feet,{deployed:true,extension:1,boardAxis:'z',boardAngle:Math.PI/2})
  player.updateMatrixWorld(true)
  const world=board.root.getWorldPosition(new T.Vector3())
  assert.ok(Math.abs(world.x-10)<1e-8)
  assert.ok(Math.abs(world.y-4.045)<1e-8)
  assert.ok(Math.abs(world.z+4)<1e-8)
  assert.equal(board.root.children.length,10)
})
