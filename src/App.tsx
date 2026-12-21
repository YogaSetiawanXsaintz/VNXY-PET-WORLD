import { Suspense, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Environment, OrbitControls, Stars, useAnimations, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { Upload, Heart, Utensils, Gamepad2, Moon, Sparkles, RotateCcw, PawPrint, Zap, Box, Trophy, Palette, Star, Rabbit } from 'lucide-react'

type PetFile = { name: string; data: Blob }
const DB_NAME = 'vnxy-pet-world'
const APP_VERSION = 'v0.5.0'
type HabitatTheme = 'neon' | 'aurora' | 'sunset'
type HabitatArea = 'sanctuary' | 'crystal' | 'nebula'
type SavedPet = PetFile & { id: string }
type GameSave = { hunger:number; energy:number; happy:number; bondXp:number; questProgress:number; shards:number; personality:'Curious'|'Playful'|'Calm'; theme:HabitatTheme; area:HabitatArea; lastSaved:number }
const THEMES: Record<HabitatTheme, { label: string; floor: string; glow: string; light: string }> = {
  neon: { label: 'Neon', floor: '#0c1d35', glow: '#20d9ff', light: '#367bff' },
  aurora: { label: 'Aurora', floor: '#102b32', glow: '#57f0c4', light: '#20c9a2' },
  sunset: { label: 'Sunset', floor: '#342039', glow: '#ff9b75', light: '#e87955' }
}
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 2)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('pet')) db.createObjectStore('pet', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('collection')) db.createObjectStore('collection', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('game')) db.createObjectStore('game', { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
async function savePet(file: File) {
  const db = await openDB()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['pet', 'collection'], 'readwrite')
    const record = { id: `${file.name}-${file.lastModified}`, name: file.name, data: file }
    tx.objectStore('pet').put({ ...record, id: 'active' })
    tx.objectStore('collection').put(record)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}
async function saveGame(data: GameSave) {
  const db = await openDB()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('game', 'readwrite')
    tx.objectStore('game').put({ id: 'save', ...data })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}
async function readGame(): Promise<GameSave | null> {
  const db = await openDB()
  const result = await new Promise<GameSave | null>((resolve, reject) => {
    const req = db.transaction('game', 'readonly').objectStore('game').get('save')
    req.onsuccess = () => resolve(req.result || null)
    req.onerror = () => reject(req.error)
  })
  db.close()
  return result
}
async function readPet(): Promise<PetFile | null> {
  const db = await openDB()
  const result = await new Promise<PetFile | null>((resolve, reject) => {
    const req = db.transaction('pet', 'readonly').objectStore('pet').get('active')
    req.onsuccess = () => resolve(req.result ? { name: req.result.name, data: req.result.data } : null)
    req.onerror = () => reject(req.error)
  })
  db.close()
  return result
}
async function readCollection(): Promise<SavedPet[]> {
  const db = await openDB()
  const rows = await new Promise<SavedPet[]>((resolve, reject) => {
    const req = db.transaction('collection', 'readonly').objectStore('collection').getAll()
    req.onsuccess = () => resolve(req.result || [])
    req.onerror = () => reject(req.error)
  })
  db.close()
  return rows
}
function PetModel({ url, action, wandering, target }: { url: string; action: string; wandering: boolean; target: MutableRefObject<THREE.Vector3> }) {
  const group = useRef<THREE.Group>(null)
  const gltf = useGLTF(url)
  const { actions, names } = useAnimations(gltf.animations, group)

  // Fit every imported model to a consistent world-space size and place its
  // lowest point on the habitat floor. This handles very different GLB units.
  const fit = useMemo(() => {
    gltf.scene.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(gltf.scene)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    bounds.getSize(size)
    bounds.getCenter(center)
    const largest = Math.max(size.x, size.y, size.z, 0.001)
    const scale = 2.15 / largest
    return {
      scale,
      position: new THREE.Vector3(-center.x * scale, -bounds.min.y * scale, -center.z * scale)
    }
  }, [gltf.scene])

  useEffect(() => {
    Object.values(actions).forEach(a => a?.fadeOut(0.15))
    const key = wandering ? names.find(n => /walk|run/i.test(n)) : action === 'jump' ? names.find(n => /jump|hop/i.test(n)) : action === 'sleep' ? names.find(n => /sleep|idle/i.test(n)) : action === 'play' ? names.find(n => /run|walk|play/i.test(n)) : action === 'feed' ? names.find(n => /eat|feed/i.test(n)) : names.find(n => /idle|stand/i.test(n))
    const selected = key ? actions[key] : actions[names[0]]
    selected?.reset().fadeIn(0.2).play()
    return () => { selected?.fadeOut(0.15) }
  }, [actions, names, action, wandering])

  useFrame((state, delta) => {
    if (!group.current) return
    if (wandering) {
      const t = state.clock.elapsedTime * 0.42
      group.current.position.x = Math.sin(t) * 1.35
      group.current.position.z = Math.cos(t * 0.8) * 0.9
      group.current.rotation.y = Math.atan2(Math.cos(t) * 0.42, -Math.sin(t * 0.8) * 0.34)
    } else {
      group.current.position.x = THREE.MathUtils.damp(group.current.position.x, target.current.x, 3, delta)
      group.current.position.z = THREE.MathUtils.damp(group.current.position.z, target.current.z, 3, delta)
      group.current.rotation.y += delta * (action === 'play' ? 0.55 : 0.08)
    }
    group.current.position.y = action === 'jump' ? Math.abs(Math.sin(state.clock.elapsedTime * 5)) * 0.55 : THREE.MathUtils.damp(group.current.position.y, 0, 5, delta)
  })

  return <group ref={group}>
    <group position={fit.position} scale={fit.scale}><primitive object={gltf.scene} /></group>
  </group>
}
function DemoPet({ action, wandering, target }: { action: string; wandering: boolean; target: React.MutableRefObject<THREE.Vector3> }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((state, delta) => {
    if (ref.current) {
      ref.current.position.y = action === 'jump' ? 0.1 + Math.abs(Math.sin(state.clock.elapsedTime * 5)) * 0.65 : 0.1 + Math.sin(state.clock.elapsedTime * (action === 'sleep' ? 0.7 : 1.8)) * (action === 'sleep' ? 0.025 : 0.09)
      if (wandering) {
        const t = state.clock.elapsedTime * 0.42
        ref.current.position.x = Math.sin(t) * 1.35
        ref.current.position.z = Math.cos(t * 0.8) * 0.9
        ref.current.rotation.y = Math.atan2(Math.cos(t) * 0.42, -Math.sin(t * 0.8) * 0.34)
      } else {
        ref.current.position.x = THREE.MathUtils.damp(ref.current.position.x, target.current.x, 3, delta)
        ref.current.position.z = THREE.MathUtils.damp(ref.current.position.z, target.current.z, 3, delta)
        ref.current.rotation.y += delta * (action === 'play' ? 0.8 : 0.12)
      }
    }
  })
  return <group ref={ref} position={[0, 0.1, 0]}>
    <mesh castShadow position={[0, 0.25, 0]}><sphereGeometry args={[0.68, 32, 32]} /><meshStandardMaterial color="#4a9fff" metalness={0.35} roughness={0.28} /></mesh>
    <mesh castShadow position={[0, 0.85, 0.04]}><sphereGeometry args={[0.48, 32, 32]} /><meshStandardMaterial color="#63c7ff" metalness={0.25} roughness={0.25} /></mesh>
    {[-0.22, 0.22].map(x => <mesh key={x} position={[x, 0.92, 0.43]}><sphereGeometry args={[0.055, 16, 16]} /><meshBasicMaterial color="#07111f" /></mesh>)}
    {[-0.3, 0.3].map(x => <mesh key={x} position={[x, 1.29, 0]} rotation={[0, 0, x * -0.8]}><coneGeometry args={[0.16, 0.38, 4]} /><meshStandardMaterial color="#8b7bff" emissive="#3928a8" emissiveIntensity={0.5} /></mesh>)}
    <mesh position={[0, -0.35, 0.08]}><torusGeometry args={[0.72, 0.055, 10, 48]} /><meshStandardMaterial color="#8a5cff" emissive="#5b2bff" emissiveIntensity={1.5} /></mesh>
  </group>
}
function HabitatObjects({ area, onCollect }: { area: HabitatArea; onCollect: () => void }) {
  const group = useRef<THREE.Group>(null)
  useFrame((state, delta) => { if (group.current) { group.current.rotation.y += delta * 0.22; group.current.position.y = 0.12 + Math.sin(state.clock.elapsedTime * 1.5) * 0.08 } })
  const color = area === 'crystal' ? '#6fffd2' : area === 'nebula' ? '#b58aff' : '#39dfff'
  return <group ref={group} position={[2.45, 0.2, -1.1]}><mesh rotation={[0.3, 0.4, 0]} onClick={onCollect}><octahedronGeometry args={[0.28, 0]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} metalness={0.4} roughness={0.2} /></mesh><pointLight color={color} intensity={2.5} distance={2.5} /></group>
}
function World({ modelUrl, action, theme, area, wandering, onCollect, onFeed, onPlay }: { modelUrl: string | null; action: string; theme: HabitatTheme; area: HabitatArea; wandering: boolean; onCollect: () => void; onFeed: () => void; onPlay: () => void }) {
  const target = useRef(new THREE.Vector3(0,0,0))
  const palette = THEMES[theme]
  const areaName = area === 'sanctuary' ? 'NEON SANCTUARY' : area === 'crystal' ? 'CRYSTAL GARDEN' : 'NEBULA RIDGE'
  return <Canvas shadows camera={{ position: [0, 2.35, 5.4], fov: 38 }} dpr={[1, 1.7]}>
    <color attach="background" args={['#07111f']} />
    <fog attach="fog" args={['#07111f', 8, 18]} />
    <ambientLight intensity={0.8} />
    <directionalLight position={[4, 7, 5]} intensity={2.2} castShadow />
    <pointLight position={[-3, 2, -2]} color={palette.light} intensity={18} />
    <pointLight position={[3, 1, 2]} color="#a34dff" intensity={12} />
    <Stars radius={55} depth={35} count={1800} factor={2} saturation={0.4} fade speed={0.5} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow><circleGeometry args={[5, 64]} /><meshStandardMaterial color={palette.floor} metalness={0.65} roughness={0.4} /></mesh>
    <gridHelper args={[10, 40, '#1679a8', '#102a46']} position={[0, 0.015, 0]} />
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,0.04,0]} onPointerMove={e=>{if(!wandering) target.current.set(THREE.MathUtils.clamp(e.point.x,-2.4,2.4),0,THREE.MathUtils.clamp(e.point.z,-2.4,2.4))}} onPointerLeave={()=>target.current.set(0,0,0)}><planeGeometry args={[10,10]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}><ringGeometry args={[2.2, 2.23, 96]} /><meshBasicMaterial color={palette.glow} /></mesh>
    <Suspense fallback={null}>{modelUrl ? <PetModel url={modelUrl} action={action} wandering={wandering} target={target}/> : <DemoPet action={action} wandering={wandering} target={target}/>}<HabitatObjects area={area} onCollect={onCollect}/><mesh position={[-1.9,0.22,0.2]} onClick={onFeed}><sphereGeometry args={[0.22,20,20]}/><meshStandardMaterial color="#ffb65e" emissive="#a94c12" emissiveIntensity={0.7}/></mesh><mesh position={[1.8,0.18,0.25]} onClick={onPlay}><dodecahedronGeometry args={[0.2,0]}/><meshStandardMaterial color="#cf8cff" emissive="#6d27b5" emissiveIntensity={0.9}/></mesh><Environment preset={area === 'crystal' ? 'forest' : area === 'nebula' ? 'night' : 'city'} /></Suspense>
    <ContactShadows position={[0, 0.025, 0]} opacity={0.55} scale={5} blur={2.5} far={3} />
    <OrbitControls makeDefault target={[0, 1.05, 0]} minDistance={2.2} maxDistance={8} minPolarAngle={0.25} maxPolarAngle={Math.PI / 2.02} />
  </Canvas>
}
export default function App() {
  const [modelUrl, setModelUrl] = useState<string | null>(null)
  const [petName, setPetName] = useState('Nova')
  const [fileName, setFileName] = useState('')
  const [action, setAction] = useState('idle')
  const [hunger, setHunger] = useState(72)
  const [energy, setEnergy] = useState(86)
  const [happy, setHappy] = useState(91)
  const [notice, setNotice] = useState('Your cyber pet is waiting for you.')
  const [theme, setTheme] = useState<HabitatTheme>('neon')
  const [bondXp, setBondXp] = useState(0)
  const [questProgress, setQuestProgress] = useState(0)
  const [wandering, setWandering] = useState(false)
  const [area, setArea] = useState<HabitatArea>('sanctuary')
  const [collection, setCollection] = useState<SavedPet[]>([])
  const [shards, setShards] = useState(0)
  const [personality, setPersonality] = useState<'Curious' | 'Playful' | 'Calm'>('Curious')
  const [saveReady, setSaveReady] = useState(false)
  const [lastSavedLabel, setLastSavedLabel] = useState('Loading save...')
  const gainBond = () => { setBondXp(v => v + 10); setQuestProgress(v => Math.min(5, v + 1)) }
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    let active = true
    readCollection().then(items => { if (active) setCollection(items) }).catch(() => {})
    readGame().then(saved => {
      if (!active) return
      if (saved) {
        const elapsed = Math.min(10080, Math.max(0, (Date.now()-saved.lastSaved)/60000))
        setHunger(Math.max(0,saved.hunger-elapsed*0.35)); setEnergy(Math.max(0,saved.energy-elapsed*0.22)); setHappy(Math.max(0,saved.happy-elapsed*0.12))
        setBondXp(saved.bondXp); setQuestProgress(saved.questProgress); setShards(saved.shards); setPersonality(saved.personality); setTheme(saved.theme); setArea(saved.area)
        setNotice(elapsed>2?'Your pet missed you while you were away.':'Welcome back! Your progress has been restored.')
      }
      setSaveReady(true)
    }).catch(()=>{if(active)setSaveReady(true)})
    readPet().then(saved => {
      if (active && saved) {
        const url = URL.createObjectURL(saved.data)
        setModelUrl(url); setFileName(saved.name); setPetName(saved.name.replace(/\.(glb|gltf)$/i, '').slice(0, 18))
        setNotice('Your saved 3D companion is ready.')
      }
    }).catch(() => setNotice('Ready to explore. Upload a GLB to add your own pet.'))
    return () => { active = false }
  }, [])
  useEffect(() => () => { if (modelUrl) URL.revokeObjectURL(modelUrl) }, [modelUrl])
  useEffect(() => {
    if (!saveReady) return
    const timer=window.setTimeout(()=>saveGame({hunger,energy,happy,bondXp,questProgress,shards,personality,theme,area,lastSaved:Date.now()}).then(()=>setLastSavedLabel('Saved on this device')).catch(()=>setLastSavedLabel('Save failed')),500)
    return ()=>window.clearTimeout(timer)
  },[saveReady,hunger,energy,happy,bondXp,questProgress,shards,personality,theme,area])
  useEffect(() => {
    const timer=window.setInterval(()=>{setHunger(v=>Math.max(0,v-0.35));setEnergy(v=>action==='sleep'?Math.min(100,v+0.8):Math.max(0,v-0.22));setHappy(v=>Math.max(0,v-0.12))},60000)
    return ()=>window.clearInterval(timer)
  },[action])
  useEffect(()=>{if(!['feed','play','jump'].includes(action))return;const timer=window.setTimeout(()=>setAction('idle'),3500);return()=>window.clearTimeout(timer)},[action])
  const actionsList = useMemo(() => [
    { id: 'feed', label: 'Feed', icon: Utensils, run: () => { setHunger(v => Math.min(100, v + 24)); setHappy(v => Math.min(100, v + 4)); setAction('feed'); gainBond(); setNotice('Yum! Your pet enjoyed the meal.') } },
    { id: 'play', label: 'Play', icon: Gamepad2, run: () => { setHappy(v => Math.min(100, v + 18)); setEnergy(v => Math.max(0, v - 14)); setAction('play'); gainBond(); setNotice('Play time! Your pet is having fun.') } },
    { id: 'sleep', label: 'Sleep', icon: Moon, run: () => { setEnergy(v => Math.min(100, v + 25)); setAction('sleep'); gainBond(); setNotice('Rest mode activated. Sweet dreams!') } },
    { id: 'pet', label: 'Pet', icon: Heart, run: () => { setHappy(v => Math.min(100, v + 12)); setAction('idle'); gainBond(); setNotice('A little affection goes a long way.') } },
    { id: 'jump', label: 'Jump', icon: Rabbit, run: () => { setEnergy(v => Math.max(0, v - 5)); setHappy(v => Math.min(100, v + 8)); setAction('jump'); gainBond(); setNotice('Boing! Your pet is full of energy.') } }
  ], [])
  async function handleUpload(file?: File) {
    if (!file) return
    if (!/\.(glb|gltf)$/i.test(file.name)) { setNotice('Please choose a .glb or .gltf file.'); return }
    if (file.size > 80 * 1024 * 1024) { setNotice('File is over 80 MB. Choose a lighter model for smoother mobile performance.'); return }
    try {
      await savePet(file)
      const savedId = `${file.name}-${file.lastModified}`
      setCollection(prev => [...prev.filter(p => p.id !== savedId), { id: savedId, name: file.name, data: file }])
      setModelUrl(old => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(file) })
      setFileName(file.name); setPetName(file.name.replace(/\.(glb|gltf)$/i, '').slice(0, 18)); setNotice('3D pet imported and saved on this device.')
    } catch { setNotice('Could not save this model. Check available browser storage and try again.') }
  }
  return <main className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark"><PawPrint size={21}/></span><span>VNXY <b>PET WORLD</b><small>CYBER COMPANION UNIVERSE</small></span></a>
      <div className="top-actions"><span className="online"><i/> LOCAL WORLD</span><span className="version-pill">{APP_VERSION}</span><button className="upload-btn" onClick={() => inputRef.current?.click()}><Upload size={16}/> Import 3D Pet</button><input ref={inputRef} type="file" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" hidden onChange={e => handleUpload(e.target.files?.[0])}/></div>
    </header>
    <section className="hero"><div><div className="eyebrow"><Sparkles size={14}/> YOUR OWN DIGITAL UNIVERSE</div><h1>Meet your <em>cyber</em><br/>companion.</h1><p>A little world. A new friend. Your 3D character, brought to life.</p></div><div className="hero-chip"><Zap size={16}/><span>WEB 3D ENGINE<br/><b>POWERED BY THREE.JS</b></span></div></section>
    <section className="progress-strip">
      <div className="progress-card quest-card"><div className="progress-icon"><Trophy size={18}/></div><div className="progress-copy"><span>DAILY QUEST</span><b>{questProgress >= 5 ? 'Quest complete!' : 'Spend time together'}</b><small>{questProgress}/5 interactions · {questProgress >= 5 ? 'Reward claimed' : 'Earn bond points'}</small><div className="quest-track"><i style={{width: `${questProgress * 20}%`}}/></div></div></div>
      <div className="progress-card bond-card"><div className="progress-icon"><Star size={18}/></div><div className="progress-copy"><span>COMPANION BOND</span><b>{bondXp} XP</b><small>Level {Math.floor(bondXp / 100) + 1} · Next level at {100 - bondXp % 100} XP</small><div className="quest-track"><i style={{width: `${bondXp % 100}%`}}/></div></div></div>
      <div className="progress-card habitat-card"><div className="progress-icon"><Palette size={18}/></div><div className="progress-copy"><span>HABITAT STYLE</span><b>Change your world</b><div className="theme-switch">{(['neon','aurora','sunset'] as HabitatTheme[]).map(t=><button key={t} className={`theme-choice ${theme===t?'active':''} ${t}`} onClick={()=>setTheme(t)}>{THEMES[t].label}</button>)}</div></div></div>
    </section>
    <section className="workspace">
      <div className="world-panel"><div className="world-head"><div><span className="section-kicker">PET HABITAT / 001</span><h2>{petName}</h2></div><span className="live-tag"><i/> LIVE</span></div><div className="scene"><World modelUrl={modelUrl} action={action} theme={theme} area={area} wandering={wandering} onCollect={()=>{setShards(v=>v+1);setNotice('Habitat energy collected! Your companion loves exploring.')}} onFeed={()=>actionsList[0].run()} onPlay={()=>actionsList[1].run()}/><div className="scene-tip"><RotateCcw size={13}/> Drag to rotate · Scroll to zoom</div><div className="scene-label"><span>✦</span> {area === 'sanctuary' ? 'NEON SANCTUARY' : area === 'crystal' ? 'CRYSTAL GARDEN' : 'NEBULA RIDGE'}</div></div><div className="world-foot"><span><span className="pulse"/> WORLD ACTIVE</span><span>{fileName ? fileName : 'DEMO COMPANION'} · {modelUrl ? 'CUSTOM MODEL' : 'STARTER PET'}</span></div></div>
      <aside className="control-panel"><div className="panel-heading"><div><span className="section-kicker">COMPANION STATUS</span><h2>Care center</h2></div><span className="level">LVL {String(Math.floor(bondXp/100)+1).padStart(2,'0')}</span></div><div className="pet-identity"><div className="avatar"><PawPrint size={25}/></div><div><strong>{petName}</strong><small>{modelUrl ? 'Your imported companion' : 'Little star creature'}</small></div><span className="mood">{personality.toUpperCase()}</span></div>
        <div className="stats">{[{label:'HUNGER',value:hunger,color:'cyan'},{label:'ENERGY',value:energy,color:'purple'},{label:'HAPPINESS',value:happy,color:'pink'}].map(s=><div className="stat" key={s.label}><div><span>{s.label}</span><b>{Math.round(s.value)}%</b></div><div className="track"><i className={s.color} style={{width:s.value+'%'}}/></div></div>)}</div>
        <div className="personality-row"><span>PERSONALITY</span><select value={personality} onChange={e=>setPersonality(e.target.value as 'Curious'|'Playful'|'Calm')}><option>Curious</option><option>Playful</option><option>Calm</option></select><b>✦ {shards} SHARDS</b></div><div className="save-status"><i className={lastSavedLabel==='Saved on this device'?'ok':''}/>{lastSavedLabel}</div><div className="action-title">INTERACT WITH YOUR PET</div>
        <button className={`wander-toggle ${wandering ? 'active' : ''}`} onClick={() => { setWandering(v => !v); setAction('idle'); setNotice(wandering ? 'Your pet came back to the habitat center.' : 'Free roam enabled. Your pet is exploring the habitat!') }}><Sparkles size={15}/><span>{wandering ? 'Stop free roam' : 'Let pet wander freely'}</span><i>{wandering ? 'ON' : 'OFF'}</i></button><div className="action-grid">{actionsList.map(a=><button key={a.id} className={'action-button '+(action===a.id?'selected':'')} onClick={a.run}><a.icon size={18}/><span>{a.label}</span></button>)}</div>
        <div className="notice"><Sparkles size={15}/><span>{notice}</span></div><div className="world-object-hint">✦ Tap the glowing orange orb to feed · Purple crystal to play · Move your pointer or finger across the habitat to guide your pet.</div>
        <div className="area-picker"><div className="action-title">EXPLORE HABITATS</div><div className="area-grid">{([{id:'sanctuary',label:'Sanctuary',sub:'Neon city'},{id:'crystal',label:'Crystal',sub:'Mystic garden'},{id:'nebula',label:'Nebula',sub:'Star ridge'}] as {id:HabitatArea;label:string;sub:string}[]).map(a=><button key={a.id} className={`area-button ${area===a.id?'active':''}`} onClick={()=>setArea(a.id)}><b>{a.label}</b><small>{a.sub}</small></button>)}</div></div>
        <div className="collection-box"><div className="action-title">MY PET COLLECTION · {collection.length}</div>{collection.length ? <div className="collection-list">{collection.map(p=><button key={p.id} className={`collection-item ${fileName===p.name?'active':''}`} onClick={()=>{const u=URL.createObjectURL(p.data);setModelUrl(old=>{if(old)URL.revokeObjectURL(old);return u});setFileName(p.name);setPetName(p.name.replace(/\.(glb|gltf)$/i,'').slice(0,18));setNotice(`${p.name} is now your active companion.`);setWandering(false)}}><PawPrint size={14}/><span>{p.name}</span></button>)}</div> : <small className="collection-empty">Imported pets will appear here on this device.</small>}</div>
        <div className="import-card" onClick={() => inputRef.current?.click()} role="button" tabIndex={0} onKeyDown={e => { if(e.key==='Enter') inputRef.current?.click() }}><div className="import-icon"><Box size={19}/></div><div><b>{modelUrl ? 'Replace your 3D pet' : 'Bring your own character'}</b><small>Import a GLB / GLTF model · saved locally</small></div><Upload size={16}/></div>
      </aside>
    </section>
    <footer><span>© 2026 VNXYTECH · PET WORLD <b className="footer-version">{APP_VERSION}</b></span><span>YOUR MODELS STAY ON THIS DEVICE <i>•</i> NO ACCOUNT REQUIRED</span></footer>
  </main>
}