import * as T from 'three'

const deck = new T.BoxGeometry(.24,.035,.76)
const grip = new T.BoxGeometry(.218,.012,.7)
const truck = new T.BoxGeometry(.27,.025,.055)
const wheel = new T.CylinderGeometry(.034,.034,.035,10)
const colors = {
  deck:new T.MeshStandardMaterial({color:0xd9a45f,roughness:.72}),
  grip:new T.MeshStandardMaterial({color:0x28263a,roughness:.9}),
  metal:new T.MeshStandardMaterial({color:0xb9c3cf,metalness:.65,roughness:.38}),
  wheel:new T.MeshStandardMaterial({color:0xeee1c6,roughness:.78})
}
const axes = {
  x:new T.Vector3(1,0,0),
  y:new T.Vector3(0,1,0),
  z:new T.Vector3(0,0,1)
}

export function skateboard() {
  const root = new T.Group()
  root.name = 'Skateboard'
  const add = (geometry,material,x,y,z) => {
    const mesh = new T.Mesh(geometry,material)
    mesh.position.set(x,y,z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    root.add(mesh)
    return mesh
  }
  add(deck,colors.deck,0,0,0)
  add(grip,colors.grip,0,.023,0)
  for (const z of [-.235,.235]) {
    add(truck,colors.metal,0,-.035,z)
    for (const x of [-.128,.128]) {
      const mesh = add(wheel,colors.wheel,x,-.064,z)
      mesh.rotation.z = Math.PI/2
    }
  }

  const midpoint = new T.Vector3()
  const rotation = new T.Quaternion()
  function update(player,feet,state) {
    root.visible = true
    if (!state?.deployed) {
      root.position.set(0,1.08,-.2)
      root.rotation.set(Math.PI/2,0,0)
      return
    }
    player.updateMatrixWorld(true)
    midpoint.copy(feet[0]).add(feet[1]).multiplyScalar(.5)
    root.position.copy(player.worldToLocal(midpoint))
    root.position.y += .045
    rotation.setFromAxisAngle(axes[state.boardAxis] || axes.z,state.boardAngle || 0)
    if (state.grab) {
      root.position.x += .055*state.grabSide
      rotation.multiply(new T.Quaternion().setFromAxisAngle(axes.x,-.24))
    }
    root.quaternion.copy(rotation)
  }
  return {root,update}
}
