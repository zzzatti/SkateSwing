import * as T from 'three'

function deckShape(scale=1) {
  const shape=new T.Shape()
  shape.moveTo(-.075*scale,-.38*scale)
  shape.quadraticCurveTo(-.112*scale,-.39*scale,-.108*scale,-.34*scale)
  shape.lineTo(-.094*scale,-.27*scale)
  shape.lineTo(-.094*scale,.27*scale)
  shape.lineTo(-.108*scale,.34*scale)
  shape.quadraticCurveTo(-.112*scale,.39*scale,-.075*scale,.38*scale)
  shape.lineTo(.075*scale,.38*scale)
  shape.quadraticCurveTo(.112*scale,.39*scale,.108*scale,.34*scale)
  shape.lineTo(.094*scale,.27*scale)
  shape.lineTo(.094*scale,-.27*scale)
  shape.lineTo(.108*scale,-.34*scale)
  shape.quadraticCurveTo(.112*scale,-.39*scale,.075*scale,-.38*scale)
  shape.closePath()
  return shape
}

function woodTexture() {
  const width=96,height=256,data=new Uint8Array(width*height*4)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    const grain=Math.sin(y*.19+Math.sin(x*.31)*2.1)*7+Math.sin(y*.053+x*.07)*5
    const graphic=Math.abs(x-width/2)<4&&y>65&&y<193
    const at=(y*width+x)*4
    data[at]=graphic?224:Math.max(0,Math.min(255,174+grain))
    data[at+1]=graphic?78:Math.max(0,Math.min(255,101+grain*.72))
    data[at+2]=graphic?65:Math.max(0,Math.min(255,58+grain*.48))
    data[at+3]=255
  }
  const texture=new T.DataTexture(data,width,height,T.RGBAFormat)
  texture.colorSpace=T.SRGBColorSpace
  texture.needsUpdate=true
  return texture
}

const deckGeometry=new T.ExtrudeGeometry(deckShape(),{
  depth:.032,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.006,bevelThickness:.004,curveSegments:8
})
deckGeometry.rotateX(-Math.PI/2)
deckGeometry.translate(0,-.016,0)
const gripGeometry=new T.ExtrudeGeometry(deckShape(.87),{
  depth:.004,bevelEnabled:false,curveSegments:8
})
gripGeometry.rotateX(-Math.PI/2)
gripGeometry.translate(0,.019,0)
const truckGeometry=new T.BoxGeometry(.24,.025,.048)
const axleGeometry=new T.CylinderGeometry(.009,.009,.29,10)
axleGeometry.rotateZ(Math.PI/2)
const wheelGeometry=new T.CylinderGeometry(.041,.041,.035,16)
wheelGeometry.rotateZ(Math.PI/2)
const wood=new T.MeshStandardMaterial({map:woodTexture(),roughness:.72})
const gripTape=new T.MeshStandardMaterial({color:0x262633,roughness:.94})
const metal=new T.MeshStandardMaterial({color:0xaeb5bf,metalness:.72,roughness:.35})
const urethane=new T.MeshStandardMaterial({color:0xe9ddd0,roughness:.8})
const axes={
  x:new T.Vector3(1,0,0),y:new T.Vector3(0,1,0),z:new T.Vector3(0,0,1)
}
const up=new T.Vector3(0,1,0)

export function skateboard(player) {
  const rig=player.getObjectByProperty('isSkinnedMesh',true)?.skeleton
  const hip=rig?.bones.find(bone=>bone.name==='hip')
  if(!hip)throw new Error('Skateboard requires the player hip joint')
  const root=new T.Group()
  root.name='Skateboard'
  hip.add(root)
  const add=(geometry,material,x,y,z)=>{
    const mesh=new T.Mesh(geometry,material)
    mesh.position.set(x,y,z)
    mesh.castShadow=true
    mesh.receiveShadow=true
    root.add(mesh)
    return mesh
  }
  add(deckGeometry,wood,0,0,0)
  add(gripGeometry,gripTape,0,0,0)
  for(const z of [-.245,.245]) {
    add(truckGeometry,metal,0,-.031,z)
    add(axleGeometry,metal,0,-.046,z)
    for(const x of [-.125,.125])add(wheelGeometry,urethane,x,-.057,z)
  }

  const midpoint=new T.Vector3(),footPosition=new T.Vector3(),backPosition=new T.Vector3(0,0,-.205)
  const parentRotation=new T.Quaternion(),playerRotation=new T.Quaternion()
  const backRotation=new T.Quaternion().setFromAxisAngle(axes.x,Math.PI/2)
  const trickRotation=new T.Quaternion(),worldRotation=new T.Quaternion(),footRotation=new T.Quaternion()
  const right=new T.Vector3()
  function update(playerRoot,feet,state) {
    playerRoot.updateMatrixWorld(true)
    midpoint.copy(feet[0]).add(feet[1]).multiplyScalar(.5)
    midpoint.y+=.045
    hip.worldToLocal(footPosition.copy(midpoint))
    playerRoot.getWorldQuaternion(playerRotation)
    hip.getWorldQuaternion(parentRotation)
    worldRotation.copy(playerRotation)
    if(state?.deployed) {
      trickRotation.setFromAxisAngle(axes[state.boardAxis]||axes.z,state.boardAngle||0)
      worldRotation.multiply(trickRotation)
      if(state.grab) {
        right.set(.055*(state.grabSide||1),0,0).applyQuaternion(playerRotation)
        midpoint.add(right)
        hip.worldToLocal(footPosition.copy(midpoint))
      }
    }
    const extension=state?.extension??+!!state?.deployed
    root.position.copy(backPosition).lerp(footPosition,extension)
    footRotation.copy(parentRotation).invert().multiply(worldRotation)
    if(state?.deployed&&state.grab)
      footRotation.multiply(new T.Quaternion().setFromAxisAngle(axes.x,-.24))
    root.quaternion.copy(backRotation).slerp(footRotation,extension)
  }
  return {root,update}
}
