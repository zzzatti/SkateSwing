import test from 'node:test'
import assert from 'node:assert/strict'
import {NodeIO} from '@gltf-transform/core'
import {prototype} from '../scripts/prototype.mjs'

test('the in-repository prototype supplies the rig used by the existing player',async()=>{
  const doc=await new NodeIO().readBinary(await prototype())
  const root=doc.getRoot()
  const skin=root.listSkins()[0]
  const names=new Set(skin.listJoints().map(joint=>joint.getName()))
  const required=['root','hip','spine_01','spine_02','spine_03','neck','head',
    'shoulder_l','shoulder_r','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r',
    'hand_l','hand_r','upperleg_l','upperleg_r','lowerleg_l','lowerleg_r',
    'lowerleg_twist_l','lowerleg_twist_r','foot_l','foot_r','ball_l','ball_r',
    ...['thumb','index','middle','ring','pinky'].flatMap(digit=>
      [1,2,3].flatMap(part=>['_l','_r'].map(side=>digit+'_0'+part+side)))]

  assert.ok(required.every(name=>names.has(name)))
  assert.equal(root.listMeshes().length,1)
  assert.equal(root.listTextures().length,1)
  assert.equal(root.listAnimations().length,0)
  const primitive=root.listMeshes()[0].listPrimitives()[0]
  for(const name of ['POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0'])
    assert.ok(primitive.getAttribute(name),`missing ${name}`)
  const weights=primitive.getAttribute('WEIGHTS_0').getArray()
  for(let i=0;i<weights.length;i+=4)
    assert.ok(Math.abs(weights[i]+weights[i+1]+weights[i+2]+weights[i+3]-1)<1e-5)
})
