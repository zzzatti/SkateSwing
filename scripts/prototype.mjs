import sharp from 'sharp'

const joints = [['root',null,[0,0,0]],['hip','root',[0,.97,0]],
  ['spine_01','hip',[0,1.05,0]],['spine_02','spine_01',[0,1.22,0]],
  ['spine_03','spine_02',[0,1.39,0]],['neck','spine_03',[0,1.51,0]],
  ['head','neck',[0,1.62,0]]]

for(const side of [-1,1]) {
  const suffix=side>0?'_l':'_r'
  joints.push(
    ['shoulder'+suffix,'spine_03',[side*.18,1.39,0]],
    ['upperarm'+suffix,'shoulder'+suffix,[side*.30,1.37,0]],
    ['lowerarm'+suffix,'upperarm'+suffix,[side*.51,1.24,0]],
    ['hand'+suffix,'lowerarm'+suffix,[side*.69,1.14,0]],
    ['upperleg'+suffix,'hip',[side*.10,.97,0]],
    ['lowerleg'+suffix,'upperleg'+suffix,[side*.10,.54,0]],
    ['lowerleg_twist'+suffix,'lowerleg'+suffix,[side*.10,.23,0]],
    ['foot'+suffix,'lowerleg_twist'+suffix,[side*.10,.096,0]],
    ['ball'+suffix,'foot'+suffix,[side*.10,.096,.129]])

  for(const [digit,dy] of [['thumb',.025],['index',.014],['middle',.002],['ring',-.010],['pinky',-.021]]) {
    let parent='hand'+suffix
    for(let segment=1;segment<=3;segment++) {
      const name=digit+'_0'+segment+suffix
      joints.push([name,parent,[side*(.69+.028*segment),1.14+dy,0]])
      parent=name
    }
  }
}

const index=Object.fromEntries(joints.map(([name],i)=>[name,i]))
const positions=[],normals=[],uvs=[],skinIndices=[],skinWeights=[],indices=[]
function addVertex(position,normal,uv,weights) {
  positions.push(...position)
  normals.push(...normal)
  uvs.push(...uv)
  const pairs=Object.entries(weights).filter(([,weight])=>weight>0).slice(0,4)
  if(pairs.some(([name])=>!Object.hasOwn(index,name)))
    throw new Error('Prototype references an unknown skeleton joint')
  const total=pairs.reduce((sum,[,weight])=>sum+weight,0)||1
  for(let i=0;i<4;i++) {
    skinIndices.push(i<pairs.length?index[pairs[i][0]]:0)
    skinWeights.push(i<pairs.length?pairs[i][1]/total:0)
  }
}

function ellipsoid(center,radii,weights,{rows=14,columns=24}={}) {
  const base=positions.length/3
  for(let row=0;row<=rows;row++) {
    const phi=Math.PI*row/rows, ring=Math.sin(phi), y=Math.cos(phi)
    for(let col=0;col<=columns;col++) {
      const theta=Math.PI*2*col/columns, x=ring*Math.cos(theta), z=ring*Math.sin(theta)
      const p=[center[0]+x*radii[0],center[1]+y*radii[1],center[2]+z*radii[2]]
      const n=[x/radii[0],y/radii[1],z/radii[2]], length=Math.hypot(...n)
      addVertex(p,n.map(v=>v/length),[col/columns,1-row/rows],weights(p))
    }
    if(positions.length/3>65535)throw new Error('Prototype exceeds its index buffer')
  }
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++) {
    const a=base+row*(columns+1)+col,b=a+columns+1,c=b+1,d=a+1
    indices.push(a,d,b,b,d,c)
  }
}

for(const side of [-1,1]) {
  const suffix=side>0?'_l':'_r'
  ellipsoid([side*.10,.61,0],[.09,.39,.09],p=>{
    if(p[1]>.60)return {['upperleg'+suffix]:1}
    if(p[1]>.48) {
      const lower=(.60-p[1])/.12
      return {['upperleg'+suffix]:1-lower,['lowerleg'+suffix]:lower}
    }
    if(p[1]>.18)return {['lowerleg'+suffix]:1}
    const foot=(.18-p[1])/.16
    return {['lowerleg_twist'+suffix]:1-foot,['foot'+suffix]:foot}
  })
  ellipsoid([side*.69,1.14,.005],[.048,.036,.027],()=>({['hand'+suffix]:1}),{rows:10,columns:16})
  for(const digit of ['thumb','index','middle','ring','pinky']) {
    for(let segment=1;segment<=3;segment++) {
      const name=digit+'_0'+segment+suffix
      const x=side*(.69+.028*segment)
      const y=1.14+({thumb:.025,index:.014,middle:.002,ring:-.010,pinky:-.021}[digit])
      ellipsoid([x-side*.012,y,0],[.019,.008,.008],()=>({[name]:1}),{rows:6,columns:10})
    }
  }
}

ellipsoid([0,1.63,0],[.097,.13,.094],()=>({head:1}))

const buffers=[],bufferViews=[],accessors=[]
let byteLength=0
function view(data,target) {
  const pad=(4-byteLength%4)%4
  if(pad)buffers.push(Buffer.alloc(pad)),byteLength+=pad
  const offset=byteLength,bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength)
  buffers.push(bytes)
  byteLength+=bytes.length
  const result={buffer:0,byteOffset:offset,byteLength:bytes.length}
  if(target)result.target=target
  bufferViews.push(result)
  return bufferViews.length-1
}
function accessor(data,type,componentType,target,min,max) {
  const count=data.length/({SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[type])
  const bufferView=view(data,target)
  const result={bufferView,componentType,count,type}
  if(min)result.min=min
  if(max)result.max=max
  accessors.push(result)
  return accessors.length-1
}
const bounds=axis=>[0,1,2].map(k=>Math[axis](...positions.filter((_,i)=>i%3===k)))
const attributes={
  POSITION:accessor(new Float32Array(positions),'VEC3',5126,34962,bounds('min'),bounds('max')),
  NORMAL:accessor(new Float32Array(normals),'VEC3',5126,34962),
  TEXCOORD_0:accessor(new Float32Array(uvs),'VEC2',5126,34962),
  JOINTS_0:accessor(new Uint16Array(skinIndices),'VEC4',5123,34962),
  WEIGHTS_0:accessor(new Float32Array(skinWeights),'VEC4',5126,34962),
}
const indexAccessor=accessor(new Uint16Array(indices),'SCALAR',5123,34963)
const inverseMatrices=new Float32Array(joints.length*16)
for(const [i,[, ,position]] of joints.entries()) {
  inverseMatrices.set([1,0,0,0,0,1,0,0,0,0,1,0,-position[0],-position[1],-position[2],1],i*16)
}
const inverseAccessor=accessor(inverseMatrices,'MAT4',5126)

const width=128,height=128,pixels=Buffer.alloc(width*height*3)
for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
  const grain=(((x*73+y*151+x*y*7)%17)-8)*.7
  const at=(y*width+x)*3
  pixels[at]=Math.round(188+grain)
  pixels[at+1]=Math.round(111+grain)
  pixels[at+2]=Math.round(88+grain)
}
const image=await sharp(pixels,{raw:{width,height,channels:3}}).png().toBuffer()
const imageView=view(image)

const children=Object.fromEntries(joints.map(([name])=>[name,[]]))
for(const [name,parent] of joints)if(parent)children[parent].push(index[name]+1)
const nodes=[
  {name:'SkateSwingPrototypeMesh',mesh:0,skin:0},
  ...joints.map(([name,parent,position],i)=>{
    const previous=parent?joints[index[parent]][2]:[0,0,0]
    return {name,...(children[name].length?{children:children[name]}:{}),
      ...(i===0?{}:{translation:position.map((v,k)=>v-previous[k])})}
  })
]
const descriptor={
  asset:{version:'2.0',generator:'SkateSwing in-repository prototype rig'},
  scene:0,scenes:[{nodes:[0,1]}],nodes,
  meshes:[{name:'SkateSwingPrototypeMesh',primitives:[{attributes,indices:indexAccessor,material:0}]}],
  skins:[{name:'SkateSwingPrototypeRig',skeleton:1,joints:joints.map((_,i)=>i+1),inverseBindMatrices:inverseAccessor}],
  materials:[{name:'Procedural skin',pbrMetallicRoughness:{
    baseColorFactor:[1,1,1,1],baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.82}}],
  textures:[{sampler:0,source:0}],samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}],
  images:[{bufferView:imageView,mimeType:'image/png'}],
  accessors,bufferViews,buffers:[{byteLength}]
}
const json=Buffer.from(JSON.stringify(descriptor))
const jsonPad=(4-json.length%4)%4,binPad=(4-byteLength%4)%4
const jsonChunk=Buffer.concat([json,Buffer.alloc(jsonPad,0x20)])
const binChunk=Buffer.concat([...buffers,Buffer.alloc(binPad)])
const header=Buffer.alloc(12)
header.write('glTF',0,'ascii')
header.writeUInt32LE(2,4)
header.writeUInt32LE(12+8+jsonChunk.length+8+binChunk.length,8)
const jsonHeader=Buffer.alloc(8)
jsonHeader.writeUInt32LE(jsonChunk.length,0)
jsonHeader.write('JSON',4,'ascii')
const binHeader=Buffer.alloc(8)
binHeader.writeUInt32LE(binChunk.length,0)
binHeader.write('BIN\0',4,'ascii')

export async function prototype() {
  return Buffer.concat([header,jsonHeader,jsonChunk,binHeader,binChunk])
}
